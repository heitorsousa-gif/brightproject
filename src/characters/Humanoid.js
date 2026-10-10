// Personagens humanoides procedurais (sem assets): hierarquia de juntas
// animada por código. Serve para o Tião, NPCs e infectados.
import * as THREE from 'three';

const matCache = new Map();
function mat(color, opts = {}) {
  const key = `${color}-${JSON.stringify(opts)}`;
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...opts }));
  return matCache.get(key);
}

function limb(radius, length, material) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(radius, Math.max(0.01, length - radius * 2), 4, 8), material);
  m.position.y = -length / 2;
  m.castShadow = true;
  return m;
}

function joint(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

/**
 * Cria um humanoide.
 * look: { skin, shirt, pants, shoes, hair, hat, backpack, scale, build, infected, fungus, matraca }
 */
export function createHumanoid(look = {}) {
  const L = {
    skin: 0x8a5a3c, shirt: 0x5a6a5a, pants: 0x3a4a5a, shoes: 0x2a2420, hair: 0x1a1612,
    scale: 1, build: 1, ...look,
  };
  const root = new THREE.Group();
  const body = new THREE.Group(); // gira para nadar/cair sem mexer na posição
  root.add(body);
  const s = L.scale;
  const skin = mat(L.skin, L.infected ? { roughness: 0.5 } : {});
  const shirt = mat(L.shirt);
  const pants = mat(L.pants);
  const shoes = mat(L.shoes);

  const hips = joint(body, 0, 0.95 * s, 0);
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.34 * L.build, 0.18, 0.2), pants);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const legs = {};
  for (const side of [-1, 1]) {
    const hip = joint(hips, side * 0.1 * L.build, -0.05, 0);
    hip.add(limb(0.075 * L.build, 0.46 * s, pants));
    const knee = joint(hip, 0, -0.46 * s, 0);
    knee.add(limb(0.062 * L.build, 0.44 * s, pants));
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.24), shoes);
    foot.position.set(0, -0.44 * s, 0.05);
    foot.castShadow = true;
    knee.add(foot);
    legs[side < 0 ? 'L' : 'R'] = { hip, knee };
  }

  const spine = joint(hips, 0, 0.08, 0);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4 * L.build, 0.52 * s, 0.22), shirt);
  torso.position.y = 0.27 * s;
  torso.castShadow = true;
  spine.add(torso);
  // ombros arredondados
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.24 * L.build, 4, 8), shirt);
  chest.rotation.z = Math.PI / 2;
  chest.position.y = 0.46 * s;
  chest.castShadow = true;
  spine.add(chest);

  if (L.backpack) {
    const bp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 0.16), mat(L.backpack));
    bp.position.set(0, 0.3 * s, -0.19);
    bp.castShadow = true;
    spine.add(bp);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 8), mat(0x6a5a3a));
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 0.54 * s, -0.2);
    spine.add(roll);
  }

  const neck = joint(spine, 0, 0.56 * s, 0);
  const head = new THREE.Group();
  head.position.y = 0.13 * s;
  neck.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), skin);
  skull.scale.set(0.95, 1.12, 1.02);
  skull.castShadow = true;
  head.add(skull);
  // nariz e mandíbula para leitura de silhueta
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.04), skin);
  nose.position.set(0, -0.01, 0.115);
  head.add(nose);
  if (!L.matraca) {
    const eyes = mat(L.infected ? 0xb8b070 : 0x111111, L.infected ? { emissive: 0x332a10 } : {});
    for (const sx of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), eyes);
      e.position.set(sx * 0.04, 0.02, 0.105);
      head.add(e);
    }
  }
  if (L.hair && !L.matraca) {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(L.hair));
    hair.scale.set(1, 1.1, 1.08);
    hair.position.y = 0.01;
    hair.rotation.x = -0.25;
    head.add(hair);
  }
  if (L.bun) {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), mat(L.hair));
    bun.position.set(0, 0.1, -0.08);
    head.add(bun);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.012, 4, 16), mat(L.bun));
    band.rotation.x = Math.PI / 2 - 0.25;
    band.position.y = 0.05;
    head.add(band);
  }
  if (L.hat === 'couro') {
    // chapéu de couro do vaqueiro nordestino
    const leather = mat(0x6a4426, { roughness: 0.7 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.02, 20), leather);
    brim.position.y = 0.07;
    brim.castShadow = true;
    head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.13, 16), leather);
    crown.position.y = 0.14;
    crown.castShadow = true;
    head.add(crown);
    // aba frontal levantada (meia-lua característica)
    const front = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 16, 1, true, -0.9, 1.8), leather);
    front.position.set(0, 0.11, 0.02);
    front.material = new THREE.MeshStandardMaterial({ color: 0x5a3820, roughness: 0.7, side: THREE.DoubleSide });
    head.add(front);
    const studs = mat(0xb8a070, { metalness: 0.6, roughness: 0.4 });
    for (let i = 0; i < 7; i++) {
      const a = -0.8 + (i / 6) * 1.6;
      const st = new THREE.Mesh(new THREE.SphereGeometry(0.008, 4, 4), studs);
      st.position.set(Math.sin(a) * 0.201, 0.12, Math.cos(a) * 0.201 + 0.02);
      head.add(st);
    }
  }

  const arms = {};
  for (const side of [-1, 1]) {
    const shoulder = joint(spine, side * 0.24 * L.build, 0.48 * s, 0);
    shoulder.add(limb(0.058 * L.build, 0.3 * s, shirt));
    const elbow = joint(shoulder, 0, -0.3 * s, 0);
    elbow.add(limb(0.05 * L.build, 0.27 * s, L.sleeves === 'short' ? skin : shirt));
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.05), skin);
    hand.position.y = -0.31 * s;
    hand.castShadow = true;
    elbow.add(hand);
    const socket = joint(elbow, 0, -0.32 * s, 0.02);
    arms[side < 0 ? 'L' : 'R'] = { shoulder, elbow, socket };
  }

  // crescimentos fúngicos
  if (L.fungus) {
    const fm = mat(0x8a8a5a, { roughness: 0.4, emissive: 0x2a1a05 });
    const om = mat(0xc07a3a, { roughness: 0.4, emissive: 0x3a1a05 });
    const blobs = L.matraca ? 16 : 6;
    for (let i = 0; i < blobs; i++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05 + Math.random() * 0.05, 1), Math.random() < 0.35 ? om : fm);
      if (L.matraca) {
        // placas abertas cobrindo a cabeça inteira
        const a = (i / blobs) * Math.PI * 2;
        b.scale.set(1.6, 0.5, 1.3);
        b.position.set(Math.cos(a) * 0.1, 0.04 + Math.random() * 0.1, Math.sin(a) * 0.1);
        b.rotation.set(Math.random(), a, 0.8);
        head.add(b);
      } else {
        const target = [head, spine, spine, arms.L.shoulder, arms.R.shoulder, neck][i % 6];
        b.position.set((Math.random() - 0.5) * 0.2, target === spine ? 0.3 + Math.random() * 0.2 : (Math.random() - 0.3) * 0.1, (Math.random() - 0.5) * 0.15);
        target.add(b);
      }
    }
  }

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  return {
    root, body, hips, spine, neck, head, legs, arms,
    phase: Math.random() * 10, twitch: Math.random() * 10,
    look: L,
  };
}

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Anima o rig. state: {
 *   speed, mode: 'ground'|'air'|'swim'|'climb', crouch(0..1), aim(bool), weapon,
 *   attack(0..1 ou -1), dead(0..1), infected(bool), hunch(0..1), choke(bool), pitch
 * }
 */
