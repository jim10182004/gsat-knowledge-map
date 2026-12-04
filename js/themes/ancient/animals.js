// 古文明場景（埃及、希臘）的 GLB 動物：載入、統一大小與腳底位置、統一材質，AnimationMixer 在待機／走路／奔跑之間平滑切換。
// 素材來源與授權見 assets/ancient/CREDITS.md 與 assets/credits.html。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries, deinterleaveGeometry } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lerp } from '../savanna/util.js';

const BASE = 'assets/ancient/animals/';

// 物種設定
//   height：整體高度（約 13 單位＝1 公尺）；clips：各步態可用的動畫名稱（隨機挑一個）
//   look：rough 最低粗糙度、tint 整體色調、recolor 依材質名稱換色
export const KINDS = {
  // 駱駝：Sketchfab「Camel」（E.A.Cornell，CC BY 4.0），自製、披彩色條紋毯。原檔 25,914 面、9.4 MB →
  // 拿掉半透明毛髮片、身體減面、貼圖 512 px → 6,695 面、0.43 MB。只有待機兩種與走路（沒有跑步）。
  camel: {
    file: 'camel.glb', height: 27,
    clips: { idle: ['Armature|Idle_01', 'Armature|Idle_02'], walk: ['Armature|WalkCycle'] },
    look: { rough: 0.9, tint: '#F6E6D0', bright: 1.2 }   // 原貼圖偏暗，提亮一點才和沙漠的光線一致
  },
  // 驢子：Quaternius「Donkey」（CC0 1.0，Poly Pizza）。原檔 26 段動畫（每段重複兩份）→ 只留 6 段，1.09 MB → 0.28 MB。
  donkey: {
    file: 'donkey.glb', height: 17, mergeColors: true,
    clips: { idle: ['Idle', 'Idle_2', 'Idle_Headlow', 'Eating', 'Eating'], walk: ['Walk'], run: ['Gallop'] },
    look: { rough: 0.85 }
  }
};

// 純色材質的低多邊形模型（Quaternius）：把同一副骨架的多個網格合併成一個、材質顏色寫進頂點色，
// 每隻動物從 8 次繪製變成 1 次（陰影也是）
function mergeByColor(scene) {
  const groups = new Map();
  scene.traverse((o) => { if (o.isSkinnedMesh && !o.material.map) (groups.get(o.skeleton) || groups.set(o.skeleton, []).get(o.skeleton)).push(o); });
  groups.forEach((list) => {
    if (list.length < 2) return;
    const geos = list.map((o) => {
      const g = o.geometry.clone();
      deinterleaveGeometry(g);   // 骨架權重是交錯排列的資料，合併前要先拆開
      ['uv', 'uv1', 'tangent'].forEach((k) => g.deleteAttribute(k));
      if (g.attributes.color) g.deleteAttribute('color');
      const c = o.material.color;
      const n = g.attributes.position.count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return g;
    });
    const merged = mergeGeometries(geos, false);
    if (!merged) { console.warn('動物網格合併失敗，維持原本的多個網格'); return; }
    const first = list[0];
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: !!first.material.flatShading, roughness: first.material.roughness ?? 1 });
    mat.name = 'merged';
    const mesh = new THREE.SkinnedMesh(merged, mat);
    mesh.name = first.name + '_merged';
    first.parent.add(mesh);
    mesh.position.copy(first.position); mesh.quaternion.copy(first.quaternion); mesh.scale.copy(first.scale);
    mesh.bind(first.skeleton, first.bindMatrix);
    list.forEach((o) => o.parent.remove(o));
  });
}

const pickClips = (clips, names) => names.map((n) => THREE.AnimationClip.findByName(clips, n)).filter(Boolean);
function harmonize(src, look, grade) {
  const m = src.isMeshStandardMaterial ? src.clone() : new THREE.MeshStandardMaterial({
    name: src.name, color: src.color ? src.color.clone() : new THREE.Color('#FFFFFF'), map: src.map || null });
  m.metalness = 0;
  m.roughness = Math.max(m.roughness ?? 1, look.rough ?? 0.8);
  m.envMap = null;
  if (look.recolor && look.recolor[src.name]) m.color.set(look.recolor[src.name]);
  m.color.multiply(grade);
  if (look.tint) m.color.multiply(new THREE.Color(look.tint));
  if (look.bright) m.color.multiplyScalar(look.bright);
  if (m.map) { m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 4; }
  return m;
}

