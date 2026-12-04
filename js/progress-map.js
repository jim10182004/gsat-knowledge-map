// 3D 學習進度地圖（核心）：知識圖譜的每個節點是一個地標，學生是排在最近作答節點前的小人。
// 外觀由場景主題決定（js/themes/：Neon City、之後的 Savanna／Forest），核心負責資料、點擊、聚焦、標籤與右側面板。
// 老師版（teacher.html，需要密碼）看得到學號、姓名與答錯細節；
// 學生版（map.html，window.KG_MAP_MODE = 'student'）是匿名的，只標出「你」，個人資料要帶本人金鑰才拿得到。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STATES, RULES, classify, doneCount, nodeStates, personalStat, personalStatFromDetail, groupStatTeacher, groupStatPublic, rulesText } from './learning-state.js';
import { resolveTheme, rememberTheme, menuThemes } from './themes/registry.js';
import { createLabelLayout } from './label-layout.js';
import { createExploreView } from './explore-view.js';

const params = new URLSearchParams(location.search);
// 舊連結可能指向已改名／刪除的圖譜（例如 soc-geography），找不到就退回 case-iris，避免整頁壞掉
const REQUESTED_GRAPH = params.get('graph') || 'case-iris';
const hasGraph = (id) => (window.KG_GRAPHS || []).some((g) => g.id === id);
// 線上版沒有 case-iris 時，退回第一張可用的圖譜
const GRAPH_ID = hasGraph(REQUESTED_GRAPH) ? REQUESTED_GRAPH
  : hasGraph('case-iris') ? 'case-iris' : ((window.KG_GRAPHS || [])[0] || {}).id;
const POLL_MS = 4000;
const KEY_STORE = 'kg-teacher-key';
const STUDENT_MODE = window.KG_MAP_MODE === 'student';

// 學生版：用知識圖譜登入時存的身分（js/quiz.js）
let me = null;
if (STUDENT_MODE) {
  try { me = JSON.parse(localStorage.getItem('kg-student')); } catch (e) { me = null; }
  if (me && !me.student_no) me = null;
}

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const graph = (window.KG_GRAPHS || []).find((g) => g.id === GRAPH_ID);
const lay = window.KGLayout.layout(graph);
const nodeById = new Map(lay.nodes.map((n) => [n.raw.id, n]));
const labelOf = (id) => (nodeById.get(id) ? nodeById.get(id).raw.label : id);

// ── 狀態 ─────────────────────────────────────────────
let teacherKey = '';
try { teacherKey = sessionStorage.getItem(KEY_STORE) || ''; } catch (e) { /* 可忽略 */ }
let currentDept = STUDENT_MODE ? (me ? me.dept : '全站') : params.get('dept') || '';
let data = null;              // 伺服器回傳的系級進度
let lastEventId = null;       // 已經顯示過泡泡的最後一筆作答
let tab = 'overview';
let selectedNode = null;
let selectedStudent = null;
let studentSort = 'no';

// 學生版：用標頭證明「我」是誰（金鑰是登入時拿到的 student_no，不放在網址上）
const playerHeaders = () => (me ? { 'X-Player-Id': String(me.id), 'X-Player-Key': me.student_no } : {});

async function api(path) {
  const headers = STUDENT_MODE ? playerHeaders() : teacherKey ? { 'X-Teacher-Key': teacherKey } : {};
  const res = await fetch(path, { headers });
  if (res.status === 401) {
    const err = new Error('需要老師密碼');
    err.status = 401;
    throw err;
  }
  if (!res.ok) throw new Error(`伺服器錯誤（${res.status}）`);
  return res.json();
}

// ── 3D 場景核心（所有主題共用）──────────────────────
const THEME = resolveTheme(GRAPH_ID);
const themeMod = await THEME.load();
const stage = $('stage');
const SMALL_SCREEN = innerWidth < 900;
const DPR = Math.min(window.devicePixelRatio, SMALL_SCREEN ? 1.5 : 2);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(DPR);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const cs = themeMod.cameraSetup;
const camera = new THREE.PerspectiveCamera(cs.fov, 1, cs.near, cs.far);
const HOME_CAM = new THREE.Vector3(...cs.home);
const HOME_TARGET = new THREE.Vector3(...cs.target);
camera.position.set(...cs.start);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(HOME_TARGET);
controls.enableDamping = true;
Object.assign(controls, cs.controls);

// 圖譜座標 (x, y) → 地面座標 (x, z)
const P = (n) => new THREE.Vector3(n.x, 0, n.y);
// 亮度超過 1 的顏色會被光暈（bloom）放大；學生小人的光圈用得到
const neon = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
const flat = (m, y) => { m.rotation.x = -Math.PI / 2; m.position.y = y; return m; };

const pickables = [];
// 開發模式（?dev=1）才把鏡頭等物件掛到 window，方便截圖檢查不同角度
if (new URLSearchParams(location.search).get('dev') === '1') {
  window.__kg = {
    camera, controls, scene, renderer,
    // 截圖用：停掉開場飛入並直接擺好鏡頭
    view(pos, target) { camAnim = null; camera.position.set(...pos); controls.target.set(...target); controls.update(); },
    home() { camAnim = null; camera.position.copy(HOME_CAM); controls.target.copy(HOME_TARGET); controls.update(); }
  };
}
const theme = themeMod.build({ renderer, scene, camera, controls, lay, nodeById, P, pickables, DPR, SMALL_SCREEN });
const buildings = theme.buildings;   // 節點 id → 主題的地標（至少有 node、h、w、color）
if (window.__kg) window.__kg.theme = theme;
// 主題可以有自己的介面風格（body 上的 class）與圖例文字
document.body.classList.add(`theme-${THEME.id}`);
if (theme.legend && document.querySelector('.legend-card')) {
  document.querySelector('.legend-card').innerHTML = theme.legend(STUDENT_MODE ? 'student' : 'teacher');
}

// 節點標籤（HTML），點了就選取該節點
buildings.forEach((b, nid) => {
  const n = b.node;
  const label = document.createElement('div');
  label.className = `blabel ${n.type === 'sub' ? '' : n.type === 'category' ? 'cat' : 'center'}`;
  label.style.setProperty('--accent', b.color);
  label.dataset.id = nid;
  label.addEventListener('click', () => selectNode(nid, true));
  $('labels').appendChild(label);
  b.label = label;
});

// 標籤排版：依重要性、鏡頭距離、遮擋與碰撞決定每個標籤怎麼顯示（js/label-layout.js）
const anchorTmp = new Map();
const labelLayout = createLabelLayout({
  camera,
  project: (v) => project(v),
  items: [...buildings].map(([id, b]) => ({
    id, el: b.label, type: b.node.type, b,
    anchor: () => (anchorTmp.get(id) || anchorTmp.set(id, new THREE.Vector3()).get(id)).set(b.node.x, theme.labelY(b), b.node.y)
  })),
  // 主題可以自訂遠近顯示規則；沒有就沿用舊的 labelVisible（看不到的縮成小圓點）
  lod: (it, dist, mode) => (theme.labelLod ? theme.labelLod(it.b, dist, mode)
    : !theme.labelVisible || theme.labelVisible(it.b, dist) ? 'full' : 'mini'),
  occluded: theme.labelOccluded ? (it) => theme.labelOccluded(it.anchor(), camera.position, it.b) : null
});

