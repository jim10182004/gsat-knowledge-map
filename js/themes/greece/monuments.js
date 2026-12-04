// 古希臘學院主題的地標：中央衛城上的神殿（知識中心）、七種類別建築、子節點的石柱（越多人完成疊得越高）。
import * as THREE from 'three';
import { V, rng, noise2, merge, jitter, paintFaces, tint, boxAt, fluted, buildSites, pickProxy } from '../ancient/common.js';

export const C = {
  marble: '#F2EDE2', shade: '#DCD4C3', stone: '#C9BFAA', rock: '#B9AE98', tile: '#B85A36', tileDark: '#9C4A2C',
  blue: '#3E5F8F', red: '#B5443A', gold: '#F2C14E', bronze: '#A8743A', dark: '#4A3B2E'
};
export const CAT_COLORS = ['#3E6FB0', '#C0503A', '#2F8F7D', '#D9952B', '#7A5BA8', '#5E8C4A', '#C46F8E'];
export const CENTER_COLOR = '#F2EDE2';

// 多立克柱：有凹槽的柱身＋柱頭（圓盤＋方板）
function column(x, z, y, h, r, { flutes = 12 } = {}) {
  return [
    tint(fluted(r, r * 0.84, h, flutes, { x, y, z }), C.marble, { vary: 0.03, seed: x + z }),
    tint(new THREE.CylinderGeometry(r * 1.28, r * 0.88, h * 0.07, flutes).translate(x, y + h + h * 0.035, z), C.marble),
    tint(boxAt(r * 2.6, h * 0.055, r * 2.6, x, y + h * 1.07, z), C.shade)
  ];
}
// 三角形山牆＋屋頂（沿 z 方向擠出）：屋頂陶瓦、山牆大理石、內側三角楣用 tympanum 色
function pediment(w, h, d, y, tympanum, { roof = C.tile } = {}) {
  const shape = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }).translate(0, y, -d / 2);
  const roofC = new THREE.Color(roof), marble = new THREE.Color(C.marble);
  const parts = [paintFaces(g, (p, n, c, i) => {
    c.copy(Math.abs(n.z) > 0.9 ? marble : roofC);
    if (Math.abs(n.z) <= 0.9) c.multiplyScalar(0.92 + 0.12 * ((Math.floor(p.z / 3.2) % 2 + 2) % 2));   // 一排排瓦片
  })];
  // 三角楣（前後各一片，稍微凸出），顏色是類別色或藍色
  for (const s of [-1, 1]) {
    const tri = new THREE.Shape([new THREE.Vector2(-w * 0.4, h * 0.12), new THREE.Vector2(w * 0.4, h * 0.12), new THREE.Vector2(0, h * 0.8)]);
    parts.push(tint(new THREE.ExtrudeGeometry(tri, { depth: 0.6, bevelEnabled: false }).translate(0, y, s > 0 ? d / 2 : -d / 2 - 0.6), tympanum));
  }
  // 屋脊與屋角的金色裝飾
  parts.push(tint(new THREE.ConeGeometry(1.6, 4, 5).translate(0, y + h + 2, d / 2 - 1), C.gold), tint(new THREE.ConeGeometry(1.6, 4, 5).translate(0, y + h + 2, -d / 2 + 1), C.gold));
  return parts;
}
// 檐壁：三槽板（藍）與排檔間飾（大理石＋紅）交錯
function frieze(w, h, d, y, accent = C.blue) {
  const a = new THREE.Color(accent), m = new THREE.Color(C.marble), r = new THREE.Color(C.red);
  const g = new THREE.BoxGeometry(w, h, d, Math.round(w / 3), 1, Math.round(d / 3)).translate(0, y + h / 2, 0);
  return paintFaces(g, (p, n, c) => {
    if (n.y > 0.5 || n.y < -0.5) { c.copy(m); return; }
    const u = Math.abs(n.z) > 0.5 ? p.x : p.z;
    const k = ((Math.floor(u / 3) % 3) + 3) % 3;
    c.copy(k === 0 ? a : k === 1 ? m : m.clone().lerp(r, 0.25));
  });
}

