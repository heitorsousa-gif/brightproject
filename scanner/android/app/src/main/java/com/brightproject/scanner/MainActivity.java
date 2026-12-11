package com.brightproject.scanner;

import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ScanCameraPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Mantém a tela ligada enquanto o app estiver aberto: o celular não
        // bloqueia no meio da digitalização.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
}