// ── 學生小人：所有人共用幾個 InstancedMesh（每個身體部位一個），不論多少人，繪製次數都固定 ──
const GEO = {
  leg: new THREE.BoxGeometry(2.4, 6, 2.6).translate(0, -3, 0),
  body: new THREE.BoxGeometry(6.6, 7, 3.8).translate(0, 9.5, 0),
  arm: new THREE.BoxGeometry(1.9, 6.4, 1.9).translate(0, -3.2, 0),
  head: new THREE.BoxGeometry(5, 5, 5).translate(0, 15.5, 0),
  hair: new THREE.BoxGeometry(5.3, 1.8, 5.3).translate(0, 18.4, 0)
};
// 主題可以換學生小人的配色與配件（theme.people）；沒有就是原本的方塊人
const PEOPLE = theme.people || {};
const SHIRTS = PEOPLE.shirts || ['#38BDF8', '#F472B6', '#A3E635', '#60A5FA', '#FB923C', '#34D399', '#E879F9', '#F87171'];
const SKINS = ['#F2C9A0', '#E8B98C', '#D9A77C'];
const HAIRS = ['#2B2B2B', '#4A3222', '#1F2937'];
const IDLE = new THREE.Color('#5B6478');
const ME_COLOR = '#FACC15';
const GLOW = PEOPLE.glow ?? 1;   // 衣服自發光的強度倍數（霓虹城市要亮，草原白天不需要）
const SCALE = 2.1;

// 衣服材質：顏色來自每個人的 instanceColor，自發光＝衣服顏色 × 每人的發光強度（aGlow）
function shirtMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.5 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = vColor * vGlow;');
  };
  return m;
}

// 部位清單：每人幾個、是否用每人顏色、是否會發光
const PARTS = [
  { key: 'leg', geo: GEO.leg, mat: new THREE.MeshStandardMaterial({ color: PEOPLE.pants || '#1E293B', roughness: 0.7 }), per: 2 },
  { key: 'arm', geo: GEO.arm, mat: shirtMaterial(), per: 2, color: true, glow: true },
  { key: 'body', geo: GEO.body, mat: shirtMaterial(), per: 1, color: true, glow: true },
  { key: 'head', geo: GEO.head, mat: new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.8 }), per: 1, color: true },
  { key: 'hair', geo: GEO.hair, mat: new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.8 }), per: 1, color: true },
  ...(PEOPLE.accessories || []).map((a, i) => ({
    key: `acc${i}`, geo: a.geo, mat: new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: a.roughness ?? 0.8 }), per: 1, color: true, acc: a
  }))
];

const crowd = {
  cap: 0, slots: [], free: [], meshes: [],
  grow() {
    const cap = Math.max(32, this.cap * 2);
    const old = this.meshes;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this.meshes = PARTS.map((part, pi) => {
      const geo = part.geo.clone();
      if (part.glow) geo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(new Float32Array(cap * part.per), 1));
      const mesh = new THREE.InstancedMesh(geo, part.mat, cap * part.per);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      mesh.userData = { kind: 'crowd', per: part.per };
      for (let i = 0; i < cap * part.per; i++) {
        mesh.setMatrixAt(i, zero);
        if (part.color) mesh.setColorAt(i, IDLE);
      }
      if (old.length) {   // 容量不夠時換成兩倍大的，把舊資料搬過來
        const o = old[pi];
        const mm = new THREE.Matrix4();
        const c = new THREE.Color();
        for (let i = 0; i < this.cap * part.per; i++) {
          o.getMatrixAt(i, mm);
          mesh.setMatrixAt(i, mm);
          if (part.color) { o.getColorAt(i, c); mesh.setColorAt(i, c); }
          if (part.glow) geo.attributes.aGlow.array[i] = o.geometry.attributes.aGlow.array[i];
        }
        scene.remove(o);
        const k = pickables.indexOf(o);
        if (k >= 0) pickables.splice(k, 1);
        o.geometry.dispose();
        o.dispose();
      }
      scene.add(mesh);
      pickables.push(mesh);
      return mesh;
    });
    for (let s = cap - 1; s >= this.cap; s--) this.free.push(s);
    this.cap = cap;
  },
  add(person) {
    if (!this.free.length) this.grow();
    const slot = this.free.pop();
    this.slots[slot] = person;
    return slot;
  },
  remove(slot) {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    PARTS.forEach((part, pi) => {
      for (let j = 0; j < part.per; j++) this.meshes[pi].setMatrixAt(slot * part.per + j, zero);
      this.meshes[pi].instanceMatrix.needsUpdate = true;
    });
    this.slots[slot] = null;
    this.free.push(slot);
  },
  setColor(slot, key, color, glow = 0) {
    const pi = PARTS.findIndex((p) => p.key === key);
    const part = PARTS[pi];
    const mesh = this.meshes[pi];
    for (let j = 0; j < part.per; j++) {
      mesh.setColorAt(slot * part.per + j, color);
      if (part.glow) mesh.geometry.attributes.aGlow.array[slot * part.per + j] = glow;
    }
    mesh.instanceColor.needsUpdate = true;
    if (part.glow) mesh.geometry.attributes.aGlow.needsUpdate = true;
  },
  // 每格把每個人各部位的位置寫進 InstancedMesh
  sync() {
    if (!this.cap) return;
    this.slots.forEach((p, slot) => {
      if (!p) return;
      p.group.updateMatrixWorld(true);
      PARTS.forEach((part, pi) => {
        const objs = p.parts[part.key];
        for (let j = 0; j < part.per; j++) this.meshes[pi].setMatrixAt(slot * part.per + j, objs[j].matrixWorld);
      });
    });
    this.meshes.forEach((m) => { m.instanceMatrix.needsUpdate = true; m.boundingSphere = null; });
  },
  idAt(mesh, instanceId) {
    const p = this.slots[Math.floor(instanceId / mesh.userData.per)];
    return p ? p.id : null;
  }
};

