/**
 * RENDERIZAÇÃO + interação 3D.
 *
 * Responsável apenas por desenhar o estado e converter cliques/arrastos em
 * mutações do estado. Nenhuma medida é calculada aqui: tudo vem pronto de
 * store.state.runtime e das medidas das construções.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { createOverlay } from './overlay.js';
import {
  angleArcPoints,
  angleSector,
  rulerDimension,
  setLineResolution,
  lineMaterial,
  makeGroundPolygon,
  makeLine,
  makeLoop,
  makeVerticalPlane,
  rightAngleMark,
  toVector3,
} from './draw.js';
import * as F from '../core/format.js';
import { sunPosition } from '../core/solar.js';
import { add, normalize, scale, sub, v3 } from '../core/vec3.js';
import { handlePointPick, toolById } from '../tools/index.js';
import { facadeTexture, groundTexture, roofTexture, stoneTexture, sunGlowTexture } from './textures.js';
import { getTheme, onThemeChange } from '../ui/theme.js';

/* Cores das construções: iguais nos dois temas, ajustadas para contraste. */
const COLORS = {
  observer: 0x2f9ed8,
  point: 0x1f2733,
  anchor: 0x2f7fb8,
  derived: 0xd98324,
  selected: 0x0e9f6e,
  segment: 0x0f9d76,
  angle: 0xd98324,
  distance: 0x2f7fb8,
  projection: 0xd6455d,
  ray: 0xe8a020,
  ruler: 0x0f766e,
  triangle: 0x7a5af5,
  plane: 0x2aa8b8,
  helper: 0x8a94a6,
};

/* Céu, terreno e grade mudam com o tema da interface. */
const SCENE_THEMES = {
  claro: {
    sky: 0xdfe7f0,
    fog: 0xdfe7f0,
    ground: 0xd9dfd9,
    gridFine: 0xc3c8d0,
    gridCoarse: 0x98a1b0,
    shadow: 0x39404f,
    shadowOpacity: 0.42,
    hemiSky: 0xf2f6ff,
    hemiGround: 0xc4c9c2,
    ambient: 0.55,
    pointLight: 0xffffff,
  },
  escuro: {
    sky: 0x11151f,
    fog: 0x11151f,
    ground: 0x242c3a,
    gridFine: 0x3a4358,
    gridCoarse: 0x55617d,
    shadow: 0x080c14,
    shadowOpacity: 0.45,
    hemiSky: 0x9bb8ff,
    hemiGround: 0x2a2f3a,
    ambient: 0.28,
    pointLight: 0xffffff,
  },
};

