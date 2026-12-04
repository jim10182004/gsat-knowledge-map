import * as THREE from 'three';
import { doneCount, STATES } from '../learning-state.js';
import { buildTerrain } from './math-terrain.js';

const STATUS = {
  none: '#9ba8bd',
  insufficient: '#7dd3fc',
  good: '#6ee7b7',
  review: '#fbad70'
};

const LAB = {
  route: '#eac498', plinth: '#8c5a42', center: '#80c5c5',
  colors: ['#7cb4bb', '#aa968d', '#639d8d', '#a0b07b', '#efae72', '#c68779', '#becf99']
};
const DISTRICT = {
  route: '#b4a986', plinth: '#53483b', center: '#efbd80',
  colors: ['#bd995f', '#b77b64', '#74a39a', '#c0ac85', '#829eaa', '#aa8295', '#a5aa6c']
};

const NARROW = innerWidth < 900;
const cameraSetup = {
  fov: 43, near: 1, far: 11000,
  target: NARROW ? [0, 0, 570] : [290, 0, 25],
  home: NARROW ? [0, 3640, 2350] : [620, 1420, 1230],
  start: NARROW ? [0, 3640, 2350] : [710, 1580, 1390],
  controls: { maxPolarAngle: 1.32, minDistance: 160, maxDistance: NARROW ? 4800 : 3000 }
};
const explore = (viewpoints) => ({
  eye: 45, minDistance: 55, maxDistance: 560, minPolarAngle: 0.93,
  maxPolarAngle: 1.68, speed: 175, radius: 2350, viewpoints
});

