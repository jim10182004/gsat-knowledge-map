// 古文明主題（埃及金字塔、古希臘學院）共用的底層：世界高度、天空、光影、地形、水面、石板路、
// 子節點「越多人完成蓋得越高」的成長系統，以及主題介面的外殼（光環、作答回饋、探索視角、標籤遮擋、後製）。
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { rng, noise2, fbm, smooth, lerp, prep, jitter, paint, merge, blob, taperedTube, addWind, canvasTexture, TIME } from '../savanna/util.js';

export { rng, noise2, fbm, smooth, lerp, prep, jitter, paint, merge, blob, taperedTube, addWind, canvasTexture, TIME };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const WATER_Y = -7;

// ── 幾何小工具 ────────────────────────────────────────
// 每個三角形塗同一個顏色（依三角形中心與法線），石塊的層理、條紋才會是俐落的色帶
export function paintFaces(geo, fn) {
  const g = prep(geo);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const a = V(), b = V(), c = V(), ctr = V(), n = V(), e1 = V(), e2 = V();
  const color = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    ctr.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)).normalize();
    fn(ctr, n, color, i / 3);
    for (let k = 0; k < 3; k++) color.toArray(col, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
// 單色（可加一點高度暗角：越靠地面越暗）
export function tint(geo, hex, { ao = 0, aoH = 8, vary = 0, seed = 1 } = {}) {
  const base = new THREE.Color(hex);
  return paintFaces(geo, (p, n, c, i) => {
    c.copy(base);
    if (vary) c.multiplyScalar(1 + vary * noise2(i * 0.73 + seed, seed * 1.3));
    if (ao) c.multiplyScalar(1 - ao * (1 - smooth(0, aoH, p.y)));
  });
}
export const boxAt = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
// 方形截頭錐（金字塔、塔門、方尖碑）：底寬 wb、頂寬 wt、高 h，深度可另外縮放
export function frustum(wb, wt, h, { depth = 1, x = 0, y = 0, z = 0, segs = 1 } = {}) {
  const g = new THREE.CylinderGeometry(wt / Math.SQRT2, wb / Math.SQRT2, h, 4, segs).rotateY(Math.PI / 4);
  g.scale(1, 1, depth);
  return g.translate(x, y + h / 2, z);
}
// 有凹槽的柱身（希臘石柱）：flutes 條凹槽、上細下粗
export function fluted(r0, r1, h, flutes = 16, { y = 0, x = 0, z = 0, segs = 1 } = {}) {
  const g = new THREE.CylinderGeometry(r1, r0, h, flutes * 2, segs, false);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vz = p.getZ(i);
    const k = Math.round(Math.atan2(vz, vx) / (Math.PI / flutes)) % 2 === 0 ? 1 : 0.9;
    p.setX(i, vx * k);
    p.setZ(i, vz * k);
  }
  return g.translate(x, y + h / 2, z);
}
// 旗桿＋布旗（類別顏色）
export function flagGeo(x, z, h, hex, { pole = '#7A5A3A', dir = 0 } = {}) {
  const cloth = new THREE.BoxGeometry(0.4, h * 0.22, h * 0.16).translate(0, 0, h * 0.08);
  cloth.rotateY(dir).translate(x, h * 0.82, z);
  return [
    tint(new THREE.CylinderGeometry(0.55, 0.75, h, 6).translate(x, h / 2, z), pole),
    tint(cloth, hex, { vary: 0.08 }),
    tint(new THREE.ConeGeometry(1.1, 2.4, 6).translate(x, h + 1.2, z), '#E8C15A')
  ];
}

