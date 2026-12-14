/* Processamento de imagem fora da tela principal.
 * Detecta a página (OpenCV), corrige perspectiva, remove sombras e realça o texto.
 * Mensagens:
 *   {type:'process', id, raw:Blob, ref:Blob|null, opts}  -> {id, ok, parts:[{blob,w,h}], thumb, master, cropped}
 *   {type:'detect', id, bitmap:ImageBitmap}               -> {id, quad:[[x,y]x4] normalizado | null}
 */
'use strict';

let cvState = 'loading';
const cvReady = (async () => {
  try {
    importScripts('vendor/opencv.js');
    let m = self.cv;
    if (m instanceof Promise) {
      // Builds novos devolvem uma Promise do módulo (embrulhado para não
      // cair na adoção recursiva de "thenables").
      m = (await m.then((mod) => ({ mod }))).mod;
    }
    // Builds antigos (como o 4.12 oficial) ficam prontos de forma assíncrona.
    await new Promise((resolve, reject) => {
      const t0 = Date.now();
      const check = () => {
        if (m && m.Mat) resolve();
        else if (Date.now() - t0 > 60000) reject(new Error('tempo esgotado'));
        else setTimeout(check, 30);
      };
      check();
    });
    self.cv = m;
    cvState = 'ready';
    return true;
  } catch (e) {
    console.error('OpenCV não carregou', e);
    cvState = 'failed';
    return false;
  }
})();

// Rede que marca a região da página (ver pagenet.js). Sem ela o detector
// segue só com bordas e regras.
let netState = 'loading';
const netReady = (async () => {
  try {
    importScripts('pagenet.js');
    await PageNet.load('pagenet.bin');
    netState = 'ready';
  } catch (e) {
    console.warn('rede da página não carregou', e);
    netState = 'failed';
  }
  try {
    importScripts('orinet.js');
    await OriNet.load('orinet.bin');
  } catch (e) {
    console.warn('rede de orientação não carregou', e);
  }
})();

self.onmessage = async (ev) => {
  const msg = ev.data;
  try {
    await netReady;
    if (msg.type === 'ping') {
      const ok = await cvReady;
      self.postMessage({ id: msg.id, ok: true, cv: ok });
    } else if (msg.type === 'process') {
      await cvReady;
      const res = await processPage(msg);
      const transfer = [];
      self.postMessage({ id: msg.id, ok: true, ...res }, transfer);
    } else if (msg.type === 'detect') {
      self.__dbg = !!msg.debug; self.__ty = msg.ty;
      // Contorno automático de uma foto guardada (tela "Ajustar corte").
      await cvReady;
      let quad = null;
      if (cvState === 'ready') {
        const bmp = await createImageBitmap(msg.raw);
        const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
        const c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(bmp, 0, 0, c.width, c.height);
        bmp.close();
        const src = cv.matFromImageData(g.getImageData(0, 0, c.width, c.height));
        let q = detectQuad(src, { center: true });
        if (q) q = refineQuad(src, q);
        src.delete();
        if (q) quad = q.map(([x, y]) => [x / c.width, y / c.height]);
      }
      self.postMessage({ id: msg.id, ok: true, quad });
    } else if (msg.type === 'analyze') {
      // Quadro pequeno da pré-visualização: assinatura de movimento (64x48)
      // e, se pedido e o OpenCV já carregou, o contorno da página.
      const bm = msg.bitmap;
      const sc = new OffscreenCanvas(64, 48);
      const sg = sc.getContext('2d', { willReadFrequently: true });
      sg.drawImage(bm, 0, 0, 64, 48);
      const d = sg.getImageData(0, 0, 64, 48).data;
      const sig = new Uint8Array(64 * 48);
      for (let i = 0, j = 0; i < sig.length; i++, j += 4) sig[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
      let quad = null;
      if (msg.quad && cvState === 'ready') {
        const c = new OffscreenCanvas(bm.width, bm.height);
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(bm, 0, 0);
        const src = cv.matFromImageData(g.getImageData(0, 0, c.width, c.height));
        const q = detectQuad(src, { center: true });
        src.delete();
        if (q) quad = q.map(([x, y]) => [x / c.width, y / c.height]);
      }
      bm.close();
      self.postMessage({ id: msg.id, ok: true, quad, sig }, [sig.buffer]);
    }
  } catch (e) {
    console.error(e);
    self.postMessage({ id: msg.id, ok: false, error: String(e && e.message || e) });
  }
};

/* ---------------------------------------------------------------- pipeline */

async function processPage({ raw, ref, opts }) {
  const bmp = await createImageBitmap(raw);
  let autoRot = 0;
  if (ref && opts.autoRotate) {
    try { autoRot = await bestRotation(bmp, ref); } catch (e) { autoRot = 0; }
  }

  // 1. Imagem "mestre": em pé e limitada a opts.masterMax no lado maior.
  const swap = autoRot % 180 !== 0;
  const ow = swap ? bmp.height : bmp.width;
  const oh = swap ? bmp.width : bmp.height;
  const s = Math.min(1, opts.masterMax / Math.max(ow, oh));
  const mw = Math.round(ow * s), mh = Math.round(oh * s);
  const mc = new OffscreenCanvas(mw, mh);
  const mg = mc.getContext('2d', { willReadFrequently: true });
  mg.imageSmoothingEnabled = true;
  mg.imageSmoothingQuality = 'high';
  mg.translate(mw / 2, mh / 2);
  mg.rotate(autoRot * Math.PI / 180);
  const dw = swap ? mh : mw, dh = swap ? mw : mh;
  mg.drawImage(bmp, -dw / 2, -dh / 2, dw, dh);
  bmp.close();

  let master = null;
  if (autoRot !== 0 || s < 1 || raw.size > 2500000) {
    master = await mc.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
  }

  const hasCV = cvState === 'ready';
  let parts = [];
  let cropped = false;
  let turned = 0;

  if (hasCV) {
    const src = cv.matFromImageData(mg.getImageData(0, 0, mw, mh));
    mc.width = mc.height = 1; // libera memória do canvas

    // 2. Corte e endireitamento. O contorno vem, nesta ordem, de:
    //    ajuste manual > contorno que estava na tela na hora da foto
    //    (refinado na foto grande) > detecção automática (fotos antigas).
    //    quad === null: a pessoa fotografou sem contorno, vai a foto inteira.
    const split = !!opts.split;
    let page = null;
    if (opts.crop) {
      let quad = null;
      if (Array.isArray(opts.quad)) {
        const pq = opts.quad.map(([x, y]) => [x * src.cols, y * src.rows]);
        if (opts.quadManual) quad = pq;
        else quad = refineQuad(src, detectQuad(src, { prior: pq }) || pq);
      } else if (opts.quad === undefined) {
        quad = detectQuad(src, { center: true });
        if (quad) quad = refineQuad(src, quad);
      }
      if (quad) {
        page = warpQuad(src, quad, opts.maxSide, split);
        cropped = true;
      }
    }
    if (!page) page = resizeCap(src, opts.maxSide, split);

    // 3. Rotação manual (sessão + página), depois do corte.
    const rot = ((opts.rotate || 0) % 360 + 360) % 360;
    if (rot) {
      const r = new cv.Mat();
      const code = rot === 90 ? cv.ROTATE_90_CLOCKWISE : rot === 180 ? cv.ROTATE_180 : cv.ROTATE_90_COUNTERCLOCKWISE;
      cv.rotate(page, r, code);
      page.delete();
      page = r;
    }

    // 3b. Página dupla com o livro deitado ou de cabeça para baixo na foto:
    //     a rede de orientação olha pedaços do texto e diz o giro que falta.
    //     Livro deitado: gira a foto inteira e refaz o contorno, porque o
    //     detector acha melhor as bordas do livro em pé.
    if (split && !opts.noAutoTurn) {
      const fix = textTurn(page);
      const total = (rot + fix) % 360;
      if (fix || total % 180) {
        turned = fix;
        let redone = null;
        if (total % 180 && cropped && opts.crop && !opts.quadManual) {
          const rs = rotMat(src, total);
          let quad = null;
          if (Array.isArray(opts.quad)) {
            const pq = orderQuad(rotPts(opts.quad.map(([x, y]) => [x * src.cols, y * src.rows]), total, src.cols, src.rows));
            quad = refineQuad(rs, detectQuad(rs, { prior: pq }) || pq);
          } else {
            quad = detectQuad(rs, { center: true });
            if (quad) quad = refineQuad(rs, quad);
          }
          if (quad) redone = warpQuad(rs, quad, opts.maxSide, split);
          rs.delete();
        }
        if (redone) {
          page.delete();
          page = redone;
        } else if (fix) {
          const r = rotMat(page, fix);
          page.delete();
          page = r;
        }
      }
    }
    src.delete();

    // 4. Página dupla: divide na dobra do livro.
    const halves = [];
    if (split) {
      const x = findGutter(page);
      for (const rect of [new cv.Rect(0, 0, x, page.rows), new cv.Rect(x, 0, page.cols - x, page.rows)]) {
        const view = page.roi(rect);
        const copy = new cv.Mat();
        view.copyTo(copy); // cópia contínua na memória
        view.delete();
        halves.push(copy);
      }
      page.delete();
    } else {
      halves.push(page);
    }

    // 5. Filtro e compressão.
    for (const h of halves) {
      const blob = await finishPart(h, opts);
      parts.push({ blob, w: h.cols, h: h.rows });
      h.delete();
    }
  } else {
    // Sem OpenCV: apenas redimensiona e comprime (foto sem corte).
    const rot = ((opts.rotate || 0) % 360 + 360) % 360;
    const c2 = rotateCanvas(mc, rot);
    const k = Math.min(1, opts.maxSide / Math.max(c2.width, c2.height));
    const out = new OffscreenCanvas(Math.round(c2.width * k), Math.round(c2.height * k));
    const og = out.getContext('2d', { willReadFrequently: true });
    og.imageSmoothingQuality = 'high';
    og.drawImage(c2, 0, 0, out.width, out.height);
    const id = og.getImageData(0, 0, out.width, out.height);
    applyFilter(id, opts.filter);
    og.putImageData(id, 0, 0);
    parts.push({ blob: await out.convertToBlob({ type: 'image/jpeg', quality: opts.quality }), w: out.width, h: out.height });
  }

  const thumb = await makeThumb(parts.map((p) => p.blob));
  return { parts, thumb, master, cropped, autoRot, turned };
}

function rotateCanvas(c, rot) {
  if (!rot) return c;
  const swap = rot % 180 !== 0;
  const o = new OffscreenCanvas(swap ? c.height : c.width, swap ? c.width : c.height);
  const g = o.getContext('2d');
  g.translate(o.width / 2, o.height / 2);
  g.rotate(rot * Math.PI / 180);
  g.drawImage(c, -c.width / 2, -c.height / 2);
  return o;
}

async function finishPart(mat, opts) {
  const W = mat.cols, H = mat.rows;
  const id = new ImageData(new Uint8ClampedArray(mat.data), W, H);
  applyFilter(id, opts.filter);
  let outData = id;
  if (opts.filter !== 'original' && opts.filter !== 'bw') {
    // Nitidez leve (máscara de desfoque) para letras mais definidas.
    const m = cv.matFromImageData(id);
    const blur = new cv.Mat();
    cv.GaussianBlur(m, blur, new cv.Size(0, 0), 1.1);
    const sharp = new cv.Mat();
    cv.addWeighted(m, 1.6, blur, -0.6, 0, sharp);
    outData = new ImageData(new Uint8ClampedArray(sharp.data), W, H);
    m.delete(); blur.delete(); sharp.delete();
  }
  const c = new OffscreenCanvas(W, H);
  c.getContext('2d').putImageData(outData, 0, 0);
  return c.convertToBlob({ type: 'image/jpeg', quality: opts.quality });
}

async function makeThumb(blobs) {
  const bms = await Promise.all(blobs.map((b) => createImageBitmap(b)));
  const totalW = bms.reduce((a, b) => a + b.width, 0);
  const maxH = Math.max(...bms.map((b) => b.height));
  const k = 360 / Math.max(totalW, maxH);
  const c = new OffscreenCanvas(Math.max(1, Math.round(totalW * k)), Math.max(1, Math.round(maxH * k)));
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high';
  let x = 0;
  for (const b of bms) {
    g.drawImage(b, x, 0, b.width * k, b.height * k);
    x += b.width * k;
    b.close();
  }
  return c.convertToBlob({ type: 'image/jpeg', quality: 0.75 });
}

/* ------------------------------------------------- orientação automática */
// A foto em alta resolução às vezes vem deitada (orientação do sensor).
// Compara com o quadro da pré-visualização (que está como o usuário viu)
// e escolhe a rotação que melhor coincide.
async function bestRotation(bmp, refBlob) {
  const ref = await createImageBitmap(refBlob);
  const refPortrait = ref.height >= ref.width;
  const tw = ref.width >= ref.height ? 48 : Math.round(48 * ref.width / ref.height);
  const th = ref.height >= ref.width ? 48 : Math.round(48 * ref.height / ref.width);
  const refG = grayOf(ref, tw, th, 0, null);
  ref.close();
  let best = 0, bestScore = -Infinity;
  for (const r of [0, 90, 180, 270]) {
    const swap = r % 180 !== 0;
    const portrait = (swap ? bmp.width : bmp.height) >= (swap ? bmp.height : bmp.width);
    if (portrait !== refPortrait && Math.abs(bmp.width - bmp.height) > 0.05 * bmp.width) continue;
    const g = grayOf(bmp, tw, th, r, ref.width / ref.height);
    const sc = ncc(refG, g);
    if (sc > bestScore) { bestScore = sc; best = r; }
  }
  return best;
}

function grayOf(bmp, tw, th, rot, cropAspect) {
  const c = new OffscreenCanvas(tw, th);
  const g = c.getContext('2d', { willReadFrequently: true });
  const swap = rot % 180 !== 0;
  // Dimensões da imagem já girada
  const rw = swap ? bmp.height : bmp.width, rh = swap ? bmp.width : bmp.height;
  // Recorte central para casar o campo de visão do vídeo (16:9) com a foto (4:3)
  let cw = rw, ch = rh;
  if (cropAspect) {
    if (rw / rh > cropAspect) cw = rh * cropAspect; else ch = rw / cropAspect;
  }
  const k = tw / cw;
  g.translate(tw / 2, th / 2);
  g.rotate(rot * Math.PI / 180);
  g.scale(k, k * (th / ch) / (tw / cw));
  g.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
  const d = g.getImageData(0, 0, tw, th).data;
  const out = new Float32Array(tw * th);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
  return out;
}

function ncc(a, b) {
  const n = a.length;
  let ma = 0, mb = 0;
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
  ma /= n; mb /= n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] - ma, y = b[i] - mb;
    sab += x * y; saa += x * x; sbb += y * y;
  }
  return sab / Math.sqrt(saa * sbb + 1e-9);
}

