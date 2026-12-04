// Savanna World 主題：黃昏的非洲草原。低多邊形＋卡通遊戲感＋半寫實光影。
// 第 1 階段：天空、地形、河流、植被、知識之樹（環境美術）。
// 第 2 階段：六種生態區據點、子節點樹苗、學習狀態視覺、自然探索風格介面、探險家造型的學生。
// 第 3 階段：動物（Idle／Walk／Run、群體行為、依完成度分布）與鳥群；學生小人改成批次繪製。
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createWorld, canvasTexture, TIME } from './savanna/util.js';
import { buildSky, buildLights, buildClouds, buildTerrain, buildRiver, buildPaths, buildMotes, buildMountains, SUN_DIR, PALETTE } from './savanna/environment.js';
import { buildGrass, buildShortGrass, buildTallGrass, buildAcacias, buildBushes, buildShrubs, buildRocks, buildPebbles, buildMounds, buildForestBand, buildFlowers } from './savanna/vegetation.js';
import { buildKnowledgeTree } from './savanna/knowledge-tree.js';
import { buildLandmarks, CENTER_COLOR } from './savanna/landmarks.js';
import { buildAnimals } from './savanna/animals.js';
import { buildBirds } from './savanna/birds.js';
import { doneCount } from '../learning-state.js';

export const id = 'savanna';
export const label = 'Savanna World';

// 學生小人：大地色的衣服，戴探險帽、背背包（自己是金色帽子）
const HAT = new THREE.CylinderGeometry(3.9, 3.9, 0.5, 12).translate(0, 18.2, 0);
const HAT_TOP = new THREE.CylinderGeometry(2.6, 2.9, 2.2, 10).translate(0, 19.5, 0);
const PACK = new THREE.BoxGeometry(4.6, 5.4, 2.2).translate(0, 10.2, -2.9);
const PEOPLE = {
  shirts: ['#C98B4B', '#7FA05A', '#D6B25E', '#5E8C8A', '#B86A4B', '#8C7AA8', '#4F7FA8', '#C9A27A'],
  pants: '#6B5843',
  glow: 0.12,
  beam: false,   // 不要城市版頭上的光柱（白天草原看起來像一道白牆）
  // 配件：核心會把它們跟身體一起用 InstancedMesh 畫（自己是金色帽子）
  accessories: [
    { geo: HAT, color: '#D8C08A', meColor: '#F2C230' },
    { geo: HAT_TOP, color: '#D8C08A', meColor: '#F2C230' },
    { geo: PACK, color: '#7B5A3A', roughness: 0.85 }
  ]
};

// 圖例（取代城市版的說明）
const dot = (bg, extra = '') => `<span class="lg-dot" style="background:${bg};${extra}"></span>`;
function legend(mode) {
  return [
    mode === 'student' ? `<div>${dot('#F2C230')}金色帽子、腳下有光圈＝你</div>` : '',
    `<div>${dot('#C98B4B')}探險家＝練習中的${mode === 'student' ? '人（匿名）' : '學生'}，站在最近作答的節點旁</div>`,
    `<div>${dot('#7FB04C', 'border-radius:50% 50% 2px 2px')}樹苗越大＝完成這個節點的人越多</div>`,
    `<div>${dot('#F6D44C')}花圈與螢光＝表現良好</div>`,
    `<div>${dot('#FF9A3C', 'box-shadow:0 0 6px #FF9A3C')}橘色提示燈、草色偏黃＝需要複習</div>`,
    `<div>${dot('#C9BBA2')}石堆＝資料不足，再多答幾題</div>`,
    `<div>${dot('rgba(255,255,255,0.25)', 'border:1px solid rgba(255,255,255,0.5)')}安靜沒有裝飾＝還沒有作答</div>`,
    `<div>${dot('var(--accent, #F2B04A)', 'width:9px;height:9px;border:2px solid #FFF6E4')}小圓點＝離得較遠或被擋住的節點，指著就會展開</div>`,
    '<div class="lg-credits"><a href="assets/credits.html" target="_blank" rel="noopener">3D 素材授權與來源</a></div>'
  ].join('');
}

// 手機直式畫面：面板在下方，鏡頭改成置中、拉遠、看高一點，讓整棵樹和周圍節點都在上半部
const NARROW = innerWidth < 700;

export const cameraSetup = {
  fov: 42, near: 2, far: 9000,
  home: NARROW ? [0, 1500, 1900] : [210, 600, 1240],
  target: NARROW ? [0, 0, 260] : [130, 40, -60],
  start: [-900, 1100, 2300],   // 開場從草原遠方飛進來
  controls: { maxPolarAngle: 1.36, minDistance: 140, maxDistance: 2000 },
  // 探索視角（js/explore-view.js）：貼近地面，cam／look 的 y 是離地高度
  explore: {
    // eye：注視點離地高度；maxPolarAngle 大於 90 度，可以稍微抬頭看天空與樹冠
    eye: 48, minDistance: 60, maxDistance: 520, minPolarAngle: 1.0, maxPolarAngle: 1.66, speed: 180, radius: 2300,
    viewpoints: [
      { name: '草原入口', cam: [500, 40, 470], look: [140, 48, 120] },
      { name: '河岸', cam: [-200, 36, -560], look: [-420, 48, -880] },
      { name: '夕陽', cam: [700, 38, 300], look: [380, 48, 60] },
      { name: '金合歡樹林', cam: [-930, 42, 700], look: [-640, 48, 400] }
    ]
  }
};

