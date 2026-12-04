// 埃及金字塔主題的場景：尼羅河（河道、帆船）、椰棗樹、紙莎草、岩石、遺跡、駱駝商隊、遠方的金字塔群。
import * as THREE from 'three';
import { V, rng, noise2, fbm, smooth, lerp, prep, jitter, paint, paintFaces, merge, taperedTube, addWind, tint, boxAt, frustum, scatter, instance } from '../ancient/common.js';
import { C } from './monuments.js';
import { loadKind, spawn, wanderers } from '../ancient/animals.js';

// ── 尼羅河：由北往南流過東側，兩岸是綠色農田 ──────────
export const nileX = (z) => 1180 + 170 * Math.sin(z / 760 + 0.6) + 70 * Math.sin(z / 290 + 2);
const nileHalf = (z) => 72 + 18 * Math.sin(z / 430);
export const nileDist = (x, z) => Math.abs(x - nileX(z)) - nileHalf(z);
const CARAVAN = [-1450, 250, 270, 350];   // 商隊繞行的橢圓：中心 x、z，半徑 x、z
export const OASES = [[-1040, -760], [-820, 980], [760, -960], [-180, 1080]];

// 地貌：沙丘（脊線）＋西邊的大沙海＋外圍的懸崖台地；靠近河的氾濫平原是平的
export function egyptRelief(x, z, r) {
  const wd = nileDist(x, z);
  const n = noise2(x / 430 + 3, z / 290 - 1);
  const ridge = Math.pow(1 - Math.min(1, Math.abs(n) * 1.7), 2);
  const n2 = noise2(x / 760 - 7, z / 520 + 4);
  const ridge2 = Math.pow(1 - Math.min(1, Math.abs(n2) * 1.5), 2.2);
  const dunes = 30 * ridge + 22 * fbm(x / 900, z / 900, 3) + 12;
  const sandSea = smooth(-500, -1700, x) * 75 * ridge2;
  const inner = lerp(0.15, 1, smooth(480, 1000, r));
  const plain = lerp(0.2, 1, smooth(330, 620, Math.hypot(x - CARAVAN[0], z - CARAVAN[1])))   // 商隊走的沙地比較平
    * lerp(0.08, 1, smooth(120, 330, Math.min(Math.hypot(x - OASES[0][0], z - OASES[0][1]), Math.hypot(x - OASES[1][0], z - OASES[1][1]))));   // 綠洲是一塊低窪平地
  const valley = smooth(110, 650, wd);
  const cliffR = r + 360 * fbm(x / 1000 + 5, z / 1000, 3);
  const cliff = (230 * smooth(2550, 2780, cliffR) + 70 * smooth(2900, 3700, cliffR) * (0.5 + fbm(x / 600, z / 600, 2))) * smooth(60, 420, wd);
  return (dunes * inner + sandSea) * valley * plain + 2 + cliff;
}

const FIELDS = ['#7FA04A', '#93AE52', '#6A8E3E', '#B7A75A', '#A3B45E', '#86A84C'].map((h) => new THREE.Color(h));
const SANDC = new THREE.Color('#E0BC84'), SANDL = new THREE.Color('#F0D4A0'), SANDD = new THREE.Color('#C99C64');
const ROCK1 = new THREE.Color('#B98455'), ROCK2 = new THREE.Color('#CFA06A'), WET = new THREE.Color('#6E5B3F');
const BED = new THREE.Color('#47604F'), PALE = new THREE.Color('#E9CF9C');
export function egyptGround(x, z, h, slope, c) {
  const r = Math.hypot(x, z);
  const wd = nileDist(x, z);
  c.copy(SANDC).lerp(SANDL, smooth(14, 60, h) * 0.55).lerp(SANDD, smooth(0.15, 0.6, noise2(x / 140, z / 140)) * 0.35);
  c.lerp(PALE, (1 - smooth(560, 900, r)) * 0.45);
  if (h > 120 || slope > 0.3) c.lerp(Math.floor(h / 15) % 2 ? ROCK1 : ROCK2, Math.max(smooth(0.3, 0.5, slope), smooth(120, 170, h)));
  const f = smooth(330, 150, wd);
  if (f > 0) {
    const k = Math.abs(Math.floor((z + 4000) / 88) * 7 + Math.floor((x + 4000) / 130) * 13) % FIELDS.length;
    c.lerp(FIELDS[k], f * (0.75 + 0.25 * noise2(x / 60, z / 60)));
  }
  c.lerp(WET, smooth(30, 0, wd) * 0.8);
  if (h < -9) c.copy(BED);
}