class Person {
  constructor(s) {
    this.id = s.id;
    const rnd = (arr) => arr[(s.id * 7 + arr.length) % arr.length];
    this.isMe = Boolean(s.me);
    this.shirt = new THREE.Color(this.isMe ? ME_COLOR : rnd(SHIRTS));
    this.group = new THREE.Group();
    const node = (x, y) => { const o = new THREE.Object3D(); o.position.set(x, y, 0); this.group.add(o); return o; };
    this.legs = [node(-1.5, 6), node(1.5, 6)];
    this.arms = [node(-4.3, 12.6), node(4.3, 12.6)];
    this.parts = { leg: this.legs, arm: this.arms, body: [node(0, 0)], head: [node(0, 0)], hair: [node(0, 0)] };
    PARTS.forEach((p) => { if (p.acc) this.parts[p.key] = [node(0, 0)]; });
    this.slot = crowd.add(this);
    crowd.setColor(this.slot, 'head', new THREE.Color(rnd(SKINS)));
    crowd.setColor(this.slot, 'hair', new THREE.Color(HAIRS[s.id % HAIRS.length]));
    PARTS.forEach((p) => {
      if (p.acc) crowd.setColor(this.slot, p.key, new THREE.Color(this.isMe && p.acc.meColor ? p.acc.meColor : p.acc.color));
    });
    this.setActive(true);
    this.group.scale.setScalar(SCALE);
    if (this.isMe) {
      // 自己：腳下金色光圈＋一道淡淡的光柱，遠遠就找得到
      this.ring = flat(new THREE.Mesh(new THREE.RingGeometry(5.5, 7, 48), new THREE.MeshBasicMaterial({
        color: neon(ME_COLOR, 2.6), transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
      })), 0.3);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 70, 24, 1, true), new THREE.MeshBasicMaterial({
        color: neon(ME_COLOR, 1), transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide
      }));
      beam.position.y = 35;
      this.group.add(this.ring);
      if (PEOPLE.beam !== false) this.group.add(beam);
    }
    this.target = new THREE.Vector3();
    this.face = 0;
    this.phase = Math.random() * Math.PI * 2;
    this.placed = false;
    scene.add(this.group);
    if (this.isMe) {
      // 學生版：自己的頭上一直顯示「你」
      this.tag = document.createElement('div');
      this.tag.className = 'me-tag';
      this.tag.textContent = '你';
      $('labels').appendChild(this.tag);
    }
  }

  setActive(active) {
    const on = active || this.isMe;
    const color = on ? this.shirt : this.shirt.clone().lerp(IDLE, 0.8);
    const glow = (this.isMe ? 0.9 : on ? 0.45 : 0) * GLOW;
    crowd.setColor(this.slot, 'arm', color, glow);
    crowd.setColor(this.slot, 'body', color, glow);
  }

  moveTo(pos, face) {
    this.target.copy(pos);
    this.face = face;
    if (!this.placed) {
      this.group.position.copy(pos);
      this.group.rotation.y = face;
      this.placed = true;
    }
  }

  update(dt, t) {
    const g = this.group;
    const d = this.target.clone().sub(g.position);
    d.y = 0;
    const dist = d.length();
    const walking = dist > 0.8;
    if (walking) {
      const step = Math.min(dist, 140 * dt);
      g.position.add(d.normalize().multiplyScalar(step));
      g.rotation.y = Math.atan2(d.x, d.z);
    } else {
      g.rotation.y += (this.face - g.rotation.y) * Math.min(1, dt * 6);
    }
    const swing = walking ? Math.sin(t * 12 + this.phase) * 0.7 : 0;
    this.legs[0].rotation.x = swing;
    this.legs[1].rotation.x = -swing;
    this.arms[0].rotation.x = -swing;
    this.arms[1].rotation.x = swing;
    g.position.y = walking ? Math.abs(Math.sin(t * 12 + this.phase)) * 1.5 : 0;
  }

  dispose() {
    scene.remove(this.group);
    if (this.tag) this.tag.remove();
    crowd.remove(this.slot);
  }
}

const people = new Map();   // 學生 id → Person

// 排隊位置：從樓的正面往外排，每排 4 人
function queueSlot(nodeId, k) {
  const n = nodeById.get(nodeId);
  const parent = nodeById.get(n.parentId) || { x: 0, y: 0 };
  const dir = new THREE.Vector3(n.x - parent.x, 0, n.y - parent.y).normalize();
  const perp = new THREE.Vector3(-dir.z, 0, dir.x);
  const row = Math.floor(k / 4);
  const col = k % 4;
  const pos = P(n).add(dir.clone().multiplyScalar(44 + row * 20)).add(perp.multiplyScalar((col - 1.5) * 17));
  return { pos, face: Math.atan2(-dir.x, -dir.z) };
}

function syncPeople() {
  const seen = new Set();
  const byNode = {};
  data.students.forEach((s) => {
    seen.add(s.id);
    if (!people.has(s.id)) people.set(s.id, new Person(s));
    (byNode[s.location] = byNode[s.location] || []).push(s);
  });
  for (const [id, p] of people) {
    if (!seen.has(id)) {
      p.dispose();
      people.delete(id);
    }
  }
  Object.entries(byNode).forEach(([nodeId, list]) => {
    if (!nodeById.has(nodeId)) return;
    list.sort((a, b) => a.last_active.localeCompare(b.last_active));   // 先到的排前面
    list.forEach((s, k) => {
      const { pos, face } = queueSlot(nodeId, k);
      const p = people.get(s.id);
      p.moveTo(pos, face);
      p.setActive(s.active);
    });
  });
}

// 場景要呈現誰的學習狀態：學生版看自己（還沒作答就看全站），老師版看全班
let scopePref = 'me';   // 學生版可以切換場景顯示「我的」或「全站」的學習狀態
const sceneScope = () => (STUDENT_MODE && me && data && data.mine && scopePref === 'me' ? 'me' : 'class');
const sceneStates = () => nodeStates(data, sceneScope(), { teacher: !STUDENT_MODE });

function syncBuildings() {
  theme.syncProgress(data);
  theme.setNodeStates(sceneStates());
}

// ── 標籤、泡泡、滑鼠 ──────────────────────────────────
const tmp = new THREE.Vector3();
function project(v) {
  tmp.copy(v).project(camera);
  if (tmp.z > 1) return null;
  return { x: (tmp.x + 1) / 2 * innerWidth, y: (1 - tmp.y) / 2 * innerHeight };
}

function updateLabelText() {
  const total = data ? data.students.length : 0;
  const queues = {};
  if (data) data.students.forEach((s) => { queues[s.location] = (queues[s.location] || 0) + 1; });
  buildings.forEach((b, id) => {
    const n = b.node;
    let html = esc(n.raw.label);
    if (n.type === 'sub' && data && data.nodes[id]) {
      html += `<span class="stat">✓ ${doneCount(data.nodes[id])}/${total}</span>`;
      if (queues[id]) html += `<span class="queue">排隊 ${queues[id]}</span>`;
    }
    b.label.innerHTML = html;
    b.label.classList.toggle('sel', selectedNode === id);
  });
  labelLayout.measure();
}

const bubbles = [];
function addBubble(ev) {
  const b = buildings.get(ev.node);
  if (!b) return;
  const el = document.createElement('div');
  el.className = `bubble ${ev.correct ? 'ok' : 'bad'}`;
  if (STUDENT_MODE) {
    el.innerHTML = `<div class="who">${ev.me ? '你' : '有同學'}</div><span class="mark">${ev.correct ? '✓ 答對了' : '✗ 答錯了'}</span>`;
  } else {
    const q = data.nodes[ev.node] && data.nodes[ev.node].questions[ev.question];
    el.innerHTML = `<div class="who">${esc(ev.student_no)} ${esc(ev.nickname)}</div>` +
      `<span class="mark">${ev.correct ? '✓ 答對' : '✗ 答錯'}</span> ${esc(q ? q.q.slice(0, 26) : '')}${q && q.q.length > 26 ? '…' : ''}`;
  }
  $('labels').appendChild(el);
  theme.spawnBurst(ev.node, ev.correct);
  const stack = bubbles.filter((x) => x.node === ev.node).length;
  bubbles.push({ el, node: ev.node, born: performance.now(), stack });
}

