// Câmera de conceito: renderiza enquadramentos fixos da fase usando o motor real.
// Uso: /concept.html?shot=refugio  (veja SHOTS abaixo)
import * as THREE from 'three';
import { Collision } from '../world/Collision.js';
import { World } from '../world/World.js';
import { Environment } from '../world/Environment.js';
import { Water } from '../world/Water.js';
import { PostFX } from '../render/PostFX.js';
import { getLevel } from '../levels/levels.js';
import { createHumanoid, animateHumanoid, createWeaponMeshes, LOOKS } from '../characters/Humanoid.js';

const SHOTS = {
  refugio: { pos: [-276, 11, 47], look: [-289, 4.5, 31], hour: 16.8, rain: 0.35 },
  orelhao: { pos: [-277.6, 6.0, 23.2], look: [-281.2, 5.3, 25.2], hour: 17.4, rain: 0.3, fov: 50 },
  catedral: { pos: [-268, 8, 4], look: [-300, 10, -40], hour: 17.4, rain: 0.5 },
  pichacao: { pos: [-289.0, 6.9, -46.4], look: [-289.5, 6.6, -49.6], hour: 17.2, rain: 0.2, fov: 50 },
  canal: { pos: [-250, 1.2, -6], look: [-300, 2, -6], hour: 16.5, rain: 0.6 },
  contraluz: { pos: [-262, 1.6, 3], look: [-310, 6, -4], hour: 17.0, rain: 0.0 },
  aerea: { pos: [-200, 70, 90], look: [-290, 0, -20], hour: 16.8, rain: 0.2 },
  meiodia: { pos: [-276, 11, 47], look: [-289, 4.5, 31], hour: 12, rain: 0.0 },
  elenco: { pos: [-287.2, 5.6, 43.6], look: [-287.2, 4.95, 38.4], hour: 14.5, rain: 0.15, fov: 45, cast: true },
  noite: { pos: [-276, 11, 47], look: [-289, 4.5, 31], hour: 21, rain: 0.8 },
};

const params = new URLSearchParams(location.search);
const shot = SHOTS[params.get('shot')] || SHOTS.refugio;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = params.get('noshadow') ? false : true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(shot.fov || 62, innerWidth / innerHeight, 0.1, 1500);
camera.position.set(...shot.pos);
camera.lookAt(...shot.look);

const collision = new Collision();
const world = new World(scene, collision).load(getLevel('fase1'));
const env = new Environment(scene, renderer);
env.hour = shot.hour;
env.rain = env.targetRain = shot.rain;
env.nextLightning = 999;
const water = new Water(scene);
const post = params.get('raw') ? null : new PostFX(renderer, scene, camera);

const rigs = [];
if (shot.cast) {
  const cast = [
    ['tiao', { weapon: 'cano' }], ['jaci', {}], ['febril', { infected: true, hunch: 0.7 }],
    ['matraca', { infected: true, hunch: 1 }], ['afogado', { infected: true, hunch: 0.4 }],
  ];
  cast.forEach(([key, st], i) => {
    const rig = createHumanoid(LOOKS[key]);
    rig.root.position.set(-290.4 + i * 1.6, 4, 38.6);
    rig.root.rotation.y = 0.15 - i * 0.07;
    if (key === 'tiao') {
      const w = createWeaponMeshes();
      rig.arms.R.socket.add(w.pipe);
    }
    scene.add(rig.root);
    rigs.push([rig, st]);
  });
}

let t = 0;
const focus = new THREE.Vector3(...shot.look);
function frame() {
  t += 1 / 60;
  env.update(1 / 60, t, focus, 0);
  water.update(t, env, focus);
  world.update(1 / 60, t, focus);
  for (const [rig, st] of rigs) animateHumanoid(rig, { speed: 0, mode: 'ground', ...st }, 1 / 60);
  if (post) { post.update(t, env); post.render(); } else renderer.render(scene, camera);
}
for (let i = 0; i < 3; i++) frame();
window.__ready = true;
(function loop() { frame(); requestAnimationFrame(loop); })();
