// 知識節點的地標：
// ・類別：六種生態區據點（部落營地、石碑、樹屋、岩石平台、瞭望木塔、綠洲水池），依類別順序輪流使用
// ・子節點：小石台＋木牌＋一棵樹苗（完成的人越多，樹苗越大）
// ・學習狀態：表現良好＝開花與螢光；需要複習＝橘色提示燈＋周圍草色偏黃；資料不足＝探路石堆；尚無作答＝保持安靜
import * as THREE from 'three';
import { rng, smooth, lerp, jitter, prep, paint, merge, blob, taperedTube, addWind, canvasTexture, TIME } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const CENTER_COLOR = '#E8B04A';
export const CAT_COLORS = ['#D9822B', '#3E9C8F', '#C9A227', '#7A9E3B', '#B5534B', '#5B7DB1', '#9B6BB0', '#C46F9B'];

// ── 小工具：上色（向上的面亮、朝下的面暗，做出手繪般的明暗）──
const shade = (hex, lo = 0.72, hi = 0.36) => (p, n, c) => c.set(hex).multiplyScalar(lo + hi * smooth(-0.5, 0.95, n.y));
const col = (geo, hex, lo, hi) => paint(prep(geo), shade(hex, lo, hi));
const at = (geo, x, y, z, ry = 0) => geo.rotateY(ry).translate(x, y, z);
function stoneRing(r, n, size, seed, hex = '#A89A84') {
  const rnd = rng(seed);
  const parts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.2;
    const s = size * (0.7 + rnd() * 0.5);
    const g = jitter(new THREE.DodecahedronGeometry(s, 0), s * 0.15, seed + i);
    g.scale(1, 0.7, 1);
    parts.push(col(at(g, Math.cos(a) * r, s * 0.3, Math.sin(a) * r), hex));
  }
  return merge(parts);
}
const thatch = '#C8A253';
const wood = '#7A5638';
const woodLight = '#A87B4F';
const mud = '#C69C70';
const stone = '#B3A288';

// 旗子：一根桿子＋一面類別色的布
function flag(x, z, h, accent, w = 16, hh = 11) {
  const pole = col(new THREE.CylinderGeometry(0.9, 1.1, h, 6).translate(x, h / 2, z), wood);
  const cloth = col(new THREE.BoxGeometry(w, hh, 0.6).translate(x + w / 2, h - hh / 2 - 1, z), accent, 0.8, 0.3);
  return [pole, cloth];
}

