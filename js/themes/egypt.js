// 埃及金字塔主題（數學 A 預設）：午後金色陽光下的沙漠與尼羅河谷。
// 中央大金字塔＝知識中心；七種古蹟＝類別；子節點是一座座小金字塔，完成的人越多蓋得越高，表現良好時放上金色塔尖。
import * as THREE from 'three';
import { doneCount } from '../learning-state.js';
import { V, createWorld, sandRipples, buildSky, buildLights, buildClouds, buildTerrain, buildWater, buildPaths, makeTheme, glowTexture, categoryColors, boxAt, frustum } from './ancient/common.js';
import { buildEgyptMonuments, CAT_COLORS, CENTER_COLOR } from './egypt/monuments.js';
import { buildEgyptScenery, egyptRelief, egyptGround, nileDist } from './egypt/scenery.js';
import { buildBirds } from './savanna/birds.js';

export const id = 'egypt';
export const label = '埃及金字塔';

const PAL = {
  zenith: '#3F78B6', skyMid: '#93B9D8', horizon: '#F3D3A3', sunGlow: '#FFD48A',
  fog: '#EDD2A8', fogRange: [2000, 6200],
  skyLight: '#D3E2F2', groundLight: '#C9A06A', hemi: 1.15, sunLight: '#FFE1AE', sunIntensity: 2.75, exposure: 1.0,
  fillLight: '#C3D4EE',
  waterDeep: '#1E5A66', waterShallow: '#3B8580', waterSky: '#A8C8DA'
};
// 陽光從左前方斜照：金字塔朝向鏡頭的兩面受光，影子落在右後方
const SUN_DIR = V(-0.62, 0.5, 0.6).normalize();

const NARROW = innerWidth < 700;
export const cameraSetup = {
  fov: 42, near: 2, far: 9000,
  home: NARROW ? [0, 1500, 1900] : [230, 620, 1240],
  target: NARROW ? [0, 0, 260] : [130, 40, -60],
  start: [1500, 900, 2300],   // 開場從尼羅河方向飛進來
  controls: { maxPolarAngle: 1.36, minDistance: 140, maxDistance: 2100 },
  explore: {
    eye: 48, minDistance: 60, maxDistance: 520, minPolarAngle: 1.0, maxPolarAngle: 1.66, speed: 180, radius: 2300,
    viewpoints: [
      { name: '金字塔廣場', cam: [330, 26, 400], look: [40, 80, 30] },
      { name: '尼羅河畔', cam: [1100, 26, 520], look: [1330, 30, 120] },
      { name: '沙丘商隊', cam: [-1040, 34, 580], look: [-1450, 30, 250] },
      { name: '綠洲', cam: [-800, 30, -560], look: [-1060, 30, -770] }
    ]
  }
};

// 學生小人：亞麻頭巾（自己是金色頭巾）
const PEOPLE = {
  shirts: ['#F1E6CF', '#D9C49B', '#C0503A', '#2F8F9D', '#E8D7B0', '#3E6FB0', '#D9952B', '#F4EEDC'],
  pants: '#8A6E4A',
  glow: 0.1,
  beam: false,
  accessories: [
    { geo: frustum(8.6, 7.4, 3, { y: 16.4 }), color: '#F2E6CC', meColor: '#F2C230' },
    { geo: boxAt(6.6, 6, 1.4, 0, 11.4, -3.4), color: '#F2E6CC', meColor: '#F2C230' }
  ]
};

const dot = (bg, extra = '') => `<span class="lg-dot" style="background:${bg};${extra}"></span>`;
function legend(mode) {
  return [
    '<strong>埃及金字塔</strong>',
    mode === 'student' ? `<div>${dot('#F2C230')}金色頭巾、腳下有光圈＝你</div>` : '',
    `<div>${dot('#F1E6CF')}戴頭巾的人＝練習中的${mode === 'student' ? '人（匿名）' : '學生'}，站在最近作答的節點旁</div>`,
    `<div>${dot('#D9B57C', 'border-radius:2px;clip-path:polygon(50% 0,100% 100%,0 100%)')}小金字塔越高＝完成這個節點的人越多</div>`,
    `<div>${dot('#F2C14E', 'box-shadow:0 0 6px #F2C14E')}金色塔尖與光點＝表現良好</div>`,
    `<div>${dot('#FF9A3C', 'box-shadow:0 0 6px #FF9A3C')}青銅火盆＝需要複習</div>`,
    `<div>${dot('#EFE2C4', 'border-radius:2px')}旁邊散落石塊＝資料不足，再多答幾題</div>`,
    `<div>${dot('rgba(255,255,255,0.25)', 'border:1px solid rgba(255,255,255,0.5)')}沒有裝飾＝還沒有作答</div>`,
    `<div>${dot('var(--accent, #F2B04A)', 'width:9px;height:9px;border:2px solid #FFF6E4')}小圓點＝離得較遠或被擋住的節點，指著就會展開</div>`,
    '<div class="lg-credits"><a href="assets/credits.html" target="_blank" rel="noopener">3D 素材授權與來源</a></div>'
  ].join('');
}

export function build(ctx) {
  const { renderer, scene, lay, nodeById, pickables, SMALL_SCREEN: small } = ctx;
  const world = createWorld(lay, nodeById, { relief: egyptRelief, water: nileDist, bank: 70 });
  const glowTex = glowTexture();
  const colorOf = categoryColors(lay, CENTER_COLOR, CAT_COLORS);
  const clearings = cameraSetup.explore.viewpoints.map((v) => [v.cam[0], v.cam[2]]);

  buildSky(scene, PAL, SUN_DIR);
  const sun = buildLights(scene, renderer, small, PAL, SUN_DIR);
  const clouds = buildClouds(scene, { under: '#F0D9BC', count: 6, height: 1150 });
  buildTerrain(scene, world, small, egyptGround, { detail: sandRipples, tile: 70 });
  const water = buildWater(scene, PAL, SUN_DIR);
  buildPaths(scene, world, { colors: ['#E8D5AC', '#DCC596', '#EFDDB8', '#D4BC8A'], edge: '#B4935F' });

  const scenery = buildEgyptScenery(scene, world, small, clearings);
  const birds = buildBirds(scene, small);
  const monuments = buildEgyptMonuments(scene, ctx, world, pickables, glowTex, colorOf);

  return makeTheme(ctx, {
    world, sun, sunDir: SUN_DIR, small, NARROW, cameraSetup, water,
    buildings: monuments.buildings, sites: monuments.sites, occluders: monuments.occluders,
    fog: { overview: PAL.fogRange, explore: [750, 4600] },
    bloom: [0.3, 0.5, 0.92], grade: { warm: 0.05, vignette: 0.3, sat: 1.04 },
    people: PEOPLE, legend, doneCount,
    focusOf: (b) => (b.node.type === 'center' ? { y: 70, dist: 900 }
      : b.node.type === 'category' ? { y: 30, dist: 620 } : { y: 10, dist: 440 }),
    updaters: [(dt, t) => clouds.update(t), scenery.update, (dt, t) => birds.update(t, dt), (dt, t) => monuments.update(t)]
  });
}