// ── 椰棗樹：彎曲的樹幹（一圈圈葉痕）＋垂下的羽狀葉＋椰棗串 ──────────
function palmGeo(seed) {
  const r = rng(seed);
  const lean = 6 + r() * 6;
  const pts = [V(0, 0, 0), V(lean * 0.2, 14, 0), V(lean * 0.6, 28, 0.6), V(lean, 40, 1)];
  const ringA = new THREE.Color('#8A6A46'), ringB = new THREE.Color('#6E5236');
  const trunk = paint(prep(taperedTube(pts, 2.3, 1.4, { segments: 12, radial: 6, seed })), (p, n, c) => {
    c.copy(Math.floor(p.y / 2.2) % 2 ? ringA : ringB);
  });
  const top = pts[3];
  const leaves = [];
  const leafA = new THREE.Color('#5E8A35'), leafB = new THREE.Color('#9DB654');
  const K = 10;
  for (let i = 0; i < K; i++) {
    const a = (i / K) * Math.PI * 2 + r() * 0.4;
    const L = 20 + r() * 6, rise = 5 + r() * 4, droop = 16 + r() * 6;
    const dx = Math.cos(a), dz = Math.sin(a);
    const pos = [];
    const S = 7;
    const ring = [];
    for (let s = 0; s <= S; s++) {
      const t = s / S;
      const cx = top.x + dx * L * t, cz = top.z + dz * L * t, cy = top.y + rise * t - droop * t * t;
      const w = 3.6 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05));
      ring.push([[cx - dz * w, cy - 0.9 * w * 0.3, cz + dx * w], [cx, cy + 0.6, cz], [cx + dz * w, cy - 0.9 * w * 0.3, cz - dx * w]]);
    }
    for (let s = 0; s < S; s++) {
      for (let k = 0; k < 2; k++) {
        const a0 = ring[s][k], a1 = ring[s][k + 1], b0 = ring[s + 1][k], b1 = ring[s + 1][k + 1];
        pos.push(...a0, ...b0, ...a1, ...a1, ...b0, ...b1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    leaves.push(paint(g, (p, n, c) => {
      const t = Math.min(1, Math.hypot(p.x - top.x, p.z - top.z) / L);
      c.copy(leafA).lerp(leafB, t * 0.8);
    }));
  }
  for (let k = 0; k < 3; k++) {
    const a = r() * 6.3;
    leaves.push(tint(jitter(new THREE.IcosahedronGeometry(1.6, 0), 0.3, k).translate(top.x + Math.cos(a) * 2.4, top.y - 2.5, top.z + Math.sin(a) * 2.4), '#C8782E'));
  }
  return { trunk, crown: merge(leaves) };
}

// 紙莎草：一叢細莖，頂端是散開的繖形花序
function papyrusGeo() {
  const r = rng(61);
  const parts = [];
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.3, d = r() * 3.2, h = 10 + r() * 7;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const tilt = (r() - 0.5) * 0.25;
    parts.push(tint(new THREE.CylinderGeometry(0.22, 0.35, h, 4).translate(0, h / 2, 0).rotateZ(tilt).translate(x, 0, z), '#5F8A3A'));
    parts.push(tint(new THREE.ConeGeometry(2.2, 2.4, 6).rotateX(Math.PI).translate(x - Math.sin(tilt) * h, h + 1, z), '#86A848'));
  }
  return merge(parts);
}