// ── 六種據點（區域座標：原點在節點，+Z 朝外、-Z 朝向知識之樹）──
const OUTPOSTS = [
  // 0 部落營地：三間茅草圓屋圍著營火
  function camp(accent) {
    const parts = [col(new THREE.CylinderGeometry(50, 54, 3, 24).translate(0, 0, 0), '#A97A4C', 0.8, 0.25)];
    [-1.9, 0.3, 2.4].forEach((a, i) => {
      const x = Math.cos(a) * 30;
      const z = Math.sin(a) * 30;
      parts.push(col(new THREE.CylinderGeometry(11, 12, 13, 10).translate(x, 6.5, z), mud));
      parts.push(col(jitter(new THREE.ConeGeometry(16, 17, 10, 2), 0.9, 30 + i).translate(x, 21, z), thatch, 0.7, 0.4));
      parts.push(col(new THREE.BoxGeometry(5, 8, 1).translate(0, 4, 0).rotateY(-a + Math.PI / 2).translate(x + Math.cos(a) * -11.5, 0, z + Math.sin(a) * -11.5), '#3B2A1E'));
    });
    parts.push(stoneRing(7, 8, 2.2, 41, '#8E8270'));
    parts.push(col(new THREE.CylinderGeometry(0.9, 0.9, 14, 5).rotateZ(Math.PI / 2).rotateY(0.6).translate(0, 1.6, 0), wood));
    parts.push(col(new THREE.CylinderGeometry(0.9, 0.9, 14, 5).rotateZ(Math.PI / 2).rotateY(-0.6).translate(0, 1.6, 0), wood));
    parts.push(...flag(-6, 40, 34, accent));
    // 曬架
    parts.push(col(new THREE.CylinderGeometry(0.6, 0.6, 12, 5).translate(30, 6, 18), wood), col(new THREE.CylinderGeometry(0.6, 0.6, 12, 5).translate(42, 6, 10), wood));
    parts.push(col(new THREE.CylinderGeometry(0.5, 0.5, 15, 5).rotateZ(Math.PI / 2).rotateY(0.6).translate(36, 11.5, 14), wood));
    parts.push(col(new THREE.BoxGeometry(10, 5, 0.5).rotateY(0.6).translate(36, 8.5, 14), accent, 0.75, 0.3));
    const fireMat = new THREE.MeshStandardMaterial({ color: '#FFB347', emissive: '#FF7A1A', emissiveIntensity: 2.6, flatShading: true });
    const fire = new THREE.Group();
    [[0, 0, 5, 12], [2.5, 1, 3.5, 9], [-2, -1.5, 3, 8]].forEach(([x, z, r, h]) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5).translate(x, h / 2 + 1, z), fireMat);
      fire.add(m);
    });
    return { geo: merge(parts), extras: [fire], h: 52, update: (t) => { fire.scale.set(1, 0.85 + 0.25 * Math.abs(Math.sin(t * 9) * Math.sin(t * 5.3)), 1); } };
  },
  // 1 石碑：階梯石台上的古老石碑，正面刻著發光的紋路
  function stele(accent) {
    const parts = [
      col(jitter(new THREE.CylinderGeometry(42, 46, 6, 12), 1.2, 3).translate(0, 2, 0), stone),
      col(jitter(new THREE.CylinderGeometry(28, 32, 6, 10), 1, 4).translate(0, 7.5, 0), '#BCAA8E'),
      col(jitter(new THREE.BoxGeometry(18, 62, 8, 2, 4, 1), 0.9, 5).translate(0, 41, 0), '#C2B092'),
      col(jitter(new THREE.BoxGeometry(22, 6, 11, 2, 1, 1), 0.8, 6).translate(0, 74, 0), '#B09D80'),
      stoneRing(36, 7, 4, 57),
      ...flag(26, -18, 30, accent, 12, 9)
    ];
    const runeMat = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.6, flatShading: true });
    const rune = new THREE.Group();
    [[0, 56, 9, 2], [0, 46, 2, 14], [-4, 40, 6, 2], [4, 32, 6, 2], [0, 26, 10, 2]].forEach(([x, y, w, h]) => {
      rune.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.8).translate(x, y, 4.3), runeMat));
    });
    return { geo: merge(parts), extras: [rune], h: 82, update: (t) => { runeMat.emissiveIntensity = 1.3 + 0.5 * Math.sin(t * 1.6); } };
  },
  // 2 樹屋：粗壯的矮樹上搭著小屋，旁邊有梯子
  function treehouse(accent) {
    // 粗樹幹只到平台，平台上方由後側一根較細的樹幹撐起樹冠，小屋才不會被樹幹吃掉
    const trunk = jitter(new THREE.LatheGeometry([[17, -2], [14, 6], [12, 24], [13, 36], [15, 40]].map(([r, y]) => new THREE.Vector2(r, y)), 9), 1.2, 7);
    const stem = taperedTube([V(-8, 36, -10), V(-12, 58, -14), V(-8, 78, -10)], 6, 3.5, { segments: 6, radial: 7, seed: 9 });
    const parts = [
      col(trunk, '#7E5B3F', 0.7, 0.4),
      paint(stem, shade('#7E5B3F', 0.7, 0.4)),
      col(new THREE.CylinderGeometry(26, 25, 3, 14).translate(0, 41, 0), woodLight),
      col(new THREE.BoxGeometry(17, 13, 14).translate(6, 49, 6), '#B98C5C'),
      col(new THREE.ConeGeometry(14, 10, 4).rotateY(Math.PI / 4).translate(6, 60.5, 6), accent, 0.75, 0.35),
      col(new THREE.BoxGeometry(5, 8, 1).translate(6, 47, 13.1), '#3B2A1E'),
      col(new THREE.BoxGeometry(0.8, 4, 4).translate(14.8, 50, 6), '#F5D58A', 0.95, 0.1),
      col(new THREE.CylinderGeometry(0.8, 0.8, 42, 5).translate(20, 20, 13), wood),
      col(new THREE.CylinderGeometry(0.8, 0.8, 42, 5).translate(26, 20, 13), wood)
    ];
    for (let y = 4; y < 40; y += 6) parts.push(col(new THREE.CylinderGeometry(0.6, 0.6, 6, 4).rotateZ(Math.PI / 2).translate(23, y, 13), woodLight));
    const crown = blob(32, 77, { count: 5, detail: 1, squash: 0.6, spread: 0.6 });
    crown.translate(-8, 86, -10);
    parts.push(paint(crown, (p, n, c) => c.set('#5E9440').lerp(new THREE.Color('#A8C75E'), smooth(0.1, 0.95, n.y) * 0.8)
      .lerp(new THREE.Color('#3D6630'), smooth(-0.1, -0.8, n.y) * 0.7)));
    // 屋子周圍的欄杆
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      parts.push(col(new THREE.CylinderGeometry(0.5, 0.5, 6, 4).translate(Math.cos(a) * 22, 44, Math.sin(a) * 22), wood));
    }
    parts.push(...flag(-16, 16, 30, accent, 12, 8));
    return { geo: merge(parts), extras: [], h: 108 };
  },
  // 3 岩石平台：大圓石堆成的瞭望台，頂上插著旗子
  function kopje(accent) {
    const rnd = rng(301);
    const parts = [];
    [[0, 8, 0, 28], [-24, 5, 10, 20], [22, 6, -8, 22], [8, 4, 24, 16], [-14, 4, -22, 17], [4, 26, -2, 18]].forEach(([x, y, z, s], i) => {
      const g = jitter(new THREE.DodecahedronGeometry(s, 1), s * 0.12, 90 + i);
      g.scale(1.1, 0.7, 1);
      parts.push(paint(at(g, x, y, z, rnd() * 6), (p, n, c) => c.set('#B9A386').multiplyScalar(0.7 + 0.4 * smooth(-0.4, 0.9, n.y))
        .lerp(new THREE.Color('#7A8C42'), smooth(0.7, 1, n.y) * 0.35)));
    });
    parts.push(col(jitter(new THREE.CylinderGeometry(16, 18, 4, 9), 0.8, 9).translate(4, 39, -2), '#C9B697'));
    parts.push(...flag(4, -2, 70, accent, 18, 12));
    parts.push(stoneRing(46, 9, 3.5, 77));
    return { geo: merge(parts), extras: [], h: 82 };
  },
  // 4 瞭望木塔：四根高腳柱撐起茅草頂的瞭望台
  function tower(accent) {
    const parts = [col(new THREE.CylinderGeometry(30, 34, 2.5, 16), '#A97A4C', 0.8, 0.25)];
    [[-11, -11], [11, -11], [-11, 11], [11, 11]].forEach(([x, z]) => {
      parts.push(col(new THREE.CylinderGeometry(1.6, 2, 56, 6).translate(x, 28, z), wood));
    });
    [[1, 0], [0, 1]].forEach(([ax, az], i) => {   // 交叉斜撐
      const g = new THREE.CylinderGeometry(0.8, 0.8, 34, 4).rotateZ(i ? 0 : 0.95).rotateX(i ? 0.95 : 0);
      parts.push(col(g.clone().translate(0, 22, az ? 11 : 0).translate(ax ? 0 : 11, 0, 0), woodLight));
      parts.push(col(g.clone().translate(0, 22, az ? -11 : 0).translate(ax ? 0 : -11, 0, 0), woodLight));
    });
    parts.push(col(new THREE.BoxGeometry(30, 3, 30).translate(0, 52, 0), woodLight));
    for (let i = -1; i <= 1; i += 2) {
      parts.push(col(new THREE.BoxGeometry(30, 1.2, 1).translate(0, 58, i * 14.5), wood));
      parts.push(col(new THREE.BoxGeometry(1, 1.2, 30).translate(i * 14.5, 58, 0), wood));
    }
    [[-13, -13], [13, -13], [-13, 13], [13, 13]].forEach(([x, z]) => parts.push(col(new THREE.CylinderGeometry(0.9, 0.9, 12, 5).translate(x, 59, z), wood)));
    parts.push(col(jitter(new THREE.ConeGeometry(25, 17, 4, 2), 0.7, 12).rotateY(Math.PI / 4).translate(0, 73, 0), thatch, 0.7, 0.4));
    parts.push(col(new THREE.BoxGeometry(14, 22, 0.6).translate(0, 40, 11.6), accent, 0.8, 0.3));   // 掛在塔前的類別旗
    for (let y = 4; y < 52; y += 6) parts.push(col(new THREE.BoxGeometry(8, 0.8, 0.8).translate(0, y, 14), woodLight));
    return { geo: merge(parts), extras: [], h: 92 };
  },
  // 5 綠洲水池：石頭圍起的小水池，旁邊兩棵棕櫚與蘆葦
  function oasis(accent) {
    const parts = [stoneRing(27, 16, 4.2, 501, '#B3A288'), col(new THREE.CylinderGeometry(34, 38, 2, 20), '#9E8F5E', 0.8, 0.2)];
    const palm = (x, z, lean, seed) => {
      const top = V(x + lean, 52, z);
      parts.push(paint(taperedTube([V(x, 0, z), V(x + lean * 0.3, 26, z), top], 2.6, 1.6, { segments: 8, radial: 6, seed }), shade('#8A6A48')));
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const leaf = new THREE.ConeGeometry(3.5, 24, 3).rotateX(Math.PI / 2).translate(0, 0, 12);
        leaf.scale(1, 0.25, 1);
        leaf.rotateX(0.5);
        leaf.rotateY(a);
        leaf.translate(top.x, top.y, top.z);
        parts.push(col(leaf, '#5E9A3E', 0.75, 0.4));
      }
    };
    palm(-30, -6, -6, 1);
    palm(24, -20, 7, 2);
    const rnd = rng(55);
    for (let i = 0; i < 18; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 27 + rnd() * 9;
      const h = 8 + rnd() * 8;
      parts.push(col(new THREE.ConeGeometry(0.7, h, 4).translate(Math.cos(a) * r, h / 2, Math.sin(a) * r), '#6F8F3A'));
    }
    parts.push(...flag(30, 22, 30, accent, 12, 9));
    const water = new THREE.Mesh(new THREE.CircleGeometry(24, 28).rotateX(-Math.PI / 2).translate(0, 1.6, 0),
      new THREE.MeshStandardMaterial({ color: '#3C8FA6', roughness: 0.15, metalness: 0.1, emissive: '#0E3A48', emissiveIntensity: 0.4 }));
    return { geo: merge(parts), extras: [water], h: 70 };
  }
];

