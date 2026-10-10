// Campo de testes das mecânicas (greybox): lajes sobre a água com estações
// numeradas para agachar, pular obstáculo, escalar, descer, saltar vãos
// marcados, coletar recursos e nadar.
import * as THREE from 'three';
import { MeshBuilder } from '../world/MeshBuilder.js';
import { getMaterials } from '../world/Materials.js';
import { createOrelhao } from '../world/Orelhao.js';
import { OLD_GROUND } from '../core/constants.js';

const B = OLD_GROUND - 1; // base submersa dos blocos

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function signTexture(title, lines) {
  return canvasTexture(512, 320, (ctx, w, h) => {
    ctx.fillStyle = '#e9e1cc';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3a3024';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = '#b8261d';
    ctx.font = 'bold 54px Impact, "Arial Black", sans-serif';
    ctx.fillText(title, 28, 76);
    ctx.fillStyle = '#2a2420';
    ctx.font = '30px "Trebuchet MS", sans-serif';
    lines.forEach((l, i) => ctx.fillText(l, 28, 130 + i * 44));
  });
}

function chalkArrowTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(245,245,235,0.92)';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // traço irregular, como giz
    for (let k = 0; k < 3; k++) {
      const j = (k - 1) * 3;
      ctx.beginPath();
      ctx.moveTo(128 + j, 230);
      ctx.lineTo(128 - j, 50);
      ctx.moveTo(62 + j, 112);
      ctx.lineTo(128, 40 + j);
      ctx.lineTo(194 - j, 112);
      ctx.globalAlpha = 0.45;
      ctx.stroke();
    }
  });
}

