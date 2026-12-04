// 埃及金字塔主題的地標：中央大金字塔（知識中心）、七種類別古蹟、子節點的小金字塔（越多人完成蓋得越高）。
import * as THREE from 'three';
import { V, rng, noise2, smooth, merge, jitter, paintFaces, tint, boxAt, frustum, flagGeo, buildSites, pickProxy } from '../ancient/common.js';

export const C = {
  sand: '#D9B57C', sandAlt: '#CCA56E', sandDark: '#BF955F', lime: '#EFE2C4', limeDark: '#D8C7A0', granite: '#B9705A',
  gold: '#F2C14E', shadow: '#5E4630', wood: '#7A5A3A'
};
export const CAT_COLORS = ['#2F8F9D', '#C0503A', '#3E6FB0', '#D9952B', '#5E8C4A', '#8E5BA8', '#C77A9A'];
export const CENTER_COLOR = '#F2C14E';

// 石塊層理：每隔 step 高度一層，顏色交錯、加一點斑駁
function courses(geo, base, alt, step, { top = Infinity, topColor = C.lime, seed = 1 } = {}) {
  const a = new THREE.Color(base), b = new THREE.Color(alt), t = new THREE.Color(topColor);
  return paintFaces(geo, (p, n, c, i) => {
    const k = Math.floor(p.y / step);
    c.copy(k % 2 ? a : b);
    if (p.y > top) c.copy(t);
    c.multiplyScalar(0.93 + 0.1 * noise2(k * 1.7 + seed, i * 0.11));
  });
}

// ── 中央：大金字塔＋石板廣場＋四角方尖碑 ──────────
function greatPyramid(world, pickables, scene, node) {
  const B = 212, H = 136, CAP = 0.88;
  const body = courses(frustum(B, B * (1 - CAP), H * CAP, { segs: 34 }), C.sand, C.sandAlt, H * CAP / 34,
    { top: H * 0.66, topColor: C.lime, seed: 3 });
  // 平滑的白色外殼只留在上段（像卡夫拉金字塔），下段露出石塊層理
  const parts = [body];
  // 北面入口
  parts.push(tint(boxAt(13, 15, 10, 0, 17, B / 2 - 21), C.shadow));
  parts.push(tint(frustum(18, 14, 4, { depth: 0.7, y: 31, z: B / 2 - 23 }), C.limeDark));
  // 廣場：淺色石板，一格一格色調略不同
  const plaza = paintFaces(new THREE.PlaneGeometry(310, 310, 16, 16).rotateX(-Math.PI / 2).translate(0, 0.6, 0), (p, n, c, i) => {
    c.set(C.lime).multiplyScalar(0.86 + 0.12 * noise2(Math.floor((p.x + 155) / 19.4) * 3.1, Math.floor((p.z + 155) / 19.4) * 2.3));
  });
  parts.push(plaza);
  parts.push(tint(boxAt(318, 1.2, 318, 0, -0.4, 0), C.limeDark));
  // 四角的方尖碑（避開小徑）
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = sx * 132, z = sz * 132;
    if (world.pathDist(x, z) < 26) continue;
    parts.push(tint(boxAt(16, 4, 16, x, 0, z), C.limeDark), tint(frustum(7, 4.4, 54, { x, y: 4, z }), C.granite, { vary: 0.05 }),
      tint(frustum(4.4, 0, 6, { x, y: 58, z }), C.gold));
  }
  const geo = merge(parts);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.86 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(node.x, 0, node.y);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  // 金色塔尖：微微發光
  const capMat = new THREE.MeshStandardMaterial({ color: C.gold, emissive: '#C48A1A', emissiveIntensity: 0.55, metalness: 0.55, roughness: 0.35, flatShading: true });
  const cap = new THREE.Mesh(frustum(B * (1 - CAP), 0, H * (1 - CAP)), capMat);
  cap.position.set(node.x, H * CAP, node.y);
  cap.castShadow = true;
  scene.add(cap);
  // 點選：金字塔本體
  const pick = new THREE.Mesh(frustum(B, 0, H), new THREE.MeshBasicMaterial({ visible: false }));
  pick.position.set(node.x, 0, node.y);
  pick.userData = { kind: 'building', id: node.raw.id };
  scene.add(pick);
  pickables.push(pick);
  return { height: H, width: 230, occluder: pick, update: (t) => { capMat.emissiveIntensity = 0.45 + 0.2 * Math.sin(t * 1.4); } };
}

