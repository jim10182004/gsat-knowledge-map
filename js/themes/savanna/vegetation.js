// Savanna World 的植被與岩石：全部用 InstancedMesh（一種模型一次繪製），風吹在著色器裡算。
import * as THREE from 'three';
import { rng, fbm, smooth, lerp, blob, jitter, prep, paint, merge, taperedTube, addWind } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();

function place(mesh, list, colors) {
  list.forEach((it, i) => {
    tmpE.set(it.rx || 0, it.ry || 0, it.rz || 0);
    tmpQ.setFromEuler(tmpE);
    tmpM.compose(V(it.x, it.y, it.z), tmpQ, V(it.sx || it.s, it.sy || it.s, it.sz || it.s));
    mesh.setMatrixAt(i, tmpM);
    if (colors) mesh.setColorAt(i, it.c);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (colors && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

// 隨機找位置：符合 accept 才收下
function scatter(n, tries, rnd, sample, accept) {
  const out = [];
  for (let i = 0; i < tries && out.length < n; i++) {
    const p = sample(rnd);
    if (accept(p)) out.push(p);
  }
  return out;
}
const ring = (r0, r1) => (rnd) => {
  const a = rnd() * Math.PI * 2;
  const r = Math.sqrt(lerp(r0 * r0, r1 * r1, rnd()));
  return { x: Math.cos(a) * r, z: Math.sin(a) * r, r };
};

// ── 草叢：5 片細長葉片組成一叢，根部深、尖端亮 ─────────────
function grassTuft() {
  const pos = [];
  const col = [];
  const rnd = rng(23);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rnd() * 0.6;
    const lean = 0.25 + rnd() * 0.3;
    const w = 0.07 + rnd() * 0.04;
    const h = 0.7 + rnd() * 0.35;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const px = -cz * w;
    const pz = cx * w;
    const ox = cx * 0.08;
    const oz = cz * 0.08;
    // 每片葉子正反各一面（不用 DoubleSide，避免背面被當成背光而變黑）
    const A = [ox + px, 0, oz + pz];
    const B = [ox - px, 0, oz - pz];
    const T = [ox + cx * lean, h, oz + cz * lean];
    pos.push(...A, ...B, ...T, ...B, ...A, ...T);
    for (let k = 0; k < 2; k++) col.push(0.72, 0.72, 0.66, 0.72, 0.72, 0.66, 1.12, 1.1, 1.0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  // 葉片法線一律朝上，整片草地受光柔和，看起來和地面融為一體
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.25, 1, n.getZ(i) * 0.25);
  g.normalizeNormals();
  return g;
}

export function buildGrass(scene, world, small) {
  const N = small ? 6000 : 15000;
  const rnd = rng(5);
  const zoneC = new THREE.Color();
  const gold = new THREE.Color('#DDBF6A');
  const green = new THREE.Color('#9DB04E');
  const lush = new THREE.Color('#78A848');
  const list = scatter(N, N * 6, rnd, (r) => {
    // 中央密、外圍疏
    const a = r() * Math.PI * 2;
    const rr = 60 + Math.pow(r(), 0.75) * 1900;
    return { x: Math.cos(a) * rr, z: Math.sin(a) * rr, r: rr };
  }, (p) => {
    const clump = fbm(p.x / 140, p.z / 140, 2);
    if (rnd() > 0.45 + clump * 1.4) return false;
    if (p.r < 75) return false;
    if (!world.isFree(p.x, p.z, { node: 42, path: 13, river: 4 })) return false;
    p.y = world.heightAt(p.x, p.z) - 0.5;
    if (p.y > 120) return false;
    const patch = fbm(p.x / 340 + 11, p.z / 340 - 4, 3);
    const ri = world.riverInfo(p.x, p.z);
    p.c = gold.clone().lerp(green, smooth(-0.05, -0.35, patch) * 0.9 + 0.15);
    const zk = world.zoneColor(p.x, p.z, 'grass', zoneC);
    if (zk > 0.01) p.c.lerp(zoneC.multiplyScalar(1 / zk), zk * 0.75);
    p.c.lerp(lush, Math.max(1 - smooth(110, 380, p.r), 1 - smooth(ri.w / 2 + 10, ri.w / 2 + 220, ri.d)) * 0.8);
    p.c.multiplyScalar(0.9 + rnd() * 0.2);
    const lushK = 1 - smooth(110, 380, p.r);
    const tall = smooth(0.1, 0.4, clump) * smooth(140, 260, world.nodeDist(p.x, p.z));   // 離節點遠的草叢長得高
    p.s = (9 + rnd() * 9) * (1 + lushK * 0.35) * (1 + tall * 0.9) * (0.75 + 0.25 * world.zoneValue(p.x, p.z, 'tall'));
    p.sx = p.s * (0.9 + rnd() * 0.5);
    p.sz = p.sx;
    p.sy = p.s;
    p.ry = rnd() * Math.PI * 2;
    return true;
  });
  const mat = addWind(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), { amp: 0.16, scale: 1, speed: 1.7 });
  const mesh = new THREE.InstancedMesh(grassTuft(), mat, list.length);
  place(mesh, list, true);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// ── 金合歡：彎曲樹幹分岔，頂端是扁平的傘狀樹冠 ─────────────
function acacia(seed) {
  const rnd = rng(seed);
  const lean = (rnd() - 0.5) * 14;
  const leanZ = (rnd() - 0.5) * 10;
  const top = V(lean, 46, leanZ);
  const parts = [taperedTube([V(0, -2, 0), V(lean * 0.25, 20, leanZ * 0.3), top], 3.6, 2.3, { segments: 6, radial: 6, seed, wobble: 0.15 })];
  const crowns = [];
  const k = 3 + Math.floor(rnd() * 2);
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2 + rnd() * 0.8;
    const d = 16 + rnd() * 16;
    const end = V(top.x + Math.cos(a) * d, 66 + rnd() * 8, top.z + Math.sin(a) * d);
    parts.push(taperedTube([top, V((top.x + end.x) / 2, 58, (top.z + end.z) / 2), end], 2.0, 0.9, { segments: 5, radial: 5, seed: seed + i }));
    crowns.push(end);
  }
  const trunk = paint(merge(parts), (p, n, c) => c.set('#5E4532').multiplyScalar(0.75 + 0.35 * smooth(-2, 60, p.y)));
  const canopyParts = crowns.map((e, i) => {
    const g = blob(24 + rnd() * 8, seed * 10 + i, { count: 4, detail: 1, squash: 0.3, spread: 0.7, rough: 0.16 });
    g.translate(e.x, e.y + 4, e.z);
    return g;
  });
  const center = blob(26, seed * 10 + 9, { count: 3, detail: 1, squash: 0.28, spread: 0.6 });
  center.translate(top.x, 76, top.z);
  canopyParts.push(center);
  const dark = new THREE.Color('#47622C');
  const midC = new THREE.Color('#6E8B3B');
  const lit = new THREE.Color('#A7BA5C');
  const canopy = paint(merge(canopyParts), (p, n, c) => {
    c.copy(midC).lerp(lit, smooth(0.2, 0.9, n.y) * 0.85).lerp(dark, smooth(-0.1, -0.7, n.y));
  });
  return merge([trunk, canopy]);
}

export function buildAcacias(scene, world, small) {
  const rnd = rng(31);
  const variants = [acacia(3), acacia(8), acacia(14)];
  const lists = [[], [], []];
  // 草原帶：成群分布
  const outer = scatter(small ? 45 : 80, 4000, rnd, ring(680, 1750), (p) => {
    if (fbm(p.x / 600 + 2, p.z / 600, 2) < -0.12) return false;
    if (!world.isFree(p.x, p.z, { node: 140, path: 45, river: 55 })) return false;
    p.y = world.heightAt(p.x, p.z) - 1;
    p.s = 0.8 + rnd() * 0.6;
    return p.y < 140;
  });
  // 知識區的空隙：小一點的樹，只放在後半邊，不擋鏡頭看節點
  const inner = scatter(small ? 6 : 12, 3000, rnd, ring(300, 640), (p) => {
    if (p.z > 120) return false;
    if (!world.isFree(p.x, p.z, { node: 120, path: 55, river: 40 })) return false;
    p.y = world.heightAt(p.x, p.z) - 1;
    p.s = 0.5 + rnd() * 0.25;
    return true;
  });
  [...outer, ...inner].forEach((p, i) => {
    p.ry = rnd() * Math.PI * 2;
    lists[i % 3].push(p);
  });
  const mat = addWind(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 }), { amp: 0.035, height: 50, speed: 1.1 });
  const meshes = variants.map((g, i) => {
    const m = new THREE.InstancedMesh(g, mat, lists[i].length);
    place(m, lists[i]);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  });
  return { meshes, spots: [...outer, ...inner] };
}

// ── 灌木叢 ───────────────────────────────────────────
export function buildBushes(scene, world, trees, small) {
  const rnd = rng(47);
  const greens = ['#5F7F35', '#728F3C', '#86994A', '#5A7433', '#94A04E'].map((c) => new THREE.Color(c));
  const list = scatter(small ? 140 : 300, 9000, rnd, ring(140, 1800), (p) => {
    if (!world.isFree(p.x, p.z, { node: 70, path: 22, river: 14 })) return false;
    if (rnd() > 0.55 * world.zoneValue(p.x, p.z, 'bush', 1)) return false;   // 濕潤林緣灌木多、沙地少
    p.y = world.heightAt(p.x, p.z) - 2;
    return p.y < 140;
  });
  // 樹下也長一些灌木
  trees.spots.forEach((t) => {
    for (let k = 0; k < 2; k++) {
      const a = rnd() * Math.PI * 2;
      const x = t.x + Math.cos(a) * (12 + rnd() * 20);
      const z = t.z + Math.sin(a) * (12 + rnd() * 20);
      if (world.isFree(x, z, { node: 70, path: 22, river: 10 })) list.push({ x, z, y: world.heightAt(x, z) - 2 });
    }
  });
  list.forEach((p) => {
    p.s = (0.7 + rnd() * 0.9) * (p.y > 60 ? 1.3 : 1);
    p.ry = rnd() * 6;
    p.c = greens[Math.floor(rnd() * greens.length)].clone().multiplyScalar(0.9 + rnd() * 0.2);
  });
  const geo = paint(blob(11, 77, { count: 4, detail: 0, squash: 0.72, spread: 0.7, rough: 0.16 }), (p, n, c) => {
    c.setScalar(0.62 + 0.45 * smooth(-0.6, 0.9, n.y));
  });
  const mat = addWind(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }), { amp: 0.02, height: 2, speed: 1.4 });
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  place(mesh, list, true);
  mesh.castShadow = false;   // 灌木很矮，影子幾乎看不到，省下陰影貼圖的繪製
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// ── 岩石：散落的小石頭＋幾座大岩丘（草原上的地標）───────────
export function buildRocks(scene, world, small) {
  const rnd = rng(59);
  const tones = ['#A3927C', '#8F8270', '#B5A48B', '#9A8A78'].map((c) => new THREE.Color(c));
  const list = scatter(small ? 90 : 170, 8000, rnd, ring(260, 2000), (p) => {
    if (!world.isFree(p.x, p.z, { node: 80, path: 20, river: 8 })) return false;
    if (rnd() > 0.5 * world.zoneValue(p.x, p.z, 'rock', 1)) return false;   // 紅土丘、沙地岩石多
    p.y = world.heightAt(p.x, p.z);
    p.s = 3 + Math.pow(rnd(), 2) * 12;
    return true;
  });
  // 岩丘：選幾個離河、離節點都遠的位置
  const kopjes = scatter(5, 4000, rnd, ring(900, 1550), (p) => world.isFree(p.x, p.z, { node: 300, path: 120, river: 160 }) &&
    !(p.z > 200 && Math.abs(p.x) < 700));
  kopjes.forEach((k) => {
    const n = 7 + Math.floor(rnd() * 6);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const d = rnd() * 70;
      const x = k.x + Math.cos(a) * d;
      const z = k.z + Math.sin(a) * d;
      const s = 18 + rnd() * 42 * (1 - d / 90);
      list.push({ x, z, y: world.heightAt(x, z) + s * 0.15 + (i < 3 ? s * 0.4 : 0), s });
    }
  });
  list.forEach((p) => {
    p.sx = p.s * (0.9 + rnd() * 0.5);
    p.sy = p.s * (0.55 + rnd() * 0.4);
    p.sz = p.s * (0.8 + rnd() * 0.5);
    p.rx = (rnd() - 0.5) * 0.4;
    p.ry = rnd() * 6;
    p.rz = (rnd() - 0.5) * 0.4;
    p.c = tones[Math.floor(rnd() * tones.length)].clone();
  });
  const geo = paint(jitter(new THREE.DodecahedronGeometry(1, 1), 0.16, 4), (p, n, c) => {
    c.setScalar(0.78 + 0.3 * smooth(-0.4, 0.9, n.y));
  });
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88 }), list.length);
  place(mesh, list, true);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return { mesh, kopjes };
}

