// 節點標籤排版：每一幀決定每個標籤要「完整顯示」「縮成小圓點」或「隱藏」，以及放在哪裡。
//
// 規則（由上到下優先）：
//   1. 重要性排序：選取中 > 滑鼠指著 > 中心主題 > 核心類別 > 子節點；同級的越近越優先。
//   2. 鏡頭距離（LOD）：主題的 labelLod(b, dist, mode) 決定遠處的子節點先縮成小圓點、再遠就隱藏。
//   3. 遮擋：被地形或大樹擋住的標籤縮成半透明小圓點（主題提供 occluded()，每幀只檢查幾個，分攤成本）。
//   4. 碰撞：依重要性逐一放置，跟已放好的標籤或介面（上方列、右側面板、圖例）重疊就試其他位置，
//      都放不下就縮成小圓點，小圓點也放不下才隱藏。
//   5. 邊界：錨點在面板後面或畫面外就隱藏；標籤超出可見區域就往內推（選取中的標籤一定留在可見區域內）。
//   小圓點可以點選；滑鼠移上去會展開完整標籤。上一幀完整顯示的標籤優先維持原位，避免畫面跳動。

const PAD = 4;              // 標籤之間的最小間距（px）
const DOT = 14;             // 小圓點大小（px）
const BASE = { center: 600, category: 300, sub: 100 };
const OBSTACLES = '.hud-top, .legend-card, .side, .view-switch, .explore-hint';

