// 古希臘學院主題（數學 B 預設）：地中海的晴朗午後，愛琴海港灣旁的丘陵。
// 中央衛城上的神殿＝知識中心；七種建築＝類別；子節點是一根根石柱，完成的人越多鼓石疊得越高，表現良好時柱頂放上金球。
import * as THREE from 'three';
import { doneCount } from '../learning-state.js';
import { V, createWorld, grassGrain, buildSky, buildLights, buildClouds, buildTerrain, buildWater, buildPaths, makeTheme, glowTexture, categoryColors } from './ancient/common.js';
import { buildGreekMonuments, CAT_COLORS, CENTER_COLOR } from './greece/monuments.js';
import { buildGreekScenery, greeceRelief, greeceGround, waterDist } from './greece/scenery.js';
import { buildBirds } from './savanna/birds.js';

export const id = 'greece';
export const label = '古希臘學院';

const PAL = {
  zenith: '#2F6DBE', skyMid: '#88B8E4', horizon: '#E9F1F2', sunGlow: '#FFF1CC',
  fog: '#DCE8EE', fogRange: [2100, 6400],
  skyLight: '#DCEBFA', groundLight: '#B3A47A', hemi: 1.25, sunLight: '#FFF0D2', sunIntensity: 2.7, exposure: 1.0,
  fillLight: '#C9DAF0',
  waterDeep: '#155A8A', waterShallow: '#2A93B4', waterSky: '#C3E0F2'
};
// 地中海午後的陽光：右前方、偏高
const SUN_DIR = V(0.5, 0.66, 0.56).normalize();

const NARROW = innerWidth < 700;
export const cameraSetup = {
  fov: 42, near: 2, far: 9000,
  home: NARROW ? [0, 1500, 1900] : [230, 600, 1240],
  target: NARROW ? [0, 0, 260] : [130, 40, -60],
  start: [-600, 1100, -2600],   // 開場從海上飛進港灣
  controls: { maxPolarAngle: 1.36, minDistance: 140, maxDistance: 2100 },
  explore: {
    eye: 48, minDistance: 60, maxDistance: 520, minPolarAngle: 1.0, maxPolarAngle: 1.66, speed: 180, radius: 2300,
    viewpoints: [
      { name: '神殿前庭', cam: [150, 24, 330], look: [0, 70, 0] },
      { name: '港灣', cam: [150, 34, -1090], look: [260, 12, -1530] },
      { name: '橄欖園', cam: [-840, 30, 640], look: [-1150, 34, 420] },
      { name: '牧羊山坡', cam: [900, 32, 760], look: [1250, 30, 520] }
    ]
  }
};

// 學生小人：月桂冠（自己是金色月桂冠）
const PEOPLE = {
  shirts: ['#F2EDE2', '#3E6FB0', '#B5443A', '#E6DCC6', '#2F8F7D', '#D9952B', '#F4F1EA', '#7A5BA8'],
  pants: '#7B6A55',
  glow: 0.1,
  beam: false,
  accessories: [
    { geo: new THREE.TorusGeometry(3.5, 0.75, 5, 14).rotateX(Math.PI / 2).translate(0, 17.4, 0), color: '#6E8F3E', meColor: '#F2C230' }
  ]
};

const dot = (bg, extra = '') => `<span class="lg-dot" style="background:${bg};${extra}"></span>`;
function legend(mode) {
  return [
    '<strong>古希臘學院</strong>',
    mode === 'student' ? `<div>${dot('#F2C230')}金色月桂冠、腳下有光圈＝你</div>` : '',
    `<div>${dot('#6E8F3E')}戴月桂冠的人＝練習中的${mode === 'student' ? '人（匿名）' : '學生'}，站在最近作答的節點旁</div>`,
    `<div>${dot('#F2EDE2', 'border-radius:2px;width:7px;height:13px')}石柱越高＝完成這個節點的人越多</div>`,
    `<div>${dot('#F2C14E', 'box-shadow:0 0 6px #F2C14E')}柱頂金球與光點＝表現良好</div>`,
    `<div>${dot('#FF9A3C', 'box-shadow:0 0 6px #FF9A3C')}青銅火盆＝需要複習</div>`,
    `<div>${dot('#DCD4C3', 'border-radius:2px')}旁邊倒著鼓石＝資料不足，再多答幾題</div>`,
    `<div>${dot('rgba(255,255,255,0.25)', 'border:1px solid rgba(255,255,255,0.5)')}沒有裝飾＝還沒有作答</div>`,
    `<div>${dot('var(--accent, #F2B04A)', 'width:9px;height:9px;border:2px solid #FFF6E4')}小圓點＝離得較遠或被擋住的節點，指著就會展開</div>`,
    '<div class="lg-credits"><a href="assets/credits.html" target="_blank" rel="noopener">3D 素材授權與來源</a></div>'
  ].join('');
}

export function build(ctx) {
  const { renderer, scene, lay, nodeById, pickables, SMALL_SCREEN: small } = ctx;
  const world = createWorld(lay, nodeById, { relief: greeceRelief, water: waterDist, bank: 80 });
  const glowTex = glowTexture();
  const colorOf = categoryColors(lay, CENTER_COLOR, CAT_COLORS);
  const clearings = cameraSetup.explore.viewpoints.map((v) => [v.cam[0], v.cam[2]]);

  buildSky(scene, PAL, SUN_DIR);
  const sun = buildLights(scene, renderer, small, PAL, SUN_DIR);
  const clouds = buildClouds(scene, { under: '#DCE6EE', count: 9, height: 1100, seed: 57 });
  buildTerrain(scene, world, small, greeceGround, { detail: grassGrain, tile: 60 });
  const water = buildWater(scene, PAL, SUN_DIR);
  buildPaths(scene, world, { colors: ['#EEE8DA', '#E2DACA', '#F4EFE4', '#D9D0BD'], edge: '#AFA58E' });

  const scenery = buildGreekScenery(scene, world, small, clearings);
  const birds = buildBirds(scene, small);
  const monuments = buildGreekMonuments(scene, ctx, world, pickables, glowTex, colorOf);

  return makeTheme(ctx, {
    world, sun, sunDir: SUN_DIR, small, NARROW, cameraSetup, water,
    buildings: monuments.buildings, sites: monuments.sites, occluders: monuments.occluders,
    fog: { overview: PAL.fogRange, explore: [800, 4800] },
    bloom: [0.28, 0.5, 0.93], grade: { warm: 0.02, vignette: 0.28, sat: 1.06 },
    people: PEOPLE, legend, doneCount,
    focusOf: (b) => (b.node.type === 'center' ? { y: 60, dist: 820 }
      : b.node.type === 'category' ? { y: 30, dist: 620 } : { y: 12, dist: 440 }),
    updaters: [(dt, t) => clouds.update(t), scenery.update, (dt, t) => birds.update(t, dt), (dt, t) => monuments.update(t)]
  });
}