// ── 白蟻丘：草原特有的紅土小塔 ─────────────────────────
export function buildMounds(scene, world) {
  const rnd = rng(71);
  const list = scatter(14, 3000, rnd, ring(520, 1500), (p) => {
    if (!world.isFree(p.x, p.z, { node: 120, path: 40, river: 60 })) return false;
    p.y = world.heightAt(p.x, p.z) - 1;
    p.s = 5 + rnd() * 4;
    p.sy = p.s * (2.2 + rnd() * 1.4);
    p.ry = rnd() * 6;
    return true;
  });
  const geo = paint(jitter(new THREE.ConeGeometry(1, 1, 7, 3).translate(0, 0.5, 0), 0.08, 9), (p, n, c) => c.set('#B06B47').multiplyScalar(0.8 + 0.3 * p.y));
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }), list.length);
  place(mesh, list);
  mesh.castShadow = true;
  scene.add(mesh);
  return mesh;
}

// ── 野花：小小的黃、白、紫色花點，成簇長在小徑旁與樹下 ─────────
export function buildFlowers(scene, world, small) {
  const rnd = rng(97);
  const cols = ['#F6D44C', '#FFF4DA', '#C58BD8', '#F29B5A', '#F7E07A'].map((c) => new THREE.Color(c));
  const centers = scatter(small ? 60 : 130, 5000, rnd, ring(90, 1300), (p) => world.isFree(p.x, p.z, { node: 50, path: 14, river: 10 }));
  const list = [];
  centers.forEach((c) => {
    const col = cols[Math.floor(rnd() * cols.length)];
    const n = 6 + Math.floor(rnd() * 12);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const d = rnd() * 28;
      const x = c.x + Math.cos(a) * d;
      const z = c.z + Math.sin(a) * d;
      if (!world.isFree(x, z, { node: 45, path: 10, river: 6 })) continue;
      const s = 1.1 + rnd() * 0.9;
      list.push({ x, z, y: world.heightAt(x, z) + 1.4 + rnd() * 1.2, s, sy: s * 0.8, c: col.clone().multiplyScalar(0.9 + rnd() * 0.25) });
    }
  });
  const mat = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.7, emissive: '#3A2A10', emissiveIntensity: 0.25 });
  const mesh = new THREE.InstancedMesh(prep(new THREE.IcosahedronGeometry(1, 0)), mat, list.length);
  place(mesh, list, true);
  scene.add(mesh);
  return mesh;
}