const loader = new GLTFLoader();
const cache = new Map();
// 載入一種動物（同一種只載一次）；失敗時回傳 null，呼叫端保留原本的備案
export function loadKind(key, { grade = '#FFF4E2' } = {}) {
  if (cache.has(key)) return cache.get(key);
  const def = KINDS[key];
  const p = new Promise((resolve) => {
    loader.load(BASE + def.file, (gltf) => {
      if (def.mergeColors) mergeByColor(gltf.scene);
      gltf.scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(gltf.scene, true);
      const h = box.max.y - box.min.y || 1;
      const scale = def.height / h;
      const recenter = new THREE.Vector3(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
      const clipSets = {};
      Object.entries(def.clips).forEach(([k, names]) => { clipSets[k] = pickClips(gltf.animations, names); });
      const mats = new Map();
      const g = new THREE.Color(grade);
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (!mats.has(m.uuid)) mats.set(m.uuid, harmonize(m, def.look || {}, g)); });
      });
      resolve({ key, def, gltf, scale, recenter, clipSets, mats });
    }, undefined, (err) => { console.warn(`動物模型載入失敗：${def.file}`, err); resolve(null); });
  });
  cache.set(key, p);
  return p;
}

// 產生一隻動物：holder 是移動與轉向用的外層，play(gait) 平滑切換動畫
export function spawn(scene, kind, rnd, { scale = 1 } = {}) {
  const root = cloneSkinned(kind.gltf.scene);
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    o.frustumCulled = false;   // 骨架動畫會讓包圍盒失準
    o.material = Array.isArray(o.material) ? o.material.map((m) => kind.mats.get(m.uuid) || m) : (kind.mats.get(o.material.uuid) || o.material);
  });
  const s = kind.scale * scale;
  root.scale.setScalar(s);
  root.position.copy(kind.recenter).multiplyScalar(s);
  const holder = new THREE.Group();
  holder.add(root);
  scene.add(holder);
  const mixer = new THREE.AnimationMixer(root);
  const actions = {};
  Object.entries(kind.clipSets).forEach(([k, list]) => { actions[k] = list.map((c) => mixer.clipAction(c)); });
  const a = { holder, mixer, actions, current: null, gait: null };
  a.play = (gait, fade = 0.45, timeScale = 1) => {
    const list = actions[gait] && actions[gait].length ? actions[gait] : actions.idle;
    const next = list[Math.floor(rnd() * list.length)];
    next.timeScale = timeScale;
    if (next === a.current) { a.gait = gait; return; }
    next.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (a.current) a.current.fadeOut(fade);
    a.current = next;
    a.gait = gait;
  };
  a.play('idle', 0);
  mixer.update(rnd() * 4);   // 錯開動畫相位
  return a;
}

// 在家附近漫步吃草的動物（驢子、羊…）：走一小段、停下來吃草或發呆，離家太遠就往回走
export function wanderers(scene, world, kind, homes, { seed = 5, radius = 60, speed = 9, scale = [0.9, 1.1] } = {}) {
  const rnd = rng(seed);
  const list = homes.map(([hx, hz]) => {
    const a = spawn(scene, kind, rnd, { scale: lerp(scale[0], scale[1], rnd()) });
    const st = { a, hx, hz, x: hx, z: hz, dir: rnd() * 6.3, walk: 0, wait: rnd() * 5 };
    a.holder.position.set(hx, world.heightAt(hx, hz), hz);
    a.holder.rotation.y = st.dir;
    return st;
  });
  return (dt) => {
    list.forEach((s) => {
      s.wait -= dt;
      if (s.wait <= 0) {
        const away = Math.hypot(s.x - s.hx, s.z - s.hz) > radius;
        s.dir = away ? Math.atan2(s.hx - s.x, s.hz - s.z) : s.dir + (rnd() - 0.5) * 1.8;
        s.walk = 2.5 + rnd() * 3.5;
        s.wait = s.walk + 4 + rnd() * 8;
        s.a.play('walk');
      }
      if (s.walk > 0) {
        s.walk -= dt;
        const nx = s.x + Math.sin(s.dir) * speed * dt, nz = s.z + Math.cos(s.dir) * speed * dt;
        if (world.isFree(nx, nz, { node: 80, path: 18, water: 20 })) { s.x = nx; s.z = nz; } else { s.dir += Math.PI * 0.6; }
        if (s.walk <= 0) s.a.play('idle');
      }
      const h = s.a.holder;
      let diff = s.dir - h.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      h.rotation.y += diff * Math.min(1, dt * 3);
      h.position.set(s.x, world.heightAt(s.x, s.z), s.z);
      s.a.mixer.update(dt);
    });
  };
}