// ── 世界：知識區平坦，外圍由主題決定地貌（沙丘、丘陵），水域往下挖 ──────────
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}
// relief(x, z, r) → 主題地貌高度；water(x, z) → 到水岸的距離（水裡是負的）
export function createWorld(lay, nodeById, { relief, water = null, bank = 90 }) {
  const nodes = lay.nodes.map((n) => ({ x: n.x, z: n.y, type: n.type }));
  const edges = lay.edges.map(([a, b]) => {
    const na = nodeById.get(a), nb = nodeById.get(b);
    return { ax: na.x, az: na.y, bx: nb.x, bz: nb.y, main: na.type === 'center' };
  });
  const nodeDist = (x, z) => nodes.reduce((m, n) => Math.min(m, Math.hypot(x - n.x, z - n.z)), Infinity);
  const pathDist = (x, z) => edges.reduce((m, e) => Math.min(m, segDist(x, z, e.ax, e.az, e.bx, e.bz)), Infinity);
  const waterDist = water || (() => Infinity);
  function heightAt(x, z) {
    const r = Math.hypot(x, z);
    const keep = r > 900 ? 1 : Math.min(smooth(70, 230, nodeDist(x, z)), smooth(20, 110, pathDist(x, z)));
    let h = relief(x, z, r) * keep;
    if (water) {
      const d = waterDist(x, z);
      if (d < bank) h = lerp(WATER_Y - 22, h, smooth(-30, bank, d));
    }
    return h;
  }
  function isFree(x, z, { node = 90, path = 26, water: wgap = 20 } = {}) {
    if (nodeDist(x, z) < node || pathDist(x, z) < path) return false;
    return !water || waterDist(x, z) > wgap;
  }
  return { nodes, edges, nodeDist, pathDist, waterDist, heightAt, isFree };
}

// ── 天空、光、雲 ──────────────────────────────────────
export function buildSky(scene, pal, sunDir) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      zenith: { value: new THREE.Color(pal.zenith) }, mid: { value: new THREE.Color(pal.skyMid) },
      horizon: { value: new THREE.Color(pal.horizon) }, sunCol: { value: new THREE.Color(pal.sunGlow) }, sunDir: { value: sunDir }
    },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 zenith, mid, horizon, sunCol, sunDir;
      void main() {
        float y = vDir.y;
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.2, y));
        c = mix(c, zenith, smoothstep(0.2, 0.8, y));
        c = mix(c, horizon * 0.95, smoothstep(0.0, -0.2, y));
        float s = max(dot(vDir, sunDir), 0.0);
        c += sunCol * (pow(s, 5.0) * 0.32 + pow(s, 48.0) * 0.55);
        c += vec3(1.0, 0.96, 0.88) * smoothstep(0.9984, 0.9992, s) * 1.25;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5400, 48, 24), mat);
  sky.renderOrder = -1;
  scene.add(sky);
  scene.fog = new THREE.Fog(pal.fog, pal.fogRange[0], pal.fogRange[1]);
}