// ── 類別古蹟：前方朝向知識中心，類別顏色用在旗幟、彩繪帶、頭巾條紋 ──────────
const obelisk = (hex) => ({
  h: 82,
  parts: [
    tint(boxAt(34, 5, 34), C.limeDark), tint(boxAt(26, 5, 26, 0, 5, 0), C.sand),
    tint(frustum(9, 5.6, 64, { y: 10 }), C.granite, { vary: 0.05 }),
    tint(frustum(9.1, 8.7, 3.2, { y: 17 }), hex), tint(frustum(6.3, 6, 3, { y: 62 }), hex),
    tint(frustum(5.6, 0, 7, { y: 74 }), C.gold),
    ...flagGeo(-19, 13, 40, hex), ...flagGeo(19, 13, 40, hex)
  ]
});
const pylon = (hex) => {
  const parts = [tint(boxAt(76, 2.5, 26), C.limeDark)];
  for (const s of [-1, 1]) {
    parts.push(courses(frustum(30, 22, 52, { depth: 0.5, x: s * 21, y: 2.5, segs: 8 }), C.sand, C.sandDark, 6.5, { seed: 5 }));
    parts.push(tint(boxAt(24, 3, 13, s * 21, 54.5, 0), C.lime));
    parts.push(tint(frustum(28.6, 27.7, 5, { depth: 0.53, x: s * 21, y: 16 }), hex));
    parts.push(...flagGeo(s * 13, 9, 66, hex), ...flagGeo(s * 30, 9, 66, hex));
  }
  parts.push(tint(boxAt(14, 8, 13, 0, 30, 0), C.lime), tint(boxAt(14, 1.6, 13.4, 0, 33, 0), hex));
  return { h: 70, parts };
};
const stepPyramid = (hex) => {
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const w = 68 - i * 9.5;
    parts.push(tint(frustum(w, w - 3, 9, { depth: 0.8, y: i * 9, segs: 2 }), i % 2 ? C.sand : C.sandDark, { vary: 0.05, seed: i }));
  }
  parts.push(tint(boxAt(10, 7, 8, 0, 54, 0), hex), tint(boxAt(12, 1.2, 10, 0, 61, 0), C.gold));
  parts.push(tint(new THREE.BoxGeometry(9, 2, 30).rotateX(1.12).translate(0, 13.5, 26.5), hex));   // 正面的彩色石階
  return { h: 64, parts };
};
const sphinx = (hex) => {
  const lion = [
    tint(boxAt(30, 6, 66, 0, 0, 0), C.limeDark),
    jitter(boxAt(15, 12, 34, 0, 6, -8), 0.6, 2), jitter(boxAt(17, 10, 12, 0, 6, -21), 0.6, 3),
    boxAt(4.6, 4, 16, -4.6, 6, 17), boxAt(4.6, 4, 16, 4.6, 6, 17), jitter(boxAt(13, 14, 9, 0, 6, 9), 0.5, 4),
    boxAt(8, 9, 8, 0, 20, 12.5)
  ].map((g, i) => (i === 0 ? g : tint(g, C.sand, { vary: 0.04, seed: i })));
  const nemesBand = new THREE.Color(hex), gold = new THREE.Color(C.gold);
  const nemes = paintFaces(frustum(14, 9.5, 11, { depth: 0.72, y: 16, z: 10.6, segs: 7 }), (p, n, c) => {
    c.copy(Math.floor(p.y / 1.6) % 2 ? nemesBand : gold);
  });
  const face = tint(boxAt(6.6, 7.4, 2.2, 0, 20.5, 16.8), '#E2C38E');
  const g = merge([...lion, nemes, face]);
  g.scale(1.3, 1.3, 1.3);
  return { h: 44, parts: [g] };
};
const hypostyle = (hex) => {
  const parts = [tint(boxAt(58, 3, 46), C.limeDark)];
  const band = new THREE.Color(hex), sand = new THREE.Color(C.sand), lime = new THREE.Color(C.lime);
  for (const x of [-19, 0, 19]) {
    for (const z of [-13, 13]) {
      parts.push(paintFaces(new THREE.CylinderGeometry(3.6, 4.3, 30, 8, 10).translate(x, 18, z), (p, n, c) => {
        const y = p.y;
        c.copy((y > 9 && y < 12) || (y > 24 && y < 27) ? band : sand).multiplyScalar(0.95 + 0.06 * noise2(x, y * 0.3));
      }));
      parts.push(tint(new THREE.CylinderGeometry(6.4, 3.6, 7, 8).translate(x, 36.5, z), C.lime));
      parts.push(tint(boxAt(8.4, 2, 8.4, x, 40, z), C.limeDark));
    }
  }
  for (const z of [-13, 13]) parts.push(paintFaces(boxAt(50, 4.2, 7, 0, 42, z), (p, n, c) => c.copy(n.y > 0.5 ? lime : band)));
  for (const x of [-19, 0, 19]) parts.push(tint(boxAt(7, 3.4, 33, x, 42.4, 0), C.lime));
  return { h: 50, parts };
};
const gizaTrio = (hex) => {
  const parts = [tint(boxAt(84, 1.8, 40), C.limeDark)];
  [[48, 36, -22, -4, C.gold], [32, 25, 12, 4, hex], [22, 17, 33, 10, hex]].forEach(([w, h, x, z, capC], i) => {
    const g = courses(frustum(w, 0, h, { x, z, y: 1.8, segs: 10 }), C.sand, C.sandDark, h / 10, { top: h * 0.62 + 1.8, seed: 9 + i });
    parts.push(capTop(g, h * 0.84 + 1.8, capC));
  });
  parts.push(...flagGeo(-46, 14, 48, hex), ...flagGeo(46, -12, 48, hex));
  return { h: 50, parts };
};
// 金字塔頂端一段換成塔尖顏色（其餘維持層理）
function capTop(g, yCap, hex) {
  const capColor = new THREE.Color(hex);
  const p = g.attributes.position, col = g.attributes.color;
  for (let i = 0; i < p.count; i += 3) {
    const cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    if (cy > yCap) for (let k = 0; k < 3; k++) col.setXYZ(i + k, capColor.r, capColor.g, capColor.b);
  }
  return g;
}
const bentPyramid = (hex) => ({
  h: 56,
  parts: [
    tint(boxAt(66, 1.8, 66), C.limeDark),
    courses(frustum(58, 30, 28, { y: 1.8, segs: 9 }), C.sand, C.sandDark, 3.1, { seed: 12 }),
    courses(frustum(30, 0, 22, { y: 29.8, segs: 7 }), C.lime, C.limeDark, 3.1, { top: 46, topColor: C.gold, seed: 13 }),
    ...flagGeo(-36, 22, 44, hex), ...flagGeo(36, 22, 44, hex)
  ]
});
const KINDS = [obelisk, pylon, stepPyramid, sphinx, hypostyle, gizaTrio, bentPyramid];