// ── 遠方的森林帶：草原外圍的丘陵長滿圓冠樹，霧氣讓它們漸漸淡入天邊 ──────
export function buildForestBand(scene, world, small) {
  const rnd = rng(83);
  const trunk = paint(new THREE.CylinderGeometry(0.06, 0.1, 0.5, 6).translate(0, 0.25, 0), (p, n, c) => c.set('#4E3A2A'));
  const crownA = blob(0.42, 3, { count: 3, detail: 0, squash: 0.95, spread: 0.45, rough: 0.1 });
  crownA.translate(0, 0.78, 0);
  const crown = paint(crownA, (p, n, c) => c.set('#FFFFFF').multiplyScalar(0.62 + 0.45 * smooth(-0.6, 0.9, n.y)));
  const geo = merge([trunk, crown]);
  const tones = ['#5E7E3A', '#6E8C40', '#526F34', '#7C9346', '#68833C'].map((c) => new THREE.Color(c));
  const list = scatter(small ? 380 : 800, 9000, rnd, ring(1600, 2900), (p) => {
    if (fbm(p.x / 500 - 7, p.z / 500 + 3, 3) < -0.15) return false;
    const ri = world.riverInfo(p.x, p.z);
    if (ri.d < ri.w / 2 + 40) return false;
    p.y = world.heightAt(p.x, p.z, { river: ri }) - 3;
    p.s = 48 + rnd() * 50;
    p.sy = p.s * (0.9 + rnd() * 0.5);
    p.ry = rnd() * 6;
    p.c = tones[Math.floor(rnd() * tones.length)].clone().multiplyScalar(0.85 + rnd() * 0.25);
    return true;
  });
  // 河邊也長一排樹（河岸林）
  world.riverPts.forEach((pt, i) => {
    if (i % 2) return;
    [-1, 1].forEach((side) => {
      if (rnd() < 0.45) return;
      const t = i / (world.riverPts.length - 1);
      const T = world.riverCurve.getTangentAt(Math.min(t, 0.9999));
      const off = world.riverWidth(t) / 2 + 30 + rnd() * 50;
      const x = pt.x - T.z * off * side;
      const z = pt.z + T.x * off * side;
      if (!world.isFree(x, z, { node: 220, path: 60, river: 20 })) return;
      const s = 36 + rnd() * 30;
      list.push({ x, z, y: world.heightAt(x, z) - 3, s, sy: s * (0.9 + rnd() * 0.4), ry: rnd() * 6, c: tones[Math.floor(rnd() * 5)].clone() });
    });
  });
  const mat = addWind(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }), { amp: 0.03, height: 0.5, speed: 0.9 });
  // 第二種樹形：瘦高的樹，三分之一的位置換成它，讓林相有變化
  const tallCrown = blob(0.3, 11, { count: 3, detail: 0, squash: 2.1, spread: 0.3, rough: 0.08 });
  tallCrown.translate(0, 0.95, 0);
  const tallGeo = merge([trunk, paint(tallCrown, (p, n, c) => c.set('#FFFFFF').multiplyScalar(0.6 + 0.45 * smooth(-0.6, 0.9, n.y)))]);
  const tallList = list.filter((_, i) => i % 3 === 0);
  const tallMesh = new THREE.InstancedMesh(tallGeo, mat, tallList.length);
  place(tallMesh, tallList, true);
  scene.add(tallMesh);
  list.splice(0, list.length, ...list.filter((_, i) => i % 3 !== 0));
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  place(mesh, list, true);
  mesh.castShadow = false;   // 遠方的樹在陰影範圍外，不必畫進陰影貼圖（省一半三角形）
  mesh.receiveShadow = false;
  scene.add(mesh);
  return mesh;
}