export function buildCampoDeTestes(scene, collision) {
  const mats = getMaterials();
  const mb = new MeshBuilder();
  const group = new THREE.Group();
  const out = {
    group, interactables: [], pickups: [], jumpLinks: [], lights: [],
    start: { x: 0, y: 3, z: 2, yaw: Math.PI },
    name: 'Campo de testes',
  };

  const block = (x0, y0, z0, x1, y1, z1, mat = 'wall', color = 0xbdb5a4, solid = true) => {
    mb.boxMinMax(mat, x0, y0, z0, x1, y1, z1, color);
    if (solid) collision.add({ minX: x0, minY: y0, minZ: z0, maxX: x1, maxY: y1, maxZ: z1 }, 'level');
  };
  const roof = (x0, z0, x1, z1, top, color = 0xc9b48a) => {
    mb.boxMinMax('facade', x0, B, z0, x1, top - 0.25, z1, color);
    mb.boxMinMax('roof', x0 - 0.05, top - 0.25, z0 - 0.05, x1 + 0.05, top, z1 + 0.05, 0xa8a294);
    collision.add({ minX: x0, minY: B, minZ: z0, maxX: x1, maxY: top, maxZ: z1 }, 'level');
  };
  const sign = (x, y, z, ry, title, lines) => {
    mb.box('wood', x, y + 0.7, z, 0.1, 1.4, 0.1, 0x7a6a50);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), new THREE.MeshStandardMaterial({ map: signTexture(title, lines), roughness: 0.9 }));
    m.position.set(x, y + 1.75, z);
    m.rotation.y = ry;
    m.castShadow = true;
    group.add(m);
  };

  // ---- A · Início + agachar --------------------------------------------
  roof(-7, -14, 7, 4, 3, 0xd6b25e);
  // coberturas baixas
  block(-5, 3, -4.3, -2, 4.0, -4, 'wall', 0x9a968c);
  block(2, 3, -4.3, 5, 4.0, -4, 'wall', 0x9a968c);
  // túnel baixo: só agachado
  block(-7, 3, -6.8, -1.8, 6.2, -6.5, 'wall', 0xb7a58a);
  block(1.8, 3, -6.8, 7, 6.2, -6.5, 'wall', 0xb7a58a);
  block(-1.8, 3, -9.2, -1.5, 6.2, -6.5, 'wall', 0x8a8478);
  block(1.5, 3, -9.2, 1.8, 6.2, -6.5, 'wall', 0x8a8478);
  block(-1.5, 4.15, -9.2, 1.5, 6.2, -6.5, 'wall', 0x9a8a70);
  sign(-3.5, 3, -1.2, 0, '1 · AGACHAR', ['C alterna agachado', '(ou segure Ctrl).', 'Passe pelo vão baixo.']);

  // caixa d'água e cadeira (Teresina)
  mb.add('plain', new THREE.CylinderGeometry(0.7, 0.62, 0.95, 16), { x: 5.2, y: 3.95, z: 2.2, color: 0x2f6fb0 });
  for (const [ox, oz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) mb.box('metal', 5.2 + ox, 3.45, 2.2 + oz, 0.08, 0.9, 0.08, 0x777777);
  collision.add({ minX: 4.45, maxX: 5.95, minZ: 1.45, maxZ: 2.95, minY: 3, maxY: 4.45 }, 'level');

  // ---- B · Obstáculo baixo + escalar -----------------------------------
  roof(-7, -32, 7, -14, 3, 0xc98f6b);
  block(-7, 3, -17.3, 7, 3.9, -17.0, 'wall', 0x9fb7a4); // muro baixo e fino (pular por cima)
  sign(4.5, 3, -15.2, 0, '2 · OBSTÁCULO', ['Muro baixo:', 'Espaço pula por cima.']);
  roof(-7, -26, 0, -22, 4.1, 0xb7c4cf); // degrau de 1,1 m
  roof(-7, -32, 0, -26, 4.8 + 1.1, 0xd4a373); // degrau de 1,8 m
  roof(0.5, -32, 7, -26, 7.2, 0x8fa88a); // parede alta demais
  sign(2.5, 3, -20.5, 0, '3 · ESCALAR', ['Bordas até ~2,3 m:', 'Espaço para subir.', 'A verde é alta demais.']);

  // ---- C · Descer ------------------------------------------------------
  roof(-7, -46, 0, -32, 5.9, 0xd9c9a3);
  roof(0, -40, 7, -36, 4.9, 0xc77b6e); // desce andando (1 m)
  roof(0, -46, 7, -41, 3.0, 0xa9a39a); // pendura e solta (2,9 m)
  sign(-3.5, 5.9, -33.2, 0, '4 · DESCER', ['Borda baixa: só andar.', 'Borda alta: Espaço', 'pendura e solta.']);

  // ---- D · Saltar vãos marcados -----------------------------------------
  roof(0, -56, 7, -48.5, 3.0, 0xe0d8c8); // do outro lado do vão de 2,5 m
  const link = { a: new THREE.Vector3(3.5, 3.0, -45.7), b: new THREE.Vector3(3.5, 3.0, -48.9) };
  out.jumpLinks.push(link);
  const arrowTex = chalkArrowTexture();
  for (const [p, dir] of [[link.a, -1], [link.b, 1]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshStandardMaterial({ map: arrowTex, transparent: true, depthWrite: false, roughness: 1 }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = dir > 0 ? Math.PI : 0;
    m.position.set(p.x, p.y + 0.012, p.z + (dir > 0 ? -0.6 : 0.6));
    group.add(m);
  }
  sign(6.0, 3.0, -42, 0, '5 · SALTAR', ['Só onde tem marca', 'de giz na borda.', 'Corra e aperte Espaço.']);

  // ---- E · Coleta ------------------------------------------------------
  roof(-7, -56, 0, -48.5, 3.0, 0xd6b25e);
  sign(-3.5, 3.0, -49.2, 0, '6 · COLETA', ['E pega itens soltos.', 'Segure E: vasculhar.', 'Tab: mochila e criar.']);
  const pickups = [
    ['pano', 1, -5.5, -51], ['cachaca', 1, -4.2, -52.5], ['lamina', 1, -2.5, -51.2], ['fita', 1, -1.2, -53],
    ['garrafa', 1, 1.5, -51], ['municao', 4, 3.0, -52.5], ['rapadura', 1, 5.0, -51.5], ['agua', 1, 5.6, -54.5],
    ['pano', 1, -6.0, -55], ['cachaca', 1, 2.0, -55.2],
  ];
  for (const [id, qty, x, z] of pickups) out.pickups.push({ id, qty, x, y: 3.0, z });
  // mesa
  mb.box('wood', -3.5, 3.85, -54.6, 1.8, 0.08, 0.9, 0xc0a070);
  for (const [ox, oz] of [[-0.8, -0.35], [0.8, -0.35], [-0.8, 0.35], [0.8, 0.35]]) mb.box('wood', -3.5 + ox, 3.42, -54.6 + oz, 0.07, 0.84, 0.07, 0x8a7656);
  collision.add({ minX: -4.4, maxX: -2.6, minZ: -55.05, maxZ: -54.15, minY: 3, maxY: 3.9 }, 'level');
  out.pickups.push({ id: 'fita', qty: 1, x: -3.9, y: 3.9, z: -54.6 }, { id: 'lamina', qty: 1, x: -3.1, y: 3.9, z: -54.5 });
  const containers = [
    ['caixote', -6.0, -53, [['pano', 1], ['garrafa', 1]], 1.2],
    ['armario', 0.6, -55.5, [['municao', 3], ['cachaca', 1]], 1.6],
    ['mochila', 4.0, -55.0, [['kit', 1], ['farinha', 1]], 1.0],
  ];
  for (const [type, x, z, loot, dur] of containers) {
    if (type === 'caixote') mb.box('wood', x, 3.35, z, 0.9, 0.7, 0.6, 0xd0c0a0);
    if (type === 'armario') mb.box('wood', x, 3.7, z, 0.9, 1.4, 0.5, 0x8a6a4a);
    if (type === 'mochila') mb.box('plain', x, 3.2, z, 0.4, 0.4, 0.25, 0x4a5a3a, { rx: 0.3 });
    if (type !== 'mochila') collision.add({ minX: x - 0.45, maxX: x + 0.45, minZ: z - 0.3, maxZ: z + 0.3, minY: 3, maxY: 3 + (type === 'armario' ? 1.4 : 0.7) }, 'level');
    out.interactables.push({ id: `L:teste:${type}`, kind: 'loot', label: `Vasculhar ${type === 'armario' ? 'armário' : type}`, x, y: 3.5, z, radius: 1.5, duration: dur, loot });
  }
  out.interactables.push({ id: 'workbench', kind: 'workbench', label: 'Usar bancada', x: -1.0, y: 3.9, z: -50.5, radius: 1.6, duration: 0 });
  mb.box('wood', -1.0, 3.85, -50.5, 1.8, 0.1, 0.8, 0xb09060);
  for (const [ox, oz] of [[-0.8, -0.3], [0.8, -0.3], [-0.8, 0.3], [0.8, 0.3]]) mb.box('wood', -1.0 + ox, 3.42, -50.5 + oz, 0.07, 0.84, 0.07, 0x8a7656);
  collision.add({ minX: -1.9, maxX: -0.1, minZ: -50.9, maxZ: -50.1, minY: 3, maxY: 3.9 }, 'level');
  out.lights.push({ x: -1.0, y: 4.6, z: -50.5, color: 0xffb070, intensity: 6, distance: 8, flicker: false });

  // ---- F · Água --------------------------------------------------------
  // rampa de entulho descendo para a água
  collision.add({ minX: -12, maxX: -7, minZ: -55.5, maxZ: -52.5, minY: OLD_GROUND, maxY: 3, ramp: { axis: 'x', h0: -1.5, h1: 3 } }, 'level');
  for (let i = 0; i < 8; i++) {
    const t = (i + 0.5) / 8;
    mb.box('wood', -12 + 5 * t, -1.5 + 4.5 * t - 0.35, -54, 5 / 8 + 0.3, 0.7, 3, 0x9a8a78);
  }
  roof(-21, -62, -15, -50, 0.6, 0x8fa88a); // borda baixa para subir saindo da água
  sign(-18, 0.6, -50.8, 0, '7 · ÁGUA', ['Nadar é lento e barulhento.', 'Suba em bordas baixas', 'com Espaço.']);

  // orelhão no início
  const o = createOrelhao({ x: -5.6, y: 3, z: 2.6, ry: Math.PI / 2, message: [], seed: 5 });
  group.add(o.group);
  collision.add(o.collider, 'level');
  out.interactables.push({
    id: 'orelhao_teste', kind: 'orelhao', label: 'Examinar orelhão', title: 'Orelhão',
    text: 'Sem linha desde 2032. Alguém deixou um recado a caneta: "testando, testando, 1 2 3".',
    x: -5.6, y: 4.4, z: 2.6, radius: 1.8, duration: 0,
  });

  group.add(mb.build(mats));
  scene.add(group);
  return out;
}
