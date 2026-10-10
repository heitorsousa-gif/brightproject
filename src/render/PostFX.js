// Pós-processamento cinematográfico: bloom suave, raios de sol em espaço de
// tela, gradação de cor (sombras esverdeadas, altas luzes quentes), vinheta,
// granulação de filme e letterbox. Também cuida do "modo escuta".
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const GradeShader = {
  name: 'LodoGrade',
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uSunScreen: { value: new THREE.Vector2(0.5, 0.5) },
    uSunVisible: { value: 0 },
    uSunColor: { value: new THREE.Color(1, 0.9, 0.7) },
    uLetterbox: { value: 0.1 },
    uListen: { value: 0 },
    uDamage: { value: 0 },
    uLowHealth: { value: 0 },
    uAspect: { value: 16 / 9 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uSunScreen;
    uniform float uSunVisible;
    uniform vec3 uSunColor;
    uniform float uLetterbox;
    uniform float uListen;
    uniform float uDamage;
    uniform float uLowHealth;
    uniform float uAspect;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;

      // raios de sol: amostra em direção ao sol acumulando o que é céu claro
      if (uSunVisible > 0.01) {
        vec2 dir = (uSunScreen - vUv) / 28.0;
        vec2 p = vUv;
        float acc = 0.0, decay = 1.0;
        for (int i = 0; i < 28; i++) {
          p += dir;
          vec3 s = texture2D(tDiffuse, clamp(p, 0.0, 1.0)).rgb;
          float b = max(dot(s, vec3(0.333)) - 0.62, 0.0);
          acc += b * decay;
          decay *= 0.95;
        }
        col += uSunColor * acc * 0.09 * uSunVisible;
      }

      // gradação: levanta sombras para verde-petróleo, esquenta altas luzes
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 shadowTint = vec3(0.86, 1.0, 0.94);
      vec3 highTint = vec3(1.06, 1.0, 0.9);
      col *= mix(shadowTint, highTint, smoothstep(0.15, 0.75, luma));
      col = mix(vec3(luma), col, 0.86); // leve dessaturação
      col = col * 1.04 - 0.012;          // contraste
      col = max(col, vec3(0.0));

      // modo escuta / pouca vida: dessatura e escurece
      float desat = max(uListen * 0.95, uLowHealth * 0.6);
      luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(luma) * mix(1.0, 0.55, uListen), desat);
      col = mix(col, col * vec3(1.0, 0.35, 0.3) + vec3(0.12, 0.0, 0.0), uDamage * 0.5);

      // vinheta
      vec2 c = vUv - 0.5;
      c.x *= uAspect;
      float vig = smoothstep(1.15, 0.35, length(c));
      col *= mix(0.55, 1.0, vig);

      // granulação de filme
      float g = hash(vUv * vec2(1920.0, 1080.0) + fract(uTime * 7.0) * 100.0) - 0.5;
      col += g * 0.035;

      // letterbox cinematográfico
      float bar = step(vUv.y, uLetterbox) + step(1.0 - uLetterbox, vUv.y);
      col = mix(col, vec3(0.0), bar);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class PostFX {
  constructor(renderer, scene, camera, { bloom = true } = {}) {
    this.renderer = renderer;
    this.camera = camera;
    const size = renderer.getSize(new THREE.Vector2());
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    if (bloom) {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.35, 0.6, 0.85);
      this.composer.addPass(this.bloom);
    }
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.uniforms = this.grade.uniforms;
    this.uniforms.uAspect.value = size.x / size.y;
    this._v = new THREE.Vector3();
  }

  setSize(w, h) {
    this.composer.setSize(w, h);
    this.uniforms.uAspect.value = w / h;
  }

  update(t, env) {
    const u = this.uniforms;
    u.uTime.value = t;
    // posição do sol na tela para os raios
    const sunDir = env.skyUniforms.uSunDir.value;
    const v = this._v.copy(this.camera.position).addScaledVector(sunDir, 500).project(this.camera);
    const camDir = this.camera.getWorldDirection(new THREE.Vector3());
    const facing = camDir.dot(sunDir);
    u.uSunScreen.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
    const onScreen = facing > 0 ? THREE.MathUtils.smoothstep(facing, 0.2, 0.75) : 0;
    u.uSunVisible.value = onScreen * (1 - env.darkness) * (1 - env.rain * 0.5);
    u.uSunColor.value.copy(env.sun.color);
  }

  render() {
    this.composer.render();
  }
}