function updateOverlay(now) {
  labelLayout.update({
    selected: selectedNode,
    hovered: hovered && hovered.kind === 'building' ? hovered.id : null,
    mode: explore ? explore.mode : 'overview'
  });
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const bb = bubbles[i];
    const age = now - bb.born;
    const b = buildings.get(bb.node);
    const s = project(P(b.node).setY(theme.bubbleY(b) + bb.stack * 34 + age / 120));
    if (age > 6000 || !s) {
      bb.el.remove();
      bubbles.splice(i, 1);
      continue;
    }
    bb.el.style.opacity = age > 5000 ? String((6000 - age) / 1000) : '1';
    bb.el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -100%)`;
  }
  people.forEach((p) => {
    if (!p.tag) return;
    const s = project(p.group.position.clone().setY(p.group.position.y + 50));
    p.tag.style.display = s ? '' : 'none';
    if (s) p.tag.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -100%)`;
  });
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let hovered = null;

function pick(e) {
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(pickables, false)[0];
  if (!hit) return null;
  if (hit.object.userData.kind === 'crowd') {   // 學生小人是 InstancedMesh：用 instanceId 找回是哪位學生
    const id = crowd.idAt(hit.object, hit.instanceId);
    return id === null ? null : { kind: 'student', id };
  }
  return hit.object.userData;
}

if (window.__kg) window.__kg.pick = (x, y) => pick({ clientX: x, clientY: y });   // 開發模式：測試點選

renderer.domElement.addEventListener('pointermove', (e) => {
  hovered = pick(e);
  renderer.domElement.style.cursor = hovered ? 'pointer' : '';
  const tip = $('tooltip');
  if (hovered && hovered.kind === 'student' && data) {
    const s = data.students.find((x) => x.id === hovered.id);
    if (s) {
      const who = STUDENT_MODE ? `<b>${s.me ? '你' : '同學'}</b>` : `<b>${esc(s.nickname)}</b>（${esc(s.student_no)}）`;
      // 學生版：其他人的完成情形不公開（伺服器也不會給），只有自己有 done
      const doneLine = s.done ? `<br>完成 ${s.done.length}/${quizNodes().length} 個節點` : '';
      tip.innerHTML = `${who}${doneLine}` +
        `<br>目前在：${esc(labelOf(s.location))}<br>${s.active ? '作答中' : `最後作答 ${esc(ago(s.last_active))}`}`;
      tip.style.left = `${e.clientX + 14}px`;
      tip.style.top = `${e.clientY + 14}px`;
      tip.hidden = false;
      return;
    }
  }
  tip.hidden = true;
});

let downAt = null;
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;   // 拖曳不算點擊
  const hit = pick(e);
  if (!hit) return;
  if (hit.kind === 'building') selectNode(hit.id, true);
  if (hit.kind === 'student') selectStudent(hit.id);
});

// 鏡頭平滑移到某個位置
// 開場：鏡頭從遠處慢慢飛進城市
let camAnim = { fromT: HOME_TARGET.clone(), fromC: camera.position.clone(), toT: HOME_TARGET.clone(), toC: HOME_CAM.clone(), t: 0, speed: 0.5 };
function focus(pos, dist = 380) {
  const fromT = controls.target.clone();
  const fromC = camera.position.clone();
  const offset = camera.position.clone().sub(controls.target).setLength(dist);
  // 右側面板會擋住畫面，把鏡頭往右挪，讓目標落在沒被擋住的區域中間
  const panel = document.querySelector('.side').getBoundingClientRect();
  const f = panel.left > innerWidth / 2 ? panel.width / innerWidth : 0;
  const halfW = dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
  const toT = pos.clone().add(right.multiplyScalar(f * halfW));
  camAnim = { fromT, fromC, toT, toC: toT.clone().add(offset), t: 0 };
}
// 鏡頭平滑飛到指定的位置與注視點
function flyTo(toC, toT, speed = 1) {
  camAnim = { fromT: controls.target.clone(), fromC: camera.position.clone(), toT: toT.clone(), toC: toC.clone(), t: 0, speed };
}

// 探索視角（主題有提供 cameraSetup.explore 與 groundAt 才有）
const explore = cs.explore && theme.groundAt ? createExploreView({
  camera, controls, setup: cs.explore, groundAt: theme.groundAt, flyTo,
  isFlying: () => !!camAnim,
  onMode: (m) => {
    document.body.classList.toggle('mode-explore', m === 'explore');
    if (theme.setViewMode) theme.setViewMode(m);
    document.querySelectorAll('.view-switch [data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === m)));
    labelLayout.refreshObstacles();
  }
}) : null;
if (window.__kg) Object.assign(window.__kg, { explore, labels: labelLayout, flyTo });

// ── 主迴圈 ───────────────────────────────────────────
const clock = new THREE.Clock();

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  theme.resize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (camAnim) {
    camAnim.t = Math.min(1, camAnim.t + dt * (camAnim.speed || 1.6));
    const k = 1 - Math.pow(1 - camAnim.t, 3);
    controls.target.lerpVectors(camAnim.fromT, camAnim.toT, k);
    camera.position.lerpVectors(camAnim.fromC, camAnim.toC, k);
    if (camAnim.t >= 1) camAnim = null;
  }
  if (explore) explore.update(dt);
  theme.update(dt, t);
  people.forEach((p) => {
    p.update(dt, t);
    if (p.ring) p.ring.scale.setScalar(1 + 0.15 * Math.sin(t * 4));
  });
  crowd.sync();
  controls.update();
  theme.render();
  updateOverlay(performance.now());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ── 右側面板 ─────────────────────────────────────────
const quizNodes = () => (data ? Object.keys(data.nodes) : []);
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const byNo = (a, b) => a.student_no.localeCompare(b.student_no);
const rateClass = (r) => (r >= 70 ? 'ok' : r >= 45 ? 'warn' : 'bad');

function ago(iso) {
  const sec = (Date.now() - new Date(iso).getTime()) / 1000;
  if (sec < 60) return '剛剛';
  if (sec < 3600) return `${Math.floor(sec / 60)} 分鐘前`;
  return `${Math.floor(sec / 3600)} 小時前`;
}

function setTab(name) {
  tab = name;
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
  renderSide();
}
document.querySelector('.tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  if (b.dataset.tab === 'students') selectedStudent = null;
  setTab(b.dataset.tab);
});

function selectNode(id, fly) {
  selectedNode = id;
  theme.placeHalo(id);
  if (fly) {
    // 主題可以自訂聚焦的高度與距離（例如很高的知識之樹）；沒有就用原本的設定
    const n = nodeById.get(id);
    const f = theme.focusOf ? theme.focusOf(buildings.get(id)) : null;
    let dist = f ? f.dist : n.type === 'sub' ? 460 : 640;
    let y = f ? f.y : 0;
    if (explore && explore.mode === 'explore') {   // 探索視角：靠近一點、維持低角度
      dist = explore.focusDistance(dist * 0.6);
      y = theme.groundAt(n.x, n.y) + Math.min(y, 60) + 20;
    }
    focus(P(n).setY(y), dist);
  }
  updateLabelText();
  setTab('node');
}