// ── 子節點用的幾何 ──
function signGeo() {
  return merge([
    col(new THREE.CylinderGeometry(1.3, 1.6, 30, 6).translate(0, 15, 0), wood),
    col(jitter(new THREE.BoxGeometry(22, 10, 1.8, 2, 1, 1), 0.3, 5).translate(0, 24, 1.2), woodLight, 0.75, 0.35)
  ]);
}
function saplingGeo() {
  const trunk = paint(taperedTube([V(0, -1, 0), V(1, 14, 0.5), V(-1, 30, 0)], 1.8, 0.9, { segments: 5, radial: 5, seed: 3 }), shade('#6E4E36'));
  const crown = blob(13, 61, { count: 4, detail: 1, squash: 0.62, spread: 0.6 });
  crown.translate(-1, 34, 0);
  // 樹冠用白色＋明暗，實際顏色由每棵樹的 instanceColor 決定（健康綠／乾黃）；樹幹另外一個網格，不受影響
  const c = paint(crown, (p, n, c2) => c2.setScalar(0.62 + 0.45 * smooth(-0.6, 0.95, n.y)));
  return { trunk: merge([trunk]), crown: merge([c]) };
}
function cairnGeo() {
  const parts = [];
  [[0, 2.2, 0, 5], [0.6, 6.4, 0.2, 3.8], [-0.3, 9.6, 0, 2.8], [0.2, 12, 0, 1.8]].forEach(([x, y, z, s], i) => {
    const g = jitter(new THREE.DodecahedronGeometry(s, 0), s * 0.12, 70 + i);
    g.scale(1.2, 0.65, 1);
    parts.push(col(g.translate(x, y, z), '#C9BBA2'));
  });
  return merge(parts);
}

