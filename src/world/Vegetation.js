// Vegetação retomando a cidade: mato nas lajes, trepadeiras escorrendo pelas
// fachadas e aguapé (Eichhornia, a praga real do Poti) boiando nos canais.
// Tudo instanciado: milhares de elementos em poucos draw calls.
import * as THREE from 'three';
import { mulberry32 } from '../core/rng.js';

const windUniforms = { uWindTime: { value: 0 } };

function addWind(material, strength, mode) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniforms.uWindTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          float k = ${mode === 'top' ? 'uv.y * uv.y' : '(1.0 - uv.y)'};
          float w = sin(uWindTime * 1.7 + wp.x * 0.35 + wp.z * 0.21) * 0.6 + sin(uWindTime * 3.1 + wp.x * 1.3) * 0.25;
          transformed.x += w * k * ${strength.toFixed(3)};
          transformed.z += w * k * ${(strength * 0.6).toFixed(3)};
        }`);
  };
  material.customProgramCacheKey = () => `wind-${mode}-${strength}`;
}

function canvasTex(draw, w = 256, h = 256) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function grassTexture() {
  const rng = mulberry32(5);
  return canvasTex((ctx, w, h) => {
    for (let i = 0; i < 110; i++) {
      const x = rng() * w;
      const hh = h * (0.35 + rng() * 0.65);
      const bend = (rng() - 0.5) * 50;
      const g = 90 + rng() * 70;
      ctx.strokeStyle = `rgb(${50 + rng() * 40},${g},${30 + rng() * 25})`;
      ctx.lineWidth = 1.5 + rng() * 3;
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.quadraticCurveTo(x + bend * 0.3, h - hh * 0.6, x + bend, h - hh);
      ctx.stroke();
    }
    // capim seco misturado
    for (let i = 0; i < 25; i++) {
      const x = rng() * w;
      ctx.strokeStyle = `rgb(${150 + rng() * 40},${130 + rng() * 30},${70})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + (rng() - 0.5) * 40, h - h * (0.3 + rng() * 0.5));
      ctx.stroke();
    }
  });
}