// ── 子節點：底座＋五層小金字塔（完成的人越多，蓋得越高），表現良好時放上金色塔尖 ──────────
function siteKit() {
  const L = 5, W = 23, LH = 6, BASE = 3;
  const levels = [], tops = [];
  for (let i = 0; i < L; i++) {
    const wb = W * (1 - i / L), wt = W * (1 - (i + 1) / L) + 1.2;
    const g = frustum(wb, wt, LH, { y: BASE + i * LH, segs: 2 });
    levels.push(courses(g, i === L - 1 ? C.lime : C.sand, i === L - 1 ? C.limeDark : C.sandAlt, LH / 2, { seed: 20 + i }));
    tops.push(BASE + (i + 1) * LH);
  }
  const plinth = merge([tint(boxAt(32, 1.4, 32, 0, -0.4, 0), C.limeDark), tint(boxAt(28, BASE, 28, 0, 0, 0), C.lime, { vary: 0.04 })]);
  const r = rng(5);
  const rubble = merge([0, 1, 2, 3].map((k) => {
    const g = boxAt(5 + r() * 3, 3.5 + r() * 2, 4 + r() * 3);
    g.rotateY(r() * 3).rotateZ(k === 3 ? 0.4 : 0).translate((r() - 0.5) * 12, 0, (r() - 0.5) * 12);
    return tint(g, k % 2 ? C.sand : C.lime, { vary: 0.05 });
  }));
  const capMat = new THREE.MeshStandardMaterial({ color: C.gold, emissive: '#D29A1E', emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.35, flatShading: true });
  return { plinth, levels, tops, cap: frustum(8, 0, 7), capH: 7, capMat, capGlow: 0.9, rubble, pickR: 24, w: 34 };
}

export function buildEgyptMonuments(scene, ctx, world, pickables, glowTex, colorOf) {
  const { lay } = ctx;
  const center = lay.nodes.find((n) => n.type === 'center');
  const pyramid = greatPyramid(world, pickables, scene, center);
  const sites = buildSites(scene, ctx, world, pickables, glowTex, siteKit(), colorOf);
  const { buildings } = sites;
  buildings.set(center.raw.id, { node: center, h: pyramid.height, w: pyramid.width, color: CENTER_COLOR });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.86 });
  lay.nodes.filter((n) => n.type === 'category').forEach((n, i) => {
    const hex = colorOf(n);
    const kind = KINDS[i % KINDS.length](hex);
    const mesh = new THREE.Mesh(merge(kind.parts), mat);
    const y = world.heightAt(n.x, n.y);
    mesh.position.set(n.x, y, n.y);
    mesh.rotation.y = Math.atan2(n.x, n.y) + Math.PI;   // 正面朝向知識中心
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    pickProxy(scene, pickables, n, y, 46, kind.h);
    buildings.set(n.raw.id, { node: n, h: kind.h, w: 76, color: hex });
  });
  return { buildings, sites, occluders: [pyramid.occluder], update: pyramid.update, centerHeight: pyramid.height };
}

export { V, smooth };