function rockGeo(seed) {
  return paint(jitter(new THREE.DodecahedronGeometry(1, 1), 0.22, seed).scale(1.3, 0.7, 1), (p, n, c) => {
    c.set('#C99B67').lerp(new THREE.Color('#A97A4E'), smooth(0.2, -0.6, n.y)).multiplyScalar(0.92 + 0.12 * noise2(p.x * 2 + seed, p.z * 2));
  });
}

// 遺跡：倒下的石塊、斷柱、半埋的雕像頭
function ruinCluster(r) {
  const parts = [];
  for (let k = 0; k < 5; k++) {
    const g = boxAt(6 + r() * 6, 4 + r() * 3, 5 + r() * 5);
    g.rotateY(r() * 3).rotateZ((r() - 0.5) * 0.5).translate((r() - 0.5) * 40, -1, (r() - 0.5) * 40);
    parts.push(tint(g, r() < 0.5 ? C.sand : C.lime, { vary: 0.06 }));
  }
  for (let k = 0; k < 2; k++) {
    const h = 8 + r() * 16;
    parts.push(tint(new THREE.CylinderGeometry(3.4, 3.8, h, 8).translate((r() - 0.5) * 36, h / 2 - 1, (r() - 0.5) * 36), C.sandDark));
  }
  const fallen = new THREE.CylinderGeometry(3.4, 3.6, 22, 8).rotateZ(Math.PI / 2).rotateY(r() * 3).translate((r() - 0.5) * 30, 2.6, (r() - 0.5) * 30);
  parts.push(tint(fallen, C.sand));
  if (r() < 0.6) {
    const hx = (r() - 0.5) * 30, hz = (r() - 0.5) * 30;
    parts.push(tint(boxAt(9, 10, 9, hx, -2, hz), '#D2AE78'), tint(frustum(15, 10, 9, { depth: 0.75, x: hx, y: 2, z: hz - 1.5 }), C.granite));
  }
  return merge(parts);
}

// 貝都因帳篷：低矮的條紋布篷＋兩根木桿
function tentGeo(hex) {
  const a = new THREE.Color(hex), b = new THREE.Color('#E9DCC0');
  const roof = paintFaces(frustum(30, 8, 11, { depth: 0.62, segs: 1 }).scale(1, 1, 1), (p, n, c) => c.copy(Math.floor((p.x + 40) / 4) % 2 ? a : b));
  return merge([roof, tint(new THREE.CylinderGeometry(0.5, 0.5, 13, 4).translate(-4, 6.5, 0), '#5E4128'),
    tint(new THREE.CylinderGeometry(0.5, 0.5, 13, 4).translate(4, 6.5, 0), '#5E4128')]);
}

// ── 帆船（三角帆）在尼羅河上漂 ──────────
function feluccaGeo(sailHex) {
  const hull = new THREE.BoxGeometry(6.5, 3, 24, 1, 1, 6);
  const p = hull.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), y = p.getY(i);
    const k = 1 - Math.pow(Math.abs(z) / 12, 2) * 0.75;
    p.setX(i, p.getX(i) * k * (y < 0 ? 0.6 : 1));
    p.setY(i, y + Math.pow(Math.abs(z) / 12, 3) * 2.5);
  }
  const sail = new THREE.BufferGeometry();
  sail.setAttribute('position', new THREE.Float32BufferAttribute([0, 3, -9, 0, 33, 10, 0, 4, 9], 3));
  sail.computeVertexNormals();
  return {
    body: merge([tint(hull, '#7B5636'), tint(new THREE.CylinderGeometry(0.35, 0.45, 26, 5).translate(0, 14, 1), '#5E4128'),
      tint(new THREE.CylinderGeometry(0.25, 0.25, 30, 4).rotateX(-0.83).translate(0, 18, 0.5), '#5E4128')]),
    sail: tint(sail, sailHex)
  };
}