/* ------------------------------------------------------- detecção da página */

// Procura a página. Sem "prior": a página precisa conter o centro da foto
// (é para onde a pessoa aponta). Com "prior" (o contorno que estava na tela
// na hora da foto): escolhe o candidato mais parecido com ele, ou nenhum.
function detectQuad(rgba, { prior = null, center = true } = {}) {
  sideMemo = new Map();
  self.__t0 = performance.now();
  const longS = Math.max(rgba.cols, rgba.rows);
  const k = Math.min(1, 720 / longS);
  const small = new cv.Mat();
  cv.resize(rgba, small, new cv.Size(Math.round(rgba.cols * k), Math.round(rgba.rows * k)), 0, 0, cv.INTER_AREA);
  const gray = new cv.Mat();
  cv.cvtColor(small, gray, cv.COLOR_RGBA2GRAY);
  // Saturação ajuda a separar papel branco de mesa colorida
  const hsv = new cv.Mat();
  const rgb = new cv.Mat();
  cv.cvtColor(small, rgb, cv.COLOR_RGBA2RGB);
  cv.cvtColor(rgb, hsv, cv.COLOR_RGB2HSV);
  const ch = new cv.MatVector();
  cv.split(hsv, ch);
  const sat = ch.get(1);
  // Cor (Lab a*, b*) ampliada: folha verde-clara ou branca contra parede
  // creme tem quase o mesmo brilho, mas a cor muda bem na borda.
  const lab = new cv.Mat();
  cv.cvtColor(rgb, lab, cv.COLOR_RGB2Lab);
  const lch = new cv.MatVector();
  cv.split(lab, lch);
  const colA = new cv.Mat(), colB = new cv.Mat();
  lch.get(1).convertTo(colA, cv.CV_8U, 5, -512);
  lch.get(2).convertTo(colB, cv.CV_8U, 5, -512);
  cv.GaussianBlur(colA, colA, new cv.Size(5, 5), 0);
  cv.GaussianBlur(colB, colB, new cv.Size(5, 5), 0);
  lab.delete(); lch.delete();
  rgb.delete(); hsv.delete();

  const W = gray.cols, H = gray.rows;
  const area = W * H;
  const cands = [];

  const blur = new cv.Mat();
  cv.GaussianBlur(gray, blur, new cv.Size(5, 5), 0);
  const chans = [blur.data, colA.data, colB.data];

  if (self.__dbg) console.log('T', 'A', (performance.now() - self.__t0).toFixed(0));
  // Estratégia A: bordas (Canny) em dois níveis de sensibilidade.
  for (const [lo, hi] of [[12, 36], [30, 90], [60, 180]]) {
    const edges = new cv.Mat();
    cv.Canny(blur, edges, lo, hi);
    const kern = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3));
    cv.dilate(edges, edges, kern, new cv.Point(-1, -1), 1);
    kern.delete();
    collectQuads(edges, cv.RETR_LIST, area, cands);
    edges.delete();
  }

  if (self.__dbg) console.log('T', 'C', (performance.now() - self.__t0).toFixed(0));
  // Estratégia C: retas. Acha as linhas retas mais fortes (bordas da folha,
  // beiradas da foto) e monta contornos com pares delas. Funciona quando a
  // página sai da foto ou quando a borda dela continua numa linha da mesa.
  {
    // Em meia resolução e com filtro de mediana o texto some e ficam só
    // as bordas grandes (folha, mesa, parede).
    const half = new cv.Mat();
    const edges = new cv.Mat();
    const segs = [];
    for (const c of [gray, colA, colB]) {
      cv.resize(c, half, new cv.Size(Math.round(W / 2), Math.round(H / 2)), 0, 0, cv.INTER_AREA);
      cv.medianBlur(half, half, 7);
      cv.Canny(half, edges, 5, 15);
      segs.push(...houghSegs(edges, 2));
    }
    // e na resolução normal, para bordas finas (a sombra da folha na parede)
    for (const [c, lo] of [[blur, 30], [colA, 12], [colB, 12]]) {
      cv.Canny(c, edges, lo, lo * 3);
      segs.push(...houghSegs(edges, 1));
    }
    lineQuads(segs, W, H, cands, chans);
    edges.delete(); half.delete();
  }

  if (self.__dbg) console.log('T', 'B', (performance.now() - self.__t0).toFixed(0));
  // Estratégia B: região clara contra o fundo (Otsu), com e sem peso da
  // saturação (papel branco em mesa colorida / página colorida em fundo escuro).
  for (const ws of [0.6, 0]) {
    const paper = new cv.Mat();
    if (ws) cv.addWeighted(blur, 1.0, sat, -ws, 0, paper); else blur.copyTo(paper);
    const thr = new cv.Mat();
    cv.threshold(paper, thr, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
    const kc = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(11, 11));
    cv.morphologyEx(thr, thr, cv.MORPH_CLOSE, kc);
    cv.morphologyEx(thr, thr, cv.MORPH_OPEN, kc);
    kc.delete();
    collectQuads(thr, cv.RETR_EXTERNAL, area, cands);
    paper.delete(); thr.delete();
  }

  // Rede neural: probabilidade de cada ponto ser a página. Dá mais um
  // candidato (o contorno da própria máscara) e, principalmente, a nota de
  // concordância de cada candidato com a região que ela marcou.
  let netPts = null;
  if (netState === 'ready' && self.__useNet !== false) {
    const [NW, NH] = PageNet.size();
    const f = Math.min(NW / W, NH / H);
    const nw = Math.max(1, Math.round(W * f)), nh = Math.max(1, Math.round(H * f));
    const ox = Math.floor((NW - nw) / 2), oy = Math.floor((NH - nh) / 2);
    const tiny = new cv.Mat();
    cv.resize(small, tiny, new cv.Size(nw, nh), 0, 0, cv.INTER_AREA);
    const inp = new Uint8ClampedArray(NW * NH * 4).fill(128);
    for (let y = 0; y < nh; y++) inp.set(tiny.data.subarray(y * nw * 4, (y + 1) * nw * 4), ((y + oy) * NW + ox) * 4);
    tiny.delete();
    const prob = PageNet.run(inp);
    // pontos (em coordenadas da imagem de trabalho) com a probabilidade
    netPts = { x: [], y: [], p: [], sum: 0 };
    for (let y = oy; y < oy + nh; y++) {
      for (let x = ox; x < ox + nw; x++) {
        const pv = prob[y * NW + x];
        netPts.x.push((x + 0.5 - ox) / f); netPts.y.push((y + 0.5 - oy) / f); netPts.p.push(pv);
        netPts.sum += pv;
      }
    }
    // contorno da máscara como candidato
    const m = new cv.Mat(nh, nw, cv.CV_8UC1);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) m.data[y * nw + x] = prob[(y + oy) * NW + x + ox] > 0.5 ? 255 : 0;
    const big = new cv.Mat();
    cv.resize(m, big, new cv.Size(W, H), 0, 0, cv.INTER_LINEAR);
    cv.threshold(big, big, 127, 255, cv.THRESH_BINARY);
    collectQuads(big, cv.RETR_EXTERNAL, area, cands);
    m.delete(); big.delete();
  }
  const netIoU = (q) => {
    let inP = 0, inN = 0;
    const { x, y, p } = netPts;
    for (let i = 0; i < p.length; i++) if (insideQuad(q, x[i], y[i])) { inP += p[i]; inN++; }
    return inP / (netPts.sum + inN - inP + 1e-6);
  };

  // Pontua cada candidato: área, interior com cara de papel, contraste com
  // a faixa de fora e, principalmente, se cada um dos 4 lados está em cima
  // de uma borda de verdade (degrau de brilho constante ao longo do lado).
  const g = blur.data;
  const pr = prior ? prior.map(([x, y]) => [x * k, y * k]) : null;
  const diag = Math.hypot(W, H);
  if (self.__dbg) console.log('T', 'P1', (performance.now() - self.__t0).toFixed(0));
  // 1ª passada (rápida): lados em cima de bordas reais, centro, prior.
  const pre = [];
  for (const cd of dedupe(cands)) {
    if (!pr && center && !insideQuad(cd.pts, W / 2, H / 2)) continue;
    let near = 0;
    if (pr) {
      near = cd.pts.reduce((a, p, i) => a + dist(p, pr[i]), 0) / 4 / diag;
      if (near > 0.035) continue;
    }
    // Lados na beirada da foto não têm borda para conferir: valem os outros,
    // que precisam estar todos em cima de bordas reais.
    const all = sideScores(cd.pts, chans, W, H);
    if (self.__dbg && Math.abs(cd.pts[0][1] - (self.__ty || 259)) < 8) console.log('c259', JSON.stringify(cd.pts.map((p) => p.map(Math.round))), all.map((v) => v.toFixed(2)).join(','));
    const sides = all.filter((v, i) => !onBorder(cd.pts[i], cd.pts[(i + 1) % 4], W, H));
    const nb = 4 - sides.length;
    if (nb > 2) continue;
    const minSide = Math.min(...sides);
    const meanSide = sides.reduce((a, v) => a + v, 0) / sides.length;
    if (netPts) {
      // Com a rede: a região tem que bater com a que ela marcou; as bordas
      // decidem o encaixe fino entre contornos parecidos.
      if (minSide < 0.1) continue;
      const iou = netIoU(cd.pts);
      if (iou < 0.5) continue;
      let sc = (0.35 + meanSide) * (0.6 + minSide) * (nb ? 0.85 ** nb : 1) * tiltFactor(cd.pts) * iou ** 6;
      if (pr) sc /= (0.01 + near);
      pre.push({ cd, sc, nb, minSide, iou });
      continue;
    }
    if (minSide < (nb ? 0.3 : 0.22)) continue;
    let sc = Math.sqrt(cd.area / area) * (0.35 + meanSide) * (0.6 + minSide) * (nb ? 0.8 ** nb : 1) * tiltFactor(cd.pts);
    if (pr) sc /= (0.01 + near);
    pre.push({ cd, sc, nb, minSide });
  }
  if (self.__dbg) console.log('T', 'P2', (performance.now() - self.__t0).toFixed(0));
  // 2ª passada: aparência (papel, contraste com a faixa de fora) nos melhores.
  pre.sort((x, y) => y.sc - x.sc);
  if (self.__dbg) console.log('npre', pre.length);
  if (netPts) {
    if (self.__dbg) for (const it of pre.slice(0, 8)) console.log('net', it.sc.toFixed(3), it.iou.toFixed(3), it.minSide.toFixed(2), JSON.stringify(it.cd.pts.map((p) => p.map(Math.round))));
    let bestN = pre[0] ? pre[0].cd : null;
    // Vinco do livro perto de um lado vertical: tira estreita da página
    // vizinha (ou do bloco de folhas) fica de fora.
    if (bestN) {
      let pick = null;
      for (const { cd: it } of pre.slice(0, 60)) {
        if (it.area > bestN.area * 0.97 || it.area < bestN.area * 0.72) continue;
        let same = 0, mi = -1;
        for (let i = 0; i < 4; i++) {
          const a = bestN.pts[i], b = bestN.pts[(i + 1) % 4];
          if (distToLine(it.pts[i], a, b) < 0.012 * diag && distToLine(it.pts[(i + 1) % 4], a, b) < 0.012 * diag) same++;
          else mi = i;
        }
        if (same !== 3 || (mi !== 1 && mi !== 3)) continue;
        if (fracInside(it.pts, grow(bestN.pts, 0.01 * diag)) < 0.97) continue;
        if (gutterScore(it.pts[mi], it.pts[(mi + 1) % 4], blur.data, W, H) < 0.7) continue;
        if (!pick || it.area > pick.area) pick = it;
      }
      if (pick) bestN = pick;
    }
    blur.delete(); gray.delete(); sat.delete(); ch.delete(); colA.delete(); colB.delete(); small.delete();
    if (!bestN) return null;
    return bestN.pts.map(([x, y]) => [x / k, y / k]);
  }
  // aparência em meia resolução (as máscaras custam caro)
  const blurH = new cv.Mat(), satH = new cv.Mat();
  cv.resize(blur, blurH, new cv.Size(Math.round(W / 2), Math.round(H / 2)), 0, 0, cv.INTER_AREA);
  cv.resize(sat, satH, new cv.Size(Math.round(W / 2), Math.round(H / 2)), 0, 0, cv.INTER_AREA);
  let best = null;
  const top = [];
  for (const { cd, sc: s0, nb, minSide } of pre.slice(0, 40)) {
    const look = scoreQuad(cd.pts.map(([x, y]) => [x / 2, y / 2]), blurH, satH, area / 4);
    if (look <= 0) continue;
    const sc = s0 * look / Math.sqrt(polyArea(cd.pts) / area);
    const it = { ...cd, score: sc, nb, minSide };
    if (self.__dbg) console.log('fin', sc.toFixed(3), s0.toFixed(3), look.toFixed(3), nb, JSON.stringify(cd.pts.map((p) => p.map(Math.round))));
    top.push(it);
    if (!best || sc > best.score) best = it;
  }
  if (self.__dbg) console.log('T', 'R', (performance.now() - self.__t0).toFixed(0));
  // Capa com faixa colorida, quadro na página: a linha de dentro também é
  // forte. Se existe um contorno maior que engloba o escolhido, com todos
  // os lados em bordas reais (sem usar mais beiradas da foto), fica o maior.
  // Lado na beirada da foto só vale se não houver a borda de verdade logo
  // ali: folha clara contra parede clara tem pouco contraste, e o contorno
  // que vai até a beirada (pegando a parede) acaba parecendo melhor. Se
  // existe um contorno dentro do escolhido que troca a beirada por uma reta
  // real separando coisas diferentes (folha de um lado, parede ou mesa do
  // outro), fica ele. Uma linha impressa dentro da folha tem o mesmo papel
  // dos dois lados e não passa.
  if (best && best.nb) {
    const tol = 0.03 * diag;
    const big = grow(best.pts, tol);
    let pick = null;
    const pass = [];
    for (const it of top) {
      if (it.nb >= best.nb || it.minSide < 0.5 || it.area < 0.35 * best.area) continue;
      if (fracInside(it.pts, big) < 0.93) continue;
      let ok = true;
      for (let i = 0; i < 4 && ok; i++) {
        const j = (i + 1) % 4;
        if (!onBorder(best.pts[i], best.pts[j], W, H) || onBorder(it.pts[i], it.pts[j], W, H)) continue;
        const bd = bandDiff(it.pts, i, [blur, colA, colB], W, H);
        if (self.__dbg) console.log('band', i, bd.toFixed(1), JSON.stringify(it.pts.map((p) => p.map(Math.round))));
        if (bd < 6) ok = false;
      }
      if (ok) pass.push(it);
    }
    // entre os que passam, o maior dos bem pontuados (a borda da folha fica
    // por fora das linhas impressas)
    const topSc = Math.max(0, ...pass.map((it) => it.score));
    for (const it of pass) if (it.score >= 0.6 * topSc && (!pick || it.area > pick.area)) pick = it;
    if (pick) best = pick;
  }
  if (best) {
    let outer = best;
    for (const it of top) {
      if (it.area < outer.area * 1.08 || it.nb > best.nb + 1 || it.minSide < (it.nb > best.nb ? 0.9 : 0.55)) continue;
      if (it.score < best.score * 0.35) continue;
      const tol = 0.015 * diag;
      if (!best.pts.every(([x, y]) => insideQuad(grow(it.pts, tol), x, y))) continue;
      {
        // A parte nova dos lados vizinhos (do canto antigo ao novo) também
        // tem que ser borda de verdade: a folha continua até lá. Se é
        // teclado, mesa ou parede, o lado antigo era a borda da folha.
        const ic = [it.pts.reduce((a, v) => a + v[0], 0) / 4, it.pts.reduce((a, v) => a + v[1], 0) / 4];
        let ext = true;
        for (let i = 0; i < 4 && ext; i++) {
          const a = best.pts[i], c = it.pts[i];
          if (dist(a, c) < 0.03 * diag) continue;
          const j = (i + 3) % 4, k2 = (i + 1) % 4;
          // o canto i se moveu: ao longo de qual lado de it? o que passa
          // mais perto do canto antigo
          const s1 = [it.pts[j], c], s2 = [c, it.pts[k2]];
          const seg = distToLine(a, ...s1) < distToLine(a, ...s2) ? s1 : s2;
          const near = seg[0] === c ? seg[1] : seg[0];
          // projeção do canto antigo sobre esse lado
          const L = dist(near, c) || 1, ux = (c[0] - near[0]) / L, uy = (c[1] - near[1]) / L;
          const tt = (a[0] - near[0]) * ux + (a[1] - near[1]) * uy;
          const pa = [near[0] + ux * tt, near[1] + uy * tt];
          if (onBorder(pa, c, W, H)) continue;
          if (dist(pa, c) < 0.03 * diag) continue;
          const sc = segScore(pa, c, ic[0], ic[1], chans, W, H);
          if (self.__dbg) console.log('ext', i, sc.toFixed(2), JSON.stringify([pa, c].map((p) => p.map(Math.round))));
          if (sc < 0.6) ext = false;
        }
        if (!ext) continue;
        // Vinco do livro (faixa escura entre as páginas) não se atravessa:
        // do outro lado é a outra página.
        const bc = best.pts.reduce((a, v) => [a[0] + v[0] / 4, a[1] + v[1] / 4], [0, 0]);
        for (let i = 0; i < 4 && ext; i++) {
          const a = best.pts[i], b = best.pts[(i + 1) % 4];
          const moved = distToLine(it.pts[i], a, b) > tol || distToLine(it.pts[(i + 1) % 4], a, b) > tol;
          if (!moved) continue;
          const v = segScore1(a, b, bc[0], bc[1], blur.data, W, H, 1, true);
          if (self.__dbg) console.log('valley', i, v.toFixed(2));
          if (v >= 0.7) ext = false;
        }
        if (!ext) continue;
      }
      if (it.nb > best.nb) {
        // Empurrar um lado até a beirada da foto só se esse lado era fraco
        // (linha impressa ou quadro); vinco do livro e borda forte ficam.
        const bs = sideScores(best.pts, chans, W, H);
        let ok = true;
        for (let i = 0; i < 4 && ok; i++) {
          const a = best.pts[i], b = best.pts[(i + 1) % 4], c = it.pts[i], d = it.pts[(i + 1) % 4];
          const moved = distToLine(c, a, b) > tol || distToLine(d, a, b) > tol;
          if (moved && bs[i] >= 0.9) ok = false;
        }
        if (!ok) continue;
      }
      outer = it;
    }
    best = outer;
  }
  // Lado que tem o mesmo papel dos dois lados é linha impressa (cabeçalho,
  // rodapé, faixa da capa), não a borda da folha. Troca pelo contorno maior
  // que empurra esse lado para fora até uma borda de verdade (ou até a
  // beirada da foto, quando a folha sai dela).
  if (best) {
    const mats = [blur, colA, colB];
    const flat = (q) => [0, 1, 2, 3].map((i) => !onBorder(q[i], q[(i + 1) % 4], W, H) && bandDiff(q, i, mats, W, H) < 6);
    const tol = 0.012 * diag;
    for (let round = 0; round < 3; round++) {
      const fb = flat(best.pts);
      if (self.__dbg) console.log('flat', JSON.stringify(fb), [0, 1, 2, 3].map((i) => bandDiff(best.pts, i, mats, W, H).toFixed(1)).join(','), JSON.stringify(best.pts.map((p) => p.map(Math.round))));
      if (!fb.some(Boolean)) break;
      let pick = null;
      for (const it of top) {
        if (it.area < best.area * 1.05 || it.minSide < 0.5 || it.score < best.score * 0.3) continue;
        // os lados bons ficam onde estão; os "lisos" só podem ir para fora
        let ok = true;
        for (let i = 0; i < 4 && ok; i++) {
          const a = best.pts[i], b = best.pts[(i + 1) % 4], c = it.pts[i], d = it.pts[(i + 1) % 4];
          if (fb[i]) {
            ok = insideQuad(grow(it.pts, tol), a[0], a[1]) && insideQuad(grow(it.pts, tol), b[0], b[1]);
          } else {
            ok = distToLine(c, a, b) < tol && distToLine(d, a, b) < tol;
          }
        }
        if (!ok) continue;
        const fi = flat(it.pts);
        if (fi.some((v, i) => v && fb[i] !== undefined && !fb[i])) continue;
        if (fi.filter(Boolean).length >= fb.filter(Boolean).length) continue;
        if (!pick || it.score > pick.score) pick = it;
      }
      if (!pick) break;
      best = pick;
    }
  }
  // Pedaço da página vizinha: se dentro do contorno há um vinco forte
  // (faixa escura do meio do livro) perto de um lado, cortando uma tira
  // estreita, fica só a página de dentro do vinco.
  if (best) {
    let pick = null;
    for (const it of top) {
      if (it.area > best.area * 0.97 || it.area < best.area * 0.72 || it.minSide < 0.5) continue;
      let same = 0, mi = -1;
      for (let i = 0; i < 4; i++) {
        const a = best.pts[i], b = best.pts[(i + 1) % 4];
        if (distToLine(it.pts[i], a, b) < 0.012 * diag && distToLine(it.pts[(i + 1) % 4], a, b) < 0.012 * diag) same++;
        else mi = i;
      }
      // o vinco fica na vertical (foto em pé, lombada do lado)
      if (same !== 3 || (mi !== 1 && mi !== 3)) continue;
      if (fracInside(it.pts, grow(best.pts, 0.01 * diag)) < 0.97) continue;
      const ic = it.pts.reduce((a, v) => [a[0] + v[0] / 4, a[1] + v[1] / 4], [0, 0]);
      const v = gutterScore(it.pts[mi], it.pts[(mi + 1) % 4], blur.data, W, H);
      if (self.__dbg) console.log('gutter', mi, v.toFixed(2), JSON.stringify(it.pts.map((p) => p.map(Math.round))));
      if (v < 0.7) continue;
      if (!pick || it.area > pick.area) pick = it;
    }
    if (pick) best = pick;
  }
  blur.delete(); gray.delete(); sat.delete(); ch.delete(); colA.delete(); colB.delete(); blurH.delete(); satH.delete(); small.delete();
  if (!best) return null;
  return best.pts.map(([x, y]) => [x / k, y / k]);
}

