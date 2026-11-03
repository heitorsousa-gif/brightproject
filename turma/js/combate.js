// Combate opcional: o professor libera com /combate e cada aluno entra no modo batalha com B.
// Só quem está em modo batalha acerta e é acertado. Armas: soco e balão d'água (estoura com respingo).
import * as THREE from "../vendor/three.module.min.js";

export const BALAO = 100;                 // "item" da barra (não é bloco)
export const BALOES_MAX = 16;
const GRAVIDADE = 22, VEL_BALAO = 19;

export function iconeBalao(tamanho = 40) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 16;
  const g = cv.getContext("2d");
  const m = ["......wwww......", "....wBBBBBBw....", "...wBBbbBBBBw...", "..wBbwwbBBBBBw..", "..wBbwbBBBBBBw..",
    "..wBBbBBBBBBBw..", "..wBBBBBBBBBBw..", "..wBBBBBBBBBdw..", "...wBBBBBBBdw...", "....wBBBBBdw....",
    ".....wwBBdw.....", ".......ww.......", ".......kk.......", "......k..k......", ".......kk.......", "................"];
  const c = { w: "#1b3d7a", B: "#3c8dff", b: "#9fd0ff", d: "#2a63c4", k: "#f6c22d" };
  m.forEach((l, y) => [...l].forEach((ch, x) => { if (c[ch]) { g.fillStyle = c[ch]; g.fillRect(x, y, 1, 1); } }));
  const out = document.createElement("canvas");
  out.width = out.height = tamanho;
  const o = out.getContext("2d");
  o.imageSmoothingEnabled = false;
  o.drawImage(cv, 0, 0, tamanho, tamanho);
  return out;
}

export class Combate {
  /** ctx: {cena, rede, eu(), outros, solido(x,y,z), dano(n, motivo), mensagem(nome, texto, sistema)} */
  constructor(ctx) {
    this.ctx = ctx;
    this.liberado = false;     // o professor deixou
    this.ativo = false;        // eu entrei no modo batalha
    this.baloes = BALOES_MAX;
    this.voando = [];          // balões no ar (meus e dos outros, só os meus acertam)
    this.respingos = [];
    this.recarga = 0;
    this.ultimoGolpe = 0;
    this.ultimoDano = 0;
    const geo = new THREE.SphereGeometry(0.16, 10, 8);
    this.matBalao = new THREE.MeshLambertMaterial({ color: 0x3c8dff, transparent: true, opacity: 0.9 });
    this.geoBalao = geo;
    this.geoGota = new THREE.BufferGeometry();
  }

  podeBrigar() { return this.liberado && this.ativo; }

  alterna() {
    if (!this.liberado) return this.ctx.mensagem("", "O professor ainda não liberou o combate.", true);
    this.ativo = !this.ativo;
    this.ctx.mensagem("", this.ativo ? "Modo batalha LIGADO: clique esquerdo soca, clique direito com o balão joga. B desliga." :
      "Modo batalha desligado: ninguém acerta você.", true);
  }

  libera(sim) {
    if (sim === this.liberado) return;
    this.liberado = sim;
    if (!sim && this.ativo) { this.ativo = false; this.ctx.mensagem("", "O professor desligou o combate.", true); }
    else if (sim) this.ctx.mensagem("", "Combate liberado! Aperte B para entrar no modo batalha.", true);
  }

  /** Jogador mirado (até `alcance` blocos), antes dos blocos. */
  jogadorMirado(origem, dir, alcance) {
    let melhor = null, dist = alcance;
    for (const [id, o] of this.ctx.outros) {
      const p = o.boneco.grupo.position;
      const t = raioCaixa(origem, dir, p.x - 0.35, p.y, p.z - 0.35, p.x + 0.35, p.y + 1.85, p.z + 0.35);
      if (t !== null && t < dist) { dist = t; melhor = id; }
    }
    return melhor ? { id: melhor, dist } : null;
  }

  soca(origem, dir) {
    if (!this.podeBrigar() || performance.now() - this.ultimoGolpe < 450) return false;
    const alvo = this.jogadorMirado(origem, dir, 3.6);
    if (!alvo) return false;
    this.ultimoGolpe = performance.now();
    this.acerta(alvo.id, 2, dir, "soco");
    return true;
  }

  joga(origem, dir) {
    if (!this.podeBrigar()) return this.ctx.mensagem("", "Aperte B para entrar no modo batalha.", true);
    if (this.baloes <= 0) return this.ctx.mensagem("", "Sem balões! Eles enchem sozinhos em alguns segundos.", true);
    this.baloes--;
    const p = origem.clone().addScaledVector(dir, 0.6);
    const v = dir.clone().multiplyScalar(VEL_BALAO);
    this.criaBalao(p, v, true);
    this.ctx.rede.enviaEvento({ tipo: "balao", p: p.toArray().map(n => +n.toFixed(2)), v: v.toArray().map(n => +n.toFixed(2)) });
  }

