// 古希臘學院主題的場景：愛琴海港灣與小島、帆船、橄欖樹、柏樹、灌木、野花、葡萄園、石灰岩、遺跡、羊群。
import * as THREE from 'three';
import { V, rng, noise2, fbm, smooth, lerp, prep, jitter, paint, merge, blob, taperedTube, addWind, tint, boxAt, fluted, scatter, instance } from '../ancient/common.js';
import { C } from './monuments.js';
import { loadKind, wanderers } from '../ancient/animals.js';

// ── 海岸：北邊是一個海灣（越往兩側海岸線越往北退），海上有幾座小島 ──────────
export const seaDist = (x, z) => z + 1220 + 160 * Math.sin(x / 650) + 70 * Math.sin(x / 240 + 1.3) + 0.00011 * x * x;
const ISLANDS = [[-950, -2350, 300, 150], [650, -2850, 420, 230], [1950, -2250, 260, 120], [-2300, -2900, 380, 200]];
export function waterDist(x, z) {
  let w = seaDist(x, z);
  for (const [ix, iz, R] of ISLANDS) w = Math.max(w, R * 0.9 - Math.hypot(x - ix, z - iz));
  return w;
}
export function greeceRelief(x, z, r) {
  const hills = fbm(x / 520, z / 520, 4) * 46 + fbm(x / 230 + 5, z / 230 - 3, 3) * 16 + 20;
  const inner = lerp(0.18, 1, smooth(480, 1000, r));
  const sd = seaDist(x, z);
  const coastal = lerp(0.35, 1, smooth(0, 420, sd));
  const mount = smooth(1900, 3000, r) * (240 + 220 * fbm(x / 700 + 2, z / 700 - 1, 4)) * smooth(250, 900, sd);
  let isl = 0;
  for (const [ix, iz, R, H] of ISLANDS) {
    const d = Math.hypot(x - ix, z - iz) / R;
    if (d < 1) isl = Math.max(isl, H * (1 - d * d) * (0.75 + 0.45 * fbm(x / 180, z / 180, 2)));
  }
  return Math.max(hills * inner * coastal + mount, isl) + 4;
}

const GRASS = new THREE.Color('#A6AE58'), GREEN = new THREE.Color('#87A04B'), DRY = new THREE.Color('#CDB56E');
const ROSSA = new THREE.Color('#B8734B'), ROCK = new THREE.Color('#D6CFBF'), ROCK2 = new THREE.Color('#BDB39F');
const SAND = new THREE.Color('#EADBB3'), WETS = new THREE.Color('#CDB88E'), BED = new THREE.Color('#2E7590'), TROD = new THREE.Color('#C6BC88');
export function greeceGround(x, z, h, slope, c) {
  const r = Math.hypot(x, z);
  const wd = waterDist(x, z);
  c.copy(GRASS).lerp(GREEN, smooth(-0.2, 0.4, noise2(x / 300, z / 300)) * 0.7);
  c.lerp(DRY, smooth(0.0, 0.5, fbm(x / 500 + 7, z / 500, 3)) * 0.6);
  c.lerp(ROSSA, smooth(0.28, 0.5, noise2(x / 240 + 9, z / 240 - 4)) * 0.55);   // 紅土（地中海的赤色土壤）
  c.lerp(TROD, (1 - smooth(520, 820, r)) * 0.3);
  c.lerp(Math.floor(h / 18) % 2 ? ROCK : ROCK2, Math.max(smooth(0.26, 0.45, slope), smooth(170, 260, h) * 0.9));
  c.lerp(SAND, smooth(70, 20, wd));
  c.lerp(WETS, smooth(14, 0, wd) * 0.7);
  if (h < -9) c.copy(BED);
}