function selectStudent(id) {
  const p = people.get(id);
  if (STUDENT_MODE) {
    // 學生版看不到同學的個人資料，只有點自己才有反應
    if (!p || !p.isMe) return;
    focus(p.group.position.clone(), 300);
    setTab('overview');
    return;
  }
  selectedStudent = id;
  if (p) focus(p.group.position.clone(), 300);
  setTab('students');
}

function renderSide() {
  const body = $('side-body');
  if (!data) {
    body.innerHTML = '<p class="empty">載入中…</p>';
    return;
  }
  if (STUDENT_MODE) body.innerHTML = tab === 'node' ? myNodeHtml(selectedNode) : myOverviewHtml();
  else if (tab === 'overview') body.innerHTML = overviewHtml();
  else if (tab === 'node') body.innerHTML = nodeHtml(selectedNode);
  else body.innerHTML = selectedStudent ? studentHtml(selectedStudent) : rosterHtml();
}

// ── 學生版面板（匿名）────────────────────────────────
const quizLink = (node, text) =>
  `<a class="go-quiz" href="index.html#${encodeURIComponent(GRAPH_ID)}${node ? `/${encodeURIComponent(node)}` : ''}">${esc(text)} →</a>`;

// 學習狀態的小工具（個人與全班分開顯示）
const badge = (st) => `<span class="state-badge s-${st}">${esc(STATES[st].label)}</span>`;
function statLine(stat, group) {
  if (!stat) return '還沒有首答紀錄';
  if (stat.hidden) return `作答人數少於 ${RULES.minGroupStudents} 人，暫不公開統計`;
  const r = pct(stat.first_correct, stat.answered);
  return `${group ? `${stat.students} 人・` : ''}首答 ${stat.q_covered}${stat.q_total ? `/${stat.q_total}` : ''} 題` +
    `${group ? `（${stat.answered} 筆）` : ''}・首答正確率 ${r}%`;
}
const stateRow = (who, stat, group) =>
  `<li><span class="who">${esc(who)}</span>${badge(classify(stat, { group }))}<span class="sub">${esc(statLine(stat, group))}</span></li>`;
const rulesNote = () => `<p class="note">${esc(rulesText())}</p>`;
function stateSummary(states) {
  const count = { good: 0, review: 0, insufficient: 0, none: 0 };
  states.forEach((st) => { count[st] += 1; });
  return `<div class="state-summary">${['good', 'review', 'insufficient', 'none'].map((st) =>
    `<div class="state-cell s-${st}"><div class="k">${esc(STATES[st].label)}</div><div class="v">${count[st]}</div></div>`).join('')}</div>`;
}

function myOverviewHtml() {
  const total = data.students.length;
  const nodes = quizNodes();
  const mine = data.students.find((s) => s.me);
  const head = `<h2>${esc(data.dept)}</h2><p class="sub">${esc(graph.title)}・共 ${nodes.length} 個節點有小測驗</p>`;
  if (!mine) {
    return `${head}<p class="empty">你還沒有作答。回到知識圖譜點開節點、作答練習題，你就會出現在地圖上（金色的方塊人）。</p>` +
      quizLink(null, '回到知識圖譜作答');
  }
  const avg = data.avg_done || 0;   // 全站平均（伺服器算好的彙總，不含任何個人資料）
  const active = data.students.filter((s) => s.active).length;
  const r = pct(mine.done.length, nodes.length);
  const doneSet = new Set(mine.done);
  const todo = nodes.filter((n) => !doneSet.has(n));
  const queues = {};
  data.students.forEach((s) => { queues[s.location] = (queues[s.location] || 0) + 1; });
  const crowded = Object.entries(queues).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const feed = data.events.slice(-8).reverse();
  const myStates = nodeStates(data, 'me');
  const toReview = nodes.filter((n) => myStates.get(n) === 'review');
  return `${head}
    <div class="me-card">
      <div class="k">你的進度</div>
      <div class="v">${mine.done.length}<small>/${nodes.length} 個節點</small></div>
      <div class="bar"><span style="width:${r}%"></span></div>
      <p class="sub">目前在「${esc(labelOf(mine.location))}」・大家平均完成 ${avg.toFixed(1)} 個</p>
    </div>
    <div class="stats">
      <div class="stat-card"><div class="k">練習人數</div><div class="v">${total}</div></div>
      <div class="stat-card"><div class="k">作答中</div><div class="v">${active}</div></div>
      <div class="stat-card"><div class="k">你完成</div><div class="v">${r}<small>%</small></div></div>
    </div>
    <h3>我的學習狀態（初步指標）</h3>
    ${stateSummary(myStates)}
    ${toReview.length ? `<ul class="rank">${toReview.map((n) =>
      `<li data-node="${esc(n)}"><div class="row"><span>${esc(labelOf(n))}</span>${badge('review')}</div></li>`).join('')}</ul>` : ''}
    ${rulesNote()}
    <h3>你還沒完成的節點（${todo.length}）</h3>
    <ul class="rank">${todo.map((n) => {
      const cr = pct(doneCount(data.nodes[n]), total);
      return `<li data-node="${esc(n)}"><div class="row"><span>${esc(labelOf(n))}</span>` +
        `<span class="num ${rateClass(cr)}">全站 ${cr}% 完成</span></div></li>`;
    }).join('') || '<li>全部完成了，太厲害了！</li>'}</ul>
    <h3>最多人停留的節點</h3>
    <ul class="rank">${crowded.map(([id, n]) =>
      `<li data-node="${esc(id)}"><div class="row"><span>${esc(labelOf(id))}</span><span class="num warn">${n} 人</span></div></li>`).join('')}</ul>
    <h3>最新動態</h3>
    <ul class="feed">${feed.map((ev) =>
      `<li><time>${esc(ev.time.slice(11, 16))}</time>${ev.me ? '你' : '有同學'}在「${esc(labelOf(ev.node))}」` +
      `${ev.correct ? '<span class="num ok">答對</span>' : '<span class="num bad">答錯</span>'}</li>`).join('')}</ul>
    ${quizLink(null, '回到知識圖譜作答')}`;
}

