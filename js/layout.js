// 放射狀座標：知識圖譜（app.js）和老師端 3D 城市（teacher.js）共用，兩邊的位置會一致。
window.KGLayout = (function () {
  'use strict';

  const R_CATEGORY = 310;     // 中心 → 類別
  const R_SUB_INNER = 490;
  const R_SUB_OUTER = 660;
  const SECTOR_FILL = 0.9;    // 每組節點保留扇區邊界的空隙
  const rad = (d) => (d * Math.PI) / 180;

  // 回傳 nodes: [{ raw, type, x, y, catId, parentId }]、edges: [[父, 子]]
  function layout(g) {
    const nodes = [{ raw: g.center, type: 'center', x: 0, y: 0 }];
    const edges = [];
    const sector = 360 / g.categories.length;
    g.categories.forEach((cat, ci) => {
      // 第一個類別在左上，順時針排列（與簡報相同）
      const angle = -126 + ci * sector;
      const a = rad(angle);
      const cx = R_CATEGORY * Math.cos(a);
      const cy = R_CATEGORY * Math.sin(a);
      nodes.push({ raw: cat, type: 'category', x: cx, y: cy, catId: cat.id, parentId: g.center.id });
      edges.push([g.center.id, cat.id]);

      const kids = cat.children || [];
      const m = kids.length;
      kids.forEach((k, i) => {
        const ka = rad(angle + sector * SECTOR_FILL * ((i + 0.5) / m - 0.5));
        // 同扇區有較多節點時，交錯內外兩圈，讓相鄰標籤有更多空間。
        const r = m > 2 && i % 2 === 0 ? R_SUB_OUTER : R_SUB_INNER;
        nodes.push({
          raw: k, type: 'sub',
          x: r * Math.cos(ka), y: r * Math.sin(ka),
          catId: cat.id, parentId: cat.id
        });
        edges.push([cat.id, k.id]);
      });
    });
    return { nodes, edges };
  }

  return { layout };
})();