export { prep };


// ── 矮草：貼地的一層短草，讓節點與小徑旁不會只剩光禿的地面（草有三種高度：矮草、一般草叢、高草叢）──
export function buildShortGrass(scene, world, small) {
  const rnd = rng(131);
  const zoneC = new THREE.Color();
  const base = new THREE.Color('#B9B45A');
  const lush = new THREE.Color('#7FAA48');
  const list = scatter(small ? 3500 : 9000, (small ? 3500 : 9000) * 5, rnd, ring(70, 1350), (p) => {
    if (!world.isFree(p.x, p.z, { node: 30, path: 8, river: 4 })) return false;
    if (fbm(p.x / 90 + 5, p.z / 90, 2) < -0.2) return false;   // 成片分布，中間留一些空地
    p.y = world.heightAt(p.x, p.z) - 0.3;
    if (p.y > 110) return false;
    p.c = base.clone().lerp(lush, (1 - smooth(110, 420, p.r)) * 0.7);
    const zk = world.zoneColor(p.x, p.z, 'grass', zoneC);
    if (zk > 0.01) p.c.lerp(zoneC.multiplyScalar(1 / zk), zk * 0.7);
    p.c.multiplyScalar(0.88 + rnd() * 0.2);
    p.s = 3.5 + rnd() * 3;
    p.sx = p.s * (1.2 + rnd() * 0.8);
    p.sz = p.sx;
    p.sy = p.s;
    p.ry = rnd() * 6.3;
    return true;
  });
  const mat = addWind(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), { amp: 0.1, scale: 1, speed: 1.9 });
  const mesh = new THREE.InstancedMesh(grassTuft(), mat, list.length);
  mesh.name = 'shortGrass';
  place(mesh, list, true);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// 高草叢：細長葉片＋幾根抽穗的草莖（象草），金色草原區最多