function myNodeHtml(id) {
  if (!id) return '<p class="empty">點城市裡的任何一棟樓，看看大家在這個節點的進度。</p>';
  const n = nodeById.get(id);
  const nd = data.nodes[id];
  const head = `<button type="button" class="back" data-tab-go="overview">← 我的進度</button>
    <p class="sub">${esc(n.type === 'sub' ? labelOf(n.parentId) : n.type === 'category' ? '核心類別' : '中心主題')}</p>
    <h2>${esc(n.raw.label)}</h2>`;
  const total = data.students.length;
  if (!nd) {
    const kids = (n.raw.children || []).filter((k) => data.nodes[k.id]);
    if (!kids.length) return `${head}<p class="sub">這個節點沒有小測驗。</p>`;
    return `${head}<h3>子節點完成情形</h3><ul class="rank">${kids.map((k) => {
      const r = pct(doneCount(data.nodes[k.id]), total);
      return `<li data-node="${esc(k.id)}"><div class="row"><span>${esc(k.label)}</span><span class="num ${rateClass(r)}">${r}%</span></div>` +
        `<div class="bar"><span style="width:${r}%"></span></div></li>`;
    }).join('')}</ul>`;
  }
  const mine = data.students.find((s) => s.me);
  const here = data.students.filter((s) => s.location === id).length;
  const done = doneCount(nd);
  const r = pct(done, total);
  const status = !mine ? '還沒作答'
    : mine.done.includes(id) ? '你已經完成這個節點 ✓'
      : mine.location === id ? '你正在這裡作答' : '你還沒完成這個節點';
  const myNode = data.mine && data.mine[id];
  const wrong = myNode ? myNode.wrong : [];
  const wrongHtml = wrong.length ? `<ul class="wrong-list">${wrong.map((w) =>
    `<li><p class="qt">${esc(w.q)}</p><p class="sub">選過：${w.wrong_choices.map(esc).join('、')}</p>` +
    `${w.solved ? '<span class="num ok">已訂正</span>' : '<span class="num bad">還沒答對</span>'}</li>`).join('')}</ul>`
    : `<p class="sub">${myNode ? '這個節點目前沒有答錯的題目。' : '你還沒作答這個節點。'}</p>`;
  return `${head}
    <div class="stats">
      <div class="stat-card"><div class="k">已完成</div><div class="v">${done}<small>/${total}</small></div></div>
      <div class="stat-card"><div class="k">正在這裡</div><div class="v">${here}</div></div>
      <div class="stat-card"><div class="k">完成率</div><div class="v">${r}<small>%</small></div></div>
    </div>
    <div class="me-card"><div class="k">你的狀態</div><p class="sub" style="font-size:15px;color:#F8FAFC">${status}</p></div>
    <h3>學習狀態（初步指標）</h3>
    <ul class="state-list">
      ${stateRow('我', personalStat(myNode), false)}
      ${stateRow('全站', groupStatPublic(nd), true)}
    </ul>
    ${rulesNote()}
    <h3>我的錯題（${wrong.length}）</h3>
    ${wrongHtml}
    ${mine && mine.done.includes(id) ? '' : quizLink(id, '去作答這個節點')}`;
}

function questionStats() {
  const list = [];
  Object.entries(data.nodes).forEach(([node, nd]) => {
    Object.entries(nd.questions).forEach(([qid, q]) => {
      if (q.answered) list.push({ node, qid, ...q, rate: pct(q.first_correct, q.answered) });
    });
  });
  return list;
}

function overviewHtml() {
  const total = data.students.length;
  const nodes = quizNodes();
  if (!total) {
    return '<h2>總覽</h2><p class="empty">這個系級還沒有人作答。學生在知識圖譜登入並作答小測驗後，這裡就會出現。</p>';
  }
  const avg = data.students.reduce((a, s) => a + s.done.length, 0) / total;
  const active = data.students.filter((s) => s.active).length;
  const queues = {};
  data.students.forEach((s) => { queues[s.location] = (queues[s.location] || 0) + 1; });
  const crowded = Object.entries(queues).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const hard = questionStats().filter((q) => q.answered >= 3).sort((a, b) => a.rate - b.rate).slice(0, 4);
  const misc = questionStats().filter((q) => q.misconception);
  const feed = data.events.slice(-8).reverse();

  return `<h2>${esc(data.dept)}</h2>
    <p class="sub">${esc(graph.title)}・共 ${nodes.length} 個節點有小測驗</p>
    <div class="stats">
      <div class="stat-card"><div class="k">作答學生</div><div class="v">${total}</div></div>
      <div class="stat-card"><div class="k">作答中</div><div class="v">${active}</div></div>
      <div class="stat-card"><div class="k">平均完成</div><div class="v">${avg.toFixed(1)}<small>/${nodes.length}</small></div></div>
    </div>
    <h3>最多人停留的節點</h3>
    <ul class="rank">${crowded.map(([id, n]) =>
      `<li data-node="${esc(id)}"><div class="row"><span>${esc(labelOf(id))}</span><span class="num warn">${n} 人</span></div></li>`).join('')}</ul>
    <h3>第一次答錯率最高的題目</h3>
    <ul class="rank">${hard.map((q) =>
      `<li data-node="${esc(q.node)}"><div class="row"><span>${esc(q.q)}</span><span class="num ${rateClass(q.rate)}">${q.rate}%</span></div>` +
      `<div class="sub">${esc(labelOf(q.node))}・${q.answered} 人作答${q.misconception ? `<span class="tag">迷思 ${esc(q.misconception)}</span>` : ''}</div></li>`).join('') ||
      '<li>作答人數還不夠多（每題至少 3 人）</li>'}</ul>
    ${misc.length ? `<h3>迷思檢測</h3><ul class="rank">${misc.map((q) =>
      `<li data-node="${esc(q.node)}"><div class="row"><span>${esc(labelOf(q.node))}・${esc(q.qid)}</span>` +
      `<span class="num ${rateClass(q.rate)}">答對 ${q.rate}%</span></div>` +
      `<div class="sub">迷思 ${esc(q.misconception)}：第一次作答有 ${q.answered - q.first_correct} 人選錯</div></li>`).join('')}</ul>` : ''}
    <h3>最新動態</h3>
    <ul class="feed">${feed.map((ev) =>
      `<li><time>${esc(ev.time.slice(11, 16))}</time>${esc(ev.nickname)}（${esc(ev.student_no)}）在「${esc(labelOf(ev.node))}」` +
      `${ev.correct ? '<span class="num ok">答對</span>' : '<span class="num bad">答錯</span>'}</li>`).join('')}</ul>`;
}