export function buildLights(scene, renderer, small, pal, sunDir) {
  scene.add(new THREE.HemisphereLight(pal.skyLight, pal.groundLight, pal.hemi ?? 1.2));
  const sun = new THREE.DirectionalLight(pal.sunLight, pal.sunIntensity ?? 2.6);
  sun.position.copy(sunDir).multiplyScalar(1800);
  sun.target.position.set(40, 0, -20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -950, right: 950, top: 950, bottom: -950, near: 200, far: 3800 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 1.2;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(pal.fillLight || '#C6D6EE', 0.4);
  fill.position.set(-sunDir.x * 600, 500, -sunDir.z * 600);
  scene.add(fill);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = pal.exposure ?? 1.0;
  return sun;
}

export function buildClouds(scene, { color = '#FFFFFF', under = '#E9D6C2', count = 9, seed = 41, height = 1000 } = {}) {
  const rnd = rng(seed);
  const geo = paint(blob(1, 5, { count: 6, detail: 1, squash: 0.4, spread: 0.95, rough: 0.12 }), (p, n, c) => {
    c.set(color).lerp(new THREE.Color(under), smooth(0.2, -0.4, p.y) * 0.8);
  });
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 1, emissive: under, emissiveIntensity: 0.35, fog: false }), count);
  const list = [];
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2, r = 2600 + rnd() * 1400;
    list.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: height + rnd() * 600, s: 130 + rnd() * 150, sp: 3 + rnd() * 4 });
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  const update = (t) => {
    list.forEach((c, i) => {
      m.compose(V(c.x + ((t * c.sp + 4000) % 8000) - 4000, c.y, c.z), q, V(c.s * 2, c.s * 0.8, c.s * 1.2));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  scene.add(mesh);
  return { update };
}

// ── 地形：colorAt(x, z, h, slope, color) 由主題決定配色 ──────────
// 網格中央密、外圍疏（x = S·(0.35u + 0.65u³)）：探索視角近看不會是一大片三角形，遠方山地也不浪費頂點。
// detail：一張平鋪的細節貼圖（沙紋、草紋），和頂點顏色相乘，近看才有質感。
export function buildTerrain(scene, world, small, colorAt, { size = 10000, segs, detail = null, tile = 90 } = {}) {
  const n = segs || (small ? 150 : 210);
  const geo = new THREE.PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  const S = size / 2;
  const warp = (v) => { const u = v / S; return S * (0.35 * u + 0.65 * u * u * u); };
  for (let i = 0; i < p.count; i++) {
    const x = warp(p.getX(i)), z = warp(p.getZ(i));
    p.setXYZ(i, x, world.heightAt(x, z), z);
    uv.setXY(i, x / tile, z / tile);
  }
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    colorAt(p.getX(i), p.getZ(i), p.getY(i), 1 - nrm.getY(i), c);
    c.toArray(col, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  let map = null;
  if (detail) {
    map = canvasTexture(detail, 256, 256);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;
  }
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.96, map }));
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
// 細節貼圖：沙紋（彎曲的平行波紋＋細沙顆粒）
export function sandRipples(g, w) {
  const img = g.createImageData(w, w);
  const r = rng(12);
  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      const warp = Math.sin((x / w) * Math.PI * 2 * 2) * 0.12 + Math.sin((y / w) * Math.PI * 2) * 0.06;
      const wave = Math.sin(((y / w) + warp) * Math.PI * 2 * 9);
      const v = 0.94 + 0.045 * wave - r() * 0.035;
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.min(255, v * 255);
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
}
// 細節貼圖：草地（短筆觸的明暗）
export function grassGrain(g, w) {
  g.fillStyle = 'rgb(240,240,240)';
  g.fillRect(0, 0, w, w);
  const r = rng(14);
  for (let k = 0; k < 2600; k++) {
    const x = r() * w, y = r() * w, l = 2 + r() * 5, v = Math.floor(200 + r() * 55);
    g.strokeStyle = `rgb(${v},${v},${v})`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 2, y - l);
    g.stroke();
  }
}