function tallGrassClump() {
  const rnd = rng(141);
  const parts = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rnd() * 0.5;
    const lean = 0.12 + rnd() * 0.22;
    const h = 0.65 + rnd() * 0.35;
    const w = 0.035 + rnd() * 0.02;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const blade = new THREE.BufferGeometry();
    const px = -cz * w;
    const pz = cx * w;
    const mid = [cx * lean * 0.45, h * 0.55, cz * lean * 0.45];
    const tip = [cx * lean, h, cz * lean];
    const v = [px, 0, pz, -px, 0, -pz, mid[0] + px * 0.6, mid[1], mid[2] + pz * 0.6,
      -px, 0, -pz, mid[0] - px * 0.6, mid[1], mid[2] - pz * 0.6, mid[0] + px * 0.6, mid[1], mid[2] + pz * 0.6,
      mid[0] + px * 0.6, mid[1], mid[2] + pz * 0.6, mid[0] - px * 0.6, mid[1], mid[2] - pz * 0.6, ...tip];
    // 正反兩面
    const both = [...v];
    for (let k = v.length - 9; k >= 0; k -= 9) both.push(v[k + 3], v[k + 4], v[k + 5], v[k], v[k + 1], v[k + 2], v[k + 6], v[k + 7], v[k + 8]);
    blade.setAttribute('position', new THREE.Float32BufferAttribute(both, 3));
    parts.push(blade);
  }
  // 抽穗：細莖頂端一個長形穗
  for (let i = 0; i < 3; i++) {
    const a = rnd() * Math.PI * 2;
    const lean = 0.08 + rnd() * 0.1;
    const top = V(Math.cos(a) * lean, 1.05 + rnd() * 0.25, Math.sin(a) * lean);
    parts.push(taperedTube([V(0, 0, 0), V(top.x * 0.5, top.y * 0.5, top.z * 0.5), top], 0.012, 0.008, { segments: 3, radial: 3, seed: 150 + i }));
    const head = new THREE.CylinderGeometry(0.018, 0.03, 0.2, 5).translate(top.x, top.y + 0.08, top.z);
    parts.push(head);
  }
  const g = paint(merge(parts), (p, n, c) => c.setRGB(0.68, 0.66, 0.6).lerp(new THREE.Color(1.12, 1.06, 0.92), smooth(0.1, 1.0, p.y)));
  const nn = g.attributes.normal;   // 跟矮草一樣，法線朝上讓草叢受光柔和
  for (let i = 0; i < nn.count; i++) nn.setXYZ(i, nn.getX(i) * 0.3, 1, nn.getZ(i) * 0.3);
  g.normalizeNormals();
  return g;
}
export function buildTallGrass(scene, world, small, clearings = []) {
  const rnd = rng(149);
  const zoneC = new THREE.Color();
  const straw = new THREE.Color('#E2C26C');
  const green = new THREE.Color('#A9B55A');
  const centers = scatter(small ? 70 : 170, 6000, rnd, ring(260, 1750), (p) => {
    if (!world.isFree(p.x, p.z, { node: 150, path: 34, river: 20 })) return false;
    return rnd() < 0.3 * world.zoneValue(p.x, p.z, 'tall', 0.8);
  });
  const list = [];
  centers.forEach((c) => {
    const n = 5 + Math.floor(rnd() * 9);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * 45;
      const x = c.x + Math.cos(a) * d;
      const z = c.z + Math.sin(a) * d;
      if (!world.isFree(x, z, { node: 140, path: 28, river: 14 })) continue;
      if (clearings.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 150)) continue;   // 探索視角的觀景點旁邊不要擋住視線
      const y = world.heightAt(x, z) - 0.5;
      if (y > 130) continue;
      const col = straw.clone().lerp(green, smooth(0.1, -0.3, fbm(x / 260, z / 260, 2)) * 0.6);
      const zk = world.zoneColor(x, z, 'grass', zoneC);
      if (zk > 0.01) col.lerp(zoneC.multiplyScalar(1 / zk), zk * 0.45);
      const s = 26 + rnd() * 26;
      list.push({ x, y, z, s, sx: s * (0.7 + rnd() * 0.4), sz: s * (0.7 + rnd() * 0.4), sy: s, ry: rnd() * 6.3, c: col.multiplyScalar(0.9 + rnd() * 0.18) });
    }
  });
  const mat = addWind(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), { amp: 0.22, scale: 1, speed: 1.3 });
  const mesh = new THREE.InstancedMesh(tallGrassClump(), mat, list.length);
  mesh.name = 'tallGrass';
  place(mesh, list, true);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// ── 乾枯灌木：沒有葉子的細枝團（紅土丘、乾草原最多）──
