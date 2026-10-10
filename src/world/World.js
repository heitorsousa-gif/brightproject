// Carrega uma fase: gera os quarteirões dentro dos limites da fase,
// adiciona pontos fixos (orelhões etc.), destroços boiando, fiação e luzes.
import * as THREE from 'three';
import { CHUNK_SIZE as CS } from '../core/constants.js';
import { buildChunk } from './ChunkGenerator.js';
import { getMaterials } from './Materials.js';
import { createOrelhao } from './Orelhao.js';
import { Vegetation } from './Vegetation.js';
import { chunkRng } from '../core/rng.js';
import { WORLD_SEED } from '../core/constants.js';

const LIGHT_POOL = 4;

export class World {
  constructor(scene, collision) {
    this.scene = scene;
    this.collision = collision;
    this.materials = getMaterials();
    this.root = new THREE.Group();
    scene.add(this.root);
    this.interactables = [];
    this.spawns = [];
    this.floaters = [];
    this.lightSpecs = [];
    this.animated = [];
    this.safeZones = [];
    this.bounds = null;

    // pool fixo de luzes pontuais (evita recompilar shaders)
    this.lightPool = [];
    for (let i = 0; i < LIGHT_POOL; i++) {
      const l = new THREE.PointLight(0xffaa55, 0, 10, 1.6);
      l.castShadow = false;
      scene.add(l);
      this.lightPool.push(l);
    }
    this._floatGeo = null;
  }