function yAt0(l, W) { return Math.abs(l.dx) < 1e-6 ? l.y0 : l.y0 + (W / 2 - l.x0) * l.dy / l.dx; }
function houghSegs(edges, s) {
  const lines = new cv.Mat();
  const minLen = Math.round(0.12 * Math.min(edges.cols, edges.rows));
  cv.HoughLinesP(edges, lines, 1, Math.PI / 180, 30, minLen, 8);
  const segs = [];
  const d = lines.data32S;
  for (let i = 0; i < lines.rows; i++) {
    const x1 = d[i * 4] * s, y1 = d[i * 4 + 1] * s, x2 = d[i * 4 + 2] * s, y2 = d[i * 4 + 3] * s;
    segs.push({ x1, y1, x2, y2, len: Math.hypot(x2 - x1, y2 - y1) });
  }
  lines.delete();
  return segs;
}

function lineQuads(segs, W, H, out, chans) {
  // junta segmentos da mesma reta
  const groups = [];
  segs.sort((a, b) => b.len - a.len);
  for (const sg of segs) {
    let th = Math.atan2(sg.y2 - sg.y1, sg.x2 - sg.x1);
    if (th < 0) th += Math.PI;
    if (th >= Math.PI) th -= Math.PI;
    const gr = groups.find((g) => {
      const dth = Math.abs(g.th - th);
      return Math.min(dth, Math.PI - dth) < 0.05 &&
        Math.abs(g.nx * sg.x1 + g.ny * sg.y1 - g.rho) < 6 && Math.abs(g.nx * sg.x2 + g.ny * sg.y2 - g.rho) < 6;
    });
    if (gr) { gr.len += sg.len; continue; }
    const nx = -Math.sin(th), ny = Math.cos(th);
    groups.push({ th, nx, ny, rho: nx * sg.x1 + ny * sg.y1, len: sg.len, x0: sg.x1, y0: sg.y1, dx: Math.cos(th), dy: Math.sin(th) });
  }
  const hor = [], ver = [];
  for (const g of groups) {
    const fromH = Math.min(g.th, Math.PI - g.th);
    if (fromH < 0.7) hor.push(g); else if (Math.abs(g.th - Math.PI / 2) < 0.7) ver.push(g);
  }
  // Força de cada reta: quantos pontos ao longo dela têm um degrau de
  // brilho (ou de cor) sempre no mesmo sentido. Linha de texto tem degraus
  // fracos e trocando de sentido; borda de folha tem degrau forte e igual.
  // (só nas mais compridas de cada direção, para não pesar no celular)
  for (const arr of [hor, ver]) {
    arr.sort((a, b) => b.len - a.len);
    arr.forEach((l) => { l.sup = lineSupport(l, W, H, chans); });
  }
  const top = (arr) => arr.sort((a, b) => b.sup - a.sup).slice(0, 8);
  if (self.__dbg) { console.log('hor', JSON.stringify(top(hor).map((g) => [Math.round(yAt0(g, W)), Math.round(g.len), Math.round(g.sup), +g.th.toFixed(2)]))); console.log('ver', JSON.stringify(top(ver).map((g) => [Math.round(g.x0), Math.round(g.y0), Math.round(g.len), Math.round(g.sup), +g.th.toFixed(2)]))); }
  const border = (x0, y0, dx, dy) => ({ x0, y0, dx, dy, border: true });
  const H2 = [...top(hor), border(0, 0, 1, 0), border(0, H - 1, 1, 0)];
  const V2 = [...top(ver), border(0, 0, 0, 1), border(W - 1, 0, 0, 1)];
  // posição de cada reta no meio da foto, para ordenar
  const yAt = (l) => (Math.abs(l.dx) < 1e-6 ? l.y0 : l.y0 + (W / 2 - l.x0) * l.dy / l.dx);
  const xAt = (l) => (Math.abs(l.dy) < 1e-6 ? l.x0 : l.x0 + (H / 2 - l.y0) * l.dx / l.dy);
  const cross = (a, b) => {
    const den = a.dx * b.dy - a.dy * b.dx;
    if (Math.abs(den) < 1e-6) return null;
    const t = ((b.x0 - a.x0) * b.dy - (b.y0 - a.y0) * b.dx) / den;
    return [a.x0 + a.dx * t, a.y0 + a.dy * t];
  };
  const mx = W * 0.02, my = H * 0.02;
  const ok = (p) => p && p[0] > -mx && p[1] > -my && p[0] < W - 1 + mx && p[1] < H - 1 + my;
  const clamp = (p) => [Math.min(W - 1, Math.max(0, p[0])), Math.min(H - 1, Math.max(0, p[1]))];
  const area = W * H;
  for (let i = 0; i < H2.length; i++) {
    for (let j = 0; j < H2.length; j++) {
      const a = H2[i], b = H2[j];
      if (yAt(b) - yAt(a) < 0.2 * H) continue;
      for (let u = 0; u < V2.length; u++) {
        for (let v = 0; v < V2.length; v++) {
          const l = V2[u], r = V2[v];
          if (xAt(r) - xAt(l) < 0.2 * W) continue;
          if (a.border && b.border && l.border && r.border) continue;
          const c = [cross(a, l), cross(a, r), cross(b, r), cross(b, l)];
          if (!c.every(ok)) continue;
          const pts = c.map(clamp);
          const qa = polyArea(pts);
          if (qa < 0.18 * area || qa > 0.985 * area) continue;
          if (!saneQuad(pts, W, H)) continue;
          out.push({ pts, area: qa });
        }
      }
    }
  }
}