// ── 植物 ──────────
function oliveGeo(seed) {
  const r = rng(seed);
  const bark = '#7A6E5C';
  const trunks = [];
  for (let k = 0; k < 2; k++) {
    const a = r() * 6.3, s = k ? -1 : 1;
    trunks.push(prep(taperedTube([V(0, 0, 0), V(Math.cos(a) * 3 * s, 7, Math.sin(a) * 3), V(Math.cos(a) * 1.5, 13, Math.sin(a) * 4 * s), V(Math.cos(a) * 5 * s, 19, Math.sin(a) * 2)],
      2.6 - k * 0.6, 1.1, { segments: 8, radial: 6, seed: seed + k, wobble: 0.25 })));
  }
  const trunk = paint(merge(trunks), (p, n, c) => c.set(bark).multiplyScalar(0.85 + 0.2 * noise2(p.x * 0.4, p.y * 0.3)));
  const silver = new THREE.Color('#A3B08C'), deep = new THREE.Color('#6C7F58');
  const crown = paint(merge([blob(13, seed, { count: 5, squash: 0.62, spread: 0.7, rough: 0.2 }).translate(0, 22, 0),
    blob(8, seed + 3, { count: 3, squash: 0.6 }).translate(9, 19, 4), blob(8, seed + 5, { count: 3, squash: 0.6 }).translate(-8, 20, -5)]), (p, n, c) => {
    c.copy(deep).lerp(silver, smooth(-0.4, 0.8, n.y) * 0.8 + 0.15 * noise2(p.x * 0.3, p.z * 0.3));
  });
  return { trunk, crown };
}
function cypressGeo() {
  const prof = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    prof.push(new THREE.Vector2(Math.max(0.01, 6.4 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)), 0.75) * (1 - t * 0.35)), 4 + t * 46));
  }
  const crown = paint(jitter(new THREE.LatheGeometry(prof, 8), 0.9, 5), (p, n, c) => {
    c.set('#3D5B38').lerp(new THREE.Color('#5C7A48'), smooth(-0.3, 0.8, n.x * 0.6 + n.y * 0.4) * 0.6);
  });
  const trunk = tint(new THREE.CylinderGeometry(0.9, 1.3, 6, 5).translate(0, 3, 0), '#5E4A36');
  return { trunk, crown };
}
function shrubGeo(seed) {
  return paint(blob(5, seed, { count: 4, squash: 0.65, spread: 0.7, rough: 0.22 }).translate(0, 2.6, 0), (p, n, c) => {
    c.set('#6F8455').lerp(new THREE.Color('#93A06A'), smooth(-0.3, 0.9, n.y) * 0.7);
  });
}
function tuftGeo() {
  const r = rng(33), pos = [];
  for (let k = 0; k < 7; k++) {
    const a = r() * 6.3, h = 4 + r() * 4, lean = 1 + r() * 2;
    const bx = Math.cos(a) * 0.8, bz = Math.sin(a) * 0.8, px = -Math.sin(a) * 0.5, pz = Math.cos(a) * 0.5;
    pos.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, bx + Math.cos(a) * lean, h, bz + Math.sin(a) * lean);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return paint(g, (p, n, c) => c.set('#B9A85E').lerp(new THREE.Color('#E0CF86'), smooth(0, 7, p.y)));
}
function poppyGeo() {
  const r = rng(71), parts = [];
  for (let k = 0; k < 6; k++) {
    const x = (r() - 0.5) * 8, z = (r() - 0.5) * 8, h = 2.6 + r() * 2;
    parts.push(tint(new THREE.CylinderGeometry(0.12, 0.15, h, 3).translate(x, h / 2, z), '#5F7A3A'));
    parts.push(tint(new THREE.IcosahedronGeometry(0.9, 0).translate(x, h + 0.4, z), k % 4 === 3 ? '#F1E4C0' : '#D8352A'));
  }
  return merge(parts);
}
function vineRowGeo() {
  const parts = [];
  for (let k = 0; k < 10; k++) parts.push(paint(blob(2.6, 90 + k, { count: 2, squash: 0.8 }).translate(k * 7 - 31.5, 3.4, 0), (p, n, c) => c.set('#5E7F3A').lerp(new THREE.Color('#87A24C'), smooth(-0.3, 0.9, n.y) * 0.6)));
  parts.push(tint(boxAt(66, 0.4, 0.4, 0, 4.8, 0), '#6B5638'));
  return merge(parts);
}
function rockGeo(seed) {
  return paint(jitter(new THREE.DodecahedronGeometry(1, 1), 0.24, seed).scale(1.2, 0.75, 1), (p, n, c) => {
    c.set('#D9D2C2').lerp(new THREE.Color('#A79C86'), smooth(0.2, -0.6, n.y)).multiplyScalar(0.92 + 0.12 * noise2(p.x * 2 + seed, p.z * 2));
  });
}
// 遺跡：斷柱、倒下的鼓石、柱頭
function ruinCluster(r) {
  const parts = [tint(boxAt(30 + r() * 10, 1.6, 18 + r() * 8, 0, -0.6, 0).rotateY(r() * 3), C.shade)];
  for (let k = 0; k < 4; k++) {
    const h = 6 + r() * 24, x = (r() - 0.5) * 30, z = (r() - 0.5) * 16;
    parts.push(tint(fluted(2.6, 2.4, h, 8, { x, z }), k % 2 ? C.marble : C.shade, { vary: 0.03, seed: k }));
  }
  for (let k = 0; k < 3; k++) {
    const g = fluted(2.6, 2.6, 5 + r() * 3, 8).translate(0, -3, 0).rotateZ(Math.PI / 2).rotateY(r() * 3).translate((r() - 0.5) * 34, 2.4, (r() - 0.5) * 30);
    parts.push(tint(g, C.marble));
  }
  parts.push(tint(boxAt(6.4, 1.8, 6.4).rotateZ(0.3).translate((r() - 0.5) * 30, 0.5, (r() - 0.5) * 20), C.shade));
  return merge(parts);
}

