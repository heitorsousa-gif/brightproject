/* Rede neural pequena (U-Net) que marca, numa foto reduzida para 96x128,
 * onde está a página. Treinada com fotos sintéticas e fotos reais de livro.
 * Roda no próprio celular, sem internet. Uso (no worker):
 *   await PageNet.load('pagenet.bin');
 *   const prob = PageNet.run(rgba);  // rgba: 96x128x4 -> Float32Array 128*96 (0..1)
 */
'use strict';
const PageNet = (() => {
  let net = null;

  function f16(u) {
    const s = (u & 0x8000) ? -1 : 1, e = (u >> 10) & 0x1f, m = u & 0x3ff;
    if (e === 0) return s * m * 5.960464477539063e-8;
    if (e === 31) return m ? NaN : s * Infinity;
    return s * (1 + m / 1024) * Math.pow(2, e - 15);
  }

  async function load(url) {
    const buf = await (await fetch(url)).arrayBuffer();
    const hl = new DataView(buf).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
    const raw = new Uint16Array(buf, 4 + hl);
    const all = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i++) all[i] = f16(raw[i]);
    const L = {};
    for (const l of head.layers) {
      const [co, ci, kh, kw] = l.s;
      const n = co * ci * kh * kw;
      L[l.n] = { co, ci, k: kh, w: all.subarray(l.o, l.o + n), b: all.subarray(l.o + n, l.o + n + co) };
    }
    net = { ch: head.ch, W: head.in[0], H: head.in[1], L };
    return true;
  }

  // x: planos [ci][H*W]; devolve [co][H*W]
  function conv(x, ci, H, W, l, relu) {
    const { co, k, w, b } = l;
    const HW = H * W;
    const out = new Float32Array(co * HW);
    if (k === 1) {
      for (let o = 0; o < co; o++) {
        const ob = o * HW, bo = b[o];
        for (let p = 0; p < HW; p++) out[ob + p] = bo;
        for (let c = 0; c < ci; c++) {
          const wv = w[o * ci + c], xb = c * HW;
          for (let p = 0; p < HW; p++) out[ob + p] += wv * x[xb + p];
        }
      }
    } else {
      // entrada com borda de zeros para não testar limites no laço
      const PW = W + 2, PH = H + 2;
      const pad = new Float32Array(ci * PH * PW);
      for (let c = 0; c < ci; c++) {
        for (let y = 0; y < H; y++) {
          pad.set(x.subarray(c * HW + y * W, c * HW + y * W + W), c * PH * PW + (y + 1) * PW + 1);
        }
      }
      for (let o = 0; o < co; o++) {
        const ob = o * HW, bo = b[o];
        for (let p = 0; p < HW; p++) out[ob + p] = bo;
        for (let c = 0; c < ci; c++) {
          const wb = (o * ci + c) * 9, pb = c * PH * PW;
          const w0 = w[wb], w1 = w[wb + 1], w2 = w[wb + 2], w3 = w[wb + 3], w4 = w[wb + 4],
            w5 = w[wb + 5], w6 = w[wb + 6], w7 = w[wb + 7], w8 = w[wb + 8];
          for (let y = 0; y < H; y++) {
            let r0 = pb + y * PW, r1 = r0 + PW, r2 = r1 + PW;
            let q = ob + y * W;
            for (let xx = 0; xx < W; xx++, r0++, r1++, r2++, q++) {
              out[q] += w0 * pad[r0] + w1 * pad[r0 + 1] + w2 * pad[r0 + 2] +
                w3 * pad[r1] + w4 * pad[r1 + 1] + w5 * pad[r1 + 2] +
                w6 * pad[r2] + w7 * pad[r2 + 1] + w8 * pad[r2 + 2];
            }
          }
        }
      }
    }
    if (relu) for (let i = 0; i < out.length; i++) if (out[i] < 0) out[i] = 0;
    return out;
  }

  function pool(x, c, H, W) {
    const h = H >> 1, w = W >> 1, out = new Float32Array(c * h * w);
    for (let k = 0; k < c; k++) {
      for (let y = 0; y < h; y++) {
        for (let xx = 0; xx < w; xx++) {
          const i = k * H * W + 2 * y * W + 2 * xx;
          out[k * h * w + y * w + xx] = Math.max(x[i], x[i + 1], x[i + W], x[i + W + 1]);
        }
      }
    }
    return out;
  }

  function upcat(x, c1, skip, c2, H, W) {
    // x: c1 x (H/2)x(W/2) -> repete 2x; junta com skip (c2 x H x W)
    const h = H >> 1, w = W >> 1, HW = H * W;
    const out = new Float32Array((c1 + c2) * HW);
    for (let k = 0; k < c1; k++) {
      for (let y = 0; y < H; y++) {
        const src = k * h * w + (y >> 1) * w, dst = k * HW + y * W;
        for (let xx = 0; xx < W; xx++) out[dst + xx] = x[src + (xx >> 1)];
      }
    }
    out.set(skip, c1 * HW);
    return out;
  }

  function run(rgba) {
    const { W, H, ch, L } = net;
    const HW = W * H;
    let x = new Float32Array(3 * HW);
    for (let p = 0; p < HW; p++) {
      x[p] = rgba[p * 4] / 255 - 0.5;
      x[HW + p] = rgba[p * 4 + 1] / 255 - 0.5;
      x[2 * HW + p] = rgba[p * 4 + 2] / 255 - 0.5;
    }
    let c = 3, h = H, w = W;
    const skips = [];
    for (let i = 0; i < ch.length; i++) {
      if (i) { x = pool(x, c, h, w); h >>= 1; w >>= 1; }
      x = conv(x, c, h, w, L[`e${i}a`], true); c = ch[i];
      x = conv(x, c, h, w, L[`e${i}b`], true);
      skips.push({ x, c, h, w });
    }
    for (let i = ch.length - 2; i >= 0; i--) {
      const s = skips[i];
      x = upcat(x, c, s.x, s.c, s.h, s.w);
      h = s.h; w = s.w;
      x = conv(x, c + s.c, h, w, L[`d${i}`], true); c = ch[i];
    }
    const z = conv(x, c, h, w, L.out, false);
    for (let i = 0; i < z.length; i++) z[i] = 1 / (1 + Math.exp(-z[i]));
    return z;
  }

  return { load, run, ready: () => !!net, size: () => (net ? [net.W, net.H] : [96, 128]), f16, conv, pool };
})();
if (typeof module !== 'undefined') module.exports = PageNet;