function lineSupport(l, W, H, chans) {
  const nx = -l.dy, ny = l.dx;
  const N = 120;
  const L = Math.hypot(W, H);
  const px = (g, x, y) => {
    const xi = Math.round(x), yi = Math.round(y);
    return xi < 0 || yi < 0 || xi >= W || yi >= H ? -1 : g[yi * W + xi];
  };
  let best = 0;
  for (const g of chans) {
    let pos = 0, neg = 0, val = 0;
    for (let j = 0; j < N; j++) {
      const t = -L + 2 * L * j / (N - 1);
      const x = l.x0 + l.dx * t, y = l.y0 + l.dy * t;
      if (x < 6 || y < 6 || x >= W - 6 || y >= H - 6) continue;
      let bd = 0, bv = 0;
      for (let o = -2; o <= 2; o++) {
        const cx = x + nx * o, cy = y + ny * o;
        // degrau curto e degrau largo (borda suave, com sombra)
        for (const [r, k] of [[3, 1], [6, 0.75]]) {
          const p1 = px(g, cx + nx * r, cy + ny * r), p0 = px(g, cx - nx * r, cy - ny * r);
          const d = (p1 - p0) * k;
          if (Math.abs(d) <= Math.abs(bd)) continue;
          if (r > 3) {
            const f1 = px(g, cx + nx * 2 * r, cy + ny * 2 * r), f0 = px(g, cx - nx * 2 * r, cy - ny * 2 * r);
            const lim = 0.35 * Math.abs(p1 - p0);
            if (f1 < 0 || f0 < 0 || Math.abs(f1 - p1) >= lim || Math.abs(p0 - f0) >= lim) continue;
          }
          bd = d;
        }
        const c = px(g, cx, cy);
        const m = Math.min(px(g, cx + nx * 4, cy + ny * 4), px(g, cx - nx * 4, cy - ny * 4));
        bv = Math.max(bv, m - c);
      }
      if (bd >= 12) pos++; else if (bd <= -12) neg++;
      if (bv >= 10) val++;
    }
    best = Math.max(best, Math.max(pos, neg) - 0.5 * Math.min(pos, neg), 0.9 * val);
  }
  return best * (2 * L / (N - 1));
}