export function animateHumanoid(rig, st, dt) {
  const speed = st.speed || 0;
  const crouch = st.crouch || 0;
  const t = (rig.twitch += dt);
  rig.phase += dt * (speed > 0.1 ? 1.6 + speed * 1.15 : 0);
  const ph = rig.phase;
  const moveAmt = Math.min(1, speed / 4.5);
  const L = rig.legs.L, R = rig.legs.R, aL = rig.arms.L, aR = rig.arms.R;

  // reset
  rig.body.rotation.set(0, 0, 0);
  rig.body.position.set(0, 0, 0);
  let hipsY = 0.95 * rig.look.scale;
  let spineX = 0, spineY = 0, neckX = 0;
  let lHip = 0, rHip = 0, lKnee = 0, rKnee = 0;
  let lSh = 0, rSh = 0, lShZ = 0.08, rShZ = -0.08, lEl = -0.15, rEl = -0.15, rShY = 0, lShY = 0;

  if (st.mode === 'swim') {
    rig.body.rotation.x = 1.15;
    rig.body.position.y = 0.95;
    rig.body.position.z = -0.3;
    const sw = ph * 0.9;
    lSh = -Math.PI + Math.sin(sw) * 1.4; rSh = -Math.PI + Math.sin(sw + Math.PI) * 1.4;
    lShZ = 0.4; rShZ = -0.4;
    lHip = Math.sin(ph * 2) * 0.35; rHip = -lHip;
    lKnee = 0.3; rKnee = 0.3;
    neckX = -0.9;
  } else if (st.mode === 'climb') {
    lSh = rSh = -2.8; lEl = rEl = -0.4;
    lHip = -0.9; rHip = -0.2; lKnee = 1.4; rKnee = 0.6;
    spineX = 0.2;
  } else {
    const swing = Math.sin(ph) * 0.75 * moveAmt;
    lHip = swing; rHip = -swing;
    lKnee = Math.max(0, Math.sin(ph - 1.2)) * 1.1 * moveAmt + 0.05;
    rKnee = Math.max(0, Math.sin(ph + Math.PI - 1.2)) * 1.1 * moveAmt + 0.05;
    lSh = -swing * 0.8; rSh = swing * 0.8;
    lEl = -0.25 - moveAmt * 0.5; rEl = -0.25 - moveAmt * 0.5;
    hipsY += Math.abs(Math.cos(ph)) * 0.05 * moveAmt - 0.02 * moveAmt;
    spineX = moveAmt * 0.12;
    if (st.mode === 'air') { lHip = -0.5; rHip = 0.3; lKnee = 0.9; rKnee = 0.4; lSh = rSh = -0.5; lShZ = 0.5; rShZ = -0.5; }
    if (st.wade) { spineX += 0.15; lShZ = 0.45; rShZ = -0.45; }
  }

  if (crouch > 0 && st.mode !== 'swim') {
    hipsY -= 0.32 * crouch;
    lHip = lerp(lHip, -1.0 + lHip * 0.6, crouch);
    rHip = lerp(rHip, -1.0 + rHip * 0.6, crouch);
    lKnee = lerp(lKnee, 1.6 + lKnee * 0.3, crouch);
    rKnee = lerp(rKnee, 1.6 + rKnee * 0.3, crouch);
    spineX = lerp(spineX, 0.45, crouch);
    neckX = lerp(neckX, -0.35, crouch);
  }

  if (st.infected) {
    const h = st.hunch ?? 0.6;
    spineX += 0.35 * h;
    neckX -= 0.25 * h + Math.sin(t * 7.3) * 0.06;
    rig.neck.rotation.z = Math.sin(t * 3.1) * 0.25 * h + (Math.sin(t * 17) > 0.97 ? 0.4 : 0);
    if (st.mode !== 'swim') {
      lSh = lerp(lSh, -0.9 + Math.sin(t * 2.3) * 0.15, h * (speed > 3 ? 1 : 0.5));
      rSh = lerp(rSh, -0.7 + Math.sin(t * 2.9) * 0.15, h * (speed > 3 ? 1 : 0.5));
      lEl = -0.6; rEl = -0.5;
    }
  } else {
    rig.neck.rotation.z = 0;
  }

  // armas
  const pitch = st.pitch || 0;
  if (st.mode !== 'swim' && st.mode !== 'climb' && !st.choke) {
    if (st.aim && st.weapon === 'revolver') {
      rSh = -Math.PI / 2 - pitch; rShZ = 0; rEl = 0; rShY = 0.1;
      lSh = -Math.PI / 2 - pitch + 0.1; lShZ = 0.55; lEl = -0.5; lShY = -0.4;
      spineY = 0.25;
    } else if (st.aim && st.weapon === 'throw') {
      rSh = -2.6; rEl = -1.2; rShZ = -0.3;
      lSh = -1.2 - pitch; lShZ = 0.3;
    } else if (st.weapon === 'cano' && !st.infected) {
      rSh = Math.min(rSh, -0.35); rEl = -0.9;
    }
    if (st.attack >= 0 && st.attack <= 1) {
      const a = st.attack;
      if (st.infected) {
        // investida com os dois braços
        const k = Math.sin(a * Math.PI);
        lSh = rSh = -1.6 * k - 0.4; lEl = rEl = -0.2;
        spineX += 0.3 * k;
      } else if (st.weapon === 'throw') {
        rSh = lerp(-2.8, -0.6, Math.min(1, a * 1.6)); rEl = lerp(-1.4, -0.1, a);
      } else {
        // golpe com o cano: preparo atrás -> diagonal para baixo
        const wind = a < 0.35 ? a / 0.35 : 1;
        const strike = a < 0.35 ? 0 : Math.min(1, (a - 0.35) / 0.3);
        rSh = lerp(lerp(-0.3, -2.9, wind), -0.4, strike);
        rShZ = lerp(-0.1, -0.6, wind) * (1 - strike);
        rEl = lerp(-0.6, -1.4, wind) * (1 - strike) - 0.2;
        spineY = lerp(0.5 * wind, -0.6, strike);
      }
    }
  }
  if (st.choke) {
    // abate furtivo: braços envolvendo o pescoço do inimigo
    lSh = -1.3; rSh = -1.4; lShZ = 0.9; rShZ = -0.9; lEl = -1.8; rEl = -1.8; spineX = 0.3; hipsY -= 0.15;
  }

  rig.hips.position.y = hipsY;
  L.hip.rotation.x = -lHip; R.hip.rotation.x = -rHip;
  L.knee.rotation.x = lKnee; R.knee.rotation.x = rKnee;
  aL.shoulder.rotation.set(lSh, lShY, lShZ);
  aR.shoulder.rotation.set(rSh, rShY, rShZ);
  aL.elbow.rotation.x = lEl; aR.elbow.rotation.x = rEl;
  rig.spine.rotation.set(spineX, spineY, 0);
  rig.neck.rotation.x = neckX + (st.aim ? pitch * 0.5 : 0);

  if (st.dead > 0) {
    const d = Math.min(1, st.dead);
    rig.body.rotation.x = -Math.PI / 2 * d * (rig.look.fallDir || 1);
    rig.body.position.y = 0.1 * d;
    rig.body.position.z = -0.6 * d * (rig.look.fallDir || 1);
  }
}

