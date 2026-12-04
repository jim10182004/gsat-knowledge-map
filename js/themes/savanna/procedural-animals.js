// 用程式產生的低多邊形動物（獅子、長頸鹿）：可轉動的關節骨架＋程式計算的動作。
// 完全自製，沒有授權問題；介面跟 GLB 動物一樣（update(dt, gait, speed)），可以直接接進 animals.js 的行為系統。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise2, smooth, jitter, prep, merge, taperedTube, blob } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

// 逐面上色：每個三角形一個顏色，做出低多邊形的色塊感（長頸鹿斑紋、獅子鬃毛）
function paintFaces(geo, fn) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  const center = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    center.set(0, 0, 0);
    nrm.set(0, 0, 0);
    for (let k = 0; k < 3; k++) {
      center.x += p.getX(i + k) / 3; center.y += p.getY(i + k) / 3; center.z += p.getZ(i + k) / 3;
      nrm.x += n.getX(i + k); nrm.y += n.getY(i + k); nrm.z += n.getZ(i + k);
    }
    nrm.normalize();
    fn(center, nrm, c);
    const shadeK = 0.78 + 0.3 * smooth(-0.6, 0.9, nrm.y);
    for (let k = 0; k < 3; k++) col.set([c.r * shadeK, c.g * shadeK, c.b * shadeK], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const solid = (hex) => (p, n, c) => c.set(hex);

// 一根腿：上段＋下段＋腳掌，回傳上段關節（旋轉它就整條腿擺動）與膝關節
function makeLeg(mat, { upper, lower, r0, r1, r2, color, footColor, footScale = 1, seed }) {
  const hip = new THREE.Bone();
  const up = paintFaces(prep(taperedTube([V(0, 0, 0), V(0, -upper * 0.5, 0.15), V(0, -upper, 0)], r0, r1, { segments: 3, radial: 6, seed })), solid(color));
  hip.add(new THREE.Mesh(up, mat));
  const knee = new THREE.Bone();
  knee.position.y = -upper;
  hip.add(knee);
  const lo = paintFaces(prep(taperedTube([V(0, 0, 0), V(0, -lower * 0.5, -0.1), V(0, -lower, 0)], r1, r2, { segments: 3, radial: 6, seed: seed + 1 })), solid(color));
  knee.add(new THREE.Mesh(lo, mat));
  const foot = new THREE.Mesh(paintFaces(prep(new THREE.DodecahedronGeometry(r2 * 1.35 * footScale, 0).scale(1, 0.6, 1.25).translate(0, -lower - r2 * 0.25, r2 * 0.35)), solid(footColor)), mat);
  knee.add(foot);
  return { hip, knee };
}

// ── 獅子 ───────────────────────────────────────────
function buildLion(mat, seed) {
  const r = rng(seed);
  const fur = '#C99A55';
  const furLight = '#E4C690';
  const mane = r() < 0.5 ? '#7A4A22' : '#8E5A2A';
  const LEG = 13;   // 肩高約 = LEG + 身體半高
  const root = new THREE.Group();
  const body = new THREE.Bone();
  body.position.y = LEG;
  root.add(body);
  // 身體：胸部較厚、腰臀較窄
  const chest = blob(1, 11, { count: 3, detail: 1, squash: 1, spread: 0.3, rough: 0.08 });
  chest.scale(7.4, 6.6, 9).translate(0, 0.6, 5);
  const hips = blob(1, 12, { count: 3, detail: 1, squash: 1, spread: 0.3, rough: 0.08 });
  hips.scale(6.2, 5.6, 9).translate(0, 0.2, -6);
  body.add(new THREE.Mesh(paintFaces(merge([chest, hips]), (p, n, c) => c.set(fur).lerp(new THREE.Color(furLight), smooth(0, -0.8, n.y))), mat));
  // 脖子＋頭（鬃毛圍在脖子與頭後）
  const neck = new THREE.Bone();
  neck.position.set(0, 3, 11);
  body.add(neck);
  const maneGeo = jitter(new THREE.IcosahedronGeometry(1, 1), 0.12, seed);
  maneGeo.scale(7.6, 8.2, 6.4).translate(0, 2.2, 1.5);
  neck.add(new THREE.Mesh(paintFaces(maneGeo, (p, n, c) => c.set(mane).lerp(new THREE.Color('#5A3418'), smooth(0.3, -0.6, n.y + noise2(p.x, p.z) * 0.4))), mat));
  const head = new THREE.Bone();
  head.position.set(0, 3.2, 5.4);
  neck.add(head);
  const skull = jitter(new THREE.IcosahedronGeometry(1, 1), 0.06, seed + 3);
  skull.scale(3.8, 3.8, 4.4);
  const muzzle = jitter(new THREE.IcosahedronGeometry(1, 0), 0.05, seed + 4);
  muzzle.scale(2.6, 2.2, 2.8).translate(0, -1.2, 3.6);
  const nose = new THREE.ConeGeometry(0.9, 0.9, 4).rotateX(Math.PI / 2).translate(0, -0.4, 6.1);
  const ears = [-1, 1].map((s) => new THREE.ConeGeometry(1.1, 1.8, 4).translate(s * 2.6, 3.6, -0.6));
  head.add(new THREE.Mesh(paintFaces(merge([skull, muzzle, ...ears]), (p, n, c) => c.set(p.z > 2.2 ? furLight : fur)), mat));
  head.add(new THREE.Mesh(paintFaces(prep(nose), solid('#3A2418')), mat));
  const eyes = [-1, 1].map((s) => new THREE.Mesh(paintFaces(prep(new THREE.IcosahedronGeometry(0.42, 0).translate(s * 1.9, 1.1, 3.1)), solid('#1E140C')), mat));
  head.add(...eyes);
  // 尾巴：兩節＋末端毛球
  const tail = new THREE.Bone();
  tail.position.set(0, 1.5, -14.5);
  body.add(tail);
  tail.add(new THREE.Mesh(paintFaces(prep(taperedTube([V(0, 0, 0), V(0, -2, -5), V(0, -6, -9)], 0.8, 0.55, { segments: 4, radial: 5, seed })), solid(fur)), mat));
  const tail2 = new THREE.Bone();
  tail2.position.set(0, -6, -9);
  tail.add(tail2);
  tail2.add(new THREE.Mesh(paintFaces(prep(taperedTube([V(0, 0, 0), V(0, -4, -3)], 0.55, 0.45, { segments: 2, radial: 5, seed })), solid(fur)), mat));
  tail2.add(new THREE.Mesh(paintFaces(prep(new THREE.IcosahedronGeometry(1.4, 0).translate(0, -4.6, -3.4)), solid(mane)), mat));
  // 四條腿：前腿較粗
  const legs = [[-3.6, 9, true], [3.6, 9, true], [-3.4, -9.5, false], [3.4, -9.5, false]].map(([x, z, front], i) => {
    const L = makeLeg(mat, { upper: LEG * 0.55, lower: LEG * 0.5, r0: front ? 2.6 : 2.8, r1: 1.7, r2: 1.5, color: fur, footColor: furLight, footScale: 1.3, seed: seed + i * 7 });
    L.hip.position.set(x, -1, z);
    L.front = front;
    body.add(L.hip);
    return L;
  });
  return { root, body, neck, head, tail, tail2, legs, legLen: LEG, kind: 'lion' };
}

// ── 長頸鹿 ─────────────────────────────────────────
function buildGiraffe(mat, seed) {
  const r = rng(seed);
  const base = new THREE.Color('#F1D49A');
  const spot = new THREE.Color(r() < 0.5 ? '#B4692C' : '#A65E28');
  const k = r() * 10;
  // 網紋斑塊：一塊塊中等大小的橘褐色斑，中間留出明顯的米色網紋
  const pattern = (p, n, c) => {
    const v = noise2(p.x * 0.3 + k, p.y * 0.3 + p.z * 0.24) * 0.7 + noise2(p.z * 0.33 - k, p.y * 0.28 + p.x * 0.12) * 0.5;
    c.copy(v > 0.04 ? spot : base);
  };
  const LEG = 22;
  const root = new THREE.Group();
  const body = new THREE.Bone();
  body.position.y = LEG;
  root.add(body);
  const torso = blob(1, 21, { count: 3, detail: 1, squash: 1, spread: 0.3, rough: 0.07 });
  torso.scale(6.2, 6.4, 11).rotateX(-0.18).translate(0, 1, 0);   // 前高後低
  body.add(new THREE.Mesh(paintFaces(torso, pattern), mat));
  // 長脖子：往前上方伸，有深色鬃毛脊
  const neck = new THREE.Bone();
  neck.position.set(0, 4, 8.5);
  body.add(neck);
  const NECK = 24;
  const neckGeo = taperedTube([V(0, 0, 0), V(0, NECK * 0.5, 3.2), V(0, NECK, 5.5)], 3.4, 1.8, { segments: 6, radial: 7, seed });
  neck.add(new THREE.Mesh(paintFaces(prep(neckGeo), pattern), mat));
  const ridge = taperedTube([V(0, 1, -2.4), V(0, NECK * 0.5, 0.9), V(0, NECK - 0.5, 3.6)], 0.9, 0.5, { segments: 5, radial: 4, seed: seed + 2 });
  neck.add(new THREE.Mesh(paintFaces(prep(ridge), solid('#6B3E1C')), mat));
  const head = new THREE.Bone();
  head.position.set(0, NECK, 5.5);
  neck.add(head);
  const skull = jitter(new THREE.IcosahedronGeometry(1, 1), 0.06, seed + 5);
  skull.scale(2.4, 2.4, 3).translate(0, 0.6, 0.6);
  const snout = jitter(new THREE.IcosahedronGeometry(1, 0), 0.05, seed + 6);
  snout.scale(1.7, 1.6, 2.6).translate(0, -0.6, 3.8);
  const horns = [-1, 1].map((s) => new THREE.CylinderGeometry(0.35, 0.45, 2.6, 5).translate(s * 0.9, 3.4, -0.3));
  const knobs = [-1, 1].map((s) => new THREE.IcosahedronGeometry(0.6, 0).translate(s * 0.9, 4.8, -0.3));
  const ears = [-1, 1].map((s) => new THREE.ConeGeometry(0.6, 2, 4).rotateZ(s * 1.2).translate(s * 2.4, 2, -0.6));
  head.add(new THREE.Mesh(paintFaces(merge([skull, snout, ...ears, ...horns]), (p, n, c) => c.copy(p.z > 3 ? new THREE.Color('#D9AD62') : base)), mat));
  head.add(new THREE.Mesh(paintFaces(merge(knobs), solid('#3A2414')), mat));
  head.add(...[-1, 1].map((s) => new THREE.Mesh(paintFaces(prep(new THREE.IcosahedronGeometry(0.35, 0).translate(s * 1.8, 1.2, 1.8)), solid('#1E140C')), mat)));
  // 尾巴
  const tail = new THREE.Bone();
  tail.position.set(0, 2.4, -10.5);
  body.add(tail);
  tail.add(new THREE.Mesh(paintFaces(prep(taperedTube([V(0, 0, 0), V(0, -5, -1.5), V(0, -10, -1.8)], 0.6, 0.4, { segments: 3, radial: 4, seed })), solid('#B88A4A')), mat));
  const tail2 = new THREE.Bone();
  tail2.position.set(0, -10, -1.8);
  tail.add(tail2);
  tail2.add(new THREE.Mesh(paintFaces(prep(new THREE.ConeGeometry(0.9, 3, 5).rotateX(Math.PI).translate(0, -1.5, 0)), solid('#2E1E12')), mat));
  // 腿：細長，前腿稍長
  const legs = [[-2.8, 7, true], [2.8, 7, true], [-2.6, -8, false], [2.6, -8, false]].map(([x, z, front], i) => {
    const up = front ? LEG * 0.55 : LEG * 0.52;
    const L = makeLeg(mat, { upper: up, lower: LEG * 0.47, r0: 1.9, r1: 1.15, r2: 0.95, color: '#E3BB72', footColor: '#3A2414', seed: seed + i * 5 });
    L.hip.position.set(x, front ? 1 : 0.4, z);
    L.front = front;
    body.add(L.hip);
    return L;
  });
  return { root, body, neck, head, tail, tail2, legs, legLen: LEG, kind: 'giraffe' };
}

// ── 動作 ───────────────────────────────────────────
// 每種步態的一組姿勢：腿的上段與膝蓋角度、身體起伏、脖子與頭、尾巴
const GAITS = {
  // 走路：四拍步（左後→左前→右後→右前）
  walk: { offsets: [0.25, 0.75, 0, 0.5], swing: 0.42, knee: 0.75, bob: 0.35, pitch: 0.02, stride: 15 },
  // 奔跑：後腿一起蹬、前腿一起落地（襲步的簡化）
  run: { offsets: [0.55, 0.62, 0.0, 0.08], swing: 0.85, knee: 1.25, bob: 1.6, pitch: 0.13, stride: 46 }
};

function pose(rig, gait, phase, t, seed, out) {
  const g = GAITS[gait];
  out.legs = rig.legs.map((L, i) => {
    if (!g) return { u: 0, k: 0 };
    const th = TAU * (phase + g.offsets[i]);
    const u = g.swing * Math.sin(th);
    const lift = Math.max(0, -Math.cos(th));
    return { u, k: (L.front ? 1 : -0.8) * g.knee * lift };
  });
  const th = TAU * phase;
  out.bodyY = g ? -g.bob * 0.5 + g.bob * Math.abs(Math.sin(th * (gait === 'walk' ? 2 : 1))) : 0;
  out.pitch = g ? g.pitch * Math.sin(th) : 0;
  out.breath = g ? 0 : Math.sin(t * 1.6 + seed) * 0.02;
  // 待機：慢慢轉頭看看四周；長頸鹿脖子微微擺動
  const look = noise2(t * 0.15 + seed, seed) * 1.6;
  out.neckX = gait === 'walk' && rig.kind === 'giraffe' ? 0.07 * Math.sin(th * 2) : gait === 'run' ? 0.12 : 0;
  out.headY = g ? 0 : look * 0.55;
  out.headX = g ? 0 : noise2(seed, t * 0.12) * 0.2;
  out.tailX = gait === 'run' ? -0.7 : 0.1;
  out.tailZ = Math.sin(t * (g ? 3 : 1.2) + seed) * (g ? 0.15 : 0.45);
  return out;
}

// 獅子休息：趴下（身體降低、前腿往前伸、後腿收起）
function restPose(rig, t, seed, out) {
  out.legs = rig.legs.map((L) => (L.front ? { u: -1.45, k: 0.35 } : { u: 1.0, k: -2.3 }));
  out.bodyY = -rig.legLen * 0.62;
  out.pitch = 0.04;
  out.breath = Math.sin(t * 1.1 + seed) * 0.03;
  out.neckX = -0.15;
  out.headY = noise2(t * 0.08 + seed, 3) * 1.2;
  out.headX = 0.1;
  out.tailX = 0.9;
  out.tailZ = Math.sin(t * 0.9 + seed) * 0.5;
  return out;
}

// 把各部位的小網格合併成一個 SkinnedMesh：每個部位 100% 綁在它所在的骨頭上（剛性蒙皮），
// 動作完全不變，但一隻動物只要畫一次（加陰影兩次），而不是二十幾次
function toSkinned(rig, mat) {
  rig.root.updateMatrixWorld(true);
  const bones = [];
  rig.root.traverse((o) => { if (o.isBone) bones.push(o); });
  const parts = [];
  const meshes = [];
  rig.root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  meshes.forEach((m) => {
    const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
    const bi = bones.indexOf(m.parent);
    const n = g.attributes.position.count;
    const idx = new Uint16Array(n * 4);
    const w = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { idx[i * 4] = bi; w[i * 4] = 1; }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
    parts.push(g);
    m.parent.remove(m);
  });
  const skinned = new THREE.SkinnedMesh(mergeGeometries(parts, false), mat);
  skinned.castShadow = true;
  skinned.receiveShadow = true;
  skinned.frustumCulled = false;
  rig.root.add(skinned);
  skinned.bind(new THREE.Skeleton(bones), skinned.matrixWorld);
  return skinned;
}

export function createProceduralAnimal(kind, seed) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
  const rig = kind === 'lion' ? buildLion(mat, seed) : buildGiraffe(mat, seed);
  // 量出整體高度（給 animals.js 換算縮放用）
  rig.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rig.root);
  toSkinned(rig, mat);
  const weights = { idle: 1, walk: 0, run: 0, rest: 0 };
  let phase = 0;
  let t = 0;
  const poses = { idle: {}, walk: {}, run: {}, rest: {} };
  const mix = (key) => Object.entries(weights).reduce((s, [g, w]) => s + (w ? w * poses[g][key] : 0), 0);
  return {
    object: rig.root,
    height: box.max.y - box.min.y,
    update(dt, gait, speed) {
      t += dt;
      const target = gait === 'rest' && kind === 'lion' ? 'rest' : (gait in weights ? gait : 'idle');
      Object.keys(weights).forEach((g) => { weights[g] += ((g === target ? 1 : 0) - weights[g]) * Math.min(1, dt * (g === 'rest' || target === 'rest' ? 1.6 : 4)); });
      const sum = Object.values(weights).reduce((a, b) => a + b, 0) || 1;
      Object.keys(weights).forEach((g) => { weights[g] /= sum; });
      // 步伐週期跟著實際速度走，腳步才不會滑
      const stride = (weights.run > 0.5 ? GAITS.run.stride : GAITS.walk.stride) * (kind === 'giraffe' ? 1.35 : 1);
      phase = (phase + Math.max(speed, 2) * dt / stride) % 1;
      pose(rig, 'idle', phase, t, seed, poses.idle);
      pose(rig, 'walk', phase, t, seed, poses.walk);
      pose(rig, 'run', phase, t, seed, poses.run);
      restPose(rig, t, seed, poses.rest);
      rig.legs.forEach((L, i) => {
        L.hip.rotation.x = Object.entries(weights).reduce((s, [g, w]) => s + w * poses[g].legs[i].u, 0);
        L.knee.rotation.x = Object.entries(weights).reduce((s, [g, w]) => s + w * poses[g].legs[i].k, 0);
      });
      rig.body.position.y = rig.legLen + mix('bodyY');
      rig.body.rotation.x = mix('pitch');
      rig.body.scale.set(1 + mix('breath'), 1 + mix('breath'), 1);
      rig.neck.rotation.x = mix('neckX');
      rig.head.rotation.y = mix('headY');
      rig.head.rotation.x = mix('headX');
      rig.tail.rotation.x = mix('tailX');
      rig.tail.rotation.z = mix('tailZ');
      rig.tail2.rotation.z = mix('tailZ') * 0.8;
    }
  };
}