// Diferença de cor entre a faixa de dentro e a de fora de um lado do
// contorno (L em 0-255, a* e b* desfazendo a ampliação de 3x).
function bandDiff(q, i, mats, W, H) {
  const a = q[i], b = q[(i + 1) % 4];
  const cx = q.reduce((s, v) => s + v[0], 0) / 4, cy = q.reduce((s, v) => s + v[1], 0) / 4;
  const len = dist(a, b) || 1;
  let nx = (b[1] - a[1]) / len, ny = -(b[0] - a[0]) / len;
  if (nx * ((a[0] + b[0]) / 2 - cx) + ny * ((a[1] + b[1]) / 2 - cy) < 0) { nx = -nx; ny = -ny; }
  const d = 0.05 * Math.min(W, H), gap = 3;
  // Amostra uma grade em cada faixa e usa percentis: o texto impresso
  // (escuro) não puxa a média, vale a cor do papel/fundo.
  const sample = (sgn) => {
    const vals = mats.map(() => []);
    for (let u = 0; u < 30; u++) {
      const s = 0.1 + 0.8 * u / 29;
      const px = a[0] + (b[0] - a[0]) * s, py = a[1] + (b[1] - a[1]) * s;
      for (let v = 0; v < 6; v++) {
        const o = sgn * (gap + d * v / 5);
        const x = Math.round(px + nx * o), y = Math.round(py + ny * o);
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        mats.forEach((m, k) => vals[k].push(m.data[y * W + x]));
      }
    }
    if (vals[0].length < 20) return null;
    return vals.map((arr, k) => {
      arr.sort((p, q2) => p - q2);
      return arr[Math.floor(arr.length * (k ? 0.5 : 0.75))];
    });
  };
  const o = sample(1), n = sample(-1);
  if (!o || !n) return 0;
  return Math.hypot(o[0] - n[0], (o[1] - n[1]) / 5, (o[2] - n[2]) / 5);
}

// Fração da área de q que cai dentro de r (amostrando uma grade).
function fracInside(q, r) {
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let n = 0, k = 0;
  for (let i = 0; i < 24; i++) {
    for (let j = 0; j < 24; j++) {
      const x = x0 + (x1 - x0) * (i + 0.5) / 24, y = y0 + (y1 - y0) * (j + 0.5) / 24;
      if (!insideQuad(q, x, y)) continue;
      n++;
      if (insideQuad(r, x, y)) k++;
    }
  }
  return n ? k / n : 0;
}

// Página fotografada em pé quase nunca fica muito torta: lado inclinado
// demais (atravessando um degradê, por exemplo) perde pontos.
function tiltFactor(q) {
  let f = 1;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4];
    const dx = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]);
    const deg = Math.atan2(i % 2 ? dx : dy, i % 2 ? dy : dx) * 180 / Math.PI;
    if (deg > 12) f *= Math.max(0.4, 1 - (deg - 12) / 25);
  }
  return f;
}

function distToLine(p, a, b) {
  const l = dist(a, b) || 1;
  return Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / l;
}

function grow(q, d) {
  const cx = q.reduce((a, v) => a + v[0], 0) / 4, cy = q.reduce((a, v) => a + v[1], 0) / 4;
  return q.map(([x, y]) => {
    const r = Math.hypot(x - cx, y - cy) || 1;
    return [x + (x - cx) / r * d, y + (y - cy) / r * d];
  });
}

function insideQuad(q, x, y) {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4];
    const c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    const s = Math.sign(c);
    if (s === 0) continue;
    if (sign === 0) sign = s; else if (s !== sign) return false;
  }
  return true;
}

// Para cada lado: fração dos pontos com um degrau de brilho logo ali
// (sempre no mesmo sentido, como a borda de uma folha) ou um vinco escuro
// (como a dobra do livro). Um lado que atravessa teclado, mesa ou texto não
// tem esse padrão e derruba o candidato.
// Os candidatos repetem muitos lados (as mesmas retas combinadas): guarda
// a nota de cada lado já medido.
let sideMemo = new Map();
function sideScores(q, chans, W, H) {
  const cx = q.reduce((a, v) => a + v[0], 0) / 4, cy = q.reduce((a, v) => a + v[1], 0) / 4;
  return [0, 1, 2, 3].map((i) => {
    const a = q[i], b = q[(i + 1) % 4];
    const left = (b[0] - a[0]) * (cy - a[1]) - (b[1] - a[1]) * (cx - a[0]) > 0;
    const key = `${Math.round(a[0])},${Math.round(a[1])},${Math.round(b[0])},${Math.round(b[1])},${left}`;
    let v = sideMemo.get(key);
    if (v === undefined) {
      v = segScore(a, b, cx, cy, chans, W, H);
      sideMemo.set(key, v);
    }
    return v;
  });
}

function sideScores1(q, g, W, H, kt = 1) {
  const cx = q.reduce((a, v) => a + v[0], 0) / 4, cy = q.reduce((a, v) => a + v[1], 0) / 4;
  return [0, 1, 2, 3].map((i) => segScore1(q[i], q[(i + 1) % 4], cx, cy, g, W, H, kt));
}

// Um segmento a-b: fração dos pontos com degrau no mesmo sentido (ou vinco).
// (cx, cy) é um ponto do lado de dentro.
function segScore1(a, b, cx, cy, g, W, H, kt = 1, onlyValley = false) {
  const t = Math.max(3, Math.round(Math.hypot(W, H) * 0.006));
  const at = (x, y) => {
    const xi = Math.round(x), yi = Math.round(y);
    return xi < 0 || yi < 0 || xi >= W || yi >= H ? -1 : g[yi * W + xi];
  };
  const N = 40;
  {
    const len = dist(a, b) || 1;
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
    let nx = uy, ny = -ux;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    if (nx * (mx - cx) + ny * (my - cy) < 0) { nx = -nx; ny = -ny; } // aponta para fora
    let hits = 0, sgn = 0, valley = 0;
    for (let j = 0; j < N; j++) {
      const s = 0.08 + 0.84 * j / (N - 1);
      const px = a[0] + (b[0] - a[0]) * s, py = a[1] + (b[1] - a[1]) * s;
      let bd = 0, bv = 0;
      for (let o = -t; o <= t; o++) {
        const qx = px + nx * o, qy = py + ny * o;
        const p1 = at(qx + nx * 2, qy + ny * 2), p0 = at(qx - nx * 2, qy - ny * 2), pc = at(qx, qy);
        if (p1 < 0 || p0 < 0 || pc < 0) continue;
        const d = p1 - p0;
        if (Math.abs(d) > Math.abs(bd)) bd = d;
        // degrau largo: borda suave (cor que muda devagar, sombra)
        const w1 = at(qx + nx * 5, qy + ny * 5), w0 = at(qx - nx * 5, qy - ny * 5);
        if (w1 >= 0 && w0 >= 0 && Math.abs(w1 - w0) * 0.7 > Math.abs(bd)) {
          // só vale se dos dois lados fica plano (borda), não rampa (degradê)
          const f1 = at(qx + nx * 10, qy + ny * 10), f0 = at(qx - nx * 10, qy - ny * 10);
          const lim = 0.35 * Math.abs(w1 - w0);
          if (f1 >= 0 && f0 >= 0 && Math.abs(f1 - w1) < lim && Math.abs(w0 - f0) < lim) bd = (w1 - w0) * 0.7;
        }
        const v1 = at(qx + nx * 4, qy + ny * 4), v0 = at(qx - nx * 4, qy - ny * 4);
        if (v1 >= 0 && v0 >= 0) bv = Math.max(bv, Math.min(v1, v0) - pc);
      }
      if (Math.abs(bd) >= 7 * kt) { hits++; sgn += Math.sign(bd); }
      if (bv >= 8 * kt) valley++;
    }
    const step = hits ? (hits / N) * (Math.abs(sgn) / hits) : 0;
    return onlyValley ? valley / N : Math.max(step, 0.85 * valley / N);
  }
}