// ── 水面：漣漪法線＋菲涅耳反光＋太陽高光，霧跟著場景 ──────────
export function buildWater(scene, pal, sunDir, { size = 12000 } = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: TIME, deep: { value: new THREE.Color(pal.waterDeep) }, shallow: { value: new THREE.Color(pal.waterShallow) },
      skyCol: { value: new THREE.Color(pal.waterSky) }, sunDir: { value: sunDir }, sunCol: { value: new THREE.Color(pal.sunLight) },
      fogColor: { value: new THREE.Color(pal.fog) }, fogNear: { value: pal.fogRange[0] }, fogFar: { value: pal.fogRange[1] }
    },
    vertexShader: `varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; uniform float uTime, fogNear, fogFar; uniform vec3 deep, shallow, skyCol, sunDir, sunCol, fogColor;
      void main() {
        vec2 p = vW.xz; float t = uTime;
        vec3 n = normalize(vec3(
          0.05 * sin(p.x * 0.03 + t * 0.9) + 0.035 * sin(p.x * 0.071 - p.y * 0.05 + t * 1.3) + 0.02 * sin(p.y * 0.13 + t * 2.1),
          1.0,
          0.05 * cos(p.y * 0.027 - t * 0.8) + 0.035 * cos(p.y * 0.063 + p.x * 0.04 + t * 1.1) + 0.02 * cos(p.x * 0.11 - t * 1.7)));
        vec3 v = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        vec3 col = mix(deep, shallow, 0.4 + 0.3 * sin(p.x * 0.004 + p.y * 0.003));
        col = mix(col, skyCol, fres * 0.65);
        float spec = pow(max(dot(n, normalize(v + sunDir)), 0.0), 160.0);
        col += sunCol * spec * 1.4;
        col = mix(col, fogColor, smoothstep(fogNear, fogFar, distance(vW, cameraPosition)));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 1, 1).rotateX(-Math.PI / 2), mat);
  water.position.y = WATER_Y;
  scene.add(water);
  return {
    syncFog(fog) { mat.uniforms.fogNear.value = fog.near; mat.uniforms.fogFar.value = fog.far; }
  };
}

// ── 石板路：沿著節點連線的帶狀石板，一塊塊色調略有不同 ──────────
export function buildPaths(scene, world, { colors, edge = '#8A7458', main = 20, side = 12, slab = 16 }) {
  const pos = [], col = [];
  const c = new THREE.Color(), ce = new THREE.Color(edge);
  const tones = colors.map((h) => new THREE.Color(h));
  const rnd = rng(77);
  world.edges.forEach((e) => {
    const len = Math.hypot(e.bx - e.ax, e.bz - e.az);
    const steps = Math.max(2, Math.ceil(len / slab));
    const w = e.main ? main : side;
    const nx = -(e.bz - e.az) / len, nz = (e.bx - e.ax) / len;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 0.9) / steps;   // 每塊之間留一條縫
      const x0 = lerp(e.ax, e.bx, t0), z0 = lerp(e.az, e.bz, t0), x1 = lerp(e.ax, e.bx, t1), z1 = lerp(e.az, e.bz, t1);
      // 兩欄石板：左右各一塊，中間也留縫
      for (const [o0, o1] of [[-w, -0.05 * w], [0.05 * w, w]]) {
        const quad = [[x0 + nx * o0, z0 + nz * o0], [x0 + nx * o1, z0 + nz * o1], [x1 + nx * o1, z1 + nz * o1], [x1 + nx * o0, z1 + nz * o0]]
          .map(([x, z]) => [x, world.heightAt(x, z) + 1.1, z]);
        c.copy(tones[Math.floor(rnd() * tones.length)]).multiplyScalar(0.9 + rnd() * 0.16);
        [[0, 1, 2], [0, 2, 3]].forEach((tri) => tri.forEach((k) => { pos.push(...quad[k]); col.push(c.r, c.g, c.b); }));
      }
      // 路緣：兩側一條較暗的邊
      for (const s of [-1, 1]) {
        const a = w * s, b = (w + 2.6) * s;
        const quad = [[x0 + nx * a, z0 + nz * a], [x0 + nx * b, z0 + nz * b], [x1 + nx * b, z1 + nz * b], [x1 + nx * a, z1 + nz * a]]
          .map(([x, z]) => [x, world.heightAt(x, z) + 0.9, z]);
        [[0, 1, 2], [0, 2, 3]].forEach((tri) => tri.forEach((k) => { pos.push(...quad[k]); col.push(ce.r, ce.g, ce.b); }));
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.92, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// 在世界裡找空位（避開節點、小徑、水），回傳 [x, z, y] 清單
export function scatter(world, n, rnd, { rMin = 300, rMax = 2200, tries = 8, node = 90, path = 26, water = 20, accept = null, clearings = [] } = {}) {
  const out = [];
  for (let i = 0; i < n * tries && out.length < n; i++) {
    const a = rnd() * Math.PI * 2;
    const r = rMin + Math.sqrt(rnd()) * (rMax - rMin);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!world.isFree(x, z, { node, path, water })) continue;
    if (clearings.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 110)) continue;
    if (accept && !accept(x, z)) continue;
    out.push([x, z, world.heightAt(x, z)]);
  }
  return out;
}
// 把清單放進 InstancedMesh（隨機旋轉、縮放）
export function instance(scene, geo, mat, list, rnd, { s = [1, 1], tilt = 0, sink = 0, shadow = true, name } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  list.forEach(([x, z, y, k], i) => {
    const sc = k ?? lerp(s[0], s[1], rnd());
    e.set((rnd() - 0.5) * tilt, rnd() * Math.PI * 2, (rnd() - 0.5) * tilt);
    m.compose(V(x, y - sink * sc, z), q.setFromEuler(e), V(sc, sc, sc));
    mesh.setMatrixAt(i, m);
  });
  mesh.count = list.length;
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  if (name) mesh.name = name;
  scene.add(mesh);
  return mesh;
}

// ── 子節點：底座＋分層建造（完成的人越多蓋得越高）＋四種學習狀態 ──────────
// kit：plinth、levels（每層的幾何，已放在正確高度）、tops（每層蓋好後的頂端高度）、cap（表現良好時的頂飾）、
//      capMat、rubble（資料不足的散落石塊）
export function buildSites(scene, ctx, world, pickables, glowTex, kit, colorOf) {
  const { lay } = ctx;
  const subs = lay.nodes.filter((n) => n.type === 'sub');
  const N = Math.max(1, subs.length);
  const L = kit.levels.length;
  const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88 });
  const plinths = new THREE.InstancedMesh(kit.plinth, stoneMat, N);
  const levels = kit.levels.map((g) => new THREE.InstancedMesh(g, stoneMat, N));
  const caps = new THREE.InstancedMesh(kit.cap, kit.capMat, N);
  const rubble = new THREE.InstancedMesh(kit.rubble, stoneMat, N);
  // 需要複習：青銅火盆＋火焰＋地面橘光
  const brazier = new THREE.InstancedMesh(brazierGeo(), stoneMat, N);
  const flameMat = new THREE.MeshStandardMaterial({ color: '#FFB25A', emissive: '#FF7A1A', emissiveIntensity: 2.6, flatShading: true });
  const flames = new THREE.InstancedMesh(prep(new THREE.ConeGeometry(2.6, 7, 5).translate(0, 3.5, 0)), flameMat, N);
  const warn = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: glowTex, color: '#FF9A3C', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), N);
  warn.renderOrder = 3;
  // 表現良好：頂飾周圍的金色光點
  const SP = 8;
  const spPos = new Float32Array(N * SP * 3), spSeed = new Float32Array(N * SP);
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  spGeo.setAttribute('seed', new THREE.BufferAttribute(spSeed, 1));
  const sparkles = new THREE.Points(spGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: TIME, map: { value: glowTex }, color: { value: new THREE.Color('#FFD86A').multiplyScalar(2.0) } },
    vertexShader: `attribute float seed; uniform float uTime; varying float vA;
      void main() { vec3 p = position; p.x += sin(uTime * 0.7 + seed) * 7.0; p.z += cos(uTime * 0.6 + seed * 1.7) * 7.0; p.y += sin(uTime * 0.9 + seed) * 4.0;
        vA = step(-500.0, position.y) * (0.4 + 0.6 * pow(0.5 + 0.5 * sin(uTime * 2.4 + seed * 3.0), 2.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = min(2400.0 / -mv.z, 10.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 color; varying float vA;
      void main() { vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(color, t.a * vA); }`
  }));
  sparkles.frustumCulled = false;

  const buildings = new Map();
  const info = new Map();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const ZERO = V(0.0001, 0.0001, 0.0001);
  const proxyGeo = new THREE.CylinderGeometry(1, 1, 1, 10).translate(0, 0.5, 0);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const rnd = rng(311);
  subs.forEach((n, i) => {
    const face = Math.atan2(n.x, n.y);
    const y = world.heightAt(n.x, n.y);
    const s = { i, x: n.x, z: n.y, y, face, px: Math.cos(face), pz: -Math.sin(face), rate: 0, state: 'none', seed: rnd() * 6 };
    info.set(n.raw.id, s);
    m4.compose(V(s.x, y, s.z), q.setFromEuler(e.set(0, face, 0)), V(1, 1, 1));
    plinths.setMatrixAt(i, m4);
    const proxy = new THREE.Mesh(proxyGeo, proxyMat);
    proxy.position.set(s.x, y, s.z);
    proxy.scale.set(kit.pickR || 26, kit.tops[L - 1] + 8, kit.pickR || 26);
    proxy.userData = { kind: 'building', id: n.raw.id };
    scene.add(proxy);
    pickables.push(proxy);
    buildings.set(n.raw.id, { node: n, h: kit.tops[0] + 6, w: kit.w || 34, color: colorOf(n) });
  });
  [plinths, ...levels, caps, rubble, brazier].forEach((m) => { m.castShadow = true; m.receiveShadow = true; scene.add(m); });
  scene.add(flames, warn, sparkles);

  function refresh() {
    info.forEach((s, id) => {
      const { i, x, z, y, face, px, pz } = s;
      const k = Math.max(1, Math.ceil(s.rate * L - 1e-6));   // 至少有第一層（地基）
      const rot = q.setFromEuler(e.set(0, face, 0)).clone();
      levels.forEach((mesh, li) => mesh.setMatrixAt(i, m4.compose(V(x, y, z), rot, li < k ? V(1, 1, 1) : ZERO)));
      const top = kit.tops[k - 1];
      const good = s.state === 'good';
      caps.setMatrixAt(i, m4.compose(V(x, y + top, z), rot, good ? V(1, 1, 1) : ZERO));
      const insuf = s.state === 'insufficient';
      rubble.setMatrixAt(i, m4.compose(V(x - px * 22, y, z - pz * 22), q.setFromEuler(e.set(0, s.seed, 0)), insuf ? V(1, 1, 1) : ZERO));
      const rv = s.state === 'review';
      const bx = x + px * 22, bz = z + pz * 22;
      brazier.setMatrixAt(i, m4.compose(V(bx, y, bz), q.identity(), rv ? V(1, 1, 1) : ZERO));
      flames.setMatrixAt(i, m4.compose(V(bx, y + 11.5, bz), q.identity(), rv ? V(1, 1, 1) : ZERO));
      warn.setMatrixAt(i, m4.compose(V(x, y + 1.4, z), q.identity(), rv ? V(80, 1, 80) : ZERO));
      const r = rng(i * 17 + 3);
      for (let kk = 0; kk < SP; kk++) {
        const a = r() * Math.PI * 2, d = 4 + r() * 16;
        spPos.set([x + Math.cos(a) * d, good ? y + top + 4 + r() * 22 : -999, z + Math.sin(a) * d], (i * SP + kk) * 3);
        spSeed[i * SP + kk] = r() * 50;
      }
      buildings.get(id).h = top + (good ? kit.capH : 0) + 2;
    });
    [...levels, caps, rubble, brazier, flames, warn].forEach((m) => { m.instanceMatrix.needsUpdate = true; });
    spGeo.attributes.position.needsUpdate = true;
    spGeo.attributes.seed.needsUpdate = true;
  }
  refresh();
  return {
    buildings,
    setRates(rates) {
      let changed = false;
      info.forEach((s, id) => { const r = rates.get(id) || 0; if (Math.abs(r - s.rate) > 0.001) { s.rate = r; changed = true; } });
      if (changed) refresh();
    },
    setStates(states) {
      let changed = false;
      info.forEach((s, id) => { const st = states.get(id) || 'none'; if (st !== s.state) { s.state = st; changed = true; } });
      if (changed) refresh();
    },
    update(t) {
      flameMat.emissiveIntensity = 2 + 1.1 * (0.5 + 0.5 * Math.sin(t * 7.3) * Math.sin(t * 3.1));
      warn.material.opacity = 0.22 + 0.18 * (0.5 + 0.5 * Math.sin(t * 2.6));
      if (kit.capMat.emissiveIntensity !== undefined) kit.capMat.emissiveIntensity = (kit.capGlow ?? 0.9) * (0.8 + 0.2 * Math.sin(t * 2.2));
    }
  };
}
function brazierGeo() {
  const parts = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const leg = new THREE.CylinderGeometry(0.45, 0.55, 11, 5).translate(0, 5.5, 0);
    leg.rotateZ(0.18).rotateY(a).translate(Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2);
    parts.push(tint(leg, '#6B4A2E'));
  }
  parts.push(tint(new THREE.CylinderGeometry(4.2, 2.2, 3.2, 10).translate(0, 11.2, 0), '#A8743A'));
  return merge(parts);
}

// ── 主題外殼：光環、作答回饋、探索視角（霧、陰影跟鏡頭）、標籤遮擋、後製 ──────────
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, warm: { value: 0.04 }, vignette: { value: 0.3 }, sat: { value: 1.0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float warm, vignette, sat; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      c.rgb *= vec3(1.0 + warm, 1.0 + warm * 0.35, 1.0 - warm * 0.6);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(vec3(l), c.rgb, sat);
      c.rgb *= 1.0 - vignette * smoothstep(0.35, 0.85, distance(vUv, vec2(0.5)));
      gl_FragColor = c;
    }`
};

export function makeTheme(ctx, o) {
  const { renderer, scene, camera, DPR } = ctx;
  const { world, sun, sunDir, buildings, sites, NARROW, cameraSetup, small } = o;
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 72), new THREE.MeshBasicMaterial({
    color: o.haloColor || '#FFF1C4', transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  halo.rotation.x = -Math.PI / 2;
  halo.visible = false;
  scene.add(halo);
  const bursts = [];
  const burstGeo = new THREE.RingGeometry(0.84, 1, 56);

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(DPR);
  composer.addPass(new RenderPass(scene, camera));
  const [bs, br, bt] = o.bloom || [0.32, 0.5, 0.92];
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), bs, br, bt));
  const grade = new ShaderPass(GradeShader);
  Object.entries(o.grade || {}).forEach(([k, v]) => { grade.uniforms[k].value = v; });
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  let viewMode = 'overview';
  const SUN_HOME = { pos: sun.position.clone(), target: sun.target.position.clone(), half: sun.shadow.camera.right };
  const sc = sun.shadow.camera;
  const setShadowBox = (half) => { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half }); sc.updateProjectionMatrix(); };
  const occRay = new THREE.Raycaster(), occDir = V(), occP = V();
  const groundAt = (x, z) => Math.max(world.heightAt(x, z), WATER_Y + 4);

  return {
    buildings,
    showsStates: true,
    people: o.people,
    legend: o.legend,
    groundAt,
    setViewMode(mode) {
      viewMode = mode;
      camera.fov = mode === 'explore' ? (NARROW ? 62 : 52) : cameraSetup.fov;
      camera.updateProjectionMatrix();
      [scene.fog.near, scene.fog.far] = o.fog[mode];
      if (o.water) o.water.syncFog(scene.fog);
      if (mode === 'overview') {
        sun.position.copy(SUN_HOME.pos);
        sun.target.position.copy(SUN_HOME.target);
        setShadowBox(SUN_HOME.half);
      } else setShadowBox(small ? 520 : 650);
    },
    labelLod(b, dist, mode) {
      const t = b.node.type;
      if (mode === 'explore') {
        if (t === 'center') return 'full';
        if (t === 'category') return dist < 1500 ? 'full' : 'mini';
        return dist < 650 ? 'full' : dist < 1700 ? 'mini' : 'hidden';
      }
      if (t !== 'sub') return 'full';
      return dist < (NARROW ? 1100 : 2000) ? 'full' : 'mini';
    },
    labelOccluded(anchor, camPos, b) {
      for (let i = 1; i < 8; i++) {
        occP.lerpVectors(camPos, anchor, i / 8);
        if (world.heightAt(occP.x, occP.z) > occP.y + 3) return true;
      }
      if (b.node.type === 'center' || !o.occluders?.length) return false;
      occDir.subVectors(anchor, camPos);
      const d = occDir.length();
      occRay.set(camPos, occDir.normalize());
      occRay.far = d - 20;
      return occRay.intersectObjects(o.occluders, false).length > 0;
    },
    labelY: (b) => b.h + 14,
    bubbleY: (b) => b.h + 46,
    focusOf: o.focusOf,
    placeHalo(nodeId) {
      const b = buildings.get(nodeId);
      if (!b) return;
      halo.position.set(b.node.x, world.heightAt(b.node.x, b.node.y) + 2.4, b.node.y);
      halo.userData.base = b.w * 1.05;
      halo.visible = true;
    },
    spawnBurst(nodeId, ok) {
      const b = buildings.get(nodeId);
      if (!b) return;
      const m = new THREE.Mesh(burstGeo, new THREE.MeshBasicMaterial({
        color: ok ? '#B6F27A' : '#FF8A6A', transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(b.node.x, world.heightAt(b.node.x, b.node.y) + 3, b.node.y);
      scene.add(m);
      bursts.push({ m, born: performance.now(), w: b.w });
    },
    syncProgress(data) {
      const total = data ? data.students.length : 0;
      const rates = new Map();
      if (data) Object.entries(data.nodes).forEach(([id, nd]) => rates.set(id, total ? o.doneCount(nd) / total : 0));
      sites.setRates(rates);
      if (o.onRates) o.onRates(rates);
    },
    setNodeStates(states) { sites.setStates(states); },
    update(dt, t) {
      TIME.value = t;
      if (viewMode === 'explore') {
        const tg = ctx.controls.target;
        sun.target.position.set(tg.x, 0, tg.z);
        sun.position.copy(sunDir).multiplyScalar(1800).add(sun.target.position);
      }
      sites.update(t);
      o.updaters.forEach((u) => u(dt, t));
      if (halo.visible) {
        const s = halo.userData.base * (1 + 0.07 * Math.sin(t * 3.5));
        halo.scale.set(s, s, 1);
      }
      const now = performance.now();
      for (let i = bursts.length - 1; i >= 0; i--) {
        const bu = bursts[i];
        const k = (now - bu.born) / 1400;
        if (k >= 1) { scene.remove(bu.m); bu.m.material.dispose(); bursts.splice(i, 1); continue; }
        const s = bu.w * (0.6 + 1.9 * k);
        bu.m.scale.set(s, s, 1);
        bu.m.material.opacity = 1 - k;
      }
    },
    render: () => composer.render(),
    resize(w, h) { composer.setSize(w, h); }
  };
}

export function glowTexture() {
  return canvasTexture((g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.3, 'rgba(255,255,255,0.45)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, w);
  });
}

// 類別配色：同一張圖的類別依順序輪流用
export function categoryColors(lay, center, palette) {
  const cats = lay.nodes.filter((n) => n.type === 'category');
  const idx = new Map(cats.map((n, i) => [n.raw.id, i]));
  return (n) => (n.type === 'center' ? center : palette[(idx.get(n.type === 'category' ? n.raw.id : n.catId) || 0) % palette.length]);
}

// 地標的點選代理（看不見的圓柱，讓點擊範圍比較寬）
export function pickProxy(scene, pickables, n, y, r, h) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10).translate(0, h / 2, 0), new THREE.MeshBasicMaterial({ visible: false }));
  m.position.set(n.x, y, n.y);
  m.userData = { kind: 'building', id: n.raw.id };
  scene.add(m);
  pickables.push(m);
  return m;
}
