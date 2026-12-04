// Savanna World 共用工具：可重現的亂數、雜訊、世界的地形高度與距離查詢、幾何小工具。
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// ── 可重現的亂數（同一個種子每次長得一樣）──────────────
export function rng(seed = 1) {
  let s = (seed * 9301 + 49297) % 233280 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// ── 2D 梯度雜訊＋分形（地形起伏、顏色斑塊）─────────────
const PERM = (() => {
  const r = rng(7);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  return p.concat(p);
})();
const grad = (h, x, y) => {
  const g = h & 7;
  const u = g < 4 ? x : y;
  const v = g < 4 ? y : x;
  return ((g & 1) ? -u : u) + ((g & 2) ? -2 * v : 2 * v);
};
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export function noise2(x, y) {
  const X = Math.floor(x) & 255;
  const Y = Math.floor(y) & 255;
  x -= Math.floor(x);
  y -= Math.floor(y);
  const u = fade(x);
  const v = fade(y);
  const a = PERM[X] + Y;
  const b = PERM[X + 1] + Y;
  const l1 = grad(PERM[a], x, y) + u * (grad(PERM[b], x - 1, y) - grad(PERM[a], x, y));
  const l2 = grad(PERM[a + 1], x, y - 1) + u * (grad(PERM[b + 1], x - 1, y - 1) - grad(PERM[a + 1], x, y - 1));
  return (l1 + v * (l2 - l1)) * 0.5;   // 約 -1～1
}
export function fbm(x, y, oct = 4) {
  let sum = 0;
  let amp = 1;
  let f = 1;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * noise2(x * f, y * f);
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const lerp = (a, b, t) => a + (b - a) * t;

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

// ── 世界：地形高度與各種距離（所有模組共用同一份）──────────
// 規劃：r < 600 是知識區（節點都在這裡，地面平坦開闊）；600～1500 是草原（河流、金合歡）；1500 以外是丘陵與森林。
// 知識分區的生態特色（依類別順序輪流使用）
//   ground 地面色、grass 草色、dirt 裸土色、tall 高草叢密度、bush 灌木、dry 乾枯灌木、rock 岩石、flower 野花（1＝一般）
export const ZONES = [
  { name: '青草原', ground: '#7FA846', grass: '#98BC4E', dirt: '#8E6E44', tall: 0.9, bush: 1.2, dry: 0.3, rock: 0.6, flower: 1.8 },
  { name: '金色草原', ground: '#DDB458', grass: '#ECC864', dirt: '#B98A52', tall: 1.8, bush: 0.6, dry: 0.8, rock: 0.7, flower: 0.6 },
  { name: '紅土丘', ground: '#C47A4A', grass: '#D29E5A', dirt: '#A54B30', tall: 0.5, bush: 0.7, dry: 1.4, rock: 1.8, flower: 0.4 },
  { name: '淺沙地', ground: '#DDBE84', grass: '#E0C47A', dirt: '#C79A62', tall: 0.4, bush: 0.5, dry: 1.2, rock: 1.3, flower: 0.5 },
  { name: '濕潤林緣', ground: '#6A9246', grass: '#7FA94C', dirt: '#5E4A32', tall: 1.1, bush: 1.9, dry: 0.2, rock: 0.5, flower: 1.2 },
  { name: '乾草原', ground: '#C99A5C', grass: '#D4AE68', dirt: '#946642', tall: 1.3, bush: 0.6, dry: 1.6, rock: 0.9, flower: 0.5 }
];

export function createWorld(lay, nodeById) {
  const nodes = lay.nodes.map((n) => ({ x: n.x, z: n.y, type: n.type }));
  const edges = lay.edges.map(([a, b]) => {
    const na = nodeById.get(a);
    const nb = nodeById.get(b);
    return { ax: na.x, az: na.y, bx: nb.x, bz: nb.y, main: na.type === 'center' };
  });

  // 河流：在知識區後方（-z 側）蜿蜒穿過，離最近的節點至少 250
  const riverCurve = new THREE.CatmullRomCurve3([
    [-2600, -380], [-1900, -620], [-1250, -980], [-650, -860], [-120, -1010],
    [480, -900], [1050, -1080], [1650, -820], [2200, -940], [2700, -720]
  ].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.5);
  const riverPts = riverCurve.getSpacedPoints(180);
  const riverWidth = (t) => 112 + 30 * Math.sin(t * 9.0) + 16 * Math.sin(t * 23.0);

  function riverInfo(x, z) {
    let best = Infinity;
    let bestT = 0;
    for (let i = 0; i < riverPts.length - 1; i++) {
      const a = riverPts[i];
      const b = riverPts[i + 1];
      const d = segDist(x, z, a.x, a.z, b.x, b.z);
      if (d < best) {
        best = d;
        bestT = i / (riverPts.length - 1);
      }
    }
    return { d: best, w: riverWidth(bestT) };
  }
  const nodeDist = (x, z) => nodes.reduce((m, n) => Math.min(m, Math.hypot(x - n.x, z - n.z)), Infinity);
  const pathDist = (x, z) => edges.reduce((m, e) => Math.min(m, segDist(x, z, e.ax, e.az, e.bx, e.bz)), Infinity);

  // 地形高度：知識區平坦、草原緩丘、遠方隆起成山；沿著小徑與節點壓平，河道往下挖
  function heightAt(x, z, cache) {
    const r = Math.hypot(x, z);
    const rolling = fbm(x / 520, z / 520, 4) * 26 + fbm(x / 240 - 4, z / 240 + 7, 3) * 12 + fbm(x / 160 + 9, z / 160, 2) * 5;
    const hills = smooth(1350, 2700, r) * (150 + fbm(x / 700 + 3, z / 700 - 2, 4) * 210);
    const keep = Math.min(smooth(70, 230, nodeDist(x, z)), smooth(20, 110, pathDist(x, z)));
    const inner = lerp(0.32, 1, smooth(450, 900, r));   // 越靠中央越平（但仍有和緩起伏）
    let h = (rolling * inner) * keep + hills;
    const ri = cache && cache.river ? cache.river : riverInfo(x, z);
    const bank = ri.w / 2;
    if (ri.d < bank + 90) {
      const carve = 1 - smooth(bank - 8, bank + 90, ri.d);
      h = lerp(h, -14, carve);
    }
    return h;
  }

  // 可以放植物／石頭嗎（避開節點、小徑、河道）
  function isFree(x, z, { node = 90, path = 22, river = 18 } = {}) {
    if (nodeDist(x, z) < node) return false;
    if (pathDist(x, z) < path) return false;
    const ri = riverInfo(x, z);
    return ri.d > ri.w / 2 + river;
  }

  // ── 知識分區：每個核心類別所在的方向是一塊生態區，地面、草色、植被密度都不一樣 ──
  // 依類別順序輪流套用 ZONES；兩區之間平滑過渡，中央（知識之樹附近）與遠方山丘不受影響。
  const zoneAngles = nodes.filter((n) => n.type === 'category').map((n) => Math.atan2(n.z, n.x));
  const zoneW = new Float32Array(Math.max(1, zoneAngles.length));
  function zoneWeights(x, z) {
    const r = Math.hypot(x, z);
    const radial = smooth(140, 380, r) * (1 - smooth(1500, 2000, r));
    const a = Math.atan2(z, x);
    let sum = 0;
    for (let i = 0; i < zoneAngles.length; i++) {
      let d = a - zoneAngles[i];
      d = Math.atan2(Math.sin(d), Math.cos(d));
      // 邊界稍微抖動，分區看起來不是一刀切的扇形
      const wob = fbm(x / 300 + i * 3.1, z / 300 - i * 1.7, 2) * 0.35;
      zoneW[i] = Math.exp(-Math.pow((d + wob) / 0.5, 2));
      sum += zoneW[i];
    }
    for (let i = 0; i < zoneAngles.length; i++) zoneW[i] = sum ? (zoneW[i] / sum) * radial : 0;
    return zoneW;
  }
  const _zc = new THREE.Color();
  // 混合各分區的某個顏色（strength 0～1：分區特色的強度）
  function zoneColor(x, z, key, out) {
    const w = zoneWeights(x, z);
    let total = 0;
    out.setRGB(0, 0, 0);
    for (let i = 0; i < zoneAngles.length; i++) {
      if (w[i] < 0.001) continue;
      _zc.set(ZONES[i % ZONES.length][key]);
      out.r += _zc.r * w[i]; out.g += _zc.g * w[i]; out.b += _zc.b * w[i];
      total += w[i];
    }
    return total;   // 呼叫端用 total 當混合比例（中央、遠方是 0）
  }
  // 混合各分區的某個數值（沒有分區特色的地方回傳 base）
  function zoneValue(x, z, key, base = 1) {
    const w = zoneWeights(x, z);
    let v = 0;
    let total = 0;
    for (let i = 0; i < zoneAngles.length; i++) { v += ZONES[i % ZONES.length][key] * w[i]; total += w[i]; }
    return v + base * (1 - total);
  }

  return { nodes, edges, riverCurve, riverPts, riverWidth, riverInfo, nodeDist, pathDist, heightAt, isFree, zoneColor, zoneValue, zoneCount: zoneAngles.length };
}

// ── 幾何小工具 ────────────────────────────────────────
// 統一格式（只留 position／normal／color、非索引），才能合併成一個網格
export function prep(geo) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  Object.keys(g.attributes).forEach((k) => { if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); });
  g.computeVertexNormals();
  return g;
}

