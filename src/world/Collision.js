// Mundo físico simplificado: caixas alinhadas aos eixos (AABB) e rampas.
// Telhados, paredes, pranchas e entulho viram colliders num hash espacial.
import { STEP_HEIGHT } from '../core/constants.js';

const CELL = 8;
const cellKey = (ix, iz) => ix * 73856093 ^ iz * 19349663;

export class Collision {
  constructor() {
    this.cells = new Map();
    this.byOwner = new Map();
    this._stamp = 0;
  }

  /**
   * @param {object} c collider {minX,minY,minZ,maxX,maxY,maxZ, solid?, ramp?, tag?}
   * ramp: { axis: 'x'|'z', h0, h1 } altura do piso varia linearmente de min->max no eixo
   */
  add(c, owner = 'static') {
    c.solid = c.solid ?? !c.ramp;
    c.owner = owner;
    c._seen = 0;
    const x0 = Math.floor(c.minX / CELL), x1 = Math.floor(c.maxX / CELL);
    const z0 = Math.floor(c.minZ / CELL), z1 = Math.floor(c.maxZ / CELL);
    c._cells = [];
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const k = cellKey(ix, iz);
        let arr = this.cells.get(k);
        if (!arr) { arr = []; this.cells.set(k, arr); }
        arr.push(c);
        c._cells.push(k);
      }
    }
    if (!this.byOwner.has(owner)) this.byOwner.set(owner, []);
    this.byOwner.get(owner).push(c);
    return c;
  }

  removeOwner(owner) {
    const list = this.byOwner.get(owner);
    if (!list) return;
    for (const c of list) {
      for (const k of c._cells) {
        const arr = this.cells.get(k);
        if (!arr) continue;
        const i = arr.indexOf(c);
        if (i >= 0) arr.splice(i, 1);
        if (arr.length === 0) this.cells.delete(k);
      }
    }
    this.byOwner.delete(owner);
  }

  // Itera colliders únicos numa área
  query(minX, minZ, maxX, maxZ, fn) {
    const stamp = ++this._stamp;
    const x0 = Math.floor(minX / CELL), x1 = Math.floor(maxX / CELL);
    const z0 = Math.floor(minZ / CELL), z1 = Math.floor(maxZ / CELL);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const arr = this.cells.get(cellKey(ix, iz));
        if (!arr) continue;
        for (const c of arr) {
          if (c._seen === stamp) continue;
          c._seen = stamp;
          if (fn(c) === false) return;
        }
      }
    }
  }

  topAt(c, x, z) {
    if (!c.ramp) return c.maxY;
    const { axis, h0, h1 } = c.ramp;
    const t = axis === 'x' ? (x - c.minX) / (c.maxX - c.minX) : (z - c.minZ) / (c.maxZ - c.minZ);
    return h0 + (h1 - h0) * Math.min(1, Math.max(0, t));
  }

  /** Maior piso sob (x,z) cujo topo esteja abaixo de maxY. Retorna -Infinity se nada. */
  groundHeight(x, z, maxY = Infinity, radius = 0) {
    let best = -Infinity;
    this.query(x - radius, z - radius, x + radius, z + radius, (c) => {
      if (x + radius < c.minX || x - radius > c.maxX || z + radius < c.minZ || z - radius > c.maxZ) return;
      const cx = Math.min(Math.max(x, c.minX), c.maxX);
      const cz = Math.min(Math.max(z, c.minZ), c.maxZ);
      const top = this.topAt(c, cx, cz);
      if (top <= maxY && top > best) best = top;
    });
    return best;
  }

  /** Empurra um círculo (x,z,raio) para fora de paredes entre feetY+step e feetY+height. */
  resolve(pos, radius, height, stepHeight = STEP_HEIGHT) {
    let hit = false;
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      this.query(pos.x - radius, pos.z - radius, pos.x + radius, pos.z + radius, (c) => {
        if (!c.solid) return;
        if (c.maxY <= pos.y + stepHeight || c.minY >= pos.y + height) return;
        const nx = Math.min(Math.max(pos.x, c.minX), c.maxX);
        const nz = Math.min(Math.max(pos.z, c.minZ), c.maxZ);
        let dx = pos.x - nx, dz = pos.z - nz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= radius * radius) return;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          const push = radius - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        } else {
          // centro dentro da caixa: sai pelo lado mais próximo
          const l = pos.x - c.minX, r = c.maxX - pos.x, b = pos.z - c.minZ, f = c.maxZ - pos.z;
          const m = Math.min(l, r, b, f);
          if (m === l) pos.x = c.minX - radius;
          else if (m === r) pos.x = c.maxX + radius;
          else if (m === b) pos.z = c.minZ - radius;
          else pos.z = c.maxZ + radius;
        }
        moved = hit = true;
      });
      if (!moved) break;
    }
    return hit;
  }

  /** Existe parede sólida ocupando o volume vertical [y0,y1] no ponto? */
  blockedAt(x, z, y0, y1, radius = 0.2) {
    let blocked = false;
    this.query(x - radius, z - radius, x + radius, z + radius, (c) => {
      if (!c.solid) return;
      if (x + radius < c.minX || x - radius > c.maxX || z + radius < c.minZ || z - radius > c.maxZ) return;
      if (c.maxY > y0 && c.minY < y1) { blocked = true; return false; }
    });
    return blocked;
  }

  /** Raycast contra colliders sólidos. Retorna distância ou Infinity. */
  raycast(ox, oy, oz, dx, dy, dz, maxDist, ignoreRamps = true) {
    let best = maxDist;
    const ex = ox + dx * maxDist, ez = oz + dz * maxDist;
    const inv = [1 / dx, 1 / dy, 1 / dz];
    this.query(Math.min(ox, ex), Math.min(oz, ez), Math.max(ox, ex), Math.max(oz, ez), (c) => {
      if (ignoreRamps && !c.solid) return;
      let tmin = 0, tmax = best;
      const o = [ox, oy, oz];
      const mn = [c.minX, c.minY, c.minZ];
      const mx = [c.maxX, c.maxY, c.maxZ];
      for (let a = 0; a < 3; a++) {
        let t1 = (mn[a] - o[a]) * inv[a];
        let t2 = (mx[a] - o[a]) * inv[a];
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return;
      }
      if (tmin < best) best = tmin;
    });
    return best < maxDist ? best : Infinity;
  }

  lineOfSight(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < 1e-4) return true;
    return this.raycast(a.x, a.y, a.z, dx / d, dy / d, dz / d, d) === Infinity;
  }
}