// ── 駱駝：身體、駝峰、長脖子、四條會擺動的腿 ──────────
function camelParts(blanketHex) {
  const fur = '#C89A62';
  const body = merge([
    tint(jitter(new THREE.SphereGeometry(1, 8, 6).scale(5, 4.2, 9), 0.3, 1).translate(0, 17, 0), fur),
    tint(jitter(new THREE.SphereGeometry(1, 7, 5).scale(3.6, 4.4, 4.2), 0.25, 2).translate(0, 21.5, -0.5), fur),
    tint(prep(taperedTube([V(0, 18, 7), V(0, 22, 11), V(0, 27, 12.5), V(0, 29, 14.5)], 2.2, 1.4, { segments: 6, radial: 6 })), fur),
    tint(boxAt(2.6, 3, 6.2, 0, 27.6, 16.6), fur),
    tint(boxAt(9.6, 1, 10, 0, 21.2, -0.4).rotateX(0.05), blanketHex),
    tint(boxAt(10.4, 3.2, 1.2, 0, 18.4, 4.2), blanketHex),
    tint(prep(taperedTube([V(0, 17, -8.5), V(0, 14, -10), V(0, 11, -9.6)], 0.6, 0.3, { segments: 3, radial: 4 })), '#8A6A44')
  ]);
  const leg = tint(new THREE.CylinderGeometry(0.9, 0.7, 14, 5).translate(0, -7, 0), fur);
  return { body, leg };
}