  load(level, persist) {
    this.unload();
    this.level = level;
    const { x0, x1, z0, z1 } = level.chunks;
    this.bounds = { minX: x0 * CS, maxX: (x1 + 1) * CS, minZ: z0 * CS, maxZ: (z1 + 1) * CS };
    const poles = [];
    const veg = new Vegetation();
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const ch = buildChunk(cx, cz, this.materials, persist);
        this.root.add(ch.group);
        for (const c of ch.colliders) this.collision.add(c, 'level');
        this.interactables.push(...ch.interactables);
        this.spawns.push(...ch.spawns);
        this.lightSpecs.push(...ch.lights);
        poles.push(...ch.wires);
        for (const f of ch.floaters) this.addFloater(f);
        if (ch.safeZone) this.safeZones.push(ch.safeZone);
        const vr = chunkRng(cx, cz, WORLD_SEED, 9);
        for (const l of ch.veg.lots) {
          if (l.camp) { veg.addRoofGrass(vr, l.x0, l.z0, l.x1, l.z1, l.top, 0.25); continue; }
          veg.addRoofGrass(vr, l.x0, l.z0, l.x1, l.z1, l.top, l.top < 3 ? 1.3 : l.apt ? 0.5 : 1);
          veg.addVinesOnLot(vr, l.x0, l.z0, l.x1, l.z1, l.top, l.apt ? 0.45 : 0.6);
        }
        for (const [hx, hz, hr] of ch.veg.hyacinth) veg.addHyacinthPatch(vr, hx, hz, hr);
      }
    }
    this.root.add(veg.build());
    this.buildWires(poles);

    for (const p of level.points || []) {
      if (p.type === 'orelhao') {
        const y = this.collision.groundHeight(p.x, p.z, 100);
        const o = createOrelhao({ ...p, y });
        this.root.add(o.group);
        this.collision.add(o.collider, 'level');
        this.animated.push((t) => { o.group.userData.hanging.rotation.z = Math.sin(t * 1.3 + p.x) * 0.15; });
        // remove spawns perto de orelhões importantes para não frustrar a leitura
        this.interactables.push({
          id: p.id, kind: 'orelhao', label: 'Examinar orelhão', title: p.title, text: p.text,
          x: p.x, y: y + 1.4, z: p.z, radius: 1.8, duration: 0, completesLevel: p.completesLevel,
        });
      }
    }

    // nada de infectados nascendo dentro das zonas seguras
    this.spawns = this.spawns.filter((s) => !this.safeZones.some((z) => Math.hypot(s.x - z.x, s.z - z.z) < z.r + 14));
    return this;
  }

  addFloater(f) {
    if (!this._floatGeo) {
      this._floatGeo = {
        plank: new THREE.BoxGeometry(2.2, 0.08, 0.3),
        barrel: new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10),
        tire: new THREE.TorusGeometry(0.32, 0.12, 6, 12),
        bottle: new THREE.CylinderGeometry(0.04, 0.05, 0.28, 6),
        chair: new THREE.BoxGeometry(0.45, 0.06, 0.45),
        log: new THREE.CylinderGeometry(0.22, 0.25, 3.5, 7),
      };
      this._floatMat = {
        plank: new THREE.MeshStandardMaterial({ color: 0x7a6248, roughness: 0.9 }),
        barrel: new THREE.MeshStandardMaterial({ color: 0x4a6a8a, roughness: 0.6, metalness: 0.3 }),
        tire: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 }),
        bottle: new THREE.MeshStandardMaterial({ color: 0x3a6a3a, roughness: 0.2, transparent: true, opacity: 0.8 }),
        chair: new THREE.MeshStandardMaterial({ color: 0xe8e8e2, roughness: 0.6 }),
        log: new THREE.MeshStandardMaterial({ color: 0x5a4a38, roughness: 0.95 }),
      };
    }
    const m = new THREE.Mesh(this._floatGeo[f.type], this._floatMat[f.type]);
    m.position.set(f.x, 0, f.z);
    m.rotation.y = f.ry;
    if (f.type === 'barrel' || f.type === 'log' || f.type === 'bottle') m.rotation.z = Math.PI / 2;
    if (f.type === 'tire') m.rotation.x = Math.PI / 2;
    m.castShadow = true;
    m.userData = { ...f, baseY: f.type === 'barrel' ? 0.1 : 0.02 };
    this.root.add(m);
    this.floaters.push(m);
  }

  buildWires(poles) {
    // liga cada poste aos vizinhos mais próximos com fios caídos (catenária)
    const pts = [];
    const used = new Set();
    for (let i = 0; i < poles.length; i++) {
      const a = poles[i];
      const near = poles
        .map((b, j) => ({ j, d: Math.hypot(a[0] - b[0], a[2] - b[2]) }))
        .filter((n) => n.j !== i && n.d < 36)
        .sort((p, q) => p.d - q.d)
        .slice(0, 2);
      for (const n of near) {
        const key = i < n.j ? `${i}-${n.j}` : `${n.j}-${i}`;
        if (used.has(key)) continue;
        used.add(key);
        const b = poles[n.j];
        for (let w = 0; w < 3; w++) {
          const off = (w - 1) * 0.35;
          const seg = 10;
          const sag = 1.2 + n.d * 0.05 + w * 0.3;
          for (let s = 0; s < seg; s++) {
            const t0 = s / seg, t1 = (s + 1) / seg;
            const f = (t) => [a[0] + (b[0] - a[0]) * t + off, a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * sag + 0.1 * w, a[2] + (b[2] - a[2]) * t];
            pts.push(...f(t0), ...f(t1));
          }
        }
      }
    }
    if (!pts.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x151515 }));
    this.root.add(lines);
  }

  update(dt, t, playerPos) {
    Vegetation.update(t);
    for (const m of this.floaters) {
      const u = m.userData;
      m.position.y = u.baseY + Math.sin(t * 0.9 + u.phase) * 0.06;
      m.rotation.x = (u.type === 'tire' ? Math.PI / 2 : 0) + Math.sin(t * 0.7 + u.phase) * 0.06;
      // leve deriva com a correnteza
      m.position.x += Math.sin(t * 0.05 + u.phase) * dt * 0.05;
    }
    for (const fn of this.animated) fn(t);

    // atribui as luzes do pool às fontes mais próximas
    const specs = this.lightSpecs
      .map((s) => ({ s, d: Math.hypot(s.x - playerPos.x, s.z - playerPos.z) }))
      .sort((a, b) => a.d - b.d);
    for (let i = 0; i < this.lightPool.length; i++) {
      const l = this.lightPool[i];
      const e = specs[i];
      if (!e || e.d > 90) { l.intensity = 0; continue; }
      const s = e.s;
      l.position.set(s.x, s.y, s.z);
      l.color.setHex(s.color);
      l.distance = s.distance;
      const flick = s.flicker ? 0.8 + Math.sin(t * 13 + s.x) * 0.08 + Math.sin(t * 27.3 + s.z) * 0.07 + Math.random() * 0.05 : 1;
      l.intensity = s.intensity * flick;
    }
  }

  /** Mantém o jogador dentro dos limites da fase. Retorna true se encostou na borda. */
  clamp(pos, margin = 2) {
    if (!this.bounds) return false;
    const b = this.bounds;
    let hit = false;
    if (pos.x < b.minX + margin) { pos.x = b.minX + margin; hit = true; }
    if (pos.x > b.maxX - margin) { pos.x = b.maxX - margin; hit = true; }
    if (pos.z < b.minZ + margin) { pos.z = b.minZ + margin; hit = true; }
    if (pos.z > b.maxZ - margin) { pos.z = b.maxZ - margin; hit = true; }
    return hit;
  }

  inSafeZone(pos) {
    return this.safeZones.some((z) => Math.hypot(pos.x - z.x, pos.z - z.z) < z.r);
  }

  unload() {
    this.collision.removeOwner('level');
    for (const c of [...this.root.children]) {
      this.root.remove(c);
      c.traverse?.((o) => { if (o.isMesh && o.geometry && !Object.values(this._floatGeo || {}).includes(o.geometry)) o.geometry.dispose(); });
    }
    this.interactables = [];
    this.spawns = [];
    this.floaters = [];
    this.lightSpecs = [];
    this.animated = [];
    this.safeZones = [];
  }
}

