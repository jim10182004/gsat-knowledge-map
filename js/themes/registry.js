// 3D 學習地圖的場景主題登錄表。所有主題共用同一套知識節點、題庫與作答資料，只換外觀。
// 每個主題模組要匯出：id、label、cameraSetup、build(ctx) → { buildings, labelY, bubbleY, placeHalo,
//   spawnBurst, syncProgress, setNodeStates, update, render, resize }（介面說明見 docs/3D主題介面.md）。
// 新增主題（例如 Forest World）：寫好 js/themes/<id>.js，在下面加一行即可。

export const THEMES = [
  { id: 'savanna', label: 'Savanna World', load: () => import('./savanna.js') },
  { id: 'neon', label: 'Neon City', load: () => import('./neon-city.js') },
  // 數學 A／B 的古文明場景（2026-11-15 取代原本的砂岩峽谷、湖畔森林，舊檔 math-scenes.js 保留未刪）
  { id: 'egypt', label: '埃及金字塔', load: () => import('./egypt.js') },
  { id: 'greece', label: '古希臘學院', load: () => import('./greece.js') },
  // 開發用：最簡單的測試場景，只用來驗證主題切換與學習狀態，網址加 ?dev=1 才會出現在選單
  { id: 'placeholder', label: '測試場景（開發用）', dev: true, load: () => import('./placeholder.js') }
  // 之後：{ id: 'forest', label: 'Forest World', load: () => import('./forest.js') }
];

export const DEFAULT_THEME = 'savanna';   // 2026-11-12 起預設是草原；選單可以切回 Neon City
const STORE = 'kg-map-theme';
const MATH_DEFAULTS = { 'math-a': 'egypt', 'math-b': 'greece' };

export const devMode = () => new URLSearchParams(location.search).get('dev') === '1';

// 明確指定場景優先。數學依圖譜記住選擇，其他圖譜沿用原有的場景偏好。
export function resolveTheme(graphId) {
  const want = new URLSearchParams(location.search).get('theme');
  const byId = (id) => THEMES.find((t) => t.id === id);
  if (want && byId(want)) return byId(want);
  let saved = null;
  const fallback = Object.hasOwn(MATH_DEFAULTS, graphId) ? MATH_DEFAULTS[graphId] : null;
  try { saved = localStorage.getItem(fallback ? `${STORE}:${graphId}` : STORE); } catch (e) { /* 無痕模式等情況可忽略 */ }
  const s = byId(saved);
  return s && !s.dev ? s : byId(fallback || DEFAULT_THEME);
}

export function rememberTheme(id, graphId) {
  const t = THEMES.find((x) => x.id === id);
  if (!t || t.dev) return;
  const key = Object.hasOwn(MATH_DEFAULTS, graphId) ? `${STORE}:${graphId}` : STORE;
  try { localStorage.setItem(key, id); } catch (e) { /* 可忽略 */ }
}

// 選單上要列出的主題：正式主題，加上開發模式時的開發用主題
export const menuThemes = () => THEMES.filter((t) => !t.dev || devMode());