function dryShrub() {
  const rnd = rng(161);
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rnd() * 0.6;
    const h = 0.6 + rnd() * 0.4;
    const out = 0.35 + rnd() * 0.3;
    const end = V(Math.cos(a) * out, h, Math.sin(a) * out);
    parts.push(taperedTube([V(0, 0, 0), V(end.x * 0.4, h * 0.45, end.z * 0.4), end], 0.045, 0.012, { segments: 4, radial: 4, seed: 170 + i, wobble: 0.2 }));
    const b = a + (rnd() - 0.5) * 1.4;
    const e2 = V(end.x + Math.cos(b) * 0.25, end.y + 0.1 + rnd() * 0.15, end.z + Math.sin(b) * 0.25);
    parts.push(taperedTube([V(end.x * 0.6, h * 0.65, end.z * 0.6), e2], 0.02, 0.008, { segments: 2, radial: 3, seed: 190 + i }));
  }
  // 幾片殘留的枯葉團
  for (let i = 0; i < 3; i++) {
    const g = blob(0.16, 200 + i, { count: 2, detail: 0, squash: 0.6, spread: 0.6, rough: 0.2 });
    g.translate((rnd() - 0.5) * 0.6, 0.55 + rnd() * 0.3, (rnd() - 0.5) * 0.6);
    parts.push(g);
  }
  return paint(merge(parts), (p, n, c) => {
    c.set('#6E5038').lerp(new THREE.Color('#A98A5E'), smooth(0.2, 1.0, p.y));
    if (p.y > 0.45 && Math.hypot(p.x, p.z) < 0.5 && n.y > 0.2) c.lerp(new THREE.Color('#B59A55'), 0.5);
  });
}
// ── 開花灌木：圓灌木上點綴黃、白、紫的小花（青草原、濕潤林緣最多）──
function floweringBush(seed, flower) {
  const g = paint(blob(11, seed, { count: 4, detail: 1, squash: 0.7, spread: 0.7, rough: 0.14 }), (p, n, c) => {
    c.setScalar(0.62 + 0.45 * smooth(-0.6, 0.9, n.y));
  });
  // 頂面的一些頂點直接染成花色（頂點色相乘時用 >1 的值讓花色不被綠色壓暗）
  const col = g.attributes.color;
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const fc = new THREE.Color(flower);
  for (let i = 0; i < pos.count; i += 3) {
    const up = (nor.getY(i) + nor.getY(i + 1) + nor.getY(i + 2)) / 3;
    const h = Math.sin(pos.getX(i) * 1.7 + pos.getZ(i) * 2.3) * 0.5 + 0.5;
    if (up > 0.25 && h > 0.72) for (let k = 0; k < 3; k++) col.setXYZ(i + k, fc.r * 1.6, fc.g * 1.6, fc.b * 1.6);
  }
  return g;
}
export function buildShrubs(scene, world, small) {
  const rnd = rng(173);
  const dryList = scatter(small ? 90 : 220, 8000, rnd, ring(200, 1800), (p) => {
    if (!world.isFree(p.x, p.z, { node: 90, path: 24, river: 30 })) return false;
    if (rnd() > 0.35 * world.zoneValue(p.x, p.z, 'dry', 0.5)) return false;
    p.y = world.heightAt(p.x, p.z) - 0.8;
    p.s = 9 + rnd() * 10;
    p.sy = p.s * (0.8 + rnd() * 0.5);
    p.ry = rnd() * 6.3;
    return p.y < 150;
  });
  const dryMesh = new THREE.InstancedMesh(dryShrub(), addWind(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }), { amp: 0.03, height: 0.4, speed: 1.2 }), dryList.length);
  dryMesh.name = 'dryShrub';
  place(dryMesh, dryList);
  dryMesh.receiveShadow = true;
  scene.add(dryMesh);

  const meshes = [dryMesh];
  [['#F6D44C', 181], ['#FFF4DA', 182], ['#C58BD8', 183]].forEach(([flower, seed]) => {
    const list = scatter(small ? 30 : 70, 6000, rnd, ring(150, 1500), (p) => {
      if (!world.isFree(p.x, p.z, { node: 75, path: 22, river: 14 })) return false;
      if (rnd() > 0.3 * world.zoneValue(p.x, p.z, 'flower', 0.6)) return false;
      p.y = world.heightAt(p.x, p.z) - 2;
      p.s = 0.75 + rnd() * 0.6;
      p.ry = rnd() * 6.3;
      p.c = new THREE.Color('#6E8E3A').multiplyScalar(0.9 + rnd() * 0.2);
      return p.y < 140;
    });
    const mesh = new THREE.InstancedMesh(floweringBush(seed, flower),
      addWind(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 }), { amp: 0.02, height: 2, speed: 1.4 }), list.length);
    mesh.name = 'flowerBush';
    place(mesh, list, true);
    mesh.receiveShadow = true;
    scene.add(mesh);
    meshes.push(mesh);
  });
  return meshes;
}

