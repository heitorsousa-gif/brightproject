// Céu, sol, neblina, chuva e relâmpagos. O clima afeta a jogabilidade:
// chuva forte = mais umidade = infectados mais agressivos.
import * as THREE from 'three';

const skyVert = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = gl_Position.w; // sempre no fundo
}`;

const skyFrag = /* glsl */`
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uTime;
uniform float uCloud;
uniform float uFlash;
varying vec3 vDir;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += noise(p) * a; p *= 2.03; a *= 0.5; }
  return s;
}
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.2, 1.0);
  vec3 col = mix(uHorizon, uTop, pow(max(h, 0.0), 0.6));
  float sun = max(dot(d, uSunDir), 0.0);
  col += uSunColor * (pow(sun, 8.0) * 0.25 + pow(sun, 200.0) * 1.5) * (1.0 - uCloud * 0.85);
  // nuvens carregadas
  vec2 uv = d.xz / max(d.y + 0.15, 0.05) * 0.6 + vec2(uTime * 0.004, uTime * 0.002);
  float c = fbm(uv * 1.5);
  float cover = smoothstep(0.35 - uCloud * 0.3, 0.75, c);
  vec3 cloudCol = mix(uHorizon * 0.9, uTop * 0.6 + vec3(0.04), c) + uSunColor * pow(sun, 3.0) * 0.15;
  col = mix(col, cloudCol, cover * smoothstep(-0.05, 0.2, d.y) * (0.5 + uCloud * 0.5));
  col += vec3(0.7, 0.75, 0.9) * uFlash * (0.5 + c);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

// paleta por hora do dia: [hora, topo, horizonte, sol, intensidade sol, ambiente]
const PALETTE = [
  [0, 0x05070c, 0x10141a, 0x334466, 0.0, 0.10],
  [5, 0x0d1320, 0x3a3a40, 0x885533, 0.1, 0.18],
  [6.5, 0x3a4a5a, 0xc08a5a, 0xffaa66, 0.8, 0.45],
  [9, 0x5a7088, 0xa8aaa0, 0xfff0d8, 1.6, 0.7],
  [13, 0x5f7890, 0xb0b0a8, 0xfff6e8, 1.9, 0.8],
  [16.5, 0x56687a, 0x9a9a8a, 0xffe0b0, 1.5, 0.7],
  [17.6, 0x47566a, 0x9a8a74, 0xffc890, 1.1, 0.6],
  [18.4, 0x2e3546, 0x8a6650, 0xff9a5a, 0.6, 0.42],
  [19.3, 0x0e1220, 0x2a2228, 0x553344, 0.05, 0.16],
  [24, 0x05070c, 0x10141a, 0x334466, 0.0, 0.10],
];

const tmpA = new THREE.Color(), tmpB = new THREE.Color();

function samplePalette(hour) {
  let i = 0;
  while (i < PALETTE.length - 2 && PALETTE[i + 1][0] <= hour) i++;
  const a = PALETTE[i], b = PALETTE[i + 1];
  const t = (hour - a[0]) / (b[0] - a[0]);
  const lerpC = (ia) => tmpA.setHex(a[ia]).lerp(tmpB.setHex(b[ia]), t).clone();
  return { top: lerpC(1), horizon: lerpC(2), sun: lerpC(3), sunI: a[4] + (b[4] - a[4]) * t, amb: a[5] + (b[5] - a[5]) * t };
}