export function createViewport(container, store) {
  /* ---------------- infraestrutura ---------------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  /* Sombra única: a sombra desenhada é a calculada geometricamente (interseção
     do raio solar com o chão). O mapa de sombras do WebGL produzia uma segunda
     mancha, ligeiramente diferente da matemática, então fica desligado. */
  renderer.shadowMap.enabled = false;
  container.appendChild(renderer.domElement);

  let palette = SCENE_THEMES[getTheme()] || SCENE_THEMES.claro;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(palette.sky);
  scene.fog = new THREE.Fog(palette.fog, 180, 460);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000);
  camera.position.set(42, 30, 52);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 6, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI / 2 - 0.02; // não passar abaixo do chão
  controls.minDistance = 4;
  controls.maxDistance = 400;

  const overlay = createOverlay(container);

  /* ---------------- luzes ---------------- */
  const hemi = new THREE.HemisphereLight(palette.hemiSky, palette.hemiGround, 0.55);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0xffffff, palette.ambient);
  scene.add(ambient);

  const sunLight = new THREE.DirectionalLight(0xfff8ec, 2.0);
  scene.add(sunLight);
  scene.add(sunLight.target);

  /* ---------------- chão, grade e eixos ---------------- */
  const groundMap = groundTexture();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    new THREE.MeshStandardMaterial({
      color: palette.ground,
      map: groundMap,
      roughness: 0.98,
      metalness: 0,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.name = 'ground';
  scene.add(ground);

  const gridFine = new THREE.GridHelper(200, 200, palette.gridFine, palette.gridFine);
  gridFine.position.y = 0.005;
  gridFine.material.transparent = true;
  gridFine.material.opacity = 0.35;
  scene.add(gridFine);
  const gridCoarse = new THREE.GridHelper(200, 20, palette.gridCoarse, palette.gridCoarse);
  gridCoarse.position.y = 0.008;
  gridCoarse.material.transparent = true;
  gridCoarse.material.opacity = 0.7;
  scene.add(gridCoarse);

  const axes = new THREE.Group();
  const axisSpec = [
    { dir: v3(1, 0, 0), color: 0xff6b6b, label: 'X' },
    { dir: v3(0, 1, 0), color: 0x8ce99a, label: 'Y' },
    { dir: v3(0, 0, 1), color: 0x74c0fc, label: 'Z' },
  ];
  const axisLabels = [];
  for (const a of axisSpec) {
    axes.add(
      makeLine([v3(0, 0.01, 0), scale(a.dir, 24)], lineMaterial(a.color, { opacity: 0.55, width: 1.5, onTop: false })),
    );
    axisLabels.push({ pos: scale(a.dir, 25.5), text: a.label, cls: 'axis-label' });
  }
  scene.add(axes);

  /* ---------------- sólidos ---------------- */
  const solids = new THREE.Group();
  scene.add(solids);

  /* Prédio: fachada com pavimentos e janelas nas quatro laterais, cobertura
     com caixa d'água no topo. A geometria segue sendo o prisma exato — o
     detalhamento é todo textura, então sombras e medidas não mudam. */
  const FLOOR_HEIGHT = 3; // metros por pavimento
  const BAY_WIDTH = 3.2; // metros por vão de janela
  const roof = roofTexture();

  const wallMaterial = (map) =>
    new THREE.MeshStandardMaterial({ map, color: 0xffffff, roughness: 0.82, metalness: 0.04 });

  /* Ordem das faces de um BoxGeometry: +X, -X, topo, base, +Z, -Z.
     A face +Z é a frente do prédio e recebe a porta de entrada. */
  const buildingMaterials = [
    wallMaterial(null),
    wallMaterial(null),
    wallMaterial(roof),
    new THREE.MeshStandardMaterial({ color: 0x8b93a1, roughness: 1 }),
    wallMaterial(null),
    wallMaterial(null),
  ];

  /* As fachadas são redesenhadas só quando muda o número de pavimentos ou de
     vãos, não a cada movimento de deslizante. */
  let facadeKey = '';
  function updateFacades(b) {
    const floors = Math.max(1, Math.round(b.height / FLOOR_HEIGHT));
    const baysWidth = Math.max(1, Math.round(b.width / BAY_WIDTH));
    const baysDepth = Math.max(1, Math.round(b.depth / BAY_WIDTH));
    const key = `${floors}|${baysWidth}|${baysDepth}`;
    if (key === facadeKey) return;
    facadeKey = key;

    for (const index of [0, 1, 4, 5]) {
      buildingMaterials[index].map?.dispose();
    }
    const side = facadeTexture({ floors, bays: baysDepth });
    const back = facadeTexture({ floors, bays: baysWidth });
    const front = facadeTexture({ floors, bays: baysWidth, door: true });

    buildingMaterials[0].map = side;
    buildingMaterials[1].map = side.clone();
    buildingMaterials[4].map = front; // frente (+Z), com porta
    buildingMaterials[5].map = back;
    for (const index of [0, 1, 4, 5]) buildingMaterials[index].needsUpdate = true;
  }

  const buildingMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), buildingMaterials);
  buildingMesh.userData.objectId = 'building';
  solids.add(buildingMesh);

  const buildingEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    new THREE.LineBasicMaterial({ color: 0x3d4757, transparent: true, opacity: 0.45 }),
  );
  solids.add(buildingEdges);

  /* Pirâmide: alvenaria de pedra em fiadas. */
  const stone = stoneTexture();
  const pyramidMesh = new THREE.Mesh(
    new THREE.ConeGeometry(1, 1, 4),
    new THREE.MeshStandardMaterial({
      map: stone,
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0,
      flatShading: true,
    }),
  );
  pyramidMesh.userData.objectId = 'pyramid';
  solids.add(pyramidMesh);

  const pyramidEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.ConeGeometry(1, 1, 4)),
    new THREE.LineBasicMaterial({ color: 0x7a6a45, transparent: true, opacity: 0.5 }),
  );
  solids.add(pyramidEdges);

  const observerGroup = new THREE.Group();
  const observerBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 1.4, 16),
    new THREE.MeshStandardMaterial({ color: COLORS.observer, roughness: 0.5 }),
  );
  observerBody.position.y = 0.7;
  const observerHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 20, 16),
    new THREE.MeshStandardMaterial({ color: COLORS.observer, roughness: 0.4 }),
  );
  observerHead.position.y = 1.62;
  observerGroup.add(observerBody, observerHead);
  observerGroup.userData.objectId = 'observer';
  solids.add(observerGroup);

  const sunMarker = new THREE.Mesh(
    new THREE.SphereGeometry(2.4, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8 }),
  );
  const sunGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sunGlowTexture(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  sunGlow.scale.setScalar(16);
  sunMarker.add(sunGlow);
  scene.add(sunMarker);

  /* ---------------- grupos dinâmicos ---------------- */
  const pointsGroup = new THREE.Group();
  const constructionsGroup = new THREE.Group();
  const shadowsGroup = new THREE.Group();
  scene.add(pointsGroup, constructionsGroup, shadowsGroup);

  const pointGeometry = new THREE.SphereGeometry(0.42, 18, 14);
  const pointMaterials = {
    free: new THREE.MeshBasicMaterial({ color: COLORS.point }),
    anchor: new THREE.MeshBasicMaterial({ color: COLORS.anchor }),
    derived: new THREE.MeshBasicMaterial({ color: COLORS.derived }),
    selected: new THREE.MeshBasicMaterial({ color: COLORS.selected }),
  };

  let labels = [];
  let showLabels = true;
  let showAnchors = true;
  let showGeometricShadow = true;

  function disposeGroup(group) {
    for (const child of [...group.children]) {
      group.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material && child.material !== pointMaterials.free) {
        if (!Object.values(pointMaterials).includes(child.material)) child.material.dispose();
      }
    }
  }

  /* ---------------- atualização a partir do estado ---------------- */

  function updateSolids() {
    const { building: b, pyramid: p, observer: o } = store.state.objects;

    updateFacades(b);
    roof.repeat.set(Math.max(1, b.width / 12), Math.max(1, b.depth / 12));
    stone.repeat.set(4, Math.max(1, Math.round(p.height / 4)));

    buildingMesh.scale.set(b.width, b.height, b.depth);
    buildingMesh.position.set(b.position.x, b.position.y + b.height / 2, b.position.z);
    buildingMesh.rotation.y = THREE.MathUtils.degToRad(b.rotation);
    buildingEdges.scale.copy(buildingMesh.scale);
    buildingEdges.position.copy(buildingMesh.position);
    buildingEdges.rotation.copy(buildingMesh.rotation);

    const r = (p.base * Math.SQRT2) / 2;
    pyramidMesh.scale.set(r, p.height, r);
    pyramidMesh.position.set(p.position.x, p.position.y + p.height / 2, p.position.z);
    pyramidMesh.rotation.y = THREE.MathUtils.degToRad(p.rotation) + Math.PI / 4;
    pyramidEdges.scale.copy(pyramidMesh.scale);
    pyramidEdges.position.copy(pyramidMesh.position);
    pyramidEdges.rotation.copy(pyramidMesh.rotation);

    buildingMesh.visible = !b.hidden;
    buildingEdges.visible = !b.hidden;
    pyramidMesh.visible = !p.hidden;
    pyramidEdges.visible = !p.hidden;

    observerGroup.position.set(o.position.x, o.position.y, o.position.z);

    const sun = store.state.sun;
    const sp = sunPosition(sun.elevation, sun.azimuth, sun.distance);
    sunLight.position.set(sp.x, sp.y, sp.z);
    sunLight.target.position.set(0, 0, 0);
    sunLight.target.updateMatrixWorld();
    sunLight.intensity = sun.elevation > 0 ? 1.4 + Math.sin(THREE.MathUtils.degToRad(sun.elevation)) : 0.05;
    sunMarker.position.set(sp.x, sp.y, sp.z);
    sunMarker.visible = sun.elevation > 0;
    hemi.intensity = sun.elevation > 0 ? 0.45 : 0.15;
  }

  /* Os marcadores de ponto são reaproveitados de um pool: durante o arrasto de
     um deslizante nada é criado nem descartado, o que mantém a cena fluida. */
  const pointPool = [];

  function updatePoints() {
    const selection = store.state.selection;
    let i = 0;
    for (const p of store.allPoints()) {
      if (!showAnchors && p.kind === 'anchor' && p.owner !== 'observer') continue;
      const selected = selection.includes(p.id);
      let mesh = pointPool[i];
      if (!mesh) {
        mesh = new THREE.Mesh(pointGeometry, pointMaterials.free);
        mesh.renderOrder = 4;
        pointPool[i] = mesh;
        pointsGroup.add(mesh);
      }
      const hovered = p.id === hoverId;
      mesh.visible = true;
      mesh.material =
        selected || hovered
          ? pointMaterials.selected
          : pointMaterials[p.kind] || pointMaterials.free;
      mesh.position.set(p.pos.x, p.pos.y, p.pos.z);
      mesh.scale.setScalar(selected ? 1.6 : hovered ? 1.35 : p.kind === 'anchor' ? 0.9 : 1.1);
      mesh.userData.pointId = p.id;
      i++;
    }
    for (let j = i; j < pointPool.length; j++) pointPool[j].visible = false;
  }

  function pushLabel(list, pos, text, cls, offset) {
    list.push({ pos, text, cls, offset });
  }

  function updateConstructions() {
    disposeGroup(constructionsGroup);
    const list = [];

    if (showLabels) {
      for (const l of axisLabels) list.push(l);
      for (const p of store.allPoints()) {
        if (!showAnchors && p.kind === 'anchor' && p.owner !== 'observer') continue;
        if (p.kind === 'anchor' && !store.state.selection.includes(p.id) && p.owner !== 'observer') {
          continue; // evita poluir a cena com todos os vértices
        }
        pushLabel(list, p.pos, p.name, `point-label ${p.kind}`, [0, -16]);
      }
    }

    for (const c of store.state.constructions) {
      if (!c.valid || !c.measure) continue;
      const P = c.refs.map((id) => store.getPoint(id));
      const m = c.measure;

      if (c.type === 'segment') {
        const [a, b] = P;
        constructionsGroup.add(makeLine([a.pos, b.pos], lineMaterial(COLORS.segment)));
        pushLabel(
          list,
          midOf(a.pos, b.pos),
          store.measureRevealsSecret(c)
            ? `${a.name}${b.name} = ?`
            : `${a.name}${b.name} = ${F.meters(m.distance3D)}`,
          'measure-label segment',
        );
      }

      if (c.type === 'ruler') {
        const [a, b] = P;
        const secret = store.measureRevealsSecret(c);
        const offset = Math.max(1.6, m.distance3D * 0.18);
        const dim = rulerDimension(a.pos, b.pos, camera.position, offset);
        const material = lineMaterial(COLORS.ruler, { width: 4 });
        if (dim) {
          constructionsGroup.add(makeLine(dim.line, material));
          for (const t of dim.ticks) constructionsGroup.add(makeLine(t, material));
          for (const leader of dim.leaders) {
            constructionsGroup.add(
              makeLine(leader, lineMaterial(COLORS.ruler, { dashed: true, width: 2, opacity: 0.75 })),
            );
          }
          pushLabel(
            list,
            dim.mid,
            secret ? `${a.name}${b.name} = ?` : `${a.name}${b.name} = ${F.meters(m.distance3D)}`,
            'measure-label ruler',
          );
        }
      }

      if (c.type === 'distance') {
        const [a, b] = P;
        const corner = v3(b.pos.x, a.pos.y, b.pos.z);
        constructionsGroup.add(makeLine([a.pos, b.pos], lineMaterial(COLORS.distance)));
        constructionsGroup.add(
          makeLine([a.pos, corner], lineMaterial(COLORS.helper, { dashed: true })),
        );
        constructionsGroup.add(
          makeLine([corner, b.pos], lineMaterial(COLORS.helper, { dashed: true })),
        );
        const secret = store.measureRevealsSecret(c);
        pushLabel(
          list,
          midOf(a.pos, b.pos),
          secret ? '3D ?' : `3D ${F.meters(m.distance3D)}`,
          'measure-label distance',
        );
        if (m.horizontal > 0.05) {
          pushLabel(list, midOf(a.pos, corner), `h ${F.meters(m.horizontal)}`, 'measure-label helper');
        }
        if (Math.abs(m.vertical) > 0.05 && !secret) {
          pushLabel(list, midOf(corner, b.pos), `Δy ${F.meters(m.vertical)}`, 'measure-label helper');
        }
      }

      if (c.type === 'angle') {
        const [a, b, cc] = P;
        constructionsGroup.add(makeLine([b.pos, a.pos], lineMaterial(COLORS.angle)));
        constructionsGroup.add(makeLine([b.pos, cc.pos], lineMaterial(COLORS.angle)));
        const radius = Math.max(1.2, Math.min(m.armA, m.armC) * 0.3);
        const arc = angleArcPoints(b.pos, m.dirA, m.dirC, radius);
        if (arc.length > 1) {
          const sector = angleSector(b.pos, arc, COLORS.angle);
          if (sector) constructionsGroup.add(sector);
          constructionsGroup.add(makeLine(arc, lineMaterial(COLORS.angle, { width: 4 })));
          if (Math.abs(m.angleDeg - 90) < 0.05) {
            constructionsGroup.add(
              makeLine(
                rightAngleMark(b.pos, m.dirA, m.dirC, radius * 0.7),
                lineMaterial(COLORS.angle),
              ),
            );
          }
          const labelPos = arc[Math.floor(arc.length / 2)];
          pushLabel(
            list,
            add(labelPos, scale(normalize(sub(labelPos, b.pos)), 0.7)),
            `${a.name}${b.name}${cc.name} = ${F.degrees(m.angleDeg)}`,
            'measure-label angle',
          );
        }
      }

      if (c.type === 'projection') {
        const src = P[0];
        const foot = store.getPoint(`${c.id}:foot`);
        constructionsGroup.add(
          makeLine([src.pos, foot.pos], lineMaterial(COLORS.projection, { dashed: true })),
        );
        pushLabel(
          list,
          midOf(src.pos, foot.pos),
          store.measureRevealsSecret(c)
            ? `${src.name}→${foot.name} = ?`
            : `${src.name}→${foot.name} = ${F.meters(m.height)}`,
          'measure-label projection',
        );
      }

      if (c.type === 'shadow') {
        const src = P[0];
        const tip = store.getPoint(`${c.id}:tip`);
        if (tip) {
          constructionsGroup.add(makeLine([src.pos, tip.pos], lineMaterial(COLORS.ray)));
          constructionsGroup.add(
            makeLine([m.foot, tip.pos], lineMaterial(COLORS.ray, { dashed: true })),
          );
          constructionsGroup.add(
            makeLine([src.pos, m.foot], lineMaterial(COLORS.helper, { dashed: true })),
          );
          pushLabel(
            list,
            midOf(m.foot, tip.pos),
            `sombra = ${F.meters(m.shadowLength)}`,
            'measure-label ray',
          );
          pushLabel(
            list,
            midOf(src.pos, m.foot),
            store.measureRevealsSecret(c) ? 'altura = ?' : `altura = ${F.meters(m.height)}`,
            'measure-label helper',
          );
        }
      }

      if (c.type === 'sight') {
        const [from, to] = P;
        const level = store.getPoint(`${c.id}:level`);
        constructionsGroup.add(makeLine([from.pos, to.pos], lineMaterial(COLORS.distance)));
        constructionsGroup.add(
          makeLine([from.pos, level.pos], lineMaterial(COLORS.helper, { dashed: true })),
        );
        constructionsGroup.add(
          makeLine([level.pos, to.pos], lineMaterial(COLORS.helper, { dashed: true })),
        );
        const dirLevel = sub(level.pos, from.pos);
        const dirTarget = sub(to.pos, from.pos);
        const radius = Math.max(0.9, m.horizontal * 0.18);
        const arc = angleArcPoints(from.pos, dirLevel, dirTarget, radius);
        if (arc.length > 1) {
          constructionsGroup.add(makeLine(arc, lineMaterial(COLORS.angle)));
          pushLabel(
            list,
            arc[Math.floor(arc.length / 2)],
            `θ = ${F.degrees(m.elevationDeg)}`,
            'measure-label angle',
          );
        }
        constructionsGroup.add(
          makeLine(
            rightAngleMark(level.pos, sub(from.pos, level.pos), sub(to.pos, level.pos), 0.8),
            lineMaterial(COLORS.helper, { width: 2.5 }),
          ),
        );
        const secret = store.measureRevealsSecret(c);
        pushLabel(
          list,
          midOf(from.pos, level.pos),
          `d = ${F.meters(m.horizontal)}`,
          'measure-label distance',
        );
        pushLabel(
          list,
          midOf(level.pos, to.pos),
          secret ? 'Δy = ?' : `Δy = ${F.meters(m.vertical)}`,
          'measure-label helper',
        );
        pushLabel(
          list,
          midOf(from.pos, to.pos),
          secret
            ? `visada ${from.name}→${to.name}`
            : `visada ${from.name}→${to.name} = ${F.meters(m.distance3D)}`,
          'measure-label distance',
        );
      }

      if (c.type === 'perpendicular') {
        const [p, a, b] = P;
        const foot = store.getPoint(`${c.id}:foot`);
        constructionsGroup.add(makeLine([a.pos, b.pos], lineMaterial(COLORS.helper, { dashed: true })));
        constructionsGroup.add(makeLine([p.pos, foot.pos], lineMaterial(COLORS.segment)));
        const dirA = sub(p.pos, foot.pos);
        const dirB = sub(b.pos, foot.pos);
        constructionsGroup.add(
          makeLine(rightAngleMark(foot.pos, dirA, dirB, 0.8), lineMaterial(COLORS.segment)),
        );
        pushLabel(
          list,
          midOf(p.pos, foot.pos),
          `d(${p.name}, ${a.name}${b.name}) = ${F.meters(m.distance)}`,
          'measure-label segment',
        );
      }

      if (c.type === 'parallel') {
        const [p, a, b] = P;
        const end = store.getPoint(`${c.id}:end`);
        constructionsGroup.add(makeLine([a.pos, b.pos], lineMaterial(COLORS.helper, { dashed: true })));
        constructionsGroup.add(makeLine([p.pos, end.pos], lineMaterial(COLORS.plane)));
        pushLabel(list, midOf(p.pos, end.pos), `∥ ${a.name}${b.name}`, 'measure-label helper');
      }

      if (c.type === 'triangle') {
        const [a, b, cc] = P;
        const loop = makeLoop([a.pos, b.pos, cc.pos], lineMaterial(COLORS.triangle));
        if (loop) constructionsGroup.add(loop);
        pushLabel(list, midOf(a.pos, b.pos), F.meters(m.sides.AB), 'measure-label triangle');
        pushLabel(list, midOf(b.pos, cc.pos), F.meters(m.sides.BC), 'measure-label triangle');
        pushLabel(list, midOf(cc.pos, a.pos), F.meters(m.sides.CA), 'measure-label triangle');
        const centroid = {
          x: (a.pos.x + b.pos.x + cc.pos.x) / 3,
          y: (a.pos.y + b.pos.y + cc.pos.y) / 3,
          z: (a.pos.z + b.pos.z + cc.pos.z) / 3,
        };
        pushLabel(list, centroid, `área ${F.squareMeters(m.area)}`, 'measure-label triangle');
      }

      if (c.type === 'plane') {
        const [a, b] = P;
        const height = Math.max(a.pos.y, b.pos.y, 6) * 1.25;
        const { mesh, corners } = makeVerticalPlane(a.pos, b.pos, height, COLORS.plane);
        constructionsGroup.add(mesh);
        const loop = makeLoop(corners, lineMaterial(COLORS.plane, { opacity: 0.8 }));
        if (loop) constructionsGroup.add(loop);
        pushLabel(
          list,
          midOf(corners[3], corners[2]),
          `plano ${a.name}${b.name}`,
          'measure-label plane',
        );
      }
    }

    labels = list;
  }

  function updateShadows() {
    disposeGroup(shadowsGroup);
    if (!showGeometricShadow) return;
    for (const [id, sh] of Object.entries(store.state.runtime.shadows)) {
      if (sh.polygon.length < 3) continue;
      const fill = makeGroundPolygon(sh.polygon, palette.shadow, palette.shadowOpacity, 0.015);
      if (fill) shadowsGroup.add(fill);
      const outline = makeLoop(
        sh.polygon.map((p) => v3(p.x, 0.03, p.z)),
        lineMaterial(palette.gridCoarse, { opacity: 0.9, onTop: false }),
      );
      if (outline) shadowsGroup.add(outline);
    }
  }

  const midOf = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });

  /* Uma única reconstrução por quadro: eventos de arrasto e de deslizantes
     chegam mais rápido que o vídeo, então marcamos "sujo" e redesenhamos no
     próximo quadro em vez de reconstruir a cena a cada evento. */
  let dirty = true;
  let needsRender = true;
  const refresh = () => {
    dirty = true;
    needsRender = true;
  };

  function applyRefresh() {
    dirty = false;
    updateSolids();
    updatePoints();
    updateShadows();
    updateConstructions();
    needsRender = true;
  }

  /* ---------------- interação ----------------

     Regra central: qualquer ferramenta que consome pontos aceita cliques
     diretamente na cena. O clique primeiro procura um ponto existente num raio
     de alguns pixels (encaixe em vértices e pontos já criados) e, se não achar,
     cria um ponto no lugar onde o raio encontrou o chão ou o objeto. Sem isso
     era preciso criar pontos antes de usar régua, ângulo ou sombra.            */

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const projectedPoint = new THREE.Vector3();
  let drag = null;
  let hoverId = null;

  const SNAP_RADIUS = 24; // pixels

  function setPointer(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    return {
      px: event.clientX - rect.left,
      py: event.clientY - rect.top,
      width: rect.width,
      height: rect.height,
    };
  }

  /** Ponto visível mais próximo do cursor, em pixels. */
  function pickPointNear(screen, radius = SNAP_RADIUS) {
    let best = null;
    let bestDist = radius;
    for (const p of store.allPoints()) {
      if (!showAnchors && p.kind === 'anchor' && p.owner !== 'observer') continue;
      projectedPoint.set(p.pos.x, p.pos.y, p.pos.z).project(camera);
      if (projectedPoint.z > 1) continue;
      const x = (projectedPoint.x * 0.5 + 0.5) * screen.width;
      const y = (-projectedPoint.y * 0.5 + 0.5) * screen.height;
      const d = Math.hypot(x - screen.px, y - screen.py);
      if (d < bestDist) {
        bestDist = d;
        best = p.id;
      }
    }
    return best;
  }

  function pickSurface() {
    const targets = [ground, buildingMesh, pyramidMesh].filter((m) => m.visible);
    const hits = raycaster.intersectObjects(targets, true);
    if (!hits.length) return null;
    const h = hits[0];
    return {
      pos: { x: h.point.x, y: h.point.y, z: h.point.z },
      objectId: h.object.userData.objectId,
    };
  }

  /** Resolve um clique em um id de ponto, criando-o na superfície se preciso. */
  function resolveClick(screen, tool) {
    const existing = pickPointNear(screen);
    if (existing) return existing;
    if (!tool.createsPoints && !tool.surfaceClick) return null;
    const hit = pickSurface();
    return hit ? store.addPoint(hit.pos) : null;
  }

  function planeIntersection(planeNormal, planePoint) {
    const plane = new THREE.Plane();
    plane.setFromNormalAndCoplanarPoint(
      new THREE.Vector3(planeNormal.x, planeNormal.y, planeNormal.z),
      toVector3(planePoint),
    );
    const target = new THREE.Vector3();
    return raycaster.ray.intersectPlane(plane, target)
      ? { x: target.x, y: target.y, z: target.z }
      : null;
  }

  renderer.domElement.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const screen = setPointer(event);
    const tool = toolById(store.state.activeTool);
    const nearId = pickPointNear(screen);

    // Selecionar e Ponto arrastam pontos livres e o observador.
    if (nearId && (tool.id === 'select' || tool.id === 'point')) {
      const point = store.getPoint(nearId);
      if (point?.draggable) {
        drag = { id: nearId, vertical: event.shiftKey, startY: point.pos.y };
        controls.enabled = false;
        store.select(nearId);
        return;
      }
      store.select(nearId);
      return;
    }

    if (tool.picks) {
      const id = resolveClick(screen, tool);
      if (id) handlePointPick(store, id);
      return;
    }

    if (tool.surfaceClick) {
      const hit = pickSurface();
      if (hit) store.addPoint(hit.pos);
      return;
    }

    if (tool.id === 'select') store.select(null);
  });

  renderer.domElement.addEventListener('pointermove', (event) => {
    const screen = setPointer(event);

    if (drag) {
      const point = store.getPoint(drag.id);
      if (!point) return;
      let target;
      if (drag.vertical) {
        // Plano vertical voltado para a câmera, passando pelo ponto.
        const camDir = new THREE.Vector3();
        camera.getWorldDirection(camDir);
        target = planeIntersection(normalize(v3(camDir.x, 0, camDir.z)), point.pos);
        if (target) target = { x: point.pos.x, y: Math.max(0, target.y), z: point.pos.z };
      } else {
        target = planeIntersection(v3(0, 1, 0), point.pos);
        if (target) target = { x: target.x, y: drag.startY, z: target.z };
      }
      if (target) store.movePoint(drag.id, target);
      return;
    }

    const id = pickPointNear(screen);
    if (id !== hoverId) {
      hoverId = id;
      const tool = toolById(store.state.activeTool);
      renderer.domElement.style.cursor = id
        ? 'pointer'
        : tool.picks || tool.surfaceClick
          ? 'crosshair'
          : '';
      store.emit('hover', id ? store.getPoint(id) : null);
      refresh();
    }
  });

  const endDrag = () => {
    if (drag) {
      drag = null;
      controls.enabled = true;
    }
  };
  renderer.domElement.addEventListener('pointerup', endDrag);
  renderer.domElement.addEventListener('pointerleave', () => {
    endDrag();
    if (hoverId) {
      hoverId = null;
      store.emit('hover', null);
      refresh();
    }
  });

  /* ---------------- laço de renderização ---------------- */
  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    setLineResolution(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    needsRender = true;
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  /* Desenha só quando algo mudou (estado, câmera ou tamanho da janela): em
     repouso a cena não consome quadro nenhum. */
  function animate() {
    if (dirty) applyRefresh();
    const cameraMoved = controls.update();
    if (cameraMoved || needsRender) {
      needsRender = false;
      overlay.set(showLabels ? labels : labels.filter((l) => l.cls === 'axis-label'));
      overlay.update(camera, container.clientWidth, container.clientHeight);
      renderer.render(scene, camera);
    }
    requestAnimationFrame(animate);
  }
  animate();

  store.on('change', refresh);
  applyRefresh();

  /* Troca de tema: céu, terreno, grade e sombras acompanham a interface. */
  function setTheme(theme) {
    palette = SCENE_THEMES[theme] || SCENE_THEMES.claro;
    scene.background = new THREE.Color(palette.sky);
    scene.fog.color = new THREE.Color(palette.fog);
    ground.material.color = new THREE.Color(palette.ground);
    hemi.color = new THREE.Color(palette.hemiSky);
    hemi.groundColor = new THREE.Color(palette.hemiGround);
    ambient.intensity = palette.ambient;
    gridFine.material.color = new THREE.Color(palette.gridFine);
    gridCoarse.material.color = new THREE.Color(palette.gridCoarse);
    refresh();
  }
  onThemeChange(setTheme);

  /**
   * Aplica imediatamente uma mudança de câmera.
   * Sem isto a inércia continua interpolando o enquadramento anterior e a
   * vista escolhida chega torta.
   */
  function settleCamera() {
    const damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = damping;
    needsRender = true;
  }

  /* ---------------- API ---------------- */
  return {
    refresh,
    setTheme,
    setLabelsVisible(value) {
      showLabels = value;
      refresh();
    },
    setAnchorsVisible(value) {
      showAnchors = value;
      refresh();
    },
    setGeometricShadowVisible(value) {
      showGeometricShadow = value;
      refresh();
    },
    /**
     * Enquadra a cena em torno de `target`, mantendo uma direção isométrica
     * estável. `target.distance` ajusta o afastamento da câmera.
     */
    focusOn(target) {
      const t = target || v3(0, 6, 0);
      const distance = target && target.distance ? target.distance : 55;
      controls.target.set(t.x, t.y, t.z);
      const dir = normalize(v3(0.75, 0.55, 1));
      camera.position.set(
        t.x + dir.x * distance,
        t.y + dir.y * distance,
        t.z + dir.z * distance,
      );
      settleCamera();
    },
    setView(name) {
      const t = controls.target.clone();
      const d = camera.position.distanceTo(t);
      const views = {
        frente: new THREE.Vector3(0, 0.25, 1),
        lado: new THREE.Vector3(1, 0.25, 0),
        topo: new THREE.Vector3(0, 1, 0.001),
        isometrica: new THREE.Vector3(0.7, 0.55, 0.9),
      };
      const dir = (views[name] || views.isometrica).clone().normalize().multiplyScalar(d);
      camera.position.copy(t.clone().add(dir));
      settleCamera();
    },
    camera,
    scene,
  };
}