// ── 碎石與石板：小石子散在小徑與裸土旁，平板石在紅土與沙地區比較多 ──
export function buildPebbles(scene, world, small) {
  const rnd = rng(191);
  const tones = ['#A89880', '#B9A88E', '#8F8270', '#C2B096'].map((c) => new THREE.Color(c));
  const pebbles = scatter(small ? 500 : 1300, 20000, rnd, ring(90, 1700), (p) => {
    if (!world.isFree(p.x, p.z, { node: 46, path: 4, river: 2 })) return false;
    const nearPath = 1 - smooth(10, 60, world.pathDist(p.x, p.z));
    if (rnd() > 0.12 + nearPath * 0.5 + 0.12 * world.zoneValue(p.x, p.z, 'rock', 0.4)) return false;
    p.y = world.heightAt(p.x, p.z) - 0.2;
    p.s = 0.8 + rnd() * 1.8;
    p.sx = p.s * (1 + rnd() * 0.6); p.sy = p.s * (0.5 + rnd() * 0.4); p.sz = p.s * (0.8 + rnd() * 0.5);
    p.ry = rnd() * 6.3;
    p.c = tones[Math.floor(rnd() * tones.length)].clone().multiplyScalar(0.92 + rnd() * 0.16);
    return true;
  });
  const pebbleGeo = paint(jitter(new THREE.IcosahedronGeometry(1, 0), 0.18, 7), (p, n, c) => c.setScalar(0.8 + 0.3 * smooth(-0.3, 0.9, n.y)));
  const pebbleMesh = new THREE.InstancedMesh(pebbleGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }), pebbles.length);
  pebbleMesh.name = 'pebbles';
  place(pebbleMesh, pebbles, true);
  pebbleMesh.receiveShadow = true;
  scene.add(pebbleMesh);

  const slabs = scatter(small ? 40 : 90, 8000, rnd, ring(300, 1700), (p) => {
    if (!world.isFree(p.x, p.z, { node: 100, path: 26, river: 20 })) return false;
    if (rnd() > 0.35 * world.zoneValue(p.x, p.z, 'rock', 0.3)) return false;
    p.y = world.heightAt(p.x, p.z) - 0.5;
    p.s = 9 + rnd() * 14;
    p.sx = p.s * (1.2 + rnd() * 0.8); p.sy = p.s * (0.18 + rnd() * 0.12); p.sz = p.s * (0.9 + rnd() * 0.6);
    p.rx = (rnd() - 0.5) * 0.25; p.ry = rnd() * 6.3; p.rz = (rnd() - 0.5) * 0.25;
    p.c = tones[Math.floor(rnd() * tones.length)].clone();
    return true;
  });
  const slabGeo = paint(jitter(new THREE.DodecahedronGeometry(1, 0), 0.12, 13), (p, n, c) => {
    c.setScalar(0.78 + 0.3 * smooth(-0.4, 0.9, n.y));
    if (n.y > 0.6) c.lerp(new THREE.Color('#8A9A52'), 0.25);   // 頂面一點青苔
  });
  const slabMesh = new THREE.InstancedMesh(slabGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }), slabs.length);
  slabMesh.name = 'slabs';
  place(slabMesh, slabs, true);
  slabMesh.castShadow = true;
  slabMesh.receiveShadow = true;
  scene.add(slabMesh);
  return [pebbleMesh, slabMesh];
}
