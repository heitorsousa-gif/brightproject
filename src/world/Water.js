// Água da cheia: escura e espelhada (reflexo planar real), com ondulação,
// gotas de chuva, lentilha-d'água e fresnel. Base: Reflector do three.js.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

const vert = /* glsl */`
uniform float uTime;
uniform mat4 textureMatrix;
varying vec3 vWorld;
varying vec4 vReflUv;
varying float vWave;
#include <fog_pars_vertex>
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  float w = sin(world.x * 0.35 + uTime * 1.1) * 0.03 + sin(world.z * 0.27 - uTime * 0.8) * 0.035
          + sin((world.x + world.z) * 0.9 + uTime * 2.1) * 0.01;
  world.y += w;
  vWave = w;
  vWorld = world.xyz;
  vReflUv = textureMatrix * vec4(position, 1.0);
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const frag = /* glsl */`
uniform sampler2D tDiffuse;
uniform vec3 color;
uniform float uTime;
uniform float uRain;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uDeep;
uniform vec3 uWeed;
uniform float uFlash;
uniform float uReflect;
varying vec3 vWorld;
varying vec4 vReflUv;
varying float vWave;
#include <fog_pars_fragment>

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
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
    acc += smoothstep(0.05, 0.0, abs(d - phase * 0.8)) * (1.0 - phase);
  }
  return acc;
}
void main() {
  vec3 viewDir = normalize(cameraPosition - vWorld);
  vec2 uv = vWorld.xz;
  float n1 = noise(uv * 0.5 + vec2(uTime * 0.12, uTime * 0.05));
  float n2 = noise(uv * 2.1 - vec2(uTime * 0.2, -uTime * 0.09));
  float rp = ripples(uv * 1.6, uTime) * uRain;
  vec2 distort = vec2((n1 - 0.5) * 0.25 + (n2 - 0.5) * 0.12 + rp * 0.35, (n2 - 0.5) * 0.2 + rp * 0.3);
  vec3 normal = normalize(vec3(distort.x, 1.0, distort.y));

  // lentilha-d'água: manchas verdes que quebram o espelho
  float weed = smoothstep(0.6, 0.74, noise(uv * 0.14) * 0.6 + noise(uv * 0.9) * 0.4);
  float speck = step(0.55, noise(uv * 9.0)) * weed;

  vec4 ruv = vReflUv;
  ruv.xy += distort * 0.45 * (1.0 - weed);
  vec3 refl = texture2DProj(tDiffuse, ruv).rgb;

  float fres = 0.08 + 0.92 * pow(1.0 - max(dot(viewDir, normal), 0.0), 4.0);
  vec3 col = mix(uDeep, refl, clamp(fres * uReflect + 0.25, 0.0, 0.92));
  vec3 weedCol = uWeed * (0.7 + speck * 0.4 + n2 * 0.3);
  col = mix(col, weedCol, weed * 0.75);

  vec3 h = normalize(uSunDir + viewDir);
  col += uSunColor * pow(max(dot(normal, h), 0.0), 160.0) * 0.6 * (1.0 - weed);
  col += vec3(0.6, 0.65, 0.8) * uFlash * fres * 0.5;
  col += vec3(rp * 0.03);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export class Water {
  constructor(scene, { resolution = 0.5 } = {}) {
    const shader = {
      name: 'AguaDaCheia',
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          tDiffuse: { value: null }, color: { value: new THREE.Color() }, textureMatrix: { value: null },
          uTime: { value: 0 }, uRain: { value: 0.5 },
          uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color(1, 1, 1) },
          uDeep: { value: new THREE.Color(0x0e1309) }, uWeed: { value: new THREE.Color(0x2c3f16) },
          uFlash: { value: 0 }, uReflect: { value: 0.85 },
        },
      ]),
      vertexShader: vert,
      fragmentShader: frag,
    };
    const geo = new THREE.PlaneGeometry(900, 900, 160, 160);
    this.mesh = new Reflector(geo, {
      shader,
      textureWidth: Math.floor(innerWidth * resolution),
      textureHeight: Math.floor(innerHeight * resolution),
      clipBias: 0.02,
      multisample: 0,
    });
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.material.fog = true;
    this.mesh.renderOrder = 1;
    this.uniforms = this.mesh.material.uniforms;
    scene.add(this.mesh);
  }

  update(t, env, focus) {
    const u = this.uniforms;
    u.uTime.value = t;
    u.uRain.value = env.rain;
    u.uSunDir.value.copy(env.skyUniforms.uSunDir.value);
    u.uSunColor.value.copy(env.sun.color).multiplyScalar(env.sun.intensity * 0.5);
    u.uFlash.value = env.skyUniforms.uFlash.value;
    const dark = env.darkness;
    u.uDeep.value.setHex(0x0e1309).multiplyScalar(1 - dark * 0.6);
    u.uWeed.value.setHex(0x2c3f16).multiplyScalar(0.25 + (1 - dark) * 0.75);
    this.mesh.position.x = Math.round(focus.x / 6) * 6;
    this.mesh.position.z = Math.round(focus.z / 6) * 6;
  }
}