function build(ctx, palette, laboratory, viewpoints) {
  const { renderer, scene, camera, lay, nodeById, P, pickables, SMALL_SCREEN } = ctx;
  const terrain = buildTerrain(scene, lay, nodeById, laboratory, SMALL_SCREEN, viewpoints);

  const ringGeo = new THREE.RingGeometry(0.955, 1, 48);
  ringGeo.rotateX(-Math.PI / 2);
  function ring(color, radius, y) {
    const mesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    mesh.position.y = y;
    mesh.scale.set(radius, 1, radius);
    return mesh;
  }
  const baseGeo = new THREE.CylinderGeometry(1, 1.07, 1, 32).translate(0, 0.5, 0);
  const baseMat = new THREE.MeshStandardMaterial({ color: palette.plinth, roughness: 0.65 });
  const rock = new THREE.CylinderGeometry(0.37, 0.52, 1, 6, 1).translate(0, 0.5, 0);
  const roof = new THREE.ConeGeometry(0.72, 0.34, 4).rotateY(Math.PI / 4);
  const prism = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const prismEdges = new THREE.EdgesGeometry(prism);
  const outline = new THREE.LineBasicMaterial({ color: laboratory ? '#f5e4c5' : '#ecddc3', transparent: true, opacity: 0.31 });
  const buildings = new Map();
  const indices = new Map(lay.nodes.filter((n) => n.type === 'category').map((n, i) => [n.raw.id, i]));

  for (const n of lay.nodes) {
    const center = n.type === 'center';
    const sub = n.type === 'sub';
    const index = indices.get(n.catId) ?? 0;
    const color = center ? palette.center : palette.colors[index % palette.colors.length];
    const radius = center ? 90 : sub ? 31 : 53;
    const baseHeight = center ? 18 : sub ? 7 : 11;
    const size = center ? 138 : sub ? 40 : 76;
    const group = new THREE.Group();
    group.position.copy(P(n));
    scene.add(group);

    const base = new THREE.Mesh(baseGeo, baseMat);
    base.scale.set(radius, baseHeight, radius);
    group.add(base);
    const trim = ring(color, radius * 0.91, baseHeight + 0.4);
    group.add(trim);
    const marker = ring(sub ? STATUS.none : color, radius * 1.14, 1.3);
    group.add(marker);
    const model = new THREE.Group();
    model.position.y = baseHeight;
    group.add(model);
    const material = new THREE.MeshStandardMaterial({
      color, roughness: laboratory ? 0.38 : 0.58, metalness: laboratory ? 0.2 : 0.03,
      emissive: color, emissiveIntensity: 0.04, flatShading: true
    });

    const targets = [base];
    if (laboratory) {
      const layers = center ? 5 : 3;
      for (let i = 0; i < layers; i++) {
        const stratum = new THREE.Mesh(rock, material.clone());
        stratum.material.color.lerp(new THREE.Color(i % 2 ? '#9c6248' : '#dda574'), 0.42);
        const width = 1 - i * (center ? 0.105 : 0.16);
        stratum.position.y = i / layers;
        stratum.scale.set(width, 1 / layers + 0.025, width);
        stratum.rotation.y = index * 0.42 + i * 0.14;
        model.add(stratum);
        targets.push(stratum);
      }
    } else {
      const hut = new THREE.Mesh(prism, material);
      hut.scale.set(0.81, 0.52, 0.69);
      hut.add(new THREE.LineSegments(prismEdges, outline));
      const canopy = new THREE.Mesh(roof, new THREE.MeshStandardMaterial({
        color: center ? '#975841' : new THREE.Color(color).multiplyScalar(0.57), roughness: 0.93
      }));
      canopy.position.y = 0.68;
      canopy.scale.set(center ? 1.17 : 1, 1.26, 0.93);
      model.rotation.y = index * 0.24 + 0.22;
      model.add(hut, canopy);
      targets.push(hut, canopy);
    }
    for (const mesh of targets) {
      mesh.userData = { kind: 'building', id: n.raw.id };
      pickables.push(mesh);
    }
    model.scale.setScalar(size);
    buildings.set(n.raw.id, {
      node: n, model, marker, color, size, baseHeight, w: radius * 2, h: baseHeight + size
    });
  }

  const halo = ring('#fff4c7', 1, 3);
  halo.visible = false;
  scene.add(halo);
  const bursts = [];
  const dot = (color) => `<span class="math-legend-dot" style="--dot:${color}"></span>`;
  return {
    buildings,
    showsStates: true,
    people: { glow: 0.18, pants: '#4e493d', beam: false },
    legend(mode) {
      const subject = laboratory ? '砂岩峽谷' : '湖畔森林';
      const landmark = laboratory ? '岩柱' : '木屋';
      return `<strong>${subject}</strong><div>${dot(palette.route)}地標顏色是概念所屬類別</div>` +
        `<div>${dot(palette.center)}${landmark}越高，完成者比例越高</div>` +
        Object.entries(STATUS).map(([state, color]) => `<div>${dot(color)}底圈 · ${STATES[state].label}</div>`).join('') +
        (mode === 'student' ? '<div><span class="lg-person me"></span>金色光圈是你</div>' : '');
    },
    labelLod: (b, distance) => b.node.type === 'sub' && distance > (SMALL_SCREEN ? 920 : 1710) ? 'mini' : 'full',
    groundAt: terrain.groundAt,
    setViewMode: terrain.setViewMode,
    labelY: (b) => b.h + 9,
    bubbleY: (b) => b.h + 38,
    focusOf: (b) => ({ y: b.h * 0.45, dist: b.node.type === 'center' ? 620 : 360 }),
    placeHalo(id) {
      const b = buildings.get(id);
      halo.position.set(b.node.x, 3, b.node.y);
      halo.scale.set(b.w * 0.69, 1, b.w * 0.69);
      halo.visible = true;
    },
    spawnBurst(id, correct) {
      const b = buildings.get(id);
      if (!b) return;
      const mesh = ring(correct ? STATUS.good : '#ff8182', b.w * 0.6, 3.5);
      mesh.material.transparent = true;
      mesh.material.depthWrite = false;
      mesh.position.set(b.node.x, 3.5, b.node.y);
      scene.add(mesh);
      bursts.push({ mesh, age: 0, radius: b.w * 0.6 });
    },
    syncProgress(data) {
      const total = data?.students.length || 0;
      for (const [id, b] of buildings) {
        if (b.node.type !== 'sub') continue;
        const fraction = total ? Math.min(1, doneCount(data.nodes[id]) / total) : 0;
        const height = b.size * (1 + fraction * 0.9);
        b.model.scale.y = height;
        b.h = b.baseHeight + height;
      }
    },
    setNodeStates(states) {
      for (const [id, b] of buildings) {
        if (b.node.type === 'sub') b.marker.material.color.set(STATUS[states.get(id)] || STATUS.none);
      }
    },
    update(dt, seconds) {
      terrain.update(seconds);
      for (let i = bursts.length - 1; i >= 0; i--) {
        const burst = bursts[i];
        burst.age += dt;
        if (burst.age >= 1) {
          scene.remove(burst.mesh);
          burst.mesh.material.dispose();
          bursts.splice(i, 1);
        } else {
          const radius = burst.radius * (1 + burst.age * 1.5);
          burst.mesh.scale.set(radius, 1, radius);
          burst.mesh.material.opacity = 1 - burst.age;
        }
      }
    },
    render: () => renderer.render(scene, camera),
    resize() {}
  };
}

function world(palette, canyon, viewpoints) {
  return {
    cameraSetup: { ...cameraSetup, explore: explore(viewpoints) },
    build: (ctx) => build(ctx, palette, canyon, viewpoints)
  };
}

export const sandstoneCanyon = world(LAB, true, [
    { name: '峽谷入口', cam: [510, 42, 745], look: [275, 45, 390] },
    { name: '砂岩坡道', cam: [-950, 54, 380], look: [-640, 45, 190] },
    { name: '岩壁前方', cam: [180, 40, -610], look: [-36, 45, -965] }
]);
export const lakesideForest = world(DISTRICT, false, [
    { name: '湖邊步道', cam: [560, 55, 378], look: [930, 35, 175] },
    { name: '林間入口', cam: [-545, 42, 790], look: [-290, 45, 430] },
    { name: '遠山步道', cam: [-520, 46, -660], look: [-755, 47, -1000] }
]);