export function buildEgyptScenery(scene, world, small, clearings) {
  const rnd = rng(907);
  const updaters = [];
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });

  // 椰棗樹：沿著尼羅河兩岸成排，另外幾處綠洲
  const palmVariants = [palmGeo(3), palmGeo(8)];
  const crownMat = addWind(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, side: THREE.DoubleSide }), { amp: 0.035, height: 30, speed: 1.2 });
  const banks = scatter(world, small ? 150 : 260, rnd, { rMin: 600, rMax: 3300, water: 14, node: 120, path: 40, clearings,
    accept: (x, z) => { const d = nileDist(x, z); return d < 260 && rnd() < smooth(260, 30, d) + 0.05; } });
  const oases = [];
  OASES.forEach(([ox, oz], oi) => {
    for (let k = 0; k < (oi < 2 ? 18 : 9); k++) {
      const a = rnd() * 6.3, d = 42 + rnd() * 110;
      const x = ox + Math.cos(a) * d, z = oz + Math.sin(a) * d;
      if (world.isFree(x, z, { node: 140, path: 40 }) && !clearings.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 110)) oases.push([x, z, world.heightAt(x, z)]);
    }
  });
  const palms = banks.concat(oases);
  palmVariants.forEach((pv, i) => {
    const list = palms.filter((_, k) => k % 2 === i).map(([x, z, y]) => [x, z, y, 0.9 + rnd() * 0.5]);
    const r1 = rng(40 + i), r2 = rng(40 + i);
    instance(scene, pv.trunk, mat, list, r1, { name: 'palmTrunk' });
    instance(scene, pv.crown, crownMat, list, r2, { name: 'palmCrown' });
  });
  // 綠洲的小水池
  const poolMat = new THREE.MeshStandardMaterial({ color: '#3F8A85', roughness: 0.15, metalness: 0.1 });
  const tents = [];
  OASES.slice(0, 2).forEach(([x, z], i) => {
    const y = world.heightAt(x, z);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(36, 20).rotateX(-Math.PI / 2), poolMat);
    pool.position.set(x, y + 0.8, z);
    pool.receiveShadow = true;
    scene.add(pool);
    // 綠洲旁的帳篷（條紋布＋木桿）
    [[70, 30, 0.4], [-10, 78, -0.3]].forEach(([dx, dz, rot], k) => {
      const tx = x + dx, tz = z + dz;
      if (!world.isFree(tx, tz, { node: 120, path: 40 })) return;
      tents.push(tentGeo(['#8A4B32', '#3E6FB0'][(i + k) % 2]).rotateY(rot).translate(tx, world.heightAt(tx, tz), tz));
    });
  });
  if (tents.length) {
    const tm = new THREE.Mesh(merge(tents), mat);
    tm.castShadow = true;
    tm.receiveShadow = true;
    scene.add(tm);
  }

  // 紙莎草：河岸水邊
  const reeds = scatter(world, small ? 160 : 300, rnd, { rMin: 700, rMax: 3300, water: -40, node: 140, path: 40, clearings,
    accept: (x, z) => { const d = nileDist(x, z); return d > -14 && d < 26; } });
  instance(scene, papyrusGeo(), addWind(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }), { amp: 0.05, height: 4, speed: 1.6 }),
    reeds.map(([x, z, y]) => [x, z, Math.max(y, -8), 1.3 + rnd() * 0.9]), rnd, { name: 'papyrus', shadow: false });
  // 綠洲水池邊也有一圈紙莎草
  const poolReeds = [];
  OASES.slice(0, 2).forEach(([x, z]) => {
    for (let k = 0; k < 14; k++) {
      const a = rnd() * 6.3, d = 34 + rnd() * 8;
      poolReeds.push([x + Math.cos(a) * d, z + Math.sin(a) * d, world.heightAt(x, z), 1 + rnd() * 0.6]);
    }
  });
  instance(scene, papyrusGeo(), mat, poolReeds, rnd, { name: 'poolReeds', shadow: false });

  // 岩石：沙丘之間零星的砂岩
  const rocks = scatter(world, small ? 50 : 90, rnd, { rMin: 750, rMax: 3000, water: 120, clearings });
  instance(scene, rockGeo(4), mat, rocks.map(([x, z, y]) => [x, z, y, 6 + rnd() * 18]), rnd, { sink: 0.25, name: 'rocks' });

  // 遺跡群
  const ruinParts = [];
  scatter(world, 8, rnd, { rMin: 760, rMax: 1700, node: 160, path: 60, water: 160, clearings }).forEach(([x, z, y]) => {
    ruinParts.push(ruinCluster(rnd).translate(x, y, z));
  });
  if (ruinParts.length) {
    const ruins = new THREE.Mesh(merge(ruinParts), mat);
    ruins.castShadow = true;
    ruins.receiveShadow = true;
    ruins.name = 'ruins';
    scene.add(ruins);
  }

  // 遠方的金字塔群（地平線上的剪影，霧會讓它們變淡）
  const far = [];
  [[-3150, -1250, 420, 270], [-3500, -620, 320, 205], [-2900, -1950, 250, 160], [2300, -3100, 360, 230]].forEach(([x, z, w, h], i) => {
    const y = world.heightAt(x, z) - 6;
    far.push(tint(frustum(w, w * 0.04, h, { x, y, z, segs: 4 }), i % 2 ? C.sand : '#D6B07A', { vary: 0.04 }));
  });
  const farMesh = new THREE.Mesh(merge(far), mat);
  farMesh.castShadow = false;
  scene.add(farMesh);

  // 尼羅河上的帆船
  const boatMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, side: THREE.DoubleSide });
  const boats = ['#F4EAD6', '#EFE0C2', '#F6EEDD', '#E9D7B5'].map((hex, i) => {
    const g = feluccaGeo(hex);
    const grp = new THREE.Group();
    grp.add(new THREE.Mesh(g.body, boatMat), new THREE.Mesh(g.sail, boatMat));
    grp.children.forEach((m) => { m.castShadow = true; });
    scene.add(grp);
    return { grp, z0: -2600 + i * 1350, speed: (i % 2 ? -1 : 1) * (14 + i * 3), lane: (i % 2 ? 1 : -1) * (22 + i * 6), phase: i * 1.7 };
  });
  updaters.push((dt, t) => {
    boats.forEach((b) => {
      const z = ((b.z0 + t * b.speed + 2800) % 5600 + 5600) % 5600 - 2800;
      const x = nileX(z) + b.lane;
      const dx = nileX(z + 10 * Math.sign(b.speed)) - nileX(z);
      b.grp.position.set(x, -6.2 + Math.sin(t * 1.3 + b.phase) * 0.4, z);
      b.grp.rotation.set(Math.sin(t * 1.1 + b.phase) * 0.03, Math.atan2(dx, 10 * Math.sign(b.speed)), Math.sin(t * 0.9 + b.phase) * 0.04);
    });
  });

  // 駱駝商隊：在西邊沙丘之間繞著走
  const camelMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 });
  const blankets = ['#C0503A', '#2F8F9D', '#D9952B', '#3E6FB0', '#8E5BA8', '#C0503A'];
  const caravan = blankets.slice(0, small ? 4 : 6).map((hex, i) => {
    const parts = camelParts(hex);
    const grp = new THREE.Group();
    const body = new THREE.Mesh(parts.body, camelMat);
    body.castShadow = true;
    grp.add(body);
    const legs = [[-2.6, 14, 6], [2.6, 14, 6], [-2.6, 14, -6], [2.6, 14, -6]].map(([x, y, z]) => {
      const l = new THREE.Mesh(parts.leg, camelMat);
      l.position.set(x, y, z);
      l.castShadow = true;
      grp.add(l);
      return l;
    });
    scene.add(grp);
    return { grp, legs, offset: i * 0.022 };
  });
  const loop = (u) => {
    const a = u * Math.PI * 2;
    return [CARAVAN[0] + Math.cos(a) * CARAVAN[2], CARAVAN[1] + Math.sin(a) * CARAVAN[3]];
  };
  // 正式模型（Sketchfab Camel，CC BY）載入後取代程式產生的駱駝；載入失敗就繼續用程式產生的
  let glbCamels = null;
  const camelRnd = rng(23);
  loadKind('camel').then((kind) => {
    if (!kind) return;
    glbCamels = caravan.map(() => {
      const a = spawn(scene, kind, camelRnd, { scale: 0.92 + camelRnd() * 0.16 });
      a.play('walk', 0, 1.15);
      return a;
    });
    caravan.forEach((c) => { c.grp.visible = false; });
    // 綠洲帳篷旁兩隻休息的駱駝
    const [ox, oz] = OASES[0];
    [[50, -54, 2.4], [-68, -12, 0.9]].forEach(([dx, dz, rot]) => {
      const x = ox + dx, z = oz + dz;
      if (!world.isFree(x, z, { node: 120, path: 40 })) return;
      const a = spawn(scene, kind, camelRnd);
      a.holder.position.set(x, world.heightAt(x, z), z);
      a.holder.rotation.y = rot;
      updaters.push((dt) => a.mixer.update(dt));
    });
  });
  updaters.push((dt, t) => {
    caravan.forEach((c, i) => {
      const u = (t * 0.0075 - c.offset * 1.6 + 10) % 1;
      const [x, z] = loop(u);
      const [x2, z2] = loop(u + 0.002);
      if (glbCamels) {
        const g = glbCamels[i];
        g.holder.position.set(x, world.heightAt(x, z), z);
        g.holder.rotation.y = Math.atan2(x2 - x, z2 - z);
        g.mixer.update(dt);
        return;
      }
      const step = t * 3.2 + i * 0.7;
      c.grp.position.set(x, world.heightAt(x, z) + Math.abs(Math.sin(step)) * 0.6, z);
      c.grp.rotation.y = Math.atan2(x2 - x, z2 - z);
      c.legs.forEach((l, k) => { l.rotation.x = Math.sin(step + (k === 0 || k === 3 ? 0 : Math.PI)) * 0.42; });
    });
  });

  // 尼羅河西岸農田上吃草的驢子（Quaternius Donkey，CC0）
  loadKind('donkey').then((kind) => {
    if (!kind) return;
    const homes = [];
    [[300, 3], [-560, 2], [1250, 2]].forEach(([z0, n]) => {
      for (let k = 0; k < n; k++) {
        const z = z0 + k * 34;
        const x = nileX(z) - nileHalf(z) - 120 - k * 14;
        if (world.isFree(x, z, { node: 140, path: 40, water: 40 })) homes.push([x, z]);
      }
    });
    updaters.push(wanderers(scene, world, kind, homes, { seed: 31, radius: 55, speed: 8 }));
  });

  return { update: (dt, t) => updaters.forEach((u) => u(dt, t)) };
}