export function buildLandmarks(scene, ctx, world, pickables, glowTex) {
  const { lay } = ctx;
  const rnd = rng(131);
  const cats = lay.nodes.filter((n) => n.type === 'category');
  const catIndex = new Map(cats.map((n, i) => [n.raw.id, i]));
  const colorOf = (n) => (n.type === 'center' ? CENTER_COLOR
    : CAT_COLORS[(catIndex.get(n.type === 'category' ? n.raw.id : n.catId) || 0) % CAT_COLORS.length]);
  const buildings = new Map();
  const updaters = [];
  const proxyGeo = new THREE.CylinderGeometry(1, 1, 1, 10).translate(0, 0.5, 0);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const proxy = (n, r, h) => {
    const m = new THREE.Mesh(proxyGeo, proxyMat);
    m.position.set(n.x, 0, n.y);
    m.scale.set(r, h, r);
    m.userData = { kind: 'building', id: n.raw.id };
    scene.add(m);
    pickables.push(m);
  };
  const faceOut = (n) => Math.atan2(n.x, n.y);   // 讓區域 +Z 朝外

  // ── 類別據點 ──
  const outpostMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88 });
  cats.forEach((n, i) => {
    const hex = colorOf(n);
    const op = OUTPOSTS[i % OUTPOSTS.length](hex);
    const g = new THREE.Group();
    g.position.set(n.x, 0, n.y);
    g.rotation.y = faceOut(n);
    const mesh = new THREE.Mesh(op.geo, outpostMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh, ...op.extras);
    scene.add(g);
    if (op.update) updaters.push(op.update);
    proxy(n, 52, op.h);
    buildings.set(n.raw.id, { node: n, h: op.h, w: 64, color: hex });
  });

  // ── 子節點：石台＋木牌＋樹苗，還有各種狀態用的裝飾（平常縮成 0 藏起來）──
  const subs = lay.nodes.filter((n) => n.type === 'sub');
  const N = Math.max(1, subs.length);
  const discGeo = paint(jitter(new THREE.CylinderGeometry(1, 1.08, 1, 10, 1).translate(0, 0.5, 0), 0.06, 21), (p, n, c) => {
    c.set('#C3A47C').multiplyScalar(0.72 + 0.38 * smooth(-0.3, 0.95, n.y));
  });
  const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
  const discs = new THREE.InstancedMesh(discGeo, stoneMat, N);
  const signs = new THREE.InstancedMesh(signGeo(), stoneMat, N);
  const sg = saplingGeo();
  const saplingTrunks = new THREE.InstancedMesh(sg.trunk, stoneMat, N);
  const saplings = new THREE.InstancedMesh(sg.crown, addWind(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }), { amp: 0.02, height: 20, speed: 1.3 }), N);
  const cairns = new THREE.InstancedMesh(cairnGeo(), stoneMat, N);
  const lanternMat = new THREE.MeshStandardMaterial({ color: '#FFB25A', emissive: '#FF8A1E', emissiveIntensity: 2.4, flatShading: true });
  const lanterns = new THREE.InstancedMesh(prep(new THREE.IcosahedronGeometry(2.6, 0)), lanternMat, N);
  // 乾草地貼片（需要複習）與溫暖光暈（表現良好）都用同一種圓形貼片
  const dryTex = canvasTexture((g2, w) => {
    const img = g2.createImageData(w, w);
    const r = rng(8);
    for (let y = 0; y < w; y++) {
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x - w / 2, y - w / 2) / (w / 2);
        const a = (1 - smooth(0.55, 1, d)) * (0.75 + r() * 0.25);
        const i = (y * w + x) * 4;
        const k = 0.85 + r() * 0.3;
        img.data[i] = 190 * k; img.data[i + 1] = 150 * k; img.data[i + 2] = 82 * k; img.data[i + 3] = a * 255;
      }
    }
    g2.putImageData(img, 0, 0);
  }, 64, 64);
  const dry = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({
    map: dryTex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
  }), N);
  dry.renderOrder = 2;
  const warnGlow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: glowTex, color: '#FF9A3C', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
  }), N);
  warnGlow.renderOrder = 3;
  // 開花：每個子節點周圍一圈 14 朵花
  const PER = 22;
  const flowerCols = ['#F6D44C', '#FFF4DA', '#F29BC1', '#C58BD8', '#FFB86B'].map((c) => new THREE.Color(c));
  const blooms = new THREE.InstancedMesh(prep(new THREE.IcosahedronGeometry(1, 0)), new THREE.MeshStandardMaterial({
    flatShading: true, roughness: 0.6, emissive: '#3A2A10', emissiveIntensity: 0.35 }), N * PER);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const ZERO = V(0.0001, 0.0001, 0.0001);
  const info = new Map();   // 節點 id → { i, x, z, face, rate, state }
  subs.forEach((n, i) => {
    const hex = colorOf(n);
    const face = faceOut(n);
    const x = n.x;
    const z = n.y;
    const px = Math.cos(face);   // 垂直於朝外方向（樹苗放在木牌旁邊）
    const pz = -Math.sin(face);
    m4.compose(V(x, -1.5, z), q.setFromEuler(new THREE.Euler(0, rnd() * 6, 0)), V(24, 5, 22));
    discs.setMatrixAt(i, m4);
    m4.compose(V(x - px * 6, 1, z - pz * 6), q.setFromEuler(new THREE.Euler(0, face + (rnd() - 0.5) * 0.25, (rnd() - 0.5) * 0.06)), V(1, 1, 1));
    signs.setMatrixAt(i, m4);
    cairns.setMatrixAt(i, m4.compose(V(), q, ZERO));
    lanterns.setMatrixAt(i, m4.compose(V(), q, ZERO));
    dry.setMatrixAt(i, m4.compose(V(), q, ZERO));
    warnGlow.setMatrixAt(i, m4.compose(V(), q, ZERO));
    for (let k = 0; k < PER; k++) {
      blooms.setMatrixAt(i * PER + k, m4.compose(V(), q, ZERO));
      blooms.setColorAt(i * PER + k, flowerCols[Math.floor(rnd() * flowerCols.length)]);
    }
    info.set(n.raw.id, { i, x, z, face, px, pz, rate: 0, state: 'none', seed: rnd() * 6 });
    proxy(n, 30, 46);
    buildings.set(n.raw.id, { node: n, h: 44, w: 32, color: hex });
  });
  [discs, signs, saplings, saplingTrunks, cairns].forEach((m) => { m.castShadow = true; m.receiveShadow = true; scene.add(m); });
  scene.add(lanterns, dry, warnGlow, blooms);

  // 表現良好節點上方的螢光點
  const SP = 10;
  const spPos = new Float32Array(N * SP * 3);
  const spSeed = new Float32Array(N * SP);
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  spGeo.setAttribute('seed', new THREE.BufferAttribute(spSeed, 1));
  const sparkles = new THREE.Points(spGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: TIME, map: { value: glowTex }, color: { value: new THREE.Color('#FFD86A').multiplyScalar(2.0) } },
    vertexShader: `attribute float seed; uniform float uTime; varying float vA;
      void main() { vec3 p = position; p.x += sin(uTime * 0.7 + seed) * 8.0; p.z += cos(uTime * 0.6 + seed * 1.7) * 8.0; p.y += sin(uTime * 0.9 + seed) * 5.0;
        vA = step(0.5, position.y) * (0.4 + 0.6 * pow(0.5 + 0.5 * sin(uTime * 2.4 + seed * 3.0), 2.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = min(2400.0 / -mv.z, 10.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 color; varying float vA;
      void main() { vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(color, t.a * vA); }`
  }));
  sparkles.frustumCulled = false;
  scene.add(sparkles);

  const healthy = new THREE.Color('#7FB04C');
  const dryCol = new THREE.Color('#C2A35A');
  function refresh() {
    info.forEach((s) => {
      const { i, x, z, px, pz } = s;
      // 樹苗：完成的人越多越大（0.45～1.35），需要複習的變得乾黃
      const k = 0.45 + 0.9 * s.rate;
      m4.compose(V(x + px * 15, 0, z + pz * 15), q.setFromEuler(new THREE.Euler(0, s.seed, 0)), V(k, k, k));
      saplings.setMatrixAt(i, m4);
      saplingTrunks.setMatrixAt(i, m4);
      saplings.setColorAt(i, s.state === 'review' ? dryCol : healthy.clone().lerp(new THREE.Color('#9FCB5A'), s.state === 'good' ? 0.6 : 0));
      const show = (on) => (on ? 1 : 0.0001);
      // 資料不足：木牌旁一座探路石堆
      m4.compose(V(x - px * 15, 0, z - pz * 15), q.setFromEuler(new THREE.Euler(0, s.seed, 0)), V(1, 1, 1).multiplyScalar(show(s.state === 'insufficient')));
      cairns.setMatrixAt(i, m4);
      // 需要複習：木牌頂上的橘色提示燈、地上的乾草與光暈
      const rv = show(s.state === 'review');
      m4.compose(V(x - px * 6, 34, z - pz * 6), q, V(rv, rv * 1.25, rv));
      lanterns.setMatrixAt(i, m4);
      m4.compose(V(x, 0.7, z), q.setFromEuler(new THREE.Euler(0, s.seed, 0)), V(96 * rv, 1, 96 * rv));
      dry.setMatrixAt(i, m4);
      m4.compose(V(x, 1.2, z), q.identity(), V(70 * rv, 1, 70 * rv));
      warnGlow.setMatrixAt(i, m4);
      // 表現良好：一圈花與螢光
      const gd = s.state === 'good';
      const r = rng(i * 17 + 3);
      for (let kk = 0; kk < PER; kk++) {
        const a = (kk / PER) * Math.PI * 2 + r() * 0.3;
        const d = 21 + r() * 16;
        const sz = gd ? 1.1 + r() * 0.8 : 0.0001;
        m4.compose(V(x + Math.cos(a) * d, 1.6 + r() * 1.2, z + Math.sin(a) * d), q.identity(), V(sz, sz * 0.8, sz));
        blooms.setMatrixAt(i * PER + kk, m4);
      }
      for (let kk = 0; kk < SP; kk++) {
        const a = r() * Math.PI * 2;
        const d = r() * 30;
        spPos.set([x + Math.cos(a) * d, gd ? 14 + r() * 30 : -999, z + Math.sin(a) * d], (i * SP + kk) * 3);
        spSeed[i * SP + kk] = r() * 50;
      }
    });
    [saplings, saplingTrunks, cairns, lanterns, dry, warnGlow, blooms].forEach((m) => { m.instanceMatrix.needsUpdate = true; });
    saplings.instanceColor.needsUpdate = true;
    spGeo.attributes.position.needsUpdate = true;
    spGeo.attributes.seed.needsUpdate = true;
  }
  refresh();

  return {
    buildings,
    colorOf,
    // 完成率（全班／全站）決定樹苗大小
    setRates(rates) {
      let changed = false;
      info.forEach((s, id) => {
        const r = rates.get(id) || 0;
        if (Math.abs(r - s.rate) > 0.001) { s.rate = r; changed = true; }
      });
      if (changed) refresh();
    },
    setStates(states) {
      let changed = false;
      info.forEach((s, id) => {
        const st = states.get(id) || 'none';
        if (st !== s.state) { s.state = st; changed = true; }
      });
      if (changed) refresh();
    },
    statesOf: () => new Map([...info].map(([id, s]) => [id, s.state])),
    update(t) {
      updaters.forEach((u) => u(t));
      lanternMat.emissiveIntensity = 1.8 + 1.2 * (0.5 + 0.5 * Math.sin(t * 2.6));
      warnGlow.material.opacity = 0.22 + 0.18 * (0.5 + 0.5 * Math.sin(t * 2.6));
    }
  };
}

export { lerp };