export class Environment {
  constructor(scene, renderer) {
    this.scene = scene;
    this.hour = 17;
    this.rain = 0.5;
    this.targetRain = 0.5;
    this.flash = 0;
    this.nextLightning = 8;
    this.onThunder = null;

    this.skyUniforms = {
      uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color() },
      uTime: { value: 0 }, uCloud: { value: 0.7 }, uFlash: { value: 0 },
    };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(900, 32, 16),
      new THREE.ShaderMaterial({ vertexShader: skyVert, fragmentShader: skyFrag, uniforms: this.skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false })
    );
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    this.sky = sky;
    scene.add(sky);

    scene.fog = new THREE.FogExp2(0x8a8a80, 0.012);

    this.hemi = new THREE.HemisphereLight(0xb0b8c0, 0x3a3a2a, 0.6);
    scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffffff, 1.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 220;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    scene.add(this.sun);
    scene.add(this.sun.target);

    this.buildRain();
  }

  buildRain() {
    const N = 7000;
    const pos = new Float32Array(N * 6);
    this.rainSpeed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * 60, y = Math.random() * 30, z = (Math.random() - 0.5) * 60;
      pos.set([x, y, z, x + 0.03, y - 0.6, z + 0.02], i * 6);
      this.rainSpeed[i] = 22 + Math.random() * 8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rainMat = new THREE.LineBasicMaterial({ color: 0x9aa4ae, transparent: true, opacity: 0.35, depthWrite: false });
    this.rainLines = new THREE.LineSegments(geo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);
  }

  get isNight() { return this.hour < 5.5 || this.hour > 19; }

  /** 0 = dia claro, 1 = noite fechada */
  get darkness() {
    const p = samplePalette(this.hour);
    return 1 - Math.min(1, p.amb / 0.8);
  }

  update(dt, t, focus, timeScale = 1) {
    this.hour = (this.hour + (dt * timeScale) / 60) % 24; // 1 min real = 1 h de jogo * timeScale
    this.rain += (this.targetRain - this.rain) * Math.min(1, dt * 0.2);

    const p = samplePalette(this.hour);
    const sunAngle = ((this.hour - 6) / 12) * Math.PI;
    const sunDir = new THREE.Vector3(Math.cos(sunAngle) * 0.8, Math.max(0.08, Math.sin(sunAngle)), 0.45).normalize();
    // à noite a "luz direcional" vira luar azulado
    const night = this.hour < 6 || this.hour > 18.6;
    if (night) sunDir.set(-0.3, 0.8, 0.4).normalize();

    const cloud = 0.55 + this.rain * 0.45;
    this.skyUniforms.uTop.value.copy(p.top).multiplyScalar(1 - this.rain * 0.35);
    this.skyUniforms.uHorizon.value.copy(p.horizon).lerp(new THREE.Color(0x6a6e70), this.rain * 0.4);
    this.skyUniforms.uSunDir.value.copy(sunDir);
    this.skyUniforms.uSunColor.value.copy(p.sun);
    this.skyUniforms.uTime.value = t;
    this.skyUniforms.uCloud.value = cloud;

    // relâmpagos
    this.nextLightning -= dt;
    if (this.rain > 0.45 && this.nextLightning <= 0) {
      this.flash = 1;
      this.nextLightning = 6 + Math.random() * (30 - this.rain * 18);
      const delay = 0.4 + Math.random() * 2.5;
      setTimeout(() => this.onThunder?.(this.rain), delay * 1000);
    }
    this.flash = Math.max(0, this.flash - dt * (this.flash > 0.5 ? 6 : 2.5));
    const flicker = this.flash > 0 ? this.flash * (0.6 + Math.random() * 0.4) : 0;
    this.skyUniforms.uFlash.value = flicker;

    this.sun.color.copy(night ? new THREE.Color(0x5a6a90) : p.sun);
    this.sun.intensity = (night ? 0.25 : p.sunI) * (1 - this.rain * 0.45) + flicker * 2.5;
    this.sun.position.copy(focus).addScaledVector(sunDir, 100);
    this.sun.target.position.copy(focus);
    // estabiliza a sombra (snap em texels) para evitar tremulação
    const texel = 90 / 2048;
    this.sun.position.x = Math.round(this.sun.position.x / texel) * texel;
    this.sun.position.z = Math.round(this.sun.position.z / texel) * texel;

    this.hemi.intensity = p.amb * 0.9 + flicker * 0.8 + 0.06;
    this.hemi.color.copy(p.top).lerp(new THREE.Color(0xc8ccd0), 0.5);
    this.hemi.groundColor.setHex(0x2a2a20);

    const fogCol = p.horizon.clone().lerp(new THREE.Color(0x707468), 0.3 + this.rain * 0.3).multiplyScalar(0.85 + flicker * 0.4);
    this.scene.fog.color.copy(fogCol);
    this.scene.fog.density = 0.008 + this.rain * 0.012 + (night ? 0.004 : 0);
    this.sky.position.copy(focus);

    // chuva acompanhando a câmera
    const pos = this.rainLines.geometry.attributes.position.array;
    const n = this.rainSpeed.length;
    const active = Math.floor(n * this.rain);
    for (let i = 0; i < n; i++) {
      const o = i * 6;
      if (i >= active) { pos[o + 1] = pos[o + 4] = -999; continue; }
      let y = pos[o + 1] - this.rainSpeed[i] * dt;
      if (y < -2) {
        y += 30 + Math.random() * 4;
        pos[o] = (Math.random() - 0.5) * 60; pos[o + 2] = (Math.random() - 0.5) * 60;
        pos[o + 3] = pos[o] + 0.03; pos[o + 5] = pos[o + 2] + 0.02;
      }
      pos[o + 1] = y; pos[o + 4] = y - 0.6;
    }
    this.rainLines.geometry.attributes.position.needsUpdate = true;
    this.rainLines.position.set(focus.x, focus.y - 8, focus.z);
    this.rainMat.opacity = 0.25 + this.rain * 0.2;
    this.rainMat.color.copy(p.horizon).lerp(new THREE.Color(0xb0b8c0), 0.5);
  }
}
