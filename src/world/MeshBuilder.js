// Acumula geometrias por material e funde tudo em poucos meshes por chunk.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { OLD_GROUND } from '../core/constants.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _e = new THREE.Euler();
const _c = new THREE.Color();

// escala de UV por material (metros por repetição da textura)
const UV_SCALE = {
  facade: [4, 3],
  wall: [3, 3],
  roof: [4, 4],
  tile: [2, 2],
  wood: [2, 2],
  metal: [2, 2],
  fungus: [1.5, 1.5],
};

export class MeshBuilder {
  constructor() {
    this.parts = new Map();
  }

  /**
   * Adiciona uma geometria. A geometria é consumida (transformada in-place).
   * opts: { x,y,z, rx,ry,rz, sx,sy,sz, color, jitter }
   */
  add(matKey, geo, opts = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    _e.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
    _q.setFromEuler(_e);
    _s.set(opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1);
    _p.set(opts.x || 0, opts.y || 0, opts.z || 0);
    _m.compose(_p, _q, _s);
    g.applyMatrix4(_m);
    g.deleteAttribute('uv1');

    // UV em espaço de mundo, projetada pela normal dominante
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const [su, sv] = UV_SCALE[matKey] || [2, 2];
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      let u, v;
      if (ny >= nx && ny >= nz) { u = x / su; v = z / sv; }
      else if (nx >= nz) { u = z / su; v = (y - OLD_GROUND) / sv; }
      else { u = x / su; v = (y - OLD_GROUND) / sv; }
      uv[i * 2] = u;
      uv[i * 2 + 1] = v;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));

    // cor por vértice (com leve variação)
    _c.set(opts.color ?? 0xffffff);
    const col = new Float32Array(pos.count * 3);
    const jitter = opts.jitter ?? 0;
    const k = 1 + (jitter ? (Math.random() - 0.5) * jitter : 0);
    for (let i = 0; i < pos.count; i++) {
      col[i * 3] = _c.r * k;
      col[i * 3 + 1] = _c.g * k;
      col[i * 3 + 2] = _c.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));

    if (!this.parts.has(matKey)) this.parts.set(matKey, []);
    this.parts.get(matKey).push(g);
    return g;
  }

  /** Caixa a partir dos limites (min/max). */
  boxMinMax(matKey, x0, y0, z0, x1, y1, z1, color, extra = {}) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    if (w <= 0 || h <= 0 || d <= 0) return;
    this.add(matKey, new THREE.BoxGeometry(w, h, d), { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, color, ...extra });
  }

  box(matKey, x, y, z, w, h, d, color, extra = {}) {
    this.add(matKey, new THREE.BoxGeometry(w, h, d), { x, y, z, color, ...extra });
  }

  build(materials, { castShadow = true, receiveShadow = true } = {}) {
    const group = new THREE.Group();
    for (const [key, geos] of this.parts) {
      if (!geos.length) continue;
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, materials[key] || materials.plain);
      mesh.castShadow = castShadow && key !== 'plant';
      mesh.receiveShadow = receiveShadow;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
    }
    this.parts.clear();
    return group;
  }
}