function nodeHtml(id) {
  if (!id) return '<p class="empty">點城市裡的任何一棟樓，查看這個節點的作答統計。</p>';
  const n = nodeById.get(id);
  const nd = data.nodes[id];
  const head = `<button type="button" class="back" data-tab-go="overview">← 總覽</button>
    <p class="sub">${esc(n.type === 'sub' ? labelOf(n.parentId) : n.type === 'category' ? '核心類別' : '中心主題')}</p>
    <h2>${esc(n.raw.label)}</h2>`;
  if (!nd) {
    const kids = (n.raw.children || []).filter((k) => data.nodes[k.id]);
    if (!kids.length) return `${head}<p class="sub">這個節點沒有小測驗。</p>`;
    return `${head}<h3>子節點完成情形</h3><ul class="rank">${kids.map((k) => {
      const r = pct(data.nodes[k.id].done.length, data.students.length);
      return `<li data-node="${esc(k.id)}"><div class="row"><span>${esc(k.label)}</span><span class="num ${rateClass(r)}">${r}%</span></div>` +
        `<div class="bar"><span style="width:${r}%"></span></div></li>`;
    }).join('')}</ul>`;
  }
  const total = data.students.length;
  const doneSet = new Set(nd.done);
  const here = data.students.filter((s) => s.location === id);
  const notDone = data.students.filter((s) => !doneSet.has(s.id));
  const r = pct(nd.done.length, total);
  const chip = (s) => `<button type="button" class="chip${s.active ? '' : ' idle'}" data-student="${s.id}" title="${esc(s.student_no)}">${esc(s.nickname)}</button>`;
  const qs = Object.entries(nd.questions).map(([qid, q]) => {
    const qr = pct(q.first_correct, q.answered);
    const opts = q.options.map((o, i) => {
      const c = q.choices[i];
      const w = pct(c, q.answered);
      return `<div class="opt"><span class="lbl${i === q.answer ? ' right' : ''}">${String.fromCharCode(65 + i)}. ${esc(o)}${i === q.answer ? ' ✓' : ''}</span>` +
        `<span class="cnt">${c}</span><div class="bar"><span class="${i === q.answer ? '' : 'wrong'}" style="width:${w}%"></span></div></div>`;
    }).join('');
    return `<div class="qcard"><p class="qt">${esc(q.q)}${q.misconception ? `<span class="tag">迷思 ${esc(q.misconception)}</span>` : ''}</p>` +
      `<p class="sub">第一次作答 ${q.answered} 人，答對 <span class="num ${rateClass(qr)}">${qr}%</span></p>${opts}</div>`;
  }).join('');
  return `${head}
    <div class="stats">
      <div class="stat-card"><div class="k">已完成</div><div class="v">${nd.done.length}<small>/${total}</small></div></div>
      <div class="stat-card"><div class="k">排隊中</div><div class="v">${here.length}</div></div>
      <div class="stat-card"><div class="k">完成率</div><div class="v">${r}<small>%</small></div></div>
    </div>
    <h3>全班學習狀態（初步指標）</h3>
    <ul class="state-list">${stateRow('全班', groupStatTeacher(nd), true)}</ul>
    ${rulesNote()}
    <h3>正在這裡（${here.length}）</h3>
    <div class="chips">${here.map(chip).join('') || '<span class="sub">沒有人</span>'}</div>
    <h3>還沒完成（${notDone.length}）</h3>
    <div class="chips">${notDone.map(chip).join('') || '<span class="sub">全班都完成了</span>'}</div>
    <h3>各題選項分布（第一次作答）</h3>${qs}`;
}

function rosterHtml() {
  const nodes = quizNodes().length;
  const list = data.students.slice().sort((a, b) =>
    studentSort === 'done' ? b.done.length - a.done.length || byNo(a, b)
      : studentSort === 'wrong' ? b.wrong - a.wrong || byNo(a, b) : byNo(a, b));
  if (!list.length) return '<p class="empty">這個系級還沒有人作答。</p>';
  return `<h2>學生（${list.length}）</h2><p class="sub">點欄位名稱排序，點學生看個人進度。</p>
    <table class="roster"><thead><tr>
      <th data-sort="no">學號</th><th>姓名</th><th data-sort="done">完成</th><th data-sort="wrong">答錯</th><th>目前位置</th>
    </tr></thead><tbody>${list.map((s) => {
      const r = pct(s.done.length, nodes);
      return `<tr class="r${s.active ? '' : ' idle'}" data-student="${s.id}"><td>${esc(s.student_no)}</td><td>${esc(s.nickname)}</td>` +
        `<td class="mini">${s.done.length}/${nodes}<div class="bar"><span style="width:${r}%"></span></div></td>` +
        `<td>${s.wrong}</td><td>${esc(labelOf(s.location))}</td></tr>`;
    }).join('')}</tbody></table>`;
}

const detailCache = {};
function studentHtml(id) {
  const s = data.students.find((x) => x.id === id);
  if (!s) return '<p class="empty">找不到這位學生。</p>';
  const d = detailCache[id];
  if (!d) {
    api(`api/teacher/students/${id}/${GRAPH_ID}`).then((res) => {
      detailCache[id] = res.detail;
      if (selectedStudent === id && tab === 'students') renderSide();
    }).catch(() => {});
  }
  const rows = d ? Object.entries(d).map(([node, qs]) => {
    const solved = qs.filter((q) => q.solved).length;
    const tried = qs.some((q) => q.tries);
    const st = solved === qs.length ? '<span class="st num ok">完成</span>'
      : tried ? `<span class="st num warn">${solved}/${qs.length}</span>` : '<span class="st sub">未作答</span>';
    const wrongs = qs.filter((q) => q.wrong_choices.length)
      .map((q) => `${esc(q.id)} 選過：${q.wrong_choices.map(esc).join('、')}`).join('<br>');
    const ps = personalStatFromDetail(qs);
    const state = classify(ps);
    const stateTag = state === 'none' ? '' : `<div class="sub">${badge(state)} ${esc(statLine(ps, false))}</div>`;
    return `<li data-node="${esc(node)}">${st}${esc(labelOf(node))}${stateTag}${wrongs ? `<div class="wrongs">${wrongs}</div>` : ''}</li>`;
  }).join('') : '<li>載入中…</li>';
  return `<button type="button" class="back" data-tab-go="students">← 全部學生</button>
    <p class="sub">${esc(s.dept)}・${esc(s.student_no)}</p><h2>${esc(s.nickname)}</h2>
    <p class="sub">目前在「${esc(labelOf(s.location))}」・${s.active ? '作答中' : `最後作答 ${esc(ago(s.last_active))}`}</p>
    <div class="stats">
      <div class="stat-card"><div class="k">完成節點</div><div class="v">${s.done.length}<small>/${quizNodes().length}</small></div></div>
      <div class="stat-card"><div class="k">答錯次數</div><div class="v">${s.wrong}</div></div>
      <div class="stat-card"><div class="k">狀態</div><div class="v" style="font-size:15px">${s.active ? '作答中' : '閒置'}</div></div>
    </div>
    <h3>各節點進度</h3><ul class="node-list">${rows}</ul>
    ${rulesNote()}`;
}

$('side-body').addEventListener('click', (e) => {
  const go = e.target.closest('[data-tab-go]');
  if (go) {
    if (go.dataset.tabGo === 'students') selectedStudent = null;
    return setTab(go.dataset.tabGo);
  }
  const st = e.target.closest('[data-student]');
  if (st) return selectStudent(Number(st.dataset.student));
  const nd = e.target.closest('[data-node]');
  if (nd) return selectNode(nd.dataset.node, true);
  const sort = e.target.closest('[data-sort]');
  if (sort) {
    studentSort = sort.dataset.sort;
    renderSide();
  }
});

// ── 資料輪詢 ─────────────────────────────────────────
function showOverlay(html) {
  $('overlay').innerHTML = `<div class="card">${html}</div>`;
  $('overlay').hidden = false;
}

function askPassword(msg) {
  showOverlay(`<h3>老師密碼</h3><p>這個頁面只給老師看，請輸入伺服器設定的 TEACHER_PASSWORD。</p>
    <form id="pw-form"><input type="password" id="pw" autocomplete="current-password" aria-label="老師密碼">
    ${msg ? `<div class="err">${esc(msg)}</div>` : ''}<button type="submit">進入</button></form>`);
  $('pw').focus();
  $('pw-form').addEventListener('submit', (e) => {
    e.preventDefault();
    teacherKey = $('pw').value;
    try { sessionStorage.setItem(KEY_STORE, teacherKey); } catch (ex) { /* 可忽略 */ }
    $('overlay').hidden = true;
    start();
  });
}

