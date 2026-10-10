// Água da cheia: turva, marrom-esverdeada, com ondulação, gotas de chuva e fresnel.
import * as THREE from 'three';

const vert = /* glsl */`
uniform float uTime;
varying vec3 vWorld;
varying float vWave;
#include <fog_pars_vertex>
void main() {
  vec3 p = position;
  vec4 world = modelMatrix * vec4(p, 1.0);
  float w = sin(world.x * 0.35 + uTime * 1.1) * 0.04 + sin(world.z * 0.27 - uTime * 0.8) * 0.05
          + sin((world.x + world.z) * 0.9 + uTime * 2.1) * 0.015;
  world.y += w;
  vWave = w;
  vWorld = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const frag = /* glsl */`
uniform float uTime;
uniform float uRain;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform float uFlash;
varying vec3 vWorld;
varying float vWave;
#include <fog_pars_fragment>

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// anéis de gotas de chuva
float ripples(vec2 uv, float t) {
  vec2 cell = floor(uv);
  vec2 f = fract(uv);
  float acc = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y));
    float h = hash(cell + o);
    vec2 c = o + vec2(hash(cell + o + 3.1), hash(cell + o + 7.7));
    float phase = fract(t * (0.8 + h * 0.6) + h);
    float d = length(f - c);
    float r = phase * 0.9;
    acc += smoothstep(0.06, 0.0, abs(d - r)) * (1.0 - phase);
  }
  return acc;
}
void main() {
  vec3 viewDir = normalize(cameraPosition - vWorld);
  vec2 uv = vWorld.xz;
  float n1 = noise(uv * 0.6 + vec2(uTime * 0.15, uTime * 0.07));
  float n2 = noise(uv * 2.3 - vec2(uTime * 0.25, -uTime * 0.11));
  float rp = ripples(uv * 1.8, uTime) * uRain;
  vec3 normal = normalize(vec3((n1 - 0.5) * 0.35 + (n2 - 0.5) * 0.18 + rp * 0.25, 1.0, (n2 - 0.5) * 0.3 + (n1 - 0.5) * 0.12 + rp * 0.2));
  float fres = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);
  vec3 base = mix(uDeep, uShallow, n1 * 0.6 + vWave * 2.0);
  // sujeira boiando
  float scum = smoothstep(0.6, 0.85, noise(uv * 0.25 + uTime * 0.01)) * smoothstep(0.3, 0.7, noise(uv * 1.7));
  base = mix(base, base * 1.8 + vec3(0.012, 0.012, 0.004), scum * 0.6);
  vec3 col = mix(base, uSkyColor, fres * 0.55 + 0.04);
  vec3 h = normalize(uSunDir + viewDir);
  float spec = pow(max(dot(normal, h), 0.0), 120.0);
  col += uSunColor * spec * 0.8;
  col += vec3(0.6, 0.65, 0.8) * uFlash * fres;
  col += vec3(rp * 0.06);
  float alpha = mix(0.86, 0.97, fres);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export class Water {
  constructor(scene) {
    this.uniforms = THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 }, uRain: { value: 0.5 },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color(1, 1, 1) },
        uSkyColor: { value: new THREE.Color(0.5, 0.5, 0.5) },
        uDeep: { value: new THREE.Color(0x1d2416) }, uShallow: { value: new THREE.Color(0x343a22) },
        uFlash: { value: 0 },
      },
    ]);
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, uniforms: this.uniforms,
      transparent: true, fog: true, depthWrite: true,
    });
    const geo = new THREE.PlaneGeometry(1200, 1200, 200, 200);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.receiveShadow = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
  }

  update(t, env, focus) {
    const u = this.uniforms;
    u.uTime.value = t;
    u.uRain.value = env.rain;
    u.uSunDir.value.copy(env.skyUniforms.uSunDir.value);
    u.uSunColor.value.copy(env.sun.color).multiplyScalar(env.sun.intensity * 0.5);
    u.uSkyColor.value.copy(env.skyUniforms.uHorizon.value).lerp(env.skyUniforms.uTop.value, 0.4).multiplyScalar(0.55);
    u.uFlash.value = env.skyUniforms.uFlash.value;
    const dark = env.darkness;
    u.uDeep.value.setHex(0x1d2416).multiplyScalar(1 - dark * 0.75);
    u.uShallow.value.setHex(0x343a22).multiplyScalar(1 - dark * 0.75);
    // segue o jogador em passos para não "nadar" a textura
    this.mesh.position.x = Math.round(focus.x / 6) * 6;
    this.mesh.position.z = Math.round(focus.z / 6) * 6;
  }
}
