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
  areaPatch,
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
import * as G from '../core/geometry.js';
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
  area: 0x7c3aed,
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

  /* Duas câmeras: perspectiva no 3D e ortográfica na vista de frente, onde
     paralelas precisam continuar paralelas para a leitura de base e altura
     ser fiel. `camera` aponta sempre para a que está em uso. */
  const perspective = new THREE.PerspectiveCamera(50, 1, 0.1, 2000);
  perspective.position.set(42, 30, 52);
  const ortho = new THREE.OrthographicCamera(-30, 30, 20, -20, -500, 1000);
  ortho.position.set(0, 12, 60);

  let camera = perspective;
  let flatView = store.state.view === '2d';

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

  /* Grade da vista de frente: no plano XY, com a linha do chão destacada. */
  const flatGrid = new THREE.GridHelper(200, 200, palette.gridFine, palette.gridFine);
  flatGrid.rotation.x = Math.PI / 2;
  flatGrid.material.transparent = true;
  flatGrid.material.opacity = 0.3;
  flatGrid.visible = false;
  scene.add(flatGrid);

  const flatGridCoarse = new THREE.GridHelper(200, 20, palette.gridCoarse, palette.gridCoarse);
  flatGridCoarse.rotation.x = Math.PI / 2;
  flatGridCoarse.material.transparent = true;
  flatGridCoarse.material.opacity = 0.6;
  flatGridCoarse.visible = false;
  scene.add(flatGridCoarse);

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

  /* Esfera: geometria exata, textura fosca para dar volume à leitura. */
  const sphereMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 32),
    new THREE.MeshStandardMaterial({ color: 0xd96f4f, roughness: 0.62, metalness: 0.05 }),
  );
  sphereMesh.userData.objectId = 'sphere';
  solids.add(sphereMesh);

  const sphereEquator = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 64 }, (_, i) => {
        const t = (i / 64) * Math.PI * 2;
        return new THREE.Vector3(Math.cos(t), 0, Math.sin(t));
      }),
    ),
    new THREE.LineBasicMaterial({ color: 0xffe8dd, transparent: true, opacity: 0.45 }),
  );
  solids.add(sphereEquator);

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
    free: new THREE.MeshBasicMaterial({ color: COLORS.ruler }),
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

    const sph = store.state.objects.sphere;
    sphereMesh.scale.setScalar(sph.radius);
    sphereMesh.position.set(sph.position.x, sph.position.y + sph.radius, sph.position.z);
    sphereEquator.scale.setScalar(sph.radius);
    sphereEquator.position.copy(sphereMesh.position);
    sphereMesh.visible = !sph.hidden;
    sphereEquator.visible = !sph.hidden && !flatView;

    buildingMesh.visible = !b.hidden;
    buildingEdges.visible = !b.hidden;
    pyramidMesh.visible = !p.hidden;
    pyramidEdges.visible = !p.hidden;

    observerGroup.position.set(o.position.x, o.position.y, o.position.z);
    observerGroup.visible = !flatView;

    const sun = store.state.sun;
    const sp = sunPosition(sun.elevation, sun.azimuth, sun.distance);
    sunLight.position.set(sp.x, sp.y, sp.z);
    sunLight.target.position.set(0, 0, 0);
    sunLight.target.updateMatrixWorld();
    sunLight.intensity = sun.elevation > 0 ? 1.4 + Math.sin(THREE.MathUtils.degToRad(sun.elevation)) : 0.05;
    sunMarker.position.set(sp.x, sp.y, sp.z);
    sunMarker.visible = sun.elevation > 0 && !flatView;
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

  /**
   * Desenho das construções.
   *
   * Política de rótulos: no máximo um por construção, com o valor principal.
   * Distâncias horizontais, desníveis, áreas e nomes de pontos ficam no painel
   * da direita — na cena eles competiam com o objeto que se quer observar.
   */
  function updateConstructions() {
    disposeGroup(constructionsGroup);
    const list = [];

    if (showLabels) {
      if (!flatView) for (const l of axisLabels) list.push(l);
      // Nome do ponto só quando ele está selecionado ou sob o cursor.
      for (const p of store.allPoints()) {
        if (p.id !== hoverId && !store.state.selection.includes(p.id)) continue;
        pushLabel(list, p.pos, p.name, `point-label ${p.kind}`, [0, -18]);
      }
    }

    for (const c of store.state.constructions) {
      if (!c.valid || !c.measure) continue;
      const P = c.refs.map((id) => store.getPoint(id));
      const m = c.measure;
      const secret = store.measureRevealsSecret(c);

      if (c.type === 'ruler') {
        const [a, b] = P;
        const offset = Math.max(1.6, m.distance3D * 0.16);
        const dim = rulerDimension(a.pos, b.pos, camera.position, offset);
        const material = lineMaterial(COLORS.ruler, { width: 4 });
        if (dim) {
          constructionsGroup.add(makeLine(dim.line, material));
          for (const t of dim.ticks) constructionsGroup.add(makeLine(t, material));
          for (const leader of dim.leaders) {
            constructionsGroup.add(
              makeLine(leader, lineMaterial(COLORS.ruler, { dashed: true, width: 2, opacity: 0.7 })),
            );
          }
          if (showLabels) {
            pushLabel(
              list,
              dim.mid,
              secret ? '?' : F.meters(m.distance3D),
              'measure-label ruler',
            );
          }
        }
      }

      if (c.type === 'segment') {
        const [a, b] = P;
        constructionsGroup.add(makeLine([a.pos, b.pos], lineMaterial(COLORS.segment)));
        if (showLabels) {
          pushLabel(
            list,
            midOf(a.pos, b.pos),
            secret ? '?' : F.meters(m.distance3D),
            'measure-label segment',
          );
        }
      }

      if (c.type === 'angle') {
        const [a, b, cc] = P;
        const arm = lineMaterial(COLORS.angle, { width: 3 });
        constructionsGroup.add(makeLine([b.pos, a.pos], arm));
        constructionsGroup.add(makeLine([b.pos, cc.pos], arm));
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
          if (showLabels) {
            const labelPos = arc[Math.floor(arc.length / 2)];
            pushLabel(
              list,
              add(labelPos, scale(normalize(sub(labelPos, b.pos)), 0.8)),
              F.degrees(m.angleDeg),
              'measure-label angle',
            );
          }
        }
      }

      if (c.type === 'distance') {
        const [a, b] = P;
        const corner = v3(b.pos.x, a.pos.y, b.pos.z);
        constructionsGroup.add(makeLine([a.pos, b.pos], lineMaterial(COLORS.distance)));
        constructionsGroup.add(
          makeLine([a.pos, corner], lineMaterial(COLORS.helper, { dashed: true, width: 2 })),
        );
        constructionsGroup.add(
          makeLine([corner, b.pos], lineMaterial(COLORS.helper, { dashed: true, width: 2 })),
        );
        if (showLabels) {
          pushLabel(
            list,
            midOf(a.pos, b.pos),
            secret ? '?' : F.meters(m.distance3D),
            'measure-label distance',
          );
        }
      }

      if (c.type === 'projection') {
        const src = P[0];
        const foot = store.getPoint(`${c.id}:foot`);
        constructionsGroup.add(
          makeLine([src.pos, foot.pos], lineMaterial(COLORS.projection, { dashed: true })),
        );
        if (showLabels) {
          pushLabel(
            list,
            midOf(src.pos, foot.pos),
            secret ? '?' : F.meters(m.height),
            'measure-label projection',
          );
        }
      }

      if (c.type === 'shadow') {
        const src = P[0];
        const tip = store.getPoint(`${c.id}:tip`);
        if (tip) {
          constructionsGroup.add(makeLine([src.pos, tip.pos], lineMaterial(COLORS.ray)));
          constructionsGroup.add(
            makeLine([m.foot, tip.pos], lineMaterial(COLORS.ray, { dashed: true, width: 2 })),
          );
          if (showLabels) {
            pushLabel(
              list,
              midOf(m.foot, tip.pos),
              F.meters(m.shadowLength),
              'measure-label ray',
            );
          }
        }
      }

      if (c.type === 'sight') {
        const [from, to] = P;
        const level = store.getPoint(`${c.id}:level`);
        constructionsGroup.add(makeLine([from.pos, to.pos], lineMaterial(COLORS.distance)));
        constructionsGroup.add(
          makeLine([from.pos, level.pos], lineMaterial(COLORS.helper, { dashed: true, width: 2 })),
        );
        constructionsGroup.add(
          makeLine([level.pos, to.pos], lineMaterial(COLORS.helper, { dashed: true, width: 2 })),
        );
        const arc = angleArcPoints(
          from.pos,
          sub(level.pos, from.pos),
          sub(to.pos, from.pos),
          Math.max(0.9, m.horizontal * 0.18),
        );
        if (arc.length > 1) {
          constructionsGroup.add(makeLine(arc, lineMaterial(COLORS.angle, { width: 4 })));
          if (showLabels) {
            pushLabel(
              list,
              arc[Math.floor(arc.length / 2)],
              F.degrees(m.elevationDeg),
              'measure-label angle',
            );
          }
        }
      }

      if (c.type === 'perpendicular') {
        const [p, a, b] = P;
        const foot = store.getPoint(`${c.id}:foot`);
        constructionsGroup.add(
          makeLine([a.pos, b.pos], lineMaterial(COLORS.helper, { dashed: true, width: 2 })),
        );
        constructionsGroup.add(makeLine([p.pos, foot.pos], lineMaterial(COLORS.segment)));
        constructionsGroup.add(
          makeLine(
            rightAngleMark(foot.pos, sub(p.pos, foot.pos), sub(b.pos, foot.pos), 0.8),
            lineMaterial(COLORS.segment),
          ),
        );
        if (showLabels) {
          pushLabel(
            list,
            midOf(p.pos, foot.pos),
            F.meters(m.distance),
            'measure-label segment',
          );
        }
      }

      if (c.type === 'parallel') {
        const [p, a, b] = P;
        const end = store.getPoint(`${c.id}:end`);
        constructionsGroup.add(
          makeLine([a.pos, b.pos], lineMaterial(COLORS.helper, { dashed: true, width: 2 })),
        );
        constructionsGroup.add(makeLine([p.pos, end.pos], lineMaterial(COLORS.plane)));
      }

      if (c.type === 'area') {
        const pts = P.map((p) => p.pos);
        const loop = makeLoop(pts, lineMaterial(COLORS.area, { width: 4 }));
        if (loop) constructionsGroup.add(loop);
        const fill = areaPatch(pts, COLORS.area);
        if (fill) constructionsGroup.add(fill);
        if (showLabels) {
          const centro = pts.reduce(
            (acc, p) => ({ x: acc.x + p.x / pts.length, y: acc.y + p.y / pts.length, z: acc.z + p.z / pts.length }),
            { x: 0, y: 0, z: 0 },
          );
          const aviso = m.planarity > 0.05 ? ' ⚠' : '';
          pushLabel(list, centro, `${F.squareMeters(m.area)}${aviso}`, 'measure-label area');
        }
      }

      if (c.type === 'triangle') {
        const [a, b, cc] = P;
        const loop = makeLoop([a.pos, b.pos, cc.pos], lineMaterial(COLORS.triangle));
        if (loop) constructionsGroup.add(loop);
        if (showLabels) {
          const centroid = {
            x: (a.pos.x + b.pos.x + cc.pos.x) / 3,
            y: (a.pos.y + b.pos.y + cc.pos.y) / 3,
            z: (a.pos.z + b.pos.z + cc.pos.z) / 3,
          };
          pushLabel(list, centroid, F.squareMeters(m.area), 'measure-label triangle');
        }
      }

      if (c.type === 'plane') {
        const [a, b] = P;
        const height = Math.max(a.pos.y, b.pos.y, 6) * 1.25;
        const { mesh, corners } = makeVerticalPlane(a.pos, b.pos, height, COLORS.plane);
        constructionsGroup.add(mesh);
        const loop = makeLoop(corners, lineMaterial(COLORS.plane, { opacity: 0.8, width: 2 }));
        if (loop) constructionsGroup.add(loop);
      }
    }

    /* Prévia da ferramenta em uso: a linha acompanha o cursor entre um clique
       e o seguinte, com a medida ao vivo. */
    if (preview) {
      const material = lineMaterial(COLORS.ruler, { dashed: true, width: 3 });
      constructionsGroup.add(makeLine([preview.from, preview.to], material));
      if (showLabels && preview.text) {
        pushLabel(list, midOf(preview.from, preview.to), preview.text, 'measure-label preview');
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

     A trena e o transferidor funcionam como instrumentos: o clique fixa uma
     ponta (encaixando no vértice ou no canto de sombra mais próximo), a linha
     acompanha o cursor até o clique seguinte e as pontas ficam arrastáveis
     para remedir. Enquanto se arrasta, a direção trava na horizontal ou na
     vertical quando está perto delas, que é o que permite medir altura e
     largura sem esforço.                                                     */

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const projectedPoint = new THREE.Vector3();
  let drag = null;
  let hoverId = null;
  let preview = null;

  const SNAP_RADIUS = 26; // pixels
  const AXIS_SNAP_DEG = 6; // trava de direção durante o arrasto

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

  const toScreen = (pos, screen) => {
    projectedPoint.set(pos.x, pos.y, pos.z).project(camera);
    if (projectedPoint.z > 1) return null;
    return {
      x: (projectedPoint.x * 0.5 + 0.5) * screen.width,
      y: (-projectedPoint.y * 0.5 + 0.5) * screen.height,
    };
  };

  /**
   * Pontos e cantos onde a ponta de um instrumento encaixa: pontos da cena e
   * os vértices do contorno de sombra, para a sombra poder ser medida exata.
   */
  function snapTargets(exclude) {
    const targets = [];
    for (const p of store.allPoints()) {
      if (p.id === exclude) continue;
      if (!showAnchors && p.kind === 'anchor' && p.owner !== 'observer') continue;
      targets.push({ id: p.id, pos: p.pos });
    }
    for (const shadow of Object.values(store.state.runtime.shadows)) {
      for (const corner of shadow.polygon) targets.push({ id: null, pos: corner });
    }
    return targets;
  }

  /** Alvo de encaixe mais próximo do cursor, em pixels. */
  function findSnap(screen, { radius = SNAP_RADIUS, exclude } = {}) {
    let best = null;
    let bestDist = radius;
    for (const target of snapTargets(exclude)) {
      const point = toScreen(target.pos, screen);
      if (!point) continue;
      const d = Math.hypot(point.x - screen.px, point.y - screen.py);
      if (d < bestDist) {
        bestDist = d;
        best = target;
      }
    }
    return best;
  }

  function pickSurface() {
    const targets = [ground, buildingMesh, pyramidMesh, sphereMesh].filter((m) => m.visible);
    const hits = raycaster.intersectObjects(targets, true);
    if (!hits.length) return null;
    const h = hits[0];
    return {
      pos: { x: h.point.x, y: h.point.y, z: h.point.z },
      objectId: h.object.userData.objectId,
    };
  }

  /** Posição do cursor na cena, usada pela prévia dos instrumentos. */
  function cursorPosition(screen) {
    const snap = findSnap(screen);
    if (snap) return snap.pos;
    if (flatView) return planeIntersection(v3(0, 0, 1), v3(0, 0, 0));
    const hit = pickSurface();
    if (hit) return hit.pos;
    return planeIntersection(v3(0, 1, 0), v3(0, 0, 0));
  }

  /**
   * Resolve um clique em um id de ponto.
   * Instrumentos com pontas próprias criam sempre um ponto novo, na posição
   * exata do encaixe, para poderem ser esticados depois.
   */
  function resolveClick(screen, tool) {
    const snap = findSnap(screen);
    if (snap && !tool.ownPoints && snap.id) return snap.id;
    // Na vista de frente todo clique cai no plano de desenho z = 0.
    const pos = snap
      ? snap.pos
      : flatView
        ? planeIntersection(v3(0, 0, 1), v3(0, 0, 0))
        : pickSurface()?.pos;
    if (!pos) return null;
    if (!tool.ownPoints && !tool.createsPoints && !tool.surfaceClick) return null;
    return store.addPoint(pos, { origin: snap?.id });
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

  /** Ponto de apoio da trena: a outra ponta da medida que contém `pointId`. */
  function anchorOf(pointId) {
    for (const c of store.state.constructions) {
      if (!['ruler', 'segment', 'distance'].includes(c.type)) continue;
      const i = c.refs.indexOf(pointId);
      if (i === -1) continue;
      const other = store.getPoint(c.refs[i === 0 ? 1 : 0]);
      if (other) return other.pos;
    }
    return null;
  }

  /**
   * Trava a direção do arrasto na vertical ou na horizontal quando ela está a
   * poucos graus dessas direções, tomando como referência a ponta fixa.
   */
  function applyAxisLock(target, anchor) {
    if (!anchor) return target;
    const d = sub(target, anchor);
    const horiz = Math.hypot(d.x, d.z);
    const vert = Math.abs(d.y);
    const total = Math.hypot(horiz, vert);
    if (total < 1e-6) return target;
    const tolerance = Math.sin((AXIS_SNAP_DEG * Math.PI) / 180) * total;
    if (horiz < tolerance) return { x: anchor.x, y: target.y, z: anchor.z }; // vertical
    if (vert < tolerance) return { x: target.x, y: anchor.y, z: target.z }; // horizontal
    return target;
  }

  renderer.domElement.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const screen = setPointer(event);
    const tool = toolById(store.state.activeTool);
    const snap = findSnap(screen);

    // Arrastar uma ponta já existente tem prioridade sobre criar outra medida.
    if (snap?.id) {
      const point = store.getPoint(snap.id);
      if (point?.draggable && (!tool.picks || !store.state.selection.length)) {
        drag = { id: snap.id, anchor: anchorOf(snap.id) };
        store.beginGesture(); // o arrasto inteiro conta como um Ctrl+Z só
        controls.enabled = false;
        store.select(snap.id);
        return;
      }
    }

    if (tool.picks) {
      const id = resolveClick(screen, tool);
      preview = null;
      if (id) handlePointPick(store, id);
      return;
    }

    if (tool.surfaceClick) {
      const pos = snap ? snap.pos : pickSurface()?.pos;
      if (pos) store.addPoint(pos, { origin: snap?.id });
      return;
    }

    if (snap?.id) store.select(snap.id);
    else store.select(null);
  });

  renderer.domElement.addEventListener('pointermove', (event) => {
    const screen = setPointer(event);

    if (drag) {
      const point = store.getPoint(drag.id);
      if (!point) return;
      const snap = findSnap(screen, { exclude: drag.id });
      let target;
      if (snap) {
        target = snap.pos;
      } else {
        // Plano voltado para a câmera: a ponta sobe, desce e anda de lado.
        if (flatView) {
          target = planeIntersection(v3(0, 0, 1), v3(0, 0, 0));
        } else {
          const camDir = new THREE.Vector3();
          camera.getWorldDirection(camDir);
          target = planeIntersection(normalize(v3(camDir.x, 0, camDir.z)), point.pos);
        }
        if (target) target = applyAxisLock({ ...target, y: Math.max(0, target.y) }, drag.anchor);
      }
      if (target) store.movePoint(drag.id, target);
      return;
    }

    const tool = toolById(store.state.activeTool);
    const snap = findSnap(screen);
    const id = snap?.id ?? null;

    // Prévia do instrumento entre um clique e o próximo.
    const pending = store.state.selection
      .map((pid) => store.getPoint(pid))
      .filter(Boolean);
    let nextPreview = null;
    if (tool.picks && pending.length) {
      const cursor = cursorPosition(screen);
      if (cursor) {
        const from = pending[pending.length - 1].pos;
        const locked =
          tool.id === 'ruler' ? applyAxisLock(cursor, from) : cursor;
        nextPreview = {
          from,
          to: locked,
          text: tool.id === 'ruler' ? F.meters(G.distance3D(from, locked)) : '',
        };
      }
    }

    const previewChanged =
      (!!preview !== !!nextPreview) ||
      (preview &&
        nextPreview &&
        (preview.text !== nextPreview.text ||
          Math.abs(preview.to.x - nextPreview.to.x) > 1e-4 ||
          Math.abs(preview.to.y - nextPreview.to.y) > 1e-4 ||
          Math.abs(preview.to.z - nextPreview.to.z) > 1e-4));
    preview = nextPreview;

    if (id !== hoverId || previewChanged) {
      hoverId = id;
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
      store.endGesture();
      controls.enabled = true;
    }
  };
  renderer.domElement.addEventListener('pointerup', endDrag);
  renderer.domElement.addEventListener('pointerleave', () => {
    endDrag();
    if (hoverId || preview) {
      hoverId = null;
      preview = null;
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
    perspective.aspect = w / h;
    perspective.updateProjectionMatrix();
    if (flatView) {
      const halfH = (ortho.top - ortho.bottom) / 2;
      ortho.left = -halfH * (w / h);
      ortho.right = halfH * (w / h);
      ortho.updateProjectionMatrix();
    }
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

  store.on('view', applyView);
  store.on('tool', () => {
    preview = null;
    refresh();
  });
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
   * Liga a vista de frente (2D) ou volta para o espaço (3D).
   *
   * Em 2D a câmera vira ortográfica e para de girar: o desenho passa a ser a
   * projeção do sólido no plano z = 0, que é onde a silhueta e as medidas de
   * base e altura vivem.
   */
  function applyView() {
    flatView = store.state.view === '2d';
    camera = flatView ? ortho : perspective;
    controls.object = camera;
    controls.enableRotate = !flatView;
    controls.enablePan = true;

    gridFine.visible = !flatView;
    gridCoarse.visible = !flatView;
    ground.visible = !flatView;
    flatGrid.visible = flatView;
    flatGridCoarse.visible = flatView;
    axes.visible = !flatView;
    observerGroup.visible = !flatView;
    sunMarker.visible = !flatView && store.state.sun.elevation > 0;

    if (flatView) {
      const height = Math.max(
        store.state.objects.building.hidden ? 0 : store.state.objects.building.height,
        store.state.objects.pyramid.hidden ? 0 : store.state.objects.pyramid.height,
        store.state.objects.sphere.hidden ? 0 : store.state.objects.sphere.radius * 2,
        10,
      );
      controls.target.set(0, height / 2, 0);
      ortho.position.set(0, height / 2, 80);
      ortho.up.set(0, 1, 0);
      frameOrtho(height * 1.6);
    }
    resize();
    settleCamera();
    refresh();
  }

  /** Ajusta a janela da câmera ortográfica para caber `worldHeight` metros. */
  function frameOrtho(worldHeight) {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const halfH = worldHeight / 2;
    const halfW = halfH * (w / h);
    ortho.left = -halfW;
    ortho.right = halfW;
    ortho.top = halfH;
    ortho.bottom = -halfH;
    ortho.zoom = 1;
    ortho.updateProjectionMatrix();
  }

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
    applyView,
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

      // Na vista de frente o enquadramento muda só a janela e o alvo: a direção
      // continua sendo de frente, senão o desenho deixa de ser a silhueta.
      if (flatView) {
        controls.target.set(t.x, t.y, 0);
        ortho.position.set(t.x, t.y, 80);
        frameOrtho(Math.max(12, distance * 0.75));
        settleCamera();
        return;
      }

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
      if (flatView) return; // a vista de frente é a própria vista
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
    get camera() {
      return camera;
    },
    scene,
  };
}
