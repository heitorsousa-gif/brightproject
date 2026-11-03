// Abelhas voando em volta das colmeias, vaga-lumes piscando e o ciclo de dia e noite.
// Tudo é calculado pelo relógio da sala, então todo mundo vê a mesma hora do dia sem trocar mensagens.
import * as THREE from "../vendor/three.module.min.js";

export const DIA_MS = 12 * 60000;            // um dia inteiro dura 12 minutos (a aula de 40 min vê 3 dias)

/** 0 = meio-dia, 0.5 = meia-noite. Começa de manhã. */
export function horaDoDia(msDesdeInicio) {
  return ((msDesdeInicio / DIA_MS) + 0.8) % 1;
}

/** Quanto de sol tem (1 dia claro, 0 noite), com nascer e pôr do sol suaves. */
export function claridade(hora) {
  const c = Math.cos(hora * Math.PI * 2);              // 1 ao meio-dia, -1 à meia-noite
  return Math.max(0, Math.min(1, (c + 0.25) / 0.6));
}

const CEU_DIA = new THREE.Color(0x8fd0f2), CEU_NOITE = new THREE.Color(0x0b1430), CEU_POR = new THREE.Color(0xf29a5c);

export function corDoCeu(hora, alvo = new THREE.Color()) {
  const luz = claridade(hora);
  alvo.copy(CEU_NOITE).lerp(CEU_DIA, luz);
  const por = Math.max(0, 1 - Math.abs(luz - 0.45) / 0.35) * 0.55;   // laranja no nascer e no pôr do sol
  return alvo.lerp(CEU_POR, por);
}

// ---------------------------------------------------------------- abelhas
function abelhaMalha() {
  const g = new THREE.Group();
  const amarelo = new THREE.MeshLambertMaterial({ color: 0xf6c22d });
  const preto = new THREE.MeshLambertMaterial({ color: 0x1d1d1f });
  const asa = new THREE.MeshBasicMaterial({ color: 0xdff3ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
  const corpo = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.32), amarelo);
  g.add(corpo);
  for (const z of [-0.05, 0.07]) {
    const faixa = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.205, 0.05), preto);
    faixa.position.z = z; g.add(faixa);
  }
  const olho = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.02), preto);
  olho.position.set(0, 0.03, -0.165); g.add(olho);
  const ferrao = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.06), preto);
  ferrao.position.z = 0.19; g.add(ferrao);
  const asaE = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.14), asa), asaD = asaE.clone();
  asaE.rotation.x = -Math.PI / 2; asaD.rotation.x = -Math.PI / 2;
  const pe = new THREE.Group(), pd = new THREE.Group();
  asaE.position.x = -0.1; asaD.position.x = 0.1;
  pe.add(asaE); pd.add(asaD);
  pe.position.set(-0.05, 0.11, 0); pd.position.set(0.05, 0.11, 0);
  g.add(pe, pd);
  g.userData.asas = [pe, pd];
  return g;
}

export class Abelhas {
  constructor(cena, colmeias, porColmeia = 3) {
    this.lista = [];
    colmeias.forEach((c, i) => {
      for (let k = 0; k < porColmeia; k++) {
        const m = abelhaMalha();
        cena.add(m);
        this.lista.push({ m, c, fase: i * 2.1 + k * 1.7, raio: 1.3 + k * 0.6, vel: 0.6 + k * 0.25 });
      }
    });
  }

  atualiza(t, luz) {
    for (const a of this.lista) {
      const noite = luz < 0.25;                   // à noite elas ficam pertinho da colmeia
      const r = noite ? 0.6 : a.raio;
      const ang = t * a.vel + a.fase;
      const x = a.c[0] + Math.cos(ang) * r + Math.sin(ang * 2.3) * 0.3;
      const z = a.c[2] + Math.sin(ang) * r;
      const y = a.c[1] + 0.4 + Math.sin(ang * 3.1) * 0.35;
      a.m.position.set(x, y, z);
      a.m.rotation.y = -ang - Math.PI;            // olha para onde voa
      const bate = Math.sin(t * 60 + a.fase) * 0.7;
      a.m.userData.asas[0].rotation.z = bate; a.m.userData.asas[1].rotation.z = -bate;
    }
  }
}

// ---------------------------------------------------------------- vaga-lumes
function brilho() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 32;
  const g = cv.getContext("2d");
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "rgba(255,255,200,1)");
  grad.addColorStop(0.25, "rgba(220,255,120,0.9)");
  grad.addColorStop(1, "rgba(160,255,80,0)");
  g.fillStyle = grad; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(cv);
}

export class Vagalumes {
  /** focos: [[x, y, z, raio], ...] onde eles ficam rodeando. */
  constructor(cena, focos, quantos = 70) {
    this.n = quantos;
    this.base = [];
    const pos = new Float32Array(quantos * 3), cor = new Float32Array(quantos * 3);
    for (let i = 0; i < quantos; i++) {
      const f = focos[i % focos.length];
      const a = Math.random() * Math.PI * 2, r = Math.random() * f[3];
      this.base.push({ x: f[0] + Math.cos(a) * r, y: f[1] + 0.5 + Math.random() * 3, z: f[2] + Math.sin(a) * r,
        fase: Math.random() * 10, vel: 0.3 + Math.random() * 0.5 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(cor, 3));
    this.geo = geo;
    this.pontos = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.35, map: brilho(), vertexColors: true, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    this.pontos.frustumCulled = false;
    cena.add(this.pontos);
  }

  atualiza(t, luz) {
    const pos = this.geo.attributes.position.array, cor = this.geo.attributes.color.array;
    const forca = 0.25 + (1 - luz) * 0.75;        // de dia ainda dá para ver, à noite brilham mais
    for (let i = 0; i < this.n; i++) {
      const b = this.base[i], k = t * b.vel + b.fase;
      pos[i * 3] = b.x + Math.sin(k) * 0.9;
      pos[i * 3 + 1] = b.y + Math.sin(k * 1.7) * 0.5;
      pos[i * 3 + 2] = b.z + Math.cos(k * 0.8) * 0.9;
      const pisca = Math.max(0, Math.sin(t * 2.2 + b.fase * 3)) ** 3 * forca;
      cor[i * 3] = pisca; cor[i * 3 + 1] = pisca; cor[i * 3 + 2] = pisca * 0.6;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}