/** Arma presa na mão direita. */
export function createWeaponMeshes() {
  const pipe = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.75, 8), mat(0x6a6a66, { metalness: 0.7, roughness: 0.5 }));
  p.position.y = -0.3;
  pipe.add(p);
  const tape = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.14, 8), mat(0x1a1a1a));
  tape.position.y = 0;
  pipe.add(tape);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.16, 0.05), mat(0xaaaaaa, { metalness: 0.8, roughness: 0.3 }));
  blade.position.set(0, -0.62, 0.03);
  blade.visible = false;
  pipe.add(blade);
  pipe.userData.blade = blade;
  pipe.rotation.x = Math.PI / 2;

  const revolver = new THREE.Group();
  const gm = mat(0x2a2a2c, { metalness: 0.8, roughness: 0.35 });
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 8), gm);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, 0.1);
  revolver.add(barrel);
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 8), gm);
  cyl.rotation.x = Math.PI / 2;
  cyl.position.set(0, 0.015, 0.0);
  revolver.add(cyl);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.04), mat(0x5a3a22));
  grip.position.set(0, -0.03, -0.03);
  grip.rotation.x = -0.3;
  revolver.add(grip);
  revolver.rotation.x = -Math.PI / 2;
  revolver.userData.muzzle = new THREE.Object3D();
  revolver.userData.muzzle.position.set(0, 0.02, 0.19);
  revolver.add(revolver.userData.muzzle);

  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.26, 8), mat(0x3a6a3a, { roughness: 0.2, transparent: true, opacity: 0.85 }));
  bottle.position.y = -0.05;

  for (const g of [pipe, revolver, bottle]) g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { pipe, revolver, bottle };
}

// Visual dos personagens do elenco
export const LOOKS = {
  tiao: { skin: 0x8a5a3c, shirt: 0x6a7258, pants: 0x3e4a52, shoes: 0x2a2420, hair: 0x5a5a58, hat: 'couro', backpack: 0x5a5236, build: 1.05 },
  jaci: { skin: 0x7a4a30, shirt: 0xd8b830, pants: 0x4a4038, shoes: 0x7a4a30, hair: 0x1a1210, bun: 0xb03a3a, scale: 0.88, build: 0.85, sleeves: 'short' },
  febril: { skin: 0x9a8a70, shirt: 0x7a6a5a, pants: 0x3a3a40, shoes: 0x2a2a2a, hair: 0x1a1612, infected: true, fungus: true },
  matraca: { skin: 0x7a7a5a, shirt: 0x4a4a3a, pants: 0x2a2a28, shoes: 0x1a1a1a, infected: true, fungus: true, matraca: true, build: 0.9 },
  afogado: { skin: 0xa8b0a0, shirt: 0x3a4a3a, pants: 0x2a3a3a, shoes: 0x2a3a3a, infected: true, fungus: true, build: 1.35 },
};
