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

const COLORS = {
  building: 0x9fb3c8,
  pyramid: 0xd9c08a,
  observer: 0x4fc3f7,
  ground: 0x2a3140,
  point: 0xffffff,
  anchor: 0x8fd3ff,
  derived: 0xffc46b,
  selected: 0x00e58f,
  segment: 0x63e6be,
  angle: 0xffd166,
  distance: 0x74c0fc,
  projection: 0xffa8a8,
  shadow: 0x1b2130,
  ray: 0xffe066,
  triangle: 0xb197fc,
  plane: 0x7bdff2,
  helper: 0x8a94a6,
};

export function createViewport(container, store) {
  /* ---------------- infraestrutura ---------------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x11151f);
  scene.fog = new THREE.Fog(0x11151f, 160, 400);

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
  const hemi = new THREE.HemisphereLight(0x9bb8ff, 0x2a2f3a, 0.55);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0xffffff, 0.18);
  scene.add(ambient);

  const sunLight = new THREE.DirectionalLight(0xfff2cc, 2.0);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  const sc = sunLight.shadow.camera;
  sc.left = -80;
  sc.right = 80;
  sc.top = 80;
  sc.bottom = -80;
  sc.near = 1;
  sc.far = 400;
  scene.add(sunLight);
  scene.add(sunLight.target);

  /* ---------------- chão, grade e eixos ---------------- */
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    new THREE.MeshStandardMaterial({ color: COLORS.ground, roughness: 0.95, metalness: 0 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.name = 'ground';
  scene.add(ground);

  const gridFine = new THREE.GridHelper(200, 200, 0x3a4358, 0x2c3446);
  gridFine.position.y = 0.005;
  gridFine.material.transparent = true;
  gridFine.material.opacity = 0.5;
  scene.add(gridFine);
  const gridCoarse = new THREE.GridHelper(200, 20, 0x55617d, 0x55617d);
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
    axes.add(makeLine([v3(0, 0.01, 0), scale(a.dir, 30)], lineMaterial(a.color, { opacity: 0.9 })));
    axisLabels.push({ pos: scale(a.dir, 31.5), text: a.label, cls: 'axis-label' });
  }
  scene.add(axes);

  /* ---------------- sólidos ---------------- */
  const solids = new THREE.Group();
  scene.add(solids);

  const buildingMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: COLORS.building, roughness: 0.75, metalness: 0.05 }),
  );
  buildingMesh.castShadow = true;
  buildingMesh.receiveShadow = true;
  buildingMesh.userData.objectId = 'building';
  solids.add(buildingMesh);

  const buildingEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    new THREE.LineBasicMaterial({ color: 0xe9f0ff, transparent: true, opacity: 0.5 }),
  );
  solids.add(buildingEdges);

  const pyramidMesh = new THREE.Mesh(
    new THREE.ConeGeometry(1, 1, 4),
    new THREE.MeshStandardMaterial({
      color: COLORS.pyramid,
      roughness: 0.8,
      metalness: 0.05,
      flatShading: true,
    }),
  );
  pyramidMesh.castShadow = true;
  pyramidMesh.receiveShadow = true;
  pyramidMesh.userData.objectId = 'pyramid';
  solids.add(pyramidMesh);

  const pyramidEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.ConeGeometry(1, 1, 4)),
    new THREE.LineBasicMaterial({ color: 0xfff4d6, transparent: true, opacity: 0.55 }),
  );
  solids.add(pyramidEdges);

  const observerGroup = new THREE.Group();
  const observerBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 1.4, 16),
    new THREE.MeshStandardMaterial({ color: COLORS.observer, roughness: 0.5 }),
  );
  observerBody.position.y = 0.7;
  observerBody.castShadow = true;
  const observerHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 20, 16),
    new THREE.MeshStandardMaterial({ color: COLORS.observer, roughness: 0.4 }),
  );
  observerHead.position.y = 1.62;
  observerHead.castShadow = true;
  observerGroup.add(observerBody, observerHead);
  observerGroup.userData.objectId = 'observer';
  solids.add(observerGroup);

  const sunMarker = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0xffe08a }),
  );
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

  function updatePoints() {
    disposeGroup(pointsGroup);
    const selection = store.state.selection;
    for (const p of store.allPoints()) {
      if (!showAnchors && p.kind === 'anchor' && p.owner !== 'observer') continue;
      const selected = selection.includes(p.id);
      const mesh = new THREE.Mesh(
        pointGeometry,
        selected ? pointMaterials.selected : pointMaterials[p.kind] || pointMaterials.free,
      );
      mesh.position.set(p.pos.x, p.pos.y, p.pos.z);
      mesh.scale.setScalar(selected ? 1.5 : p.kind === 'anchor' ? 0.75 : 1);
      mesh.userData.pointId = p.id;
      mesh.renderOrder = 4;
      pointsGroup.add(mesh);
    }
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
          `${a.name}${b.name} = ${F.meters(m.distance3D)}`,
          'measure-label segment',
        );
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
        pushLabel(list, midOf(a.pos, b.pos), `3D ${F.meters(m.distance3D)}`, 'measure-label distance');
        if (m.horizontal > 0.05) {
          pushLabel(list, midOf(a.pos, corner), `h ${F.meters(m.horizontal)}`, 'measure-label helper');
        }
        if (Math.abs(m.vertical) > 0.05) {
          pushLabel(list, midOf(corner, b.pos), `Δy ${F.meters(m.vertical)}`, 'measure-label helper');
        }
      }

      if (c.type === 'angle') {
        const [a, b, cc] = P;
        constructionsGroup.add(makeLine([b.pos, a.pos], lineMaterial(COLORS.angle)));
        constructionsGroup.add(makeLine([b.pos, cc.pos], lineMaterial(COLORS.angle)));
        const radius = Math.max(0.8, Math.min(m.armA, m.armC) * 0.28);
        const arc = angleArcPoints(b.pos, m.dirA, m.dirC, radius);
        if (arc.length > 1) {
          constructionsGroup.add(makeLine(arc, lineMaterial(COLORS.angle)));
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
          `${src.name}→${foot.name} = ${F.meters(m.height)}`,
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
            `altura = ${F.meters(m.height)}`,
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
            lineMaterial(COLORS.helper),
          ),
        );
        pushLabel(list, midOf(from.pos, level.pos), `d = ${F.meters(m.horizontal)}`, 'measure-label distance');
        pushLabel(list, midOf(level.pos, to.pos), `Δy = ${F.meters(m.vertical)}`, 'measure-label helper');
        pushLabel(
          list,
          midOf(from.pos, to.pos),
          `visada ${from.name}→${to.name} = ${F.meters(m.distance3D)}`,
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
      const fill = makeGroundPolygon(sh.polygon, COLORS.shadow, 0.45, 0.015);
      if (fill) shadowsGroup.add(fill);
      const outline = makeLoop(
        sh.polygon.map((p) => v3(p.x, 0.03, p.z)),
        lineMaterial(0x5c6b8a, { opacity: 0.9 }),
      );
      if (outline) shadowsGroup.add(outline);
    }
  }

  const midOf = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });

  function refresh() {
    updateSolids();
    updatePoints();
    updateShadows();
    updateConstructions();
  }

  /* ---------------- interação ---------------- */
  const raycaster = new THREE.Raycaster();
  raycaster.params.Line.threshold = 0.4;
  const pointer = new THREE.Vector2();
  let drag = null;
  let hoverId = null;

  function setPointer(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
  }

  function pickPoint() {
    const hits = raycaster.intersectObjects(pointsGroup.children, false);
    return hits.length ? hits[0].object.userData.pointId : null;
  }

  function pickSurface() {
    const targets = [ground, buildingMesh, pyramidMesh];
    const hits = raycaster.intersectObjects(targets, true);
    if (!hits.length) return null;
    const h = hits[0];
    return { pos: { x: h.point.x, y: h.point.y, z: h.point.z }, objectId: h.object.userData.objectId };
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
    setPointer(event);
    const pointId = pickPoint();
    const tool = toolById(store.state.activeTool);

    if (pointId) {
      const point = store.getPoint(pointId);
      if ((tool.id === 'select' || tool.id === 'point') && point.draggable) {
        drag = {
          id: pointId,
          vertical: event.shiftKey,
          startY: point.pos.y,
          moved: false,
        };
        controls.enabled = false;
        store.select(pointId);
        return;
      }
      handlePointPick(store, pointId);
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
    setPointer(event);

    if (drag) {
      const point = store.getPoint(drag.id);
      if (!point) return;
      let target;
      if (drag.vertical) {
        // Plano vertical voltado para a câmera, passando pelo ponto.
        const camDir = new THREE.Vector3();
        camera.getWorldDirection(camDir);
        const normal = v3(camDir.x, 0, camDir.z);
        target = planeIntersection(normalize(normal), point.pos);
        if (target) target = { x: point.pos.x, y: Math.max(0, target.y), z: point.pos.z };
      } else {
        target = planeIntersection(v3(0, 1, 0), point.pos);
        if (target) target = { x: target.x, y: drag.startY, z: target.z };
      }
      if (target) {
        drag.moved = true;
        store.movePoint(drag.id, target);
      }
      return;
    }

    const id = pickPoint();
    if (id !== hoverId) {
      hoverId = id;
      renderer.domElement.style.cursor = id ? 'pointer' : '';
      store.emit('hover', id ? store.getPoint(id) : null);
    }
  });

  const endDrag = () => {
    if (drag) {
      drag = null;
      controls.enabled = true;
    }
  };
  renderer.domElement.addEventListener('pointerup', endDrag);
  renderer.domElement.addEventListener('pointerleave', endDrag);

  /* ---------------- laço de renderização ---------------- */
  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  function animate() {
    controls.update();
    overlay.set(showLabels ? labels : labels.filter((l) => l.cls === 'axis-label'));
    overlay.update(camera, container.clientWidth, container.clientHeight);
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();

  store.on('change', refresh);
  refresh();

  /* ---------------- API ---------------- */
  return {
    refresh,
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
      controls.update();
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
      controls.update();
    },
    camera,
    scene,
  };
}