// 輕微的調色＋暗角：讓畫面像遊戲的暖色調電影感
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, warm: { value: 0.05 }, vignette: { value: 0.32 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float warm, vignette; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      c.rgb *= vec3(1.0 + warm, 1.0 + warm * 0.35, 1.0 - warm * 0.6);
      float d = distance(vUv, vec2(0.5));
      c.rgb *= 1.0 - vignette * smoothstep(0.35, 0.85, d);
      gl_FragColor = c;
    }`
};

export function build(ctx) {
  const { renderer, scene, camera, lay, nodeById, P, pickables, DPR, SMALL_SCREEN: small } = ctx;
  const world = createWorld(lay, nodeById);
  const GLOW_TEX = canvasTexture((g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.3, 'rgba(255,255,255,0.45)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, w);
  });

  // ── 環境 ──
  buildSky(scene);
  buildMountains(scene);
  const sun = buildLights(scene, renderer, small);
  const SUN_HOME = { pos: sun.position.clone(), target: sun.target.position.clone(), half: sun.shadow.camera.right };
  const clouds = buildClouds(scene);
  buildTerrain(scene, world, small);
  buildRiver(scene, world);
  buildPaths(scene, world);
  const motes = buildMotes(scene, world, GLOW_TEX);

  // ── 植被與岩石 ──
  buildShortGrass(scene, world, small);   // 草有三種高度：矮草、一般草叢、高草叢
  buildGrass(scene, world, small);
  buildTallGrass(scene, world, small, cameraSetup.explore.viewpoints.map((v) => [v.cam[0], v.cam[2]]));
  const trees = buildAcacias(scene, world, small);
  buildBushes(scene, world, trees, small);
  buildShrubs(scene, world, small);         // 乾枯灌木、開花灌木
  buildRocks(scene, world, small);
  buildPebbles(scene, world, small);        // 碎石、平板石
  buildMounds(scene, world);
  buildFlowers(scene, world, small);
  buildForestBand(scene, world, small);

  // ── 動物與鳥群（中遠景，不擋知識節點）──
  const animals = buildAnimals(scene, world, trees, small);
  const birds = buildBirds(scene, small);

  // ── 知識節點 ──
  const center = lay.nodes.find((n) => n.type === 'center');
  const tree = buildKnowledgeTree(scene, P(center), GLOW_TEX, small, (x, z) => world.pathDist(x, z) < 34);
  tree.pickMeshes.forEach((m) => { m.userData = { kind: 'building', id: center.raw.id }; pickables.push(m); });
  const marks = buildLandmarks(scene, ctx, world, pickables, GLOW_TEX);
  const { buildings } = marks;
  buildings.set(center.raw.id, { node: center, h: tree.height, w: tree.width, color: CENTER_COLOR });

  // ── 選取光環與作答回饋 ──
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 72), new THREE.MeshBasicMaterial({
    color: '#FFF1C4', transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, toneMapped: false
  }));
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 2.4;
  halo.visible = false;
  scene.add(halo);
  const bursts = [];
  const burstGeo = new THREE.RingGeometry(0.84, 1, 56);

  // ── 後製 ──
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(DPR);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.38, 0.5, 0.9);
  composer.addPass(bloom);
  composer.addPass(new ShaderPass(GradeShader));
  composer.addPass(new OutputPass());

  // ── 視角模式：探索時霧拉近（空氣遠近感）、陰影範圍跟著鏡頭、陰影更細 ──
  let viewMode = 'overview';
  const FOG = { overview: [1900, 5600], explore: [700, 4300] };
  const sc = sun.shadow.camera;
  function setShadowBox(half) {
    Object.assign(sc, { left: -half, right: half, top: half, bottom: -half });
    sc.updateProjectionMatrix();
  }
  const occRay = new THREE.Raycaster();
  const occDir = new THREE.Vector3();
  const occP = new THREE.Vector3();

  return {
    buildings,
    groundAt: (x, z) => world.heightAt(x, z),
    setViewMode(mode) {
      viewMode = mode;
      // 探索時視野放寬，低角度才看得到更多天空與地景（直式手機更寬）
      camera.fov = mode === 'explore' ? (NARROW ? 62 : 52) : cameraSetup.fov;
      camera.updateProjectionMatrix();
      scene.fog.near = FOG[mode][0];
      scene.fog.far = FOG[mode][1];
      if (mode === 'overview') {
        sun.position.copy(SUN_HOME.pos);
        sun.target.position.copy(SUN_HOME.target);
        setShadowBox(SUN_HOME.half);
      } else setShadowBox(small ? 520 : 650);
    },
    // 標籤遠近規則：總覽時子節點拉遠先縮成小圓點；探索時只有附近的完整顯示，遠處的縮小或隱藏
    labelLod(b, dist, mode) {
      const t = b.node.type;
      if (mode === 'explore') {
        if (t === 'center') return 'full';
        if (t === 'category') return dist < 1500 ? 'full' : 'mini';
        return dist < 650 ? 'full' : dist < 1700 ? 'mini' : 'hidden';
      }
      if (t !== 'sub') return 'full';
      return dist < (NARROW ? 1100 : 2000) ? 'full' : 'mini';
    },
    // 標籤是否被地形（丘陵）或知識之樹擋住
    labelOccluded(anchor, camPos, b) {
      for (let i = 1; i < 8; i++) {
        occP.lerpVectors(camPos, anchor, i / 8);
        if (world.heightAt(occP.x, occP.z) > occP.y + 3) return true;
      }
      if (b.node.type === 'center') return false;
      occDir.subVectors(anchor, camPos);
      const d = occDir.length();
      occRay.set(camPos, occDir.normalize());
      occRay.far = d - 20;
      return occRay.intersectObjects(tree.pickMeshes, false).length > 0;
    },
    labelY: (b) => b.h + 14,
    bubbleY: (b) => b.h + 50,
    // 聚焦：知識之樹要拉遠、看高一點，才看得到整棵樹
    focusOf: (b) => (b.node.type === 'center' ? { y: 170, dist: 1050 }
      : b.node.type === 'category' ? { y: 30, dist: 620 } : { y: 10, dist: 440 }),
    placeHalo(nodeId) {
      const b = buildings.get(nodeId);
      if (!b) return;
      halo.position.set(b.node.x, 2.4, b.node.y);
      halo.userData.base = b.w * 1.05;
      halo.visible = true;
    },
    spawnBurst(nodeId, ok) {
      const b = buildings.get(nodeId);
      if (!b) return;
      const m = new THREE.Mesh(burstGeo, new THREE.MeshBasicMaterial({
        color: ok ? '#B6F27A' : '#FF8A6A', transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false
      }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(b.node.x, 3, b.node.y);
      scene.add(m);
      bursts.push({ m, born: performance.now(), w: b.w });
    },
    // 完成率（完成人數／人數）決定樹苗大小
    syncProgress(data) {
      const total = data ? data.students.length : 0;
      const rates = new Map();
      if (data) Object.entries(data.nodes).forEach(([nid, nd]) => rates.set(nid, total ? doneCount(nd) / total : 0));
      marks.setRates(rates);
      // 各類別的平均完成率 → 動物比較常去完成度高的方向
      const cats = lay.nodes.filter((n) => n.type === 'category');
      const catRate = cats.map((c) => {
        const kids = lay.nodes.filter((k) => k.type === 'sub' && k.parentId === c.raw.id);
        return kids.length ? kids.reduce((s, k) => s + (rates.get(k.raw.id) || 0), 0) / kids.length : 0;
      });
      animals.setActivity(cats.map((c) => Math.atan2(c.y, c.x)), catRate);
    },
    setNodeStates(states) { marks.setStates(states); },
    showsStates: true,
    debug: { animals },
    people: PEOPLE,
    legend,
    // 子節點的標籤在鏡頭拉遠時先藏起來（手機門檻更低），避免擠在一起；類別與中心一直顯示
    update(dt, t) {
      TIME.value = t;
      if (viewMode === 'explore') {   // 陰影範圍跟著鏡頭注視點移動
        const tg = ctx.controls.target;
        sun.target.position.set(tg.x, 0, tg.z);
        sun.position.copy(SUN_DIR).multiplyScalar(1800).add(sun.target.position);
      }
      clouds.update(t);
      motes.update(t);
      tree.update(t);
      marks.update(t);
      animals.update(dt, camera.position);
      birds.update(t, dt);
      if (halo.visible) {
        const s = halo.userData.base * (1 + 0.07 * Math.sin(t * 3.5));
        halo.scale.set(s, s, 1);
      }
      const now = performance.now();
      for (let i = bursts.length - 1; i >= 0; i--) {
        const bu = bursts[i];
        const k = (now - bu.born) / 1400;
        if (k >= 1) {
          scene.remove(bu.m);
          bu.m.material.dispose();
          bursts.splice(i, 1);
          continue;
        }
        const s = bu.w * (0.6 + 1.9 * k);
        bu.m.scale.set(s, s, 1);
        bu.m.material.opacity = 1 - k;
      }
    },
    render: () => composer.render(),
    resize(w, h) { composer.setSize(w, h); }
  };
}