// 頂點依位置抖動（同一個位置抖的量相同，不會裂開），讓幾何看起來有機、手作
export function jitter(geo, amount, seed = 1) {
  const g = mergeVertices(prep(geo).deleteAttribute('normal'));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = seed * 13.7;
    p.setXYZ(i,
      x + noise2(x * 0.9 + k, y * 0.9 + z * 0.3) * amount,
      y + noise2(y * 0.9 - k, z * 0.9 + x * 0.3) * amount,
      z + noise2(z * 0.9 + k * 2, x * 0.9 - y * 0.3) * amount);
  }
  g.computeVertexNormals();
  return g;
}

// 依頂點位置／法線上色
export function paint(geo, fn) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  const v = new THREE.Vector3();
  const nv = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    nv.fromBufferAttribute(n, i);
    fn(v, nv, c, i);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

export const merge = (list) => mergeGeometries(list.map(prep), false);

// 沿曲線、半徑漸細的管子（樹根、樹枝、樹幹）
export function taperedTube(points, r0, r1, { segments = 12, radial = 7, seed = 1, wobble = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(segments, false);
  const pos = [];
  const idx = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const P = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = lerp(r0, r1, Math.pow(t, 0.8)) * (1 + wobble * noise2(t * 5 + seed, seed));
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      pos.push(P.x + r * (Math.cos(a) * N.x + Math.sin(a) * B.x),
        P.y + r * (Math.cos(a) * N.y + Math.sin(a) * B.y),
        P.z + r * (Math.cos(a) * N.z + Math.sin(a) * B.z));
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      const c = (i + 1) * radial + j;
      const d = (i + 1) * radial + ((j + 1) % radial);
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// 一團「低多邊形樹冠／雲」：幾顆抖動過的二十面體擠在一起
export function blob(r, seed, { count = 4, detail = 1, squash = 0.7, spread = 0.55, rough = 0.18 } = {}) {
  const rnd = rng(seed);
  const parts = [];
  for (let i = 0; i < count; i++) {
    const rr = r * (0.55 + rnd() * 0.45);
    const g = new THREE.IcosahedronGeometry(rr, detail);
    const a = rnd() * Math.PI * 2;
    const d = i === 0 ? 0 : r * spread * (0.6 + rnd() * 0.4);
    g.translate(Math.cos(a) * d, (rnd() - 0.3) * r * 0.25, Math.sin(a) * d);
    parts.push(g);
  }
  const g = jitter(merge(parts), r * rough, seed);
  g.scale(1, squash, 1);
  return prep(g);
}

// 共用的時間 uniform（風、水、螢火蟲都看它）
export const TIME = { value: 0 };

// 風吹：在材質的頂點著色器加上擺動。height 以下不動，越高擺越多。
export function addWind(material, { amp = 0.15, height = 0, scale = 1, speed = 1.6 } = {}) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = TIME;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 ip = vec3(0.0);
        #ifdef USE_INSTANCING
          ip = instanceMatrix[3].xyz;
        #endif
        float hh = max(position.y - ${height.toFixed(2)}, 0.0) * ${scale.toFixed(4)};
        float ww = sin(uTime * ${speed.toFixed(2)} + ip.x * 0.013 + ip.z * 0.011) + 0.45 * sin(uTime * ${(speed * 1.9).toFixed(2)} + ip.x * 0.031 - ip.z * 0.02);
        transformed.x += ww * hh * ${amp.toFixed(4)};
        transformed.z += ww * hh * ${(amp * 0.55).toFixed(4)};`);
  };
  material.customProgramCacheKey = () => `wind-${amp}-${height}-${scale}-${speed}`;
  return material;
}

export function canvasTexture(draw, w = 128, h = 128) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
