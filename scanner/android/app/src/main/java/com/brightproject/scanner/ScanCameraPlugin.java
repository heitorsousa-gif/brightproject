package com.brightproject.scanner;

import android.Manifest;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Matrix;
import android.util.Base64;
import android.util.Size;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.FrameLayout;
import androidx.annotation.NonNull;
import androidx.camera.core.Camera;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.FocusMeteringAction;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageCapture;
import androidx.camera.core.ImageCaptureException;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.MeteringPoint;
import androidx.camera.core.Preview;
import androidx.camera.core.resolutionselector.AspectRatioStrategy;
import androidx.camera.core.resolutionselector.ResolutionSelector;
import androidx.camera.core.resolutionselector.ResolutionStrategy;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import androidx.core.content.ContextCompat;
import androidx.exifinterface.media.ExifInterface;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.common.util.concurrent.ListenableFuture;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * Câmera nativa (CameraX) para o scanner.
 *
 * A imagem da câmera fica atrás da WebView (que fica transparente nessa
 * tela). A foto sai do sensor em resolução cheia (até 12 MP), com foco
 * automático de verdade, e é gravada direto num arquivo do app antes de
 * qualquer outra coisa: se o app fechar no meio, a foto continua lá e é
 * recuperada na próxima abertura.
 */
@CapacitorPlugin(name = "ScanCamera", permissions = { @Permission(strings = { Manifest.permission.CAMERA }, alias = "camera") })
public class ScanCameraPlugin extends Plugin {

    private FrameLayout container;
    private PreviewView previewView;
    private ProcessCameraProvider provider;
    private Camera camera;
    private ImageCapture imageCapture;
    private ImageAnalysis analysis;
    private boolean torch = false;
    private volatile PluginCall frameCall;
    private final ExecutorService saver = Executors.newSingleThreadExecutor();
    private final ExecutorService analyzer = Executors.newSingleThreadExecutor();