// Vinco do livro: faixa escura larga (não um fio impresso). Média de 5 px
// no centro contra o papel 10 px para cada lado.
function gutterScore(a, b, g, W, H) {
  const len = dist(a, b) || 1;
  const nx = (b[1] - a[1]) / len, ny = -(b[0] - a[0]) / len;
  const at = (x, y) => {
    const xi = Math.round(x), yi = Math.round(y);
    return xi < 0 || yi < 0 || xi >= W || yi >= H ? -1 : g[yi * W + xi];
  };
  const t = Math.max(3, Math.round(Math.hypot(W, H) * 0.006));
  const N = 40;
  let hit = 0;
  for (let j = 0; j < N; j++) {
    const s = 0.08 + 0.84 * j / (N - 1);
    const px = a[0] + (b[0] - a[0]) * s, py = a[1] + (b[1] - a[1]) * s;
    let best = 0;
    for (let o = -t; o <= t; o++) {
      const qx = px + nx * o, qy = py + ny * o;
      let c = 0, n = 0;
      for (let k = -2; k <= 2; k++) { const v = at(qx + nx * k, qy + ny * k); if (v >= 0) { c += v; n++; } }
      const v1 = at(qx + nx * 11, qy + ny * 11), v0 = at(qx - nx * 11, qy - ny * 11);
      if (!n || v1 < 0 || v0 < 0) continue;
      best = Math.max(best, Math.min(v1, v0) - c / n);
    }
    if (best >= 12) hit++;
  }
  return hit / N;
}

function segScore(a, b, cx, cy, chans, W, H) {
  return Math.max(...chans.map((g, i) => segScore1(a, b, cx, cy, g, W, H, i ? 1.3 : 1)));
}

// Ajuste fino na foto grande: cada lado "gruda" na borda real mais próxima
// (reta ajustada por mínimos quadrados) e os cantos saem do cruzamento das
// retas. Se algo sair estranho, fica o contorno original.
function refineQuad(src, q) {
  const longS = Math.max(src.cols, src.rows);
  const k = Math.min(1, 1600 / longS);
  const small = new cv.Mat();
  cv.resize(src, small, new cv.Size(Math.round(src.cols * k), Math.round(src.rows * k)), 0, 0, cv.INTER_AREA);
  const gray = new cv.Mat();
  cv.cvtColor(small, gray, cv.COLOR_RGBA2GRAY);
  small.delete();
  cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
  const W = gray.cols, H = gray.rows, g = gray.data;
  const at = (x, y) => {
    const xi = Math.round(x), yi = Math.round(y);
    return xi < 0 || yi < 0 || xi >= W || yi >= H ? -1 : g[yi * W + xi];
  };
  const p = q.map(([x, y]) => [x * k, y * k]);
  const diag = Math.hypot(W, H);
  const t = Math.max(4, Math.round(diag * 0.008));
  const cx = p.reduce((a, v) => a + v[0], 0) / 4, cy = p.reduce((a, v) => a + v[1], 0) / 4;
  const lines = [];
  for (let i = 0; i < 4; i++) {
    const a = p[i], b = p[(i + 1) % 4];
    const len = dist(a, b) || 1;
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
    let nx = uy, ny = -ux;
    if (nx * ((a[0] + b[0]) / 2 - cx) + ny * ((a[1] + b[1]) / 2 - cy) < 0) { nx = -nx; ny = -ny; }
    const samples = [];
    const N = 60;
    for (let j = 0; j < N; j++) {
      const s = 0.1 + 0.8 * j / (N - 1);
      const px = a[0] + (b[0] - a[0]) * s, py = a[1] + (b[1] - a[1]) * s;
      let bd = 0, bo = 0;
      for (let o = -t; o <= t; o++) {
        const p1 = at(px + nx * (o + 2), py + ny * (o + 2)), p0 = at(px + nx * (o - 2), py + ny * (o - 2));
        if (p1 < 0 || p0 < 0) continue;
        const d = p1 - p0;
        if (Math.abs(d) > Math.abs(bd)) { bd = d; bo = o; }
      }
      if (Math.abs(bd) >= 10) samples.push({ x: px + nx * bo, y: py + ny * bo, s: Math.sign(bd) });
    }
    // só os pontos com o sentido de degrau da maioria
    const maj = Math.sign(samples.reduce((acc, v) => acc + v.s, 0)) || 1;
    let pts = samples.filter((v) => v.s === maj);
    if (pts.length < N * 0.4) { lines.push(null); continue; }
    let line = null;
    for (let it = 0; it < 3; it++) {
      line = fitLine(pts);
      if (!line) break;
      const keep = pts.filter((v) => Math.abs((v.x - line.x0) * line.nx + (v.y - line.y0) * line.ny) < 2.5);
      if (keep.length < N * 0.35 || keep.length === pts.length) break;
      pts = keep;
    }
    lines.push(line);
  }
  gray.delete();
  const out = [];
  for (let i = 0; i < 4; i++) {
    const l1 = lines[(i + 3) % 4], l2 = lines[i];
    let c = p[i];
    if (l1 && l2) {
      const x = intersect(l1, l2);
      if (x && dist(x, p[i]) < diag * 0.02) c = x;
    }
    out.push(c);
  }
  if (!saneQuad(out, W * 1.0, H * 1.0, true)) return q;
  return out.map(([x, y]) => [x / k, y / k]);
}

function fitLine(pts) {
  const n = pts.length;
  if (n < 2) return null;
  let mx = 0, my = 0;
  for (const v of pts) { mx += v.x; my += v.y; }
  mx /= n; my /= n;
  let sxx = 0, syy = 0, sxy = 0;
  for (const v of pts) { const dx = v.x - mx, dy = v.y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  // direção principal (autovetor da maior variância)
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const dx = Math.cos(th), dy = Math.sin(th);
  return { x0: mx, y0: my, dx, dy, nx: -dy, ny: dx };
}

function intersect(l1, l2) {
  const den = l1.dx * l2.dy - l1.dy * l2.dx;
  if (Math.abs(den) < 1e-6) return null;
  const t = ((l2.x0 - l1.x0) * l2.dy - (l2.y0 - l1.y0) * l2.dx) / den;
  return [l1.x0 + l1.dx * t, l1.y0 + l1.dy * t];
}

function dedupe(cands) {
  const out = [];
  for (const c of cands) {
    if (!out.some((o) => o.pts.every((p, i) => Math.hypot(p[0] - c.pts[i][0], p[1] - c.pts[i][1]) < 6))) out.push(c);
  }
  return out;
}

function scoreQuad(pts, gray, sat, imgArea) {
  const W = gray.cols, H = gray.rows;
  const inner = cv.Mat.zeros(H, W, cv.CV_8UC1);
  const poly = cv.matFromArray(4, 1, cv.CV_32SC2, pts.flat().map(Math.round));
  const pv = new cv.MatVector();
  pv.push_back(poly);
  cv.fillPoly(inner, pv, new cv.Scalar(255));
  // faixa externa: polígono dilatado menos o interior
  const outer = new cv.Mat();
  const r = Math.max(3, Math.round(Math.hypot(W, H) * 0.03));
  const k = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(2 * r + 1, 2 * r + 1));
  cv.dilate(inner, outer, k);
  cv.subtract(outer, inner, outer);
  const inG = cv.mean(gray, inner)[0], inS = cv.mean(sat, inner)[0];
  const ringPx = cv.countNonZero(outer);
  const outG = ringPx > 50 ? cv.mean(gray, outer)[0] : inG - 25; // página encostada na borda da foto
  inner.delete(); outer.delete(); k.delete(); poly.delete(); pv.delete();
  const paper = (inG / 255) * (1 - 0.5 * inS / 255);
  // página mais clara que o fundo (papel na mesa escura) ou mais escura
  // (capa colorida na parede clara): vale a diferença.
  const contrast = Math.abs(inG - outG) / 255;
  if (contrast < 0.02 && paper < 0.55) return 0;
  return Math.sqrt(polyArea(pts) / imgArea) * (0.3 + paper) * (0.25 + contrast * 3);
}

function collectQuads(bin, mode, imgArea, out) {
  const contours = new cv.MatVector();
  const hier = new cv.Mat();
  cv.findContours(bin, contours, hier, mode, cv.CHAIN_APPROX_SIMPLE);
  for (let i = 0; i < contours.size(); i++) {
    const c = contours.get(i);
    // Filtro rápido pelo retângulo que envolve o traço: uma borda aberta
    // (página saindo da foto, falha na borda) tem área de traço quase zero,
    // mas o contorno que ela forma é grande.
    const br = cv.boundingRect(c);
    if (br.width * br.height < 0.18 * imgArea) { c.delete(); continue; }
    const pts = toQuad(c);
    c.delete();
    if (!pts) continue;
    const qa = polyArea(pts);
    if (qa < 0.18 * imgArea || qa > 0.985 * imgArea) continue;
    if (!saneQuad(pts, bin.cols, bin.rows)) continue;
    out.push({ pts, area: qa });
  }
  contours.delete(); hier.delete();
}

function toQuad(contour) {
  const hull = new cv.Mat();
  cv.convexHull(contour, hull, false, true);
  const peri = cv.arcLength(hull, true);
  let res = null;
  for (let eps = 0.015; eps <= 0.12; eps += 0.01) {
    const ap = new cv.Mat();
    cv.approxPolyDP(hull, ap, eps * peri, true);
    const n = ap.rows;
    if (n === 4) {
      res = [];
      for (let j = 0; j < 4; j++) res.push([ap.data32S[j * 2], ap.data32S[j * 2 + 1]]);
      ap.delete();
      break;
    }
    ap.delete();
    if (n < 4) break;
  }
  hull.delete();
  return res ? orderQuad(res) : null;
}

