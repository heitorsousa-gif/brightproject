/* Rede pequena que diz para que lado o texto está virado num pedaço de
 * 80x80 da página: 0, 90, 180 ou 270 graus. Serve para a página dupla
 * fotografada com o livro deitado. Usa as contas de pagenet.js. Uso:
 *   await OriNet.load('orinet.bin');
 *   const p = OriNet.run(gray80);  // Uint8Array 80*80 -> 4 probabilidades
 */
'use strict';
const OriNet = (() => {
  let net = null;

  async function load(url) {
    const buf = await (await fetch(url)).arrayBuffer();
    const hl = new DataView(buf).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
    const raw = new Uint16Array(buf, 4 + hl);
    const all = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i++) all[i] = PageNet.f16(raw[i]);
    const L = {};
    for (const l of head.layers) {
      const [co, ci, kh, kw] = l.s;
      const n = co * ci * kh * kw;
      L[l.n] = { co, ci, k: kh, w: all.subarray(l.o, l.o + n), b: all.subarray(l.o + n, l.o + n + co) };
    }
    net = { ch: head.ch, P: head.in[0], L };
    return true;
  }

  function run(g) {
    const { P, ch, L } = net;
    const N = P * P;
    let m = 0;
    for (let i = 0; i < N; i++) m += g[i];
    m /= N;
    let v = 0;
    for (let i = 0; i < N; i++) v += (g[i] - m) * (g[i] - m);
    const sd = Math.sqrt(v / N) + 8;
    let x = new Float32Array(N);
    for (let i = 0; i < N; i++) x[i] = (g[i] - m) / sd;
    let c = 1, h = P, w = P;
    for (let i = 0; i < ch.length; i++) {
      x = PageNet.conv(x, c, h, w, L[`c${i}`], true); c = ch[i];
      x = PageNet.pool(x, c, h, w); h >>= 1; w >>= 1;
    }
    const fc = L.fc, z = new Float64Array(4), hw = h * w;
    for (let o = 0; o < 4; o++) {
      let s = fc.b[o];
      for (let k = 0; k < c; k++) {
        let a = 0;
        for (let p = 0; p < hw; p++) a += x[k * hw + p];
        s += fc.w[o * c + k] * (a / hw);
      }
      z[o] = s;
    }
    const mx = Math.max(...z);
    let t = 0;
    for (let o = 0; o < 4; o++) { z[o] = Math.exp(z[o] - mx); t += z[o]; }
    for (let o = 0; o < 4; o++) z[o] /= t;
    return z;
  }

  return { load, run, ready: () => !!net, size: () => (net ? net.P : 80) };
})();
if (typeof module !== 'undefined') module.exports = OriNet;