    private File shotsDir() {
        File d = new File(getContext().getFilesDir(), "fotos");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    /* ------------------------------------------------------------ início */

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "cameraPermission");
            return;
        }
        doStart(call);
    }

    @PermissionCallback
    private void cameraPermission(PluginCall call) {
        if (getPermissionState("camera") == PermissionState.GRANTED) doStart(call);
        else call.reject("Permissão da câmera negada", "denied");
    }

    private void doStart(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                ensureViews();
                applyLayout(call);
                ListenableFuture<ProcessCameraProvider> f = ProcessCameraProvider.getInstance(getContext());
                f.addListener(() -> {
                    try {
                        provider = f.get();
                        if (previewView == null) { call.reject("cancelado"); return; }
                        bind();
                        JSObject r = new JSObject();
                        r.put("torch", camera != null && camera.getCameraInfo().hasFlashUnit());
                        r.put("analysis", analysis != null);
                        call.resolve(r);
                    } catch (Exception e) {
                        call.reject("Não foi possível abrir a câmera: " + e.getMessage());
                    }
                }, ContextCompat.getMainExecutor(getContext()));
            } catch (Exception e) {
                call.reject("Não foi possível abrir a câmera: " + e.getMessage());
            }
        });
    }

    private void ensureViews() {
        WebView wv = getBridge().getWebView();
        if (container == null) {
            ViewGroup parent = (ViewGroup) wv.getParent();
            container = new FrameLayout(getContext());
            container.setBackgroundColor(Color.BLACK);
            previewView = new PreviewView(getContext());
            previewView.setImplementationMode(PreviewView.ImplementationMode.COMPATIBLE);
            previewView.setScaleType(PreviewView.ScaleType.FIT_CENTER);
            previewView.setBackgroundColor(Color.BLACK);
            container.addView(previewView, new FrameLayout.LayoutParams(1, 1));
            parent.addView(container, 0, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        }
        wv.setBackgroundColor(Color.TRANSPARENT);
    }

    // Posição da imagem da câmera em pixels físicos, relativa à WebView.
    private void applyLayout(PluginCall call) {
        if (previewView == null) return;
        WebView wv = getBridge().getWebView();
        int w = Math.max(1, call.getInt("width", wv.getWidth()));
        int h = Math.max(1, call.getInt("height", wv.getHeight()));
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(w, h);
        lp.leftMargin = call.getInt("x", 0) + wv.getLeft();
        lp.topMargin = call.getInt("y", 0) + wv.getTop();
        previewView.setLayoutParams(lp);
    }

    private ResolutionSelector selector(Size size, int rule) {
        return new ResolutionSelector.Builder()
            .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY)
            .setResolutionStrategy(new ResolutionStrategy(size, rule))
            .build();
    }

    private void bind() {
        provider.unbindAll();
        Preview preview = new Preview.Builder()
            .setResolutionSelector(selector(new Size(1440, 1080), ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER))
            .build();
        preview.setSurfaceProvider(previewView.getSurfaceProvider());

        // Foto: 4:3 até 12 MP (sensores de 50 MP só deixariam tudo lento).
        imageCapture = new ImageCapture.Builder()
            .setResolutionSelector(selector(new Size(4032, 3024), ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER))
            .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
            .setFlashMode(ImageCapture.FLASH_MODE_OFF)
            .setJpegQuality(93)
            .build();

        // Quadros pequenos para o contorno verde da página.
        analysis = new ImageAnalysis.Builder()
            .setResolutionSelector(selector(new Size(640, 480), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER))
            .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
            .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
            .build();
        analysis.setAnalyzer(analyzer, this::analyze);

        CameraSelector back = CameraSelector.DEFAULT_BACK_CAMERA;
        try {
            camera = provider.bindToLifecycle(getActivity(), back, preview, imageCapture, analysis);
        } catch (Exception e) {
            // Celulares mais simples não aguentam três fluxos: fica sem contorno ao vivo.
            analysis.clearAnalyzer();
            analysis = null;
            provider.unbindAll();
            camera = provider.bindToLifecycle(getActivity(), back, preview, imageCapture);
        }
        if (torch) camera.getCameraControl().enableTorch(true);
    }

    @PluginMethod
    public void layout(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            applyLayout(call);
            call.resolve();
        });
    }

    /* ------------------------------------------------- quadro para análise */

    @PluginMethod
    public void frame(PluginCall call) {
        if (analysis == null) {
            call.reject("sem análise");
            return;
        }
        PluginCall old = frameCall;
        frameCall = call;
        if (old != null) old.reject("substituído");
    }

    private void analyze(@NonNull ImageProxy image) {
        PluginCall c = frameCall;
        if (c == null) {
            image.close();
            return;
        }
        frameCall = null;
        try {
            Bitmap bmp = image.toBitmap();
            int rot = image.getImageInfo().getRotationDegrees();
            int maxSide = c.getInt("maxSide", 480);
            float k = Math.min(1f, maxSide / (float) Math.max(bmp.getWidth(), bmp.getHeight()));
            Matrix m = new Matrix();
            m.postScale(k, k);
            m.postRotate(rot);
            Bitmap out = Bitmap.createBitmap(bmp, 0, 0, bmp.getWidth(), bmp.getHeight(), m, true);
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            out.compress(Bitmap.CompressFormat.JPEG, 85, bos);
            JSObject r = new JSObject();
            r.put("data", Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP));
            r.put("width", out.getWidth());
            r.put("height", out.getHeight());
            c.resolve(r);
            if (out != bmp) out.recycle();
            bmp.recycle();
        } catch (Exception e) {
            c.reject("quadro: " + e.getMessage());
        } finally {
            image.close();
        }
    }

    /* ------------------------------------------------------------- foto */

    @PluginMethod
    public void capture(PluginCall call) {
        ImageCapture ic = imageCapture;
        if (ic == null) {
            call.reject("A câmera ainda não está pronta");
            return;
        }
        String prefix = call.getString("name", "foto").replaceAll("[^A-Za-z0-9_-]", "");
        File f = new File(shotsDir(), prefix + "_" + System.currentTimeMillis() + ".jpg");
        ImageCapture.OutputFileOptions opts = new ImageCapture.OutputFileOptions.Builder(f).build();
        ic.takePicture(opts, saver, new ImageCapture.OnImageSavedCallback() {
            @Override
            public void onImageSaved(@NonNull ImageCapture.OutputFileResults res) {
                try {
                    call.resolve(describe(f, true));
                } catch (Exception e) {
                    // A foto está salva mesmo sem miniatura.
                    JSObject r = new JSObject();
                    r.put("path", f.getAbsolutePath());
                    call.resolve(r);
                }
            }

            @Override
            public void onError(@NonNull ImageCaptureException e) {
                f.delete();
                call.reject("Falha ao fotografar: " + e.getMessage());
            }
        });
    }

    // Miniatura já em pé + brilho médio (para descartar foto preta).
    private JSObject describe(File f, boolean withThumb) throws Exception {
        JSObject r = new JSObject();
        r.put("path", f.getAbsolutePath());
        r.put("size", f.length());
        if (!withThumb) return r;
        BitmapFactory.Options b = new BitmapFactory.Options();
        b.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(f.getAbsolutePath(), b);
        int sample = 1;
        while (Math.max(b.outWidth, b.outHeight) / (sample * 2) >= 480) sample *= 2;
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inSampleSize = sample;
        Bitmap bmp = BitmapFactory.decodeFile(f.getAbsolutePath(), o);
        if (bmp == null) return r;
        int deg = new ExifInterface(f.getAbsolutePath()).getRotationDegrees();
        if (deg != 0) {
            Matrix m = new Matrix();
            m.postRotate(deg);
            Bitmap rb = Bitmap.createBitmap(bmp, 0, 0, bmp.getWidth(), bmp.getHeight(), m, true);
            if (rb != bmp) bmp.recycle();
            bmp = rb;
        }
        boolean swap = deg % 180 != 0;
        r.put("width", swap ? b.outHeight : b.outWidth);
        r.put("height", swap ? b.outWidth : b.outHeight);
        int w = bmp.getWidth(), h = bmp.getHeight();
        int[] px = new int[w * h];
        bmp.getPixels(px, 0, w, 0, 0, w, h);
        long sum = 0;
        int n = 0;
        for (int i = 0; i < px.length; i += 7) {
            int p = px[i];
            sum += (((p >> 16) & 255) * 77 + ((p >> 8) & 255) * 150 + (p & 255) * 29) >> 8;
            n++;
        }
        r.put("mean", n > 0 ? sum / (double) n : 0);
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        bmp.compress(Bitmap.CompressFormat.JPEG, 80, bos);
        r.put("thumb", Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP));
        bmp.recycle();
        return r;
    }

    // Fotos que ficaram no disco sem entrar no app (app fechou no meio).
    @PluginMethod
    public void pending(PluginCall call) {
        String prefix = call.getString("name", "");
        JSArray arr = new JSArray();
        File[] fs = shotsDir().listFiles();
        if (fs != null) {
            java.util.Arrays.sort(fs, (a, b) -> Long.compare(a.lastModified(), b.lastModified()));
            for (File f : fs) {
                if (f.getName().startsWith(prefix + "_") && f.length() > 0) arr.put(f.getAbsolutePath());
            }
        }
        JSObject r = new JSObject();
        r.put("files", arr);
        call.resolve(r);
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String p = call.getString("path", "");
        File f = new File(p);
        boolean ok = false;
        try {
            if (f.getCanonicalPath().startsWith(shotsDir().getCanonicalPath() + File.separator)) ok = f.delete();
        } catch (Exception e) { /* ignora */ }
        JSObject r = new JSObject();
        r.put("removed", ok);
        call.resolve(r);
    }

    /* ------------------------------------------------- foco e lanterna */

    @PluginMethod
    public void focus(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (camera == null || previewView == null) {
                call.resolve();
                return;
            }
            float x = call.getFloat("x", 0.5f) * previewView.getWidth();
            float y = call.getFloat("y", 0.5f) * previewView.getHeight();
            MeteringPoint p = previewView.getMeteringPointFactory().createPoint(x, y);
            FocusMeteringAction a = new FocusMeteringAction.Builder(p, FocusMeteringAction.FLAG_AF | FocusMeteringAction.FLAG_AE)
                .setAutoCancelDuration(5, TimeUnit.SECONDS)
                .build();
            camera.getCameraControl().startFocusAndMetering(a);
            call.resolve();
        });
    }

    @PluginMethod
    public void torch(PluginCall call) {
        torch = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (camera != null) camera.getCameraControl().enableTorch(torch);
            call.resolve();
        });
    }

    /* ------------------------------------------------------------- fim */

    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            teardown();
            call.resolve();
        });
    }

    private void teardown() {
        try {
            if (provider != null) provider.unbindAll();
        } catch (Exception e) { /* ignora */ }
        if (analysis != null) analysis.clearAnalyzer();
        analysis = null;
        imageCapture = null;
        camera = null;
        PluginCall c = frameCall;
        frameCall = null;
        if (c != null) c.reject("parado");
        if (container != null) {
            ViewGroup parent = (ViewGroup) container.getParent();
            if (parent != null) parent.removeView(container);
            container = null;
            previewView = null;
        }
        WebView wv = getBridge().getWebView();
        if (wv != null) wv.setBackgroundColor(Color.WHITE);
    }

    @Override
    protected void handleOnDestroy() {
        teardown();
    }
}
