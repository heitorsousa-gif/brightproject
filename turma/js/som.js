// Sons gerados na hora (sem arquivos): blocos, passos, água, balão e soco.
let ctx = null, ligado = true, ruidoPronto = null;
const ultimo = {};
export const som = {
  liga(sim) { ligado = sim; },
  ligado: () => ligado,
  toca(tipo, volume = 1) {
    if (!ligado) return;
    const agora = performance.now();
    if (agora - (ultimo[tipo] || 0) < 60) return;    // o mesmo som várias vezes no mesmo instante só pesa
    ultimo[tipo] = agora;
    try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    if (ctx.state === "suspended") ctx.resume();
    const t = ctx.currentTime;
    const ganho = ctx.createGain();
    ganho.connect(ctx.destination);
    const ruido = (dur, freq, q = 1) => {
      if (!ruidoPronto) {                       // um segundo de chiado feito uma vez só e reaproveitado
        ruidoPronto = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = ruidoPronto.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource(); src.buffer = ruidoPronto;
      const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
      src.connect(f); f.connect(ganho); src.start(t, Math.random() * 0.5); src.stop(t + dur);
    };
    const tom = (f0, f1, dur, forma = "sine") => {
      const o = ctx.createOscillator(); o.type = forma;
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      o.connect(ganho); o.start(t); o.stop(t + dur);
    };
    const v = (x, dur) => { ganho.gain.setValueAtTime(x * volume, t); ganho.gain.exponentialRampToValueAtTime(0.001, t + dur); };
    switch (tipo) {
      case "quebra": v(0.5, 0.18); ruido(0.18, 700, 0.8); break;
      case "coloca": v(0.45, 0.12); ruido(0.12, 380, 1.2); break;
      case "passo": v(0.12, 0.08); ruido(0.08, 500, 1); break;
      case "pega": v(0.2, 0.12); tom(600, 1200, 0.12); break;
      case "balao": v(0.25, 0.2); tom(300, 900, 0.2, "triangle"); break;
      case "respingo": v(0.45, 0.35); ruido(0.35, 1500, 0.6); break;
      case "soco": v(0.5, 0.12); tom(160, 60, 0.12, "square"); break;
      case "agua": v(0.3, 0.4); ruido(0.4, 900, 0.5); break;
      case "dano": v(0.35, 0.18); tom(300, 140, 0.18, "sawtooth"); break;
    }
  },
};