async function loadClasses() {
  const depts = await api(`api/teacher/depts/${GRAPH_ID}`);
  const sel = $('dept-select');
  sel.innerHTML = depts.map((d) => `<option value="${esc(d.dept)}">${esc(d.dept)}（${d.students} 人）</option>`).join('');
  if (!depts.length) {
    showOverlay(`<h3>還沒有學生作答</h3>
      <p>學生在知識圖譜右上角「登入作答」，並作答節點裡的小測驗後，這裡就會出現他們。</p>
      <p>想先看示範效果，可以執行：<br><code>.venv\\Scripts\\python seed_demo.py</code><br>然後重新整理這一頁。</p>`);
    return false;
  }
  if (!depts.some((d) => d.dept === currentDept)) currentDept = depts[0].dept;
  sel.value = currentDept;
  return true;
}

if ($('dept-select')) $('dept-select').addEventListener('change', (e) => {
  currentDept = e.target.value;
  history.replaceState(null, '', `?graph=${encodeURIComponent(GRAPH_ID)}&dept=${encodeURIComponent(currentDept)}`);
  people.forEach((p) => p.dispose());
  people.clear();
  lastEventId = null;
  selectedStudent = null;
  Object.keys(detailCache).forEach((k) => delete detailCache[k]);
  delete $('side-body').dataset.drawn;
  poll();
});

let pollTimer;
async function poll() {
  clearTimeout(pollTimer);
  try {
    const fresh = await api(STUDENT_MODE
      ? `api/public/progress/${GRAPH_ID}?dept=${encodeURIComponent(currentDept)}`
      : `api/teacher/progress/${GRAPH_ID}?dept=${encodeURIComponent(currentDept)}`);
    if (fresh.dept !== currentDept) return;
    const firstLoad = data === null;
    const newEvents = lastEventId === null ? [] : fresh.events.filter((ev) => ev.id > lastEventId);
    if (fresh.events.length) lastEventId = Math.max(lastEventId || 0, ...fresh.events.map((ev) => ev.id));
    if (newEvents.length) Object.keys(detailCache).forEach((k) => delete detailCache[k]);
    data = fresh;
    syncPeople();
    syncBuildings();
    updateLabelText();
    newEvents.slice(-6).forEach(addBubble);
    if (firstLoad && STUDENT_MODE) {
      // 學生版一打開就把鏡頭帶到自己身上
      const mine = people.get((fresh.students.find((st) => st.me) || {}).id);
      if (mine) setTimeout(() => focus(mine.group.position.clone(), 520), 600);
    }
    $('live').className = 'hud-btn live on';
    $('live-text').textContent = `即時更新・${fresh.time.slice(11)}`;
    $('counts').textContent = `${fresh.students.length} 人・${fresh.students.filter((s) => s.active).length} 人作答中`;
    // 正在操作面板（例如捲動）時不要一直重畫；只有資料真的有變才重畫
    if (newEvents.length || !$('side-body').dataset.drawn) {
      renderSide();
      $('side-body').dataset.drawn = '1';
    }
  } catch (e) {
    if (e.status === 401) return askPassword('密碼不正確或還沒輸入');
    $('live').className = 'hud-btn live err';
    $('live-text').textContent = '連線中斷，重試中…';
  }
  pollTimer = setTimeout(poll, POLL_MS);
}

// 場景主題選單：有兩個以上可選的主題才出現（第 0 階段只有 Neon City，加 ?dev=1 才看得到測試場景）
function setupThemeMenu() {
  const list = menuThemes();
  if (list.length < 2) return;
  const wrap = document.createElement('label');
  wrap.className = 'hud-btn theme-pick';
  wrap.innerHTML = `場景 <select id="theme-select" aria-label="切換場景">${list.map((t) =>
    `<option value="${esc(t.id)}"${t.id === THEME.id ? ' selected' : ''}>${esc(t.label)}</option>`).join('')}</select>`;
  document.querySelector('.hud-top').appendChild(wrap);
  $('theme-select').addEventListener('change', (e) => {
    rememberTheme(e.target.value, GRAPH_ID);
    const q = new URLSearchParams(location.search);
    q.set('theme', e.target.value);
    location.search = q.toString();   // 重新載入整頁：舊場景的資源全部釋放，最不容易出錯
  });
}

// 視角切換：地圖總覽／探索視角（＋換觀景點）。主題不支援探索就不出現
function setupViewSwitch() {
  if (!explore) return;
  const wrap = document.createElement('div');
  wrap.className = 'view-switch';
  wrap.setAttribute('role', 'group');
  wrap.setAttribute('aria-label', '切換視角');
  wrap.innerHTML = '<button type="button" data-view="overview" aria-pressed="true">地圖總覽</button>' +
    '<button type="button" data-view="explore" aria-pressed="false">探索視角</button>' +
    '<button type="button" class="vp-next" title="換到下一個觀景點">換觀景點 ›</button>';
  document.body.appendChild(wrap);
  const hint = document.createElement('div');
  hint.className = 'explore-hint';
  hint.textContent = '拖曳轉視角・WASD／方向鍵走動（Shift 加速）・滾輪拉近拉遠';
  document.body.appendChild(hint);
  wrap.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.classList.contains('vp-next')) {
      if (explore.mode !== 'explore') explore.setMode('explore');
      else explore.nextViewpoint();
      return;
    }
    explore.setMode(btn.dataset.view, { home: { cam: HOME_CAM, target: HOME_TARGET } });
  });
}

// 學生版、主題有呈現學習狀態時：可以切換場景顯示自己的或全站的狀態
function setupScopeMenu() {
  if (!STUDENT_MODE || !me || !theme.showsStates) return;
  const wrap = document.createElement('label');
  wrap.className = 'hud-btn theme-pick';
  wrap.innerHTML = '場景顯示 <select id="scope-select" aria-label="場景顯示誰的學習狀態"><option value="me">我的狀態</option><option value="class">全站狀態</option></select>';
  document.querySelector('.hud-top').appendChild(wrap);
  $('scope-select').addEventListener('change', (e) => {
    scopePref = e.target.value;
    if (data) syncBuildings();
  });
}

async function start() {
  setupThemeMenu();
  setupScopeMenu();
  setupViewSwitch();
  if (!graph) {
    showOverlay(`<h3>找不到圖譜</h3><p>data/graphs.js 裡沒有 id 為「${esc(GRAPH_ID)}」的圖譜。</p>`);
    return;
  }
  $('graph-title').textContent = graph.title;
  $('back-link').href = `index.html#${GRAPH_ID}`;
  if (STUDENT_MODE) {
    // 還沒作答過的人也能看全站的匿名地圖，只是地圖上沒有「你」
    $('graph-title').textContent = `${graph.title}・${currentDept === '全站' ? '全站玩家' : currentDept}`;
    renderSide();
    poll();
    return;
  }
  try {
    if (!(await loadClasses())) return;
  } catch (e) {
    if (e.status === 401) return askPassword(teacherKey ? '密碼不正確' : '');
    showOverlay(`<h3>連不上伺服器</h3><p>${esc(e.message)}。請確認 server.py 正在執行。</p>`);
    return;
  }
  renderSide();
  poll();
}

updateLabelText();
start();