function orderQuad(p) {
  // TL, TR, BR, BL
  const s = p.map(([x, y]) => x + y), d = p.map(([x, y]) => x - y);
  const tl = p[s.indexOf(Math.min(...s))];
  const br = p[s.indexOf(Math.max(...s))];
  const tr = p[d.indexOf(Math.max(...d))];
  const bl = p[d.indexOf(Math.min(...d))];
  const q = [tl, tr, br, bl];
  // Se algum canto repetiu (página muito girada), ordena por ângulo
  if (new Set(q.map((v) => v.join())).size < 4) {
    const cx = p.reduce((a, v) => a + v[0], 0) / 4, cy = p.reduce((a, v) => a + v[1], 0) / 4;
    const byAng = [...p].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
    // começa no canto mais próximo do topo-esquerda
    let start = 0, bestS = Infinity;
    byAng.forEach((v, i) => { if (v[0] + v[1] < bestS) { bestS = v[0] + v[1]; start = i; } });
    return [0, 1, 2, 3].map((i) => byAng[(start + i) % 4]);
  }
  return q;
}

function polyArea(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
}

// Lado inteiro colado na beirada da foto: a página continua para fora do
// enquadramento (foto bem justa) ou é o contorno do próprio fundo.
function onBorder(a, b, W, H) {
  const mx = W * 0.015, my = H * 0.015;
  return (a[0] < mx && b[0] < mx) || (a[0] > W - mx && b[0] > W - mx) ||
    (a[1] < my && b[1] < my) || (a[1] > H - my && b[1] > H - my);
}

function saneQuad(p, W, H, loose = false) {
  // Até 2 lados na beirada (página maior que a foto); 3 ou 4 é o fundo.
  let nb = 0;
  for (let i = 0; i < 4; i++) if (onBorder(p[i], p[(i + 1) % 4], W, H)) nb++;
  if (!loose && nb > 2) return false;
  for (let i = 0; i < 4; i++) {
    const a = p[(i + 3) % 4], b = p[i], c = p[(i + 1) % 4];
    const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]];
    const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2) + 1e-9);
    const ang = Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
    if (ang < 50 || ang > 130) return false;
  }
  const minSide = Math.min(...[0, 1, 2, 3].map((i) => dist(p[i], p[(i + 1) % 4])));
  return minSide > 0.2 * Math.min(W, H);
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function warpQuad(src, q, maxSide, split) {
  const [tl, tr, br, bl] = q;
  let w = Math.max(dist(tl, tr), dist(bl, br));
  let h = Math.max(dist(tl, bl), dist(tr, br));
  const k = Math.min(1, maxSide / Math.max(split ? w / 2 : w, h));
  w = Math.round(w * k); h = Math.round(h * k);
  const from = cv.matFromArray(4, 1, cv.CV_32FC2, [tl[0], tl[1], tr[0], tr[1], br[0], br[1], bl[0], bl[1]]);
  const to = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, w, 0, w, h, 0, h]);
  const M = cv.getPerspectiveTransform(from, to);
  const dst = new cv.Mat();
  // Reduz antes se a escala for grande, para evitar serrilhado
  let source = src, tmp = null, Mu = M;
  if (k < 0.7) {
    tmp = new cv.Mat();
    const f = Math.max(k * 1.25, 0.25);
    cv.resize(src, tmp, new cv.Size(Math.round(src.cols * f), Math.round(src.rows * f)), 0, 0, cv.INTER_AREA);
    source = tmp;
    from.delete();
    const from2 = cv.matFromArray(4, 1, cv.CV_32FC2, [tl[0] * f, tl[1] * f, tr[0] * f, tr[1] * f, br[0] * f, br[1] * f, bl[0] * f, bl[1] * f]);
    Mu = cv.getPerspectiveTransform(from2, to);
    from2.delete();
    M.delete();
  } else {
    from.delete();
  }
  cv.warpPerspective(source, dst, Mu, new cv.Size(w, h), cv.INTER_CUBIC, cv.BORDER_REPLICATE, new cv.Scalar());
  to.delete(); Mu.delete();
  if (tmp) tmp.delete();
  return dst;
}

function resizeCap(src, maxSide, split) {
  const k = Math.min(1, maxSide / Math.max(split ? src.cols / 2 : src.cols, src.rows));
  const dst = new cv.Mat();
  if (k >= 1) { src.copyTo(dst); return dst; }
  cv.resize(src, dst, new cv.Size(Math.round(src.cols * k), Math.round(src.rows * k)), 0, 0, cv.INTER_AREA);
  return dst;
}

// Cópia girada no sentido horário (0, 90, 180 ou 270 graus).
function rotMat(m, deg) {
  const r = new cv.Mat();
  if (!deg) { m.copyTo(r); return r; }
  cv.rotate(m, r, deg === 90 ? cv.ROTATE_90_CLOCKWISE : deg === 180 ? cv.ROTATE_180 : cv.ROTATE_90_COUNTERCLOCKWISE);
  return r;
}

// Pontos de uma imagem W x H levados para a mesma imagem girada (horário).
function rotPts(pts, deg, W, H) {
  return pts.map(([x, y]) => (deg === 90 ? [H - 1 - y, x] : deg === 180 ? [W - 1 - x, H - 1 - y] : deg === 270 ? [y, W - 1 - x] : [x, y]));
}

// Giro (horário, em graus) que deixa o texto em pé, ou 0 se a página já
// está certa ou se a rede não tem certeza. Usa até 48 pedaços de 80x80 com
// texto, numa cópia com o lado maior em 1600 px (escala do treino).
function textTurn(mat) {
  if (typeof OriNet === 'undefined' || !OriNet.ready()) return 0;
  const P = OriNet.size();
  const k = Math.min(1, 1600 / Math.max(mat.cols, mat.rows));
  const gray = new cv.Mat(), ink = new cv.Mat();
  cv.cvtColor(mat, gray, cv.COLOR_RGBA2GRAY);
  if (k < 1) cv.resize(gray, gray, new cv.Size(Math.round(mat.cols * k), Math.round(mat.rows * k)), 0, 0, cv.INTER_AREA);
  cv.adaptiveThreshold(gray, ink, 255, cv.ADAPTIVE_THRESH_MEAN_C, cv.THRESH_BINARY_INV, 41, 18);
  const W = gray.cols, H = gray.rows, g = gray.data, b = ink.data;
  const cand = [];
  const step = 56;
  for (let y = 0; y + P <= H; y += step) {
    for (let x = 0; x + P <= W; x += step) {
      let n = 0;
      for (let yy = 0; yy < P; yy += 2) for (let xx = 0; xx < P; xx += 2) if (b[(y + yy) * W + x + xx]) n++;
      const f = n / (P * P / 4);
      if (f >= 0.04 && f <= 0.35) cand.push([x, y]);
    }
  }
  let turn = 0;
  if (cand.length >= 6) {
    const use = [];
    const want = Math.min(48, cand.length);
    for (let i = 0; i < want; i++) use.push(cand[Math.floor((i + 0.5) * cand.length / want)]);
    const sum = [0, 0, 0, 0], votes = [0, 0, 0, 0];
    const patch = new Uint8Array(P * P);
    for (const [x, y] of use) {
      for (let yy = 0; yy < P; yy++) patch.set(g.subarray((y + yy) * W + x, (y + yy) * W + x + P), yy * P);
      const pr = OriNet.run(patch);
      let best = 0;
      for (let o = 0; o < 4; o++) { sum[o] += Math.log(pr[o] + 1e-6); if (pr[o] > pr[best]) best = o; }
      votes[best]++;
    }
    let best = 0;
    for (let o = 1; o < 4; o++) if (sum[o] > sum[best]) best = o;
    // classe o = texto girado o*90 graus no sentido anti-horário
    if (best !== 0 && votes[best] >= 0.5 * use.length && votes[best] >= 2 * votes[0]) turn = best * 90;
    if (self.__dbg) console.log('textTurn', JSON.stringify({ n: use.length, votes, turn }));
  }
  gray.delete(); ink.delete();
  return turn;
}

function findGutter(mat) {
  const gray = new cv.Mat();
  cv.cvtColor(mat, gray, cv.COLOR_RGBA2GRAY);
  const col = new cv.Mat();
  cv.reduce(gray, col, 0, cv.REDUCE_AVG, cv.CV_32F);
  const v = col.data32F;
  const W = v.length;
  const a = Math.floor(W * 0.4), b = Math.ceil(W * 0.6);
  const r = Math.max(2, Math.round(W * 0.004));
  let best = Math.round(W / 2), bestV = Infinity;
  for (let x = a; x <= b; x++) {
    let s = 0, n = 0;
    for (let j = x - r; j <= x + r; j++) if (j >= 0 && j < W) { s += v[j]; n++; }
    s /= n;
    // leve preferência pelo centro
    const pen = s + Math.abs(x - W / 2) / W * 20;
    if (pen < bestV) { bestV = pen; best = x; }
  }
  gray.delete(); col.delete();
  return Math.max(1, Math.min(W - 1, best));
}

/* ------------------------------------------------------------- filtros */
// Ilumina o papel por igual (remove sombras e gradientes de luz) ajustando
// uma superfície polinomial suave ao brilho do papel. Ao contrário de um
// filtro de fundo local, isso preserva ilustrações e áreas escuras grandes.

function applyFilter(img, filter) {
  if (filter === 'original') return;
  const { data, width: W, height: H } = img;
  const N = W * H;

  if (filter === 'gray' ) {
    for (let i = 0; i < data.length; i += 4) {
      const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      data[i] = data[i + 1] = data[i + 2] = y;
    }
    return;
  }

  const color = filter === 'color';
  const bg = estimateIllumination(data, W, H, color);

  if (color) {
    // Normaliza cada canal (também corrige o tom amarelado da luz)
    const L = new Uint8Array(N);
    const hist = new Uint32Array(256);
    for (let p = 0, i = 0; p < N; p++, i += 4) {
      const f = bgFactor(bg, p % W, (p / W) | 0, W, H);
      const r = Math.min(255, data[i] * f[0]);
      const g = Math.min(255, data[i + 1] * f[1]);
      const b = Math.min(255, data[i + 2] * f[2]);
      data[i] = r; data[i + 1] = g; data[i + 2] = b;
      const l = (0.299 * r + 0.587 * g + 0.114 * b) | 0;
      L[p] = l; hist[l]++;
    }
    const black = Math.min(70, percentile(hist, N, 0.004));
    const white = 236;
    const lut = makeLut(black, white, 1.0);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = lut[data[i]]; data[i + 1] = lut[data[i + 1]]; data[i + 2] = lut[data[i + 2]];
    }
    return;
  }

  // 'doc' (cinza nítido) e 'bw' (preto e branco)
  const G = new Uint8Array(N);
  const hist = new Uint32Array(256);
  for (let p = 0, i = 0; p < N; p++, i += 4) {
    const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const f = bgFactor(bg, p % W, (p / W) | 0, W, H)[0];
    const v = Math.min(255, y * f) | 0;
    G[p] = v; hist[v]++;
  }
  if (filter === 'bw') {
    const t = otsu(hist, N);
    const thr = Math.min(200, Math.max(110, t + 25));
    for (let p = 0, i = 0; p < N; p++, i += 4) {
      const v = G[p] < thr ? 0 : 255;
      data[i] = data[i + 1] = data[i + 2] = v;
    }
    return;
  }
  const black = Math.min(80, percentile(hist, N, 0.006));
  const lut = makeLut(black, 228, 1.25);
  for (let p = 0, i = 0; p < N; p++, i += 4) {
    const v = lut[G[p]];
    data[i] = data[i + 1] = data[i + 2] = v;
  }
}