export function createLabelLayout({ camera, project, items, lod, occluded }) {
  // items: [{ id, el, type, anchor: () => Vector3 }]
  const state = new Map(items.map((it) => [it.id, { it, w: 0, h: 0, mode: 'full', slot: 0, occ: false, x: -1e4, y: -1e4 }]));
  let frameNo = 0;
  let occCursor = 0;
  let obstacles = [];
  let view = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  let obstaclesDirty = true;

  // 量每個標籤的寬高（文字更新後呼叫；量的時候先拿掉小圓點樣式）
  function measure() {
    state.forEach((s) => {
      s.it.el.classList.remove('mini', 'occ', 'hide');
      s.it.el.style.display = '';
      s.mode = 'full';   // 跟 DOM 同步，下一幀才會重新套用 class
    });
    state.forEach((s) => {
      s.w = s.it.el.offsetWidth;
      s.h = s.it.el.offsetHeight;
    });
  }

  // 介面元素（面板、上方列、圖例）的位置：視窗大小改變或每 30 幀重算一次
  function readObstacles() {
    obstacles = [];
    view = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    document.querySelectorAll(OBSTACLES).forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || getComputedStyle(el).visibility === 'hidden') return;
      const box = { x: r.left - 6, y: r.top - 6, w: r.width + 12, h: r.height + 12 };
      obstacles.push(box);
      // 右側（或手機下方）面板把可見區域切掉
      if (el.classList.contains('side')) {
        if (r.left > innerWidth * 0.45) view.right = Math.min(view.right, r.left - 8);
        else if (r.top > innerHeight * 0.3) view.bottom = Math.min(view.bottom, r.top - 8);
      }
    });
  }
  addEventListener('resize', () => { obstaclesDirty = true; });

  const hit = (a, b) => a.x < b.x + b.w + PAD && a.x + a.w + PAD > b.x && a.y < b.y + b.h + PAD && a.y + a.h + PAD > b.y;
  const free = (r, placed) => {
    for (let i = 0; i < placed.length; i++) if (hit(r, placed[i])) return false;
    return true;
  };
  const inView = (x, y) => x >= view.left && x <= view.right && y >= view.top && y <= view.bottom;

  function update({ selected, hovered, mode }) {
    frameNo++;
    if (obstaclesDirty || frameNo % 30 === 0) { readObstacles(); obstaclesDirty = false; }

    // 遮擋檢查：每幀只檢查 4 個，輪流（約 0.1 秒內全部更新一次）
    if (occluded) {
      const list = items;
      for (let k = 0; k < Math.min(4, list.length); k++) {
        const it = list[occCursor++ % list.length];
        state.get(it.id).occ = occluded(it);
      }
    }

    const cands = [];
    state.forEach((s) => {
      const { it } = s;
      const p = it.anchor();
      const sc = project(p);
      const isSel = selected === it.id;
      s.next = 'hide';
      if (!sc) return;
      const dist = camera.position.distanceTo(p);
      let want = lod ? lod(it, dist, mode) : 'full';
      if (isSel || hovered === it.id) want = 'full';
      if (want === 'hidden') return;
      // 錨點在面板後面或畫面外：不顯示（選取中的例外，下面會推回可見區域）
      if (!isSel && !inView(sc.x, sc.y)) return;
      if (!isSel && s.occ) want = 'mini';
      let pri = (BASE[it.type] || 100) - dist * 0.02;
      if (isSel) pri += 10000;
      else if (hovered === it.id) pri += 5000;
      if (s.mode === 'full') pri += 12;   // 遲滯：已經顯示的維持住，避免閃爍
      cands.push({ s, sc, want, pri, isSel });
    });
    cands.sort((a, b) => b.pri - a.pri);

    const placed = obstacles.slice();
    for (const c of cands) {
      const { s, sc } = c;
      let done = false;
      if (c.want === 'full') {
        const { w, h } = s;
        // 候選位置：正上方、再往上一層、往左、往右（上一幀用的位置先試）
        const slots = [[0, 0], [0, -(h + 6)], [-w * 0.42, -2], [w * 0.42, -2]];
        const order = [s.slot, ...[0, 1, 2, 3].filter((i) => i !== s.slot)];
        for (const i of order) {
          let x = sc.x - w / 2 + slots[i][0];
          const y = sc.y - h - 4 + slots[i][1];
          // 超出可見區域的左右邊界就往內推（推太多就不算）
          const nx = Math.min(Math.max(x, view.left + 4), view.right - w - 4);
          if (Math.abs(nx - x) > w * 0.6 && !c.isSel) continue;
          x = nx;
          const r = { x, y: Math.max(y, view.top + 4), w, h };
          if (c.isSel || free(r, placed)) {
            placed.push(r);
            s.next = 'full'; s.slot = i; s.x = r.x; s.y = r.y;
            done = true;
            break;
          }
        }
      }
      if (!done) {
        // 小圓點：錨點正上方，被擋到就試下方、左、右
        const spots = [[0, -DOT / 2 - 2], [0, DOT / 2 + 4], [-DOT - 4, -DOT / 2], [DOT + 4, -DOT / 2]];
        for (const [dx, dy] of spots) {
          const r = { x: sc.x - DOT / 2 + dx, y: sc.y - DOT / 2 + dy, w: DOT, h: DOT };
          if (r.x + DOT > view.right || r.y + DOT > view.bottom) continue;
          if (free(r, placed)) {
            placed.push(r);
            s.next = s.occ ? 'occ' : 'mini'; s.x = r.x; s.y = r.y;
            break;
          }
        }
      }
    }

    // 寫入 DOM（只改有變的 class）
    state.forEach((s) => {
      const el = s.it.el;
      const m = s.next;
      if (m !== s.mode) {
        el.classList.toggle('mini', m === 'mini' || m === 'occ');
        el.classList.toggle('occ', m === 'occ');
        el.classList.toggle('hide', m === 'hide');
        s.mode = m;
      }
      if (m !== 'hide') el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`;
    });
  }

  // 開發用：目前各種顯示狀態的數量與是否有完整標籤互相重疊
  function stats() {
    const out = { full: 0, mini: 0, occ: 0, hide: 0, overlaps: 0, outside: 0 };
    const rects = [];
    state.forEach((s) => {
      out[s.mode] = (out[s.mode] || 0) + 1;
      if (s.mode === 'full') rects.push({ x: s.x, y: s.y, w: s.w, h: s.h });
    });
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) out.overlaps++;
      }
      if (rects[i].x + rects[i].w > view.right + 1) out.outside++;
    }
    return out;
  }

  return { measure, update, stats, refreshObstacles: () => { obstaclesDirty = true; } };
}