// ── 中央：岩石衛城＋神殿（正面朝 +z）──────────
function acropolis(scene, pickables, node) {
  const W = 104, D = 176;
  const parts = [];
  const rockBase = jitter(new THREE.CylinderGeometry(1, 1.14, 22, 18, 2).scale(80, 1, 116).translate(0, 11, 0), 3, 7);
  parts.push(paintFaces(rockBase, (p, n, c, i) => {
    c.set(n.y > 0.7 ? C.stone : C.rock).multiplyScalar(0.9 + 0.12 * noise2(i * 0.31, 2));
  }));
  [[W + 12, D + 12], [W + 6, D + 6], [W, D]].forEach(([w, d], i) => parts.push(tint(boxAt(w, 3, d, 0, 22 + i * 3, 0), i % 2 ? C.marble : C.shade)));
  const Y = 31, H = 44, R = 5.2;
  const xs = Array.from({ length: 8 }, (_, i) => -W / 2 + 7 + i * ((W - 14) / 7));
  const zs = Array.from({ length: 13 }, (_, i) => -D / 2 + 7 + i * ((D - 14) / 12));
  xs.forEach((x) => { parts.push(...column(x, zs[0], Y, H, R), ...column(x, zs[12], Y, H, R)); });
  zs.slice(1, 12).forEach((z) => { parts.push(...column(xs[0], z, Y, H, R), ...column(xs[7], z, Y, H, R)); });
  // 內殿與大門
  parts.push(tint(boxAt(W - 34, H, D - 50, 0, Y, 0), C.shade, { ao: 0.18, aoH: 50 }));
  parts.push(tint(boxAt(16, 28, 1, 0, Y, (D - 50) / 2 + 0.3), C.bronze));
  // 楣樑、檐壁、簷口、山牆屋頂
  const top = Y + H * 1.125;
  parts.push(tint(boxAt(W + 2, 6, D + 2, 0, top, 0), C.marble));
  parts.push(frieze(W + 2.4, 6, D + 2.4, top + 6));
  parts.push(tint(boxAt(W + 7, 2.6, D + 7, 0, top + 12, 0), C.marble));
  parts.push(...pediment(W + 7, 19, D + 7, top + 14.6, C.blue));
  const geo = merge(parts);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.78 }));
  mesh.position.set(node.x, 0, node.y);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  // 神殿前一對青銅火炬，象徵知識之光
  const flameMat = new THREE.MeshStandardMaterial({ color: '#FFC46A', emissive: '#FF8A1E', emissiveIntensity: 2.2, flatShading: true });
  const torches = [];
  for (const s of [-1, 1]) {
    const tx = node.x + s * 34, tz = node.y + D / 2 + 22;
    const stand = new THREE.Mesh(merge([tint(new THREE.CylinderGeometry(1.2, 1.6, 30, 6).translate(0, 15, 0), C.bronze),
      tint(new THREE.CylinderGeometry(5, 2.4, 4, 10).translate(0, 31, 0), C.bronze)]), mesh.material);
    stand.position.set(tx, 0, tz);
    stand.castShadow = true;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(3.6, 9, 6).translate(0, 37.5, 0), flameMat);
    flame.position.set(tx, 0, tz);
    scene.add(stand, flame);
    torches.push(flame);
  }
  const height = top + 14.6 + 19;
  const pick = new THREE.Mesh(boxAt(W + 12, height, D + 12), new THREE.MeshBasicMaterial({ visible: false }));
  pick.position.set(node.x, 0, node.y);
  pick.userData = { kind: 'building', id: node.raw.id };
  scene.add(pick);
  pickables.push(pick);
  return {
    height, width: 200, occluder: pick,
    update: (t) => {
      flameMat.emissiveIntensity = 1.9 + 0.8 * Math.sin(t * 6.1) * Math.sin(t * 2.3);
      torches.forEach((f, i) => { f.scale.set(1, 1 + 0.08 * Math.sin(t * 9 + i * 2), 1); });
    }
  };
}