function makeLut(black, white, gamma) {
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) {
    let x = (v - black) / (white - black);
    x = Math.max(0, Math.min(1, x));
    lut[v] = Math.round(255 * Math.pow(x, gamma));
  }
  return lut;
}

function percentile(hist, n, q) {
  const target = n * q;
  let acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= target) return v; }
  return 255;
}

function otsu(hist, n) {
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, thr = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (!wB) continue;
    const wF = n - wB; if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) { best = between; thr = t; }
  }
  return thr;
}

// Estima a iluminação do papel: (1) superfície polinomial global ajustada
// às células de papel; (2) correção local suave, medida só onde há papel
// neutro (sombras de mão/celular, dobra do livro). Ilustrações não entram na
// medição, então não são "lavadas".
function estimateIllumination(data, W, H, perChannel) {
  const cell = Math.max(16, Math.round(Math.max(W, H) / 40));
  const gx = Math.ceil(W / cell), gy = Math.ceil(H / cell);
  const cells = new Array(gx * gy).fill(null);
  const hist = new Uint32Array(256);
  const hc = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
  const step = Math.max(1, Math.round(cell / 12));
  for (let cy = 0; cy < gy; cy++) {
    for (let cx = 0; cx < gx; cx++) {
      hist.fill(0); hc.forEach((h) => h.fill(0));
      let n = 0;
      const x0 = cx * cell, y0 = cy * cell, x1 = Math.min(W, x0 + cell), y1 = Math.min(H, y0 + cell);
      for (let y = y0; y < y1; y += step) {
        for (let x = x0; x < x1; x += step) {
          const i = (y * W + x) * 4;
          hist[(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) | 0]++;
          hc[0][data[i]]++; hc[1][data[i + 1]]++; hc[2][data[i + 2]]++;
          n++;
        }
      }
      if (!n) continue;
      const lum = percentile(hist, n, 0.9);
      let bright = 0;
      for (let t = Math.max(0, lum - 18); t < 256; t++) bright += hist[t];
      cells[cy * gx + cx] = {
        cx, cy,
        x: ((x0 + x1) / 2) / W * 2 - 1, y: ((y0 + y1) / 2) / H * 2 - 1,
        v: [percentile(hc[0], n, 0.9), percentile(hc[1], n, 0.9), percentile(hc[2], n, 0.9), lum],
        lum, frac: bright / n,
      };
    }
  }
  const samples = cells.filter(Boolean);
  const sortedLum = samples.map((s) => s.lum).sort((p, q) => p - q);
  const globalLum = sortedLum[Math.floor(sortedLum.length * 0.85)] || 255;
  let inl = samples.filter((s) => s.lum > globalLum * 0.55 && s.frac > 0.35);
  if (inl.length < 12) inl = samples.filter((s) => s.lum > globalLum * 0.45);
  if (inl.length < 12) inl = samples;

  // (1) superfície global para R, G, B e luminância
  const coefs = [];
  for (let c = 0; c < 4; c++) {
    let set = inl, co = null;
    for (let it = 0; it < 4; it++) {
      const fit = fitPoly(set, c);
      if (!fit) break;
      co = fit;
      const next = inl.filter((s) => s.v[c] > evalPoly(co, s.x, s.y) * 0.9);
      if (next.length < 12 || next.length === set.length) break;
      set = next;
    }
    if (!co) {
      co = new Float64Array(10);
      co[0] = inl.reduce((acc, s) => acc + s.v[c], 0) / Math.max(1, inl.length) || 255;
    }
    coefs.push(co);
  }

  // (2) resíduo local nas células de papel
  const chans = perChannel ? [0, 1, 2] : [3];
  const res = chans.map(() => new Float32Array(gx * gy).fill(NaN));
  for (const s of samples) {
    const r = [0, 1, 2, 3].map((c) => s.v[c] / Math.max(1, evalPoly(coefs[c], s.x, s.y)));
    const neutral = Math.max(r[0], r[1], r[2]) - Math.min(r[0], r[1], r[2]) < 0.1;
    if (s.frac > 0.35 && neutral && r[3] > 0.45 && r[3] < 1.3) {
      chans.forEach((c, k) => { res[k][s.cy * gx + s.cx] = Math.max(0.45, Math.min(1.25, r[c])); });
    }
  }
  for (const g of res) { fillHoles(g, gx, gy); smoothGrid(g, gx, gy); smoothGrid(g, gx, gy); }

  // Grade grossa de fatores 255/fundo (interpolada por pixel depois)
  const nCh = chans.length;
  const step2 = 16;
  const fw = Math.ceil(W / step2) + 1, fh = Math.ceil(H / step2) + 1;
  const f = new Float32Array(fw * fh * nCh);
  const minBg = globalLum * 0.3;
  for (let j = 0; j < fh; j++) {
    for (let i = 0; i < fw; i++) {
      const px = Math.min(W, i * step2), py = Math.min(H, j * step2);
      const x = px / W * 2 - 1, y = py / H * 2 - 1;
      const gxf = Math.max(0, Math.min(gx - 1, px / cell - 0.5)), gyf = Math.max(0, Math.min(gy - 1, py / cell - 0.5));
      chans.forEach((c, k) => {
        const b = evalPoly(coefs[c], x, y) * sampleGrid(res[k], gx, gy, gxf, gyf);
        f[(j * fw + i) * nCh + k] = 255 / Math.max(minBg, Math.min(255, b));
      });
    }
  }
  return { f, fw, fh, step: step2, nCh, out: new Float32Array(3) };
}

function fillHoles(g, gx, gy) {
  let missing = 0;
  for (let i = 0; i < g.length; i++) if (Number.isNaN(g[i])) missing++;
  if (missing === g.length) { g.fill(1); return; }
  for (let it = 0; missing && it < gx + gy; it++) {
    const next = g.slice();
    for (let y = 0; y < gy; y++) {
      for (let x = 0; x < gx; x++) {
        const i = y * gx + x;
        if (!Number.isNaN(g[i])) continue;
        let s = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= gx || yy >= gy) continue;
          const v = g[yy * gx + xx];
          if (!Number.isNaN(v)) { s += v; n++; }
        }
        if (n) { next[i] = s / n; missing--; }
      }
    }
    g.set(next);
  }
  for (let i = 0; i < g.length; i++) if (Number.isNaN(g[i])) g[i] = 1;
}

function smoothGrid(g, gx, gy) {
  const src = g.slice();
  for (let y = 0; y < gy; y++) {
    for (let x = 0; x < gx; x++) {
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= gx || yy >= gy) continue;
        s += src[yy * gx + xx]; n++;
      }
      g[y * gx + x] = s / n;
    }
  }
}

function sampleGrid(g, gx, gy, x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  const i1 = Math.min(i + 1, gx - 1), j1 = Math.min(j + 1, gy - 1);
  const ax = x - i, ay = y - j;
  return (g[j * gx + i] * (1 - ax) + g[j * gx + i1] * ax) * (1 - ay) + (g[j1 * gx + i] * (1 - ax) + g[j1 * gx + i1] * ax) * ay;
}

function bgFactor(bg, x, y, W, H) {
  const { f, fw, step, nCh, out } = bg;
  const gx = x / step, gy = y / step;
  const i = gx | 0, j = gy | 0;
  const ax = gx - i, ay = gy - j;
  const i1 = Math.min(i + 1, fw - 1), j1 = Math.min(j + 1, bg.fh - 1);
  for (let c = 0; c < nCh; c++) {
    const v00 = f[(j * fw + i) * nCh + c], v10 = f[(j * fw + i1) * nCh + c];
    const v01 = f[(j1 * fw + i) * nCh + c], v11 = f[(j1 * fw + i1) * nCh + c];
    out[c] = (v00 * (1 - ax) + v10 * ax) * (1 - ay) + (v01 * (1 - ax) + v11 * ax) * ay;
  }
  return out;
}

const TERMS = [[0, 0], [1, 0], [0, 1], [2, 0], [1, 1], [0, 2], [3, 0], [2, 1], [1, 2], [0, 3]];

function evalPoly(co, x, y) {
  let s = 0;
  for (let t = 0; t < TERMS.length; t++) s += co[t] * Math.pow(x, TERMS[t][0]) * Math.pow(y, TERMS[t][1]);
  return s;
}

function fitPoly(set, c) {
  const n = TERMS.length;
  if (set.length < n + 2) return null;
  const A = Array.from({ length: n }, () => new Float64Array(n + 1));
  const row = new Float64Array(n);
  for (const s of set) {
    for (let t = 0; t < n; t++) row[t] = Math.pow(s.x, TERMS[t][0]) * Math.pow(s.y, TERMS[t][1]);
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) A[a][b] += row[a] * row[b];
      A[a][n] += row[a] * s.v[c];
    }
  }
  for (let a = 0; a < n; a++) A[a][a] += 1e-3; // regularização
  // Eliminação de Gauss com pivotamento
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    [A[col], A[piv]] = [A[piv], A[col]];
    const d = A[col][col];
    if (Math.abs(d) < 1e-12) return null;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const m = A[r][col] / d;
      if (!m) continue;
      for (let k = col; k <= n; k++) A[r][k] -= m * A[col][k];
    }
  }
  const co = new Float64Array(n);
  for (let a = 0; a < n; a++) co[a] = A[a][n] / A[a][a];
  return co;
}