  criaBalao(p, v, meu) {
    const m = new THREE.Mesh(this.geoBalao, this.matBalao);
    m.position.copy(p);
    this.ctx.cena.add(m);
    this.voando.push({ m, v: v.clone(), meu, vida: 4 });
  }

  acerta(id, dano, dir, arma) {
    const kb = [dir.x * 6, 4, dir.z * 6].map(n => +n.toFixed(2));
    this.ctx.rede.enviaEvento({ tipo: "golpe", para: id, dano, kb, arma });
  }

  respinga(p, forte = true) {
    const n = forte ? 26 : 12, pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) {
      pos.set([p.x, p.y, p.z], i * 3);
      vel.push(new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 5 + 1, (Math.random() - 0.5) * 6));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x7fc4ff, size: 0.14, transparent: true, opacity: 1 }));
    this.ctx.cena.add(pts);
    this.respingos.push({ pts, vel, vida: 0.7 });
  }

  /** Mensagens de combate que chegam pela rede. */
  recebe(m) {
    if (m.tipo === "balao" && Array.isArray(m.p) && Array.isArray(m.v)) {
      this.criaBalao(new THREE.Vector3(...m.p.map(Number)), new THREE.Vector3(...m.v.map(Number)), false);
    } else if (m.tipo === "respingo" && Array.isArray(m.p)) {
      this.respinga(new THREE.Vector3(...m.p.map(Number)), true);
    } else if (m.tipo === "golpe" && m.para === this.ctx.rede.id && this.podeBrigar()) {
      const quem = this.ctx.outros.get(m.i)?.nome || "alguém";
      if (!this.ctx.outros.get(m.i)?.batalha) return;     // só quem também está em modo batalha acerta
      const eu = this.ctx.eu();
      const kb = Array.isArray(m.kb) ? m.kb.map(Number) : [0, 4, 0];
      eu.vel.x += kb[0]; eu.vel.y = Math.max(eu.vel.y, kb[1]); eu.vel.z += kb[2];
      this.ultimoDano = performance.now();
      const motivo = m.arma === "balao" ? `foi encharcado por ${quem}` : `foi derrubado por ${quem}`;
      this.ctx.dano(Math.min(6, Number(m.dano) || 2), motivo, true);
    }
  }

  atualiza(dt) {
    // balões no ar
    for (let i = this.voando.length - 1; i >= 0; i--) {
      const b = this.voando[i];
      b.v.y -= GRAVIDADE * dt;
      const passo = b.v.clone().multiplyScalar(dt);
      const p = b.m.position;
      let bateu = false;
      for (let k = 0; k < 3 && !bateu; k++) {                 // sub-passos para não atravessar
        p.addScaledVector(passo, 1 / 3);
        if (this.ctx.solido(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) bateu = true;
        if (b.meu) for (const [id, o] of this.ctx.outros) {
          const q = o.boneco.grupo.position;
          if (Math.abs(p.x - q.x) < 0.5 && Math.abs(p.z - q.z) < 0.5 && p.y > q.y && p.y < q.y + 1.9) {
            this.acerta(id, 3, b.v.clone().normalize(), "balao"); bateu = true; break;
          }
        }
      }
      b.vida -= dt;
      if (bateu || b.vida <= 0) {
        if (bateu) {
          this.respinga(p);
          if (b.meu) this.ctx.rede.enviaEvento({ tipo: "respingo", p: p.toArray().map(n => +n.toFixed(2)) });
        }
        this.ctx.cena.remove(b.m);
        this.voando.splice(i, 1);
      }
    }
    // respingos
    for (let i = this.respingos.length - 1; i >= 0; i--) {
      const r = this.respingos[i];
      r.vida -= dt;
      const pos = r.pts.geometry.attributes.position.array;
      r.vel.forEach((v, k) => { v.y -= 14 * dt; pos[k * 3] += v.x * dt; pos[k * 3 + 1] += v.y * dt; pos[k * 3 + 2] += v.z * dt; });
      r.pts.geometry.attributes.position.needsUpdate = true;
      r.pts.material.opacity = Math.max(0, r.vida / 0.7);
      if (r.vida <= 0) { this.ctx.cena.remove(r.pts); r.pts.geometry.dispose(); r.pts.material.dispose(); this.respingos.splice(i, 1); }
    }
    // balões enchem sozinhos (1 a cada 2,5 s)
    if (this.baloes < BALOES_MAX) { this.recarga += dt; if (this.recarga > 2.5) { this.recarga = 0; this.baloes++; } }
  }
}

/** Distância até uma caixa ao longo de um raio (null se não acerta). */
function raioCaixa(o, d, x0, y0, z0, x1, y1, z1) {
  let tmin = 0, tmax = Infinity;
  for (const [oo, dd, a, b] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
    if (Math.abs(dd) < 1e-9) { if (oo < a || oo > b) return null; continue; }
    let t1 = (a - oo) / dd, t2 = (b - oo) / dd;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  return tmin;
}