// ── 類別建築：正面朝向知識中心，類別顏色用在檐壁、三角楣、彩帶 ──────────
const tholos = (hex) => {
  const parts = [];
  [[30, 0], [27.5, 2.5], [25, 5]].forEach(([r, y], i) => parts.push(tint(new THREE.CylinderGeometry(r, r, 2.5, 28).translate(0, y + 1.25, 0), i % 2 ? C.marble : C.shade)));
  parts.push(tint(new THREE.CylinderGeometry(14, 14, 26, 20).translate(0, 7.5 + 13, 0), C.shade, { ao: 0.15, aoH: 30 }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    parts.push(...column(Math.cos(a) * 21, Math.sin(a) * 21, 7.5, 24, 2.2, { flutes: 8 }));
  }
  parts.push(tint(new THREE.CylinderGeometry(24, 24, 3.4, 28).translate(0, 35.5, 0), C.marble));
  parts.push(tint(new THREE.CylinderGeometry(24.2, 24.2, 3, 28).translate(0, 38.6, 0), hex));
  parts.push(paintFaces(new THREE.ConeGeometry(27, 12, 28, 3).translate(0, 46, 0), (p, n, c, i) => c.set(i % 2 ? C.tile : C.tileDark)));
  parts.push(tint(new THREE.ConeGeometry(1.8, 5, 6).translate(0, 54.5, 0), C.gold));
  return { h: 57, parts };
};
const stoa = (hex) => {
  const parts = [tint(boxAt(80, 3, 28), C.shade), tint(boxAt(76, 26, 3, 0, 3, -10), C.shade, { ao: 0.15, aoH: 20 })];
  for (let i = 0; i < 9; i++) parts.push(...column(-36 + i * 9, 9, 3, 22, 2.1, { flutes: 8 }));
  parts.push(tint(boxAt(80, 3.6, 24, 0, 27, -0.5), C.marble), frieze(80.4, 3, 24.4, 30.6, hex));
  parts.push(tint(boxAt(84, 1.8, 30).rotateX(-0.16).translate(0, 36.5, -0.6), C.tile));
  return { h: 42, parts };
};
const theater = (hex) => {
  const prof = [new THREE.Vector2(14, 0)];
  for (let k = 0; k < 8; k++) {
    const r = 14 + k * 4, y = 1.6 + k * 2.2;
    prof.push(new THREE.Vector2(r, y), new THREE.Vector2(r + 4, y));
  }
  prof.push(new THREE.Vector2(48, 1.6 + 7 * 2.2), new THREE.Vector2(48, 0));
  const cavea = paintFaces(new THREE.LatheGeometry(prof, 32, Math.PI / 2, Math.PI).translate(0, 0, -4), (p, n, c, i) => {
    c.set(n.y > 0.5 ? C.marble : C.stone).multiplyScalar(0.94 + 0.08 * noise2(i * 0.2, 1));
  });
  const parts = [cavea, tint(new THREE.CircleGeometry(14, 28).rotateX(-Math.PI / 2).translate(0, 0.5, -4), '#D8CDB4')];
  parts.push(tint(boxAt(46, 11, 6, 0, 0, 16), C.shade), tint(boxAt(46.4, 2.4, 6.4, 0, 11, 16), hex), tint(boxAt(48, 1.5, 7, 0, 13.4, 16), C.marble));
  for (const s of [-1, 1]) parts.push(...column(s * 27, 16, 0, 26, 2, { flutes: 8 }), tint(new THREE.IcosahedronGeometry(2.6, 1).translate(s * 27, 32.6, 16), C.gold));
  return { h: 36, parts };
};
const archimedes = (hex) => {
  const parts = [tint(boxAt(28, 3, 28), C.shade), tint(boxAt(23, 3, 23, 0, 3, 0), C.marble), tint(boxAt(16, 22, 16, 0, 6, 0), C.marble, { ao: 0.1, aoH: 14 })];
  parts.push(tint(boxAt(16.8, 3, 16.8, 0, 22, 0), hex), tint(boxAt(19, 2, 19, 0, 28, 0), C.marble));
  // 「球內切於圓柱」：阿基米德最得意的發現（球的體積是外切圓柱的三分之二）
  for (let k = 0; k < 10; k++) {   // 鏤空的青銅柱籠，看得到裡面的金球
    const a = (k / 10) * Math.PI * 2;
    parts.push(tint(new THREE.CylinderGeometry(0.45, 0.45, 18.8, 4).translate(Math.cos(a) * 9.6, 39.4, Math.sin(a) * 9.6), C.bronze));
  }
  parts.push(tint(new THREE.TorusGeometry(9.4, 0.7, 6, 24).rotateX(Math.PI / 2).translate(0, 30, 0), C.bronze), tint(new THREE.TorusGeometry(9.4, 0.7, 6, 24).rotateX(Math.PI / 2).translate(0, 48.8, 0), C.bronze));
  parts.push(tint(new THREE.IcosahedronGeometry(9, 2).translate(0, 39.4, 0), C.gold));
  return { h: 52, parts, double: true };
};
const prostyle = (hex) => {
  const parts = [tint(boxAt(38, 2.5, 54), C.shade), tint(boxAt(34, 2.5, 50, 0, 2.5, 0), C.marble)];
  parts.push(tint(boxAt(26, 22, 32, 0, 5, -7), C.shade, { ao: 0.15, aoH: 20 }), tint(boxAt(8, 14, 0.6, 0, 5, 9.2), C.bronze));
  [-12, -4, 4, 12].forEach((x) => parts.push(...column(x, 18, 5, 22, 1.9, { flutes: 8 })));
  parts.push(tint(boxAt(36, 3, 50, 0, 28.4, 0), C.marble), frieze(36.4, 2.8, 50.4, 31.4, hex), tint(boxAt(38, 1.4, 52, 0, 34.2, 0), C.marble));
  parts.push(...pediment(38, 9, 52, 35.6, hex));
  return { h: 49, parts };
};
const propylaea = (hex) => {
  const parts = [];
  for (let k = 0; k < 4; k++) parts.push(tint(boxAt(72 - k * 3, 2.2, 34 - k * 3, 0, k * 2.2, 0), k % 2 ? C.marble : C.shade));
  const Y = 8.8;
  [-25, -15, -5, 5, 15, 25].forEach((x) => parts.push(...column(x, 12, Y, 26, 2.3, { flutes: 8 })));
  [-25, 25].forEach((x) => parts.push(...column(x, -10, Y, 26, 2.3, { flutes: 8 })));
  parts.push(tint(boxAt(30, 26, 2.6, -16, Y, -10), C.shade), tint(boxAt(30, 26, 2.6, 16, Y, -10), C.shade));
  parts.push(tint(boxAt(60, 3.4, 30, 0, Y + 28, 1), C.marble), frieze(60.4, 3, 30.4, Y + 31.4, hex), tint(boxAt(62, 1.4, 32, 0, Y + 34.4, 1), C.marble));
  parts.push(...pediment(62, 10, 32, Y + 35.8, hex));
  return { h: 56, parts };
};
const philosopher = (hex) => {
  const parts = [tint(boxAt(22, 3, 22), C.shade), tint(boxAt(15, 18, 15, 0, 3, 0), C.marble, { ao: 0.1, aoH: 10 }), tint(boxAt(15.6, 2.6, 15.6, 0, 18.4, 0), hex)];
  const robe = tint(jitter(new THREE.CylinderGeometry(3.6, 6.2, 19, 9).translate(0, 30.5, 0), 0.35, 3), C.marble);
  const torso = tint(new THREE.CylinderGeometry(3, 3.6, 7.5, 9).translate(0, 43.7, 0), C.marble);
  const head = tint(jitter(new THREE.IcosahedronGeometry(2.7, 1), 0.2, 4).translate(0, 50.3, 0.3), '#EFE7D6');
  const beard = tint(new THREE.ConeGeometry(1.9, 3.2, 6).rotateX(Math.PI).translate(0, 47.8, 1.6), '#E4DAC6');
  const sash = tint(boxAt(1.6, 18, 7.6, 0, 26, 0).rotateZ(0.42).translate(3.6, 2, 0), hex);
  const arm = tint(new THREE.CylinderGeometry(0.9, 1.2, 10, 6).translate(0, 5, 0).rotateX(-1.0).rotateZ(-0.3).translate(3.6, 45, 0.6), C.marble);
  const scroll = tint(new THREE.CylinderGeometry(1.1, 1.1, 6, 8).rotateZ(Math.PI / 2).translate(-4.4, 38.5, 2.6), '#E8D8B0');
  parts.push(robe, torso, head, beard, sash, arm, scroll);
  return { h: 54, parts };
};
const KINDS = [tholos, stoa, theater, archimedes, prostyle, propylaea, philosopher];

// ── 子節點：圓形底座＋一段段鼓石（完成的人越多疊得越高），最上層是柱頭；表現良好時柱頂放一顆金球 ──────────
function siteKit() {
  const levels = [], tops = [];
  const BASE = 4, DH = 5.2;
  for (let i = 0; i < 5; i++) {
    levels.push(tint(fluted(4.6 - i * 0.1, 4.5 - i * 0.1, DH, 10, { y: BASE + i * DH }), i % 2 ? C.marble : '#E9E2D2', { vary: 0.02, seed: i }));
    tops.push(BASE + (i + 1) * DH);
  }
  const capY = BASE + 5 * DH;
  levels.push(merge([tint(new THREE.CylinderGeometry(5.8, 4.1, 2.2, 10).translate(0, capY + 1.1, 0), C.marble), tint(boxAt(11.6, 1.8, 11.6, 0, capY + 2.2, 0), C.shade)]));
  tops.push(capY + 4);
  const plinth = merge([tint(new THREE.CylinderGeometry(15, 16, 2, 20).translate(0, 1, 0), C.shade), tint(new THREE.CylinderGeometry(12, 12.6, 2, 20).translate(0, 3, 0), C.marble)]);
  const r = rng(9);
  const rubble = merge([0, 1, 2].map((k) => {
    const g = fluted(4.4, 4.4, 5 + r() * 2, 10).translate(0, -2.6, 0).rotateZ(Math.PI / 2).rotateY(r() * 3);
    return tint(g.translate((r() - 0.5) * 12, 4.3, (r() - 0.5) * 12), k % 2 ? C.marble : C.shade);
  }));
  const capMat = new THREE.MeshStandardMaterial({ color: C.gold, emissive: '#D29A1E', emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.3, flatShading: true });
  return { plinth, levels, tops, cap: new THREE.IcosahedronGeometry(4.2, 1).translate(0, 4.2, 0), capH: 8.4, capMat, capGlow: 0.9, rubble, pickR: 22, w: 32 };
}

export function buildGreekMonuments(scene, ctx, world, pickables, glowTex, colorOf) {
  const { lay } = ctx;
  const center = lay.nodes.find((n) => n.type === 'center');
  const temple = acropolis(scene, pickables, center);
  const sites = buildSites(scene, ctx, world, pickables, glowTex, siteKit(), colorOf);
  const { buildings } = sites;
  buildings.set(center.raw.id, { node: center, h: temple.height, w: temple.width, color: CENTER_COLOR });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, side: THREE.DoubleSide });
  lay.nodes.filter((n) => n.type === 'category').forEach((n, i) => {
    const hex = colorOf(n);
    const kind = KINDS[i % KINDS.length](hex);
    const mesh = new THREE.Mesh(merge(kind.parts), mat);
    const y = world.heightAt(n.x, n.y);
    mesh.position.set(n.x, y, n.y);
    mesh.rotation.y = Math.atan2(n.x, n.y) + Math.PI;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    pickProxy(scene, pickables, n, y, 44, kind.h);
    buildings.set(n.raw.id, { node: n, h: kind.h, w: 76, color: hex });
  });
  return { buildings, sites, occluders: [temple.occluder], update: temple.update };
}

export { V };