// 帆船：木頭船身、方形條紋帆
function boatGeo(sailHex) {
  const hull = new THREE.BoxGeometry(7, 3.4, 26, 1, 1, 6);
  const p = hull.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), y = p.getY(i);
    const k = 1 - Math.pow(Math.abs(z) / 13, 2) * 0.7;
    p.setX(i, p.getX(i) * k * (y < 0 ? 0.55 : 1));
    p.setY(i, y + Math.pow(Math.abs(z) / 13, 3) * 3.5);
  }
  const a = new THREE.Color(sailHex), w = new THREE.Color('#F4EFE4');
  const sail = new THREE.PlaneGeometry(16, 14, 4, 1).translate(0, 15, 1.2);   // 方帆和船身垂直
  return {
    body: merge([tint(hull, '#6E4A2E'), tint(new THREE.CylinderGeometry(0.4, 0.5, 26, 5).translate(0, 14, 1), '#5A3F27'),
      tint(new THREE.CylinderGeometry(0.3, 0.3, 18, 4).rotateX(Math.PI / 2).rotateY(Math.PI / 2).translate(0, 22.4, 1), '#5A3F27'),
      tint(boxAt(0.6, 1.6, 2, 0, 1.6, 13.8), C.blue)]),
    sail: (() => { const g = prep(sail); const pp = g.attributes.position; const col = new Float32Array(pp.count * 3);
      for (let i = 0; i < pp.count; i += 3) {
        const cx = (pp.getX(i) + pp.getX(i + 1) + pp.getX(i + 2)) / 3;
        const cc = Math.floor((cx + 8) / 4) % 2 ? a : w;
        for (let k = 0; k < 3; k++) cc.toArray(col, (i + k) * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; })()
  };
}
// 羊：白色羊毛＋黑臉黑腿
function sheepGeo() {
  return merge([
    paint(jitter(new THREE.IcosahedronGeometry(1, 1).scale(4.2, 3.4, 5.4), 0.45, 3).translate(0, 6.6, 0), (p, n, c) => c.set('#F1EBDD').multiplyScalar(0.88 + 0.12 * n.y)),
    tint(boxAt(2.4, 2.8, 3.4, 0, 6.4, 5.4).rotateX(0.35), '#3A3530'),
    ...[[-1.8, 2.6], [1.8, 2.6], [-1.8, -2.6], [1.8, -2.6]].map(([x, z]) => tint(boxAt(0.9, 4, 0.9, x, 0, z), '#3A3530'))
  ]);
}

export function buildGreekScenery(scene, world, small, clearings) {
  const rnd = rng(613);
  const updaters = [];
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
  const windMat = (amp, height) => addWind(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88 }), { amp, height, speed: 1.3 });
  const land = (x, z) => world.waterDist(x, z) > 50;

  // 橄欖樹：知識區外圍成片的橄欖園，也有零星幾棵
  const olives = [oliveGeo(5), oliveGeo(11)];
  const groves = [[-1150, 420], [1180, 260], [-520, 1150], [900, -760]];
  const olivePts = [];
  groves.forEach(([gx, gz]) => {
    for (let k = 0; k < (small ? 12 : 22); k++) {
      const x = gx + (rnd() - 0.5) * 360, z = gz + (rnd() - 0.5) * 300;
      if (world.isFree(x, z, { node: 120, path: 40, water: 60 }) && !clearings.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 110)) olivePts.push([x, z, world.heightAt(x, z), 0.9 + rnd() * 0.5]);
    }
  });
  scatter(world, small ? 30 : 60, rnd, { rMin: 700, rMax: 2400, node: 120, path: 40, water: 60, clearings, accept: land })
    .forEach(([x, z, y]) => olivePts.push([x, z, y, 0.8 + rnd() * 0.6]));
  olives.forEach((o, i) => {
    const list = olivePts.filter((_, k) => k % 2 === i);
    instance(scene, o.trunk, mat, list, rng(50 + i), { name: 'oliveTrunk' });
    instance(scene, o.crown, windMat(0.02, 14), list, rng(50 + i), { name: 'oliveCrown' });
  });
  // 柏樹：沿著山坡與路旁一排排，高瘦深綠
  const cyp = cypressGeo();
  const cypPts = scatter(world, small ? 50 : 90, rnd, { rMin: 650, rMax: 2600, node: 110, path: 36, water: 60, clearings, accept: land })
    .map(([x, z, y]) => [x, z, y, 0.8 + rnd() * 0.6]);
  // 神殿兩側各一排柏樹
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const x = s * (120 + k * 22), z = -110 + k * 6;
      if (world.isFree(x, z, { node: 70, path: 30 })) cypPts.push([x, z, world.heightAt(x, z), 0.75]);
    }
  }
  instance(scene, cyp.trunk, mat, cypPts, rng(61), { name: 'cypressTrunk' });
  instance(scene, cyp.crown, windMat(0.012, 20), cypPts, rng(61), { name: 'cypress' });
  // 灌木（地中海灌叢）、乾草叢、紅色罌粟花
  instance(scene, shrubGeo(7), mat, scatter(world, small ? 120 : 220, rnd, { rMin: 380, rMax: 2600, node: 70, path: 22, water: 40, clearings, accept: land })
    .map(([x, z, y]) => [x, z, y, 0.7 + rnd() * 0.9]), rnd, { name: 'shrubs' });
  instance(scene, tuftGeo(), windMat(0.06, 1), scatter(world, small ? 500 : 1100, rnd, { rMin: 120, rMax: 2200, node: 46, path: 18, water: 30, accept: land })
    .map(([x, z, y]) => [x, z, y, 0.8 + rnd() * 0.8]), rnd, { name: 'tufts', shadow: false });
  instance(scene, poppyGeo(), mat, scatter(world, small ? 60 : 130, rnd, { rMin: 300, rMax: 1800, node: 60, path: 20, water: 60, accept: (x, z) => land(x, z) && noise2(x / 300 + 3, z / 300) > 0.05 })
    .map(([x, z, y]) => [x, z, y, 1 + rnd() * 0.6]), rnd, { name: 'poppies', shadow: false });
  // 葡萄園：東南方的緩坡上幾排
  const vines = [];
  for (let row = 0; row < 9; row++) {
    for (let k = 0; k < 3; k++) {
      const x = 900 + k * 76, z = 820 + row * 16;
      if (world.isFree(x, z, { node: 90, path: 34 })) vines.push([x, z, world.heightAt(x, z), 1]);
    }
  }
  if (vines.length) {
    const vm = new THREE.InstancedMesh(vineRowGeo(), mat, vines.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.12, 0));
    vines.forEach(([x, z, y], i) => vm.setMatrixAt(i, m4.compose(V(x, y, z), q, V(1, 1, 1))));
    vm.castShadow = true;
    vm.receiveShadow = true;
    scene.add(vm);
  }
  // 石灰岩
  instance(scene, rockGeo(4), mat, scatter(world, small ? 60 : 110, rnd, { rMin: 700, rMax: 3000, water: 30, clearings })
    .map(([x, z, y]) => [x, z, y, 5 + rnd() * 16]), rnd, { sink: 0.3, name: 'rocks' });
  // 遺跡群
  const ruinParts = scatter(world, 7, rnd, { rMin: 760, rMax: 1600, node: 150, path: 60, water: 80, clearings, accept: land })
    .map(([x, z, y]) => ruinCluster(rnd).translate(x, y, z));
  if (ruinParts.length) {
    const ruins = new THREE.Mesh(merge(ruinParts), mat);
    ruins.castShadow = true;
    ruins.receiveShadow = true;
    scene.add(ruins);
  }

  // 港灣裡的帆船：在海上繞圈慢慢航行
  const boatMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, side: THREE.DoubleSide });
  const boats = ['#B5443A', '#3E5F8F', '#C0803A', '#B5443A', '#3E5F8F'].slice(0, small ? 3 : 5).map((hex, i) => {
    const g = boatGeo(hex);
    const grp = new THREE.Group();
    grp.add(new THREE.Mesh(g.body, boatMat), new THREE.Mesh(g.sail, boatMat));
    grp.children.forEach((m) => { m.castShadow = true; });
    scene.add(grp);
    return { grp, cx: -900 + i * 520, cz: -1750 - (i % 2) * 260, rx: 260 + i * 30, rz: 120 + i * 20, sp: (i % 2 ? -1 : 1) * (0.03 + i * 0.006), ph: i * 1.3 };
  });
  updaters.push((dt, t) => {
    boats.forEach((b) => {
      const a = b.ph + t * b.sp;
      const x = b.cx + Math.cos(a) * b.rx, z = b.cz + Math.sin(a) * b.rz;
      const tx = -Math.sin(a) * b.rx * Math.sign(b.sp), tz = Math.cos(a) * b.rz * Math.sign(b.sp);
      b.grp.position.set(x, -6.4 + Math.sin(t * 1.2 + b.ph) * 0.5, z);
      b.grp.rotation.set(Math.sin(t * 1.0 + b.ph) * 0.04, Math.atan2(tx, tz), Math.sin(t * 0.8 + b.ph) * 0.05);
    });
  });

  // 羊群：在山坡上低頭吃草、慢慢走動
  const sheepGeom = sheepGeo();
  const flocks = [[-1100, 820], [1250, 520], [-1300, -380]];
  const sheep = [];
  flocks.forEach(([fx, fz], f) => {
    for (let k = 0; k < (small ? 5 : 8); k++) {
      const x = fx + (rnd() - 0.5) * 120, z = fz + (rnd() - 0.5) * 100;
      if (!world.isFree(x, z, { node: 110, path: 30, water: 60 })) continue;
      sheep.push({ x, z, hx: x, hz: z, dir: rnd() * 6.3, wait: rnd() * 6, f });
    }
  });
  const sheepMesh = new THREE.InstancedMesh(sheepGeom, mat, Math.max(1, sheep.length));
  sheepMesh.count = sheep.length;
  sheepMesh.castShadow = true;
  sheepMesh.receiveShadow = true;
  scene.add(sheepMesh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  let tick = 0;
  updaters.push((dt, t) => {
    tick += dt;
    sheep.forEach((s, i) => {
      s.wait -= dt;
      if (s.wait < 0) {   // 走一小段，再停下來吃草
        const away = Math.hypot(s.x - s.hx, s.z - s.hz) > 50;
        s.dir = away ? Math.atan2(s.hx - s.x, s.hz - s.z) : s.dir + (rnd() - 0.5) * 1.6;
        s.walk = 2 + rnd() * 3;
        s.wait = s.walk + 3 + rnd() * 6;
      }
      const walking = s.walk > 0;
      if (walking) {
        s.walk -= dt;
        s.x += Math.sin(s.dir) * 5 * dt;
        s.z += Math.cos(s.dir) * 5 * dt;
      }
      const graze = walking ? 0 : 0.18 + 0.08 * Math.sin(t * 2 + i);
      m4.compose(V(s.x, world.heightAt(s.x, s.z) + (walking ? Math.abs(Math.sin(t * 9 + i)) * 0.5 : 0), s.z), q.setFromEuler(e.set(graze, s.dir, 0)), V(1, 1, 1));
      sheepMesh.setMatrixAt(i, m4);
    });
    sheepMesh.instanceMatrix.needsUpdate = true;
  });

  // 橄欖園邊與葡萄園旁吃草的驢子（Quaternius Donkey，CC0）
  loadKind('donkey', { grade: '#FFF8EC' }).then((kind) => {
    if (!kind) return;
    const homes = [[-1085, 500], [-1045, 470], [1070, 760], [1105, 735]].filter(([x, z]) => world.isFree(x, z, { node: 120, path: 36, water: 60 }));
    updaters.push(wanderers(scene, world, kind, homes, { seed: 47, radius: 50, speed: 8 }));
  });

  return { update: (dt, t) => updaters.forEach((u) => u(dt, t)) };
}