function vineTexture() {
  const rng = mulberry32(9);
  return canvasTex((ctx, w, h) => {
    // fios de trepadeira descendo, folhas ao longo
    for (let s = 0; s < 14; s++) {
      let x = rng() * w;
      const len = h * (0.4 + rng() * 0.6);
      ctx.strokeStyle = 'rgba(60,70,35,0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      const pts = [];
      for (let y = 0; y < len; y += 6) {
        x += (rng() - 0.5) * 4;
        ctx.lineTo(x, y);
        pts.push([x, y]);
      }
      ctx.stroke();
      for (const [px, py] of pts) {
        const density = 1 - py / len * 0.6;
        if (rng() > density) continue;
        for (let k = 0; k < 2; k++) {
          const g = 80 + rng() * 80;
          ctx.fillStyle = `rgb(${40 + rng() * 40},${g},${25 + rng() * 25})`;
          ctx.beginPath();
          ctx.ellipse(px + (rng() - 0.5) * 16, py + rng() * 6, 4 + rng() * 5, 3 + rng() * 3, rng() * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // massa densa no topo (onde a planta nasce)
    for (let i = 0; i < 260; i++) {
      const y = Math.pow(rng(), 2.5) * h * 0.35;
      const g = 70 + rng() * 90;
      ctx.fillStyle = `rgb(${35 + rng() * 40},${g},${20 + rng() * 30})`;
      ctx.beginPath();
      ctx.ellipse(rng() * w, y, 5 + rng() * 7, 4 + rng() * 4, rng() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 256, 512);
}

function hyacinthGeometry() {
  // roseta de folhas arredondadas + espiga de flor lilás
  const geos = [];
  const leaf = new THREE.CircleGeometry(0.22, 8);
  leaf.rotateX(-Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const g = leaf.clone();
    const a = (i / 6) * Math.PI * 2;
    g.rotateX(0.5);
    g.translate(0, 0.05, 0.13);
    g.rotateY(a);
    geos.push(g);
  }
  const merged = mergeSimple(geos);
  // cor por vértice: folhas verdes
  const col = new Float32Array(merged.attributes.position.count * 3);
  for (let i = 0; i < col.length; i += 3) { col[i] = 0.18; col[i + 1] = 0.36; col[i + 2] = 0.12; }
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return merged;
}

function mergeSimple(geos) {
  let count = 0;
  for (const g of geos) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  let o = 0;
  const indices = [];
  for (const g of geos) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    uv.set(g.attributes.uv.array, o * 2);
    if (g.index) for (const i of g.index.array) indices.push(i + o);
    o += g.attributes.position.count;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  m.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (indices.length) m.setIndex(indices);
  return m;
}

export class Vegetation {
  constructor() {
    this.grass = [];
    this.vines = [];
    this.hyacinth = [];
    this.flowers = [];
    this.group = new THREE.Group();
  }

  /** Mato em tufos sobre uma laje retangular. */
  addRoofGrass(rng, x0, z0, x1, z1, top, amount = 1) {
    const area = (x1 - x0) * (z1 - z0);
    const n = Math.floor(area * 0.22 * amount);
    // tufos concentrados nas bordas e cantos (onde a terra acumula)
    for (let i = 0; i < n; i++) {
      let x = x0 + 0.3 + rng() * (x1 - x0 - 0.6);
      let z = z0 + 0.3 + rng() * (z1 - z0 - 0.6);
      if (rng() < 0.65) {
        const side = Math.floor(rng() * 4);
        if (side === 0) x = x0 + 0.3 + rng() * 1.2;
        if (side === 1) x = x1 - 0.3 - rng() * 1.2;
        if (side === 2) z = z0 + 0.3 + rng() * 1.2;
        if (side === 3) z = z1 - 0.3 - rng() * 1.2;
      }
      const s = 0.5 + rng() * 0.9;
      this.grass.push([x, top, z, rng() * Math.PI, s]);
    }
  }

  /** Cortina de trepadeira descendo de (x,top,z) numa fachada. side: normal da parede. */
  addVine(x, top, z, nx, nz, width, length) {
    this.vines.push([x + nx * 0.06, top + 0.25, z + nz * 0.06, Math.atan2(nx, nz), width, length]);
  }

  addVinesOnLot(rng, x0, z0, x1, z1, top, chance = 0.55) {
    if (top < 1) return;
    const sides = [
      [x0, (z0 + z1) / 2, -1, 0, z1 - z0], [x1, (z0 + z1) / 2, 1, 0, z1 - z0],
      [(x0 + x1) / 2, z0, 0, -1, x1 - x0], [(x0 + x1) / 2, z1, 0, 1, x1 - x0],
    ];
    for (const [cx, cz, nx, nz, span] of sides) {
      if (rng() > chance) continue;
      const count = 1 + Math.floor(rng() * Math.min(4, span / 3));
      for (let i = 0; i < count; i++) {
        const off = (rng() - 0.5) * (span - 2.5);
        const w = 1.5 + rng() * 2.5;
        const len = Math.min(top + 0.3, 2 + rng() * (top + 2));
        this.addVine(cx + (nz !== 0 ? off : 0), top, cz + (nx !== 0 ? off : 0), nx, nz, w, len);
      }
    }
  }

  /** Mancha de aguapé boiando. */
  addHyacinthPatch(rng, x, z, radius, density = 1) {
    const n = Math.floor(radius * radius * 3.5 * density);
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * radius;
      const px = x + Math.cos(a) * r * 1.4, pz = z + Math.sin(a) * r;
      const s = 0.7 + rng() * 0.8;
      this.hyacinth.push([px, 0.05, pz, rng() * 6, s]);
      if (rng() < 0.12) this.flowers.push([px, 0.18 * s, pz, s]);
    }
  }

  build() {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), e = new THREE.Euler();

    if (this.grass.length) {
      // dois quads cruzados
      const quad = new THREE.PlaneGeometry(1, 0.7);
      quad.translate(0, 0.35, 0);
      const q2 = quad.clone().rotateY(Math.PI / 2);
      const geo = mergeSimple([quad, q2]);
      const mat = new THREE.MeshStandardMaterial({ map: grassTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 });
      addWind(mat, 0.12, 'top');
      const mesh = new THREE.InstancedMesh(geo, mat, this.grass.length);
      this.grass.forEach(([x, y, z, r, s], i) => {
        p.set(x, y, z); q.setFromEuler(e.set(0, r, 0)); sc.set(s, s * (0.8 + (i % 5) * 0.1), s);
        mesh.setMatrixAt(i, m4.compose(p, q, sc));
      });
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }

    if (this.vines.length) {
      const geo = new THREE.PlaneGeometry(1, 1);
      geo.translate(0, -0.5, 0);
      const mat = new THREE.MeshStandardMaterial({ map: vineTexture(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.85 });
      addWind(mat, 0.05, 'hang');
      const mesh = new THREE.InstancedMesh(geo, mat, this.vines.length);
      this.vines.forEach(([x, y, z, ry, w, len], i) => {
        p.set(x, y, z); q.setFromEuler(e.set(0, ry, 0)); sc.set(w, len, 1);
        mesh.setMatrixAt(i, m4.compose(p, q, sc));
      });
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }

    if (this.hyacinth.length) {
      const geo = hyacinthGeometry();
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide });
      const mesh = new THREE.InstancedMesh(geo, mat, this.hyacinth.length);
      const tint = new THREE.Color();
      this.hyacinth.forEach(([x, y, z, r, s], i) => {
        p.set(x, y, z); q.setFromEuler(e.set(0, r, 0)); sc.set(s, s, s);
        mesh.setMatrixAt(i, m4.compose(p, q, sc));
        tint.setRGB(0.8 + (i % 7) * 0.05, 0.85 + (i % 3) * 0.08, 0.7 + (i % 5) * 0.06);
        mesh.setColorAt(i, tint);
      });
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.hyacinthMesh = mesh;
    }

    if (this.flowers.length) {
      const geo = new THREE.ConeGeometry(0.05, 0.22, 6);
      const mat = new THREE.MeshStandardMaterial({ color: 0xb59ad8, roughness: 0.6, emissive: 0x1a1028 });
      const mesh = new THREE.InstancedMesh(geo, mat, this.flowers.length);
      this.flowers.forEach(([x, y, z, s], i) => {
        p.set(x, y + 0.05, z); q.identity(); sc.set(s, s, s);
        mesh.setMatrixAt(i, m4.compose(p, q, sc));
      });
      this.group.add(mesh);
    }
    return this.group;
  }

  static update(t) {
    windUniforms.uWindTime.value = t;
  }
}
