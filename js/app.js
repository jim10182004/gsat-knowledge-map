// 學生端知識圖譜介面：讀 data/graphs.js 的 window.KG_GRAPHS，畫成放射狀圖譜。
(function () {
  'use strict';

  // ── 圖示（線條風格，24×24）────────────────────────────
  const ICONS = {
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/>',
    chart: '<path d="M6 20v-7M12 20V5M18 20v-10" stroke-width="3.2"/>',
    boxplot: '<path d="M12 2v5M12 17v5M9 2h6M9 22h6"/><rect x="6" y="7" width="12" height="10" rx="1"/><path d="M6 12h12"/>',
    question: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
    bulb: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z"/><path d="M2 21c0-3 1.9-5.4 5.1-6"/>',
    users: '<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 3.1a4 4 0 0 1 0 7.8M21 21v-2a4 4 0 0 0-3-3.9"/>',
    landmark: '<path d="M3 21h18M5 18v-7M9.5 18v-7M14.5 18v-7M19 18v-7M2 11l10-7 10 7z"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    map: '<path d="M9 3 3 6v15l6-3 6 3 6-3V3l-6 3z"/><path d="M9 3v15M15 6v15"/>',
    mountain: '<path d="m3 20 6-11 4 6 2-3 6 8z"/>',
    cloud: '<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1 0 8z"/>',
    factory: '<path d="M2 21V10l6 4v-4l6 4V3h5l2 18z"/><path d="M6 17h2M11 17h2"/>',
    scale: '<path d="M12 3v18M8 21h8M4 7h16"/><path d="m4 7-3 6a3 3 0 0 0 6 0zM20 7l-3 6a3 3 0 0 0 6 0z"/>',
    coins: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    flag: '<path d="M5 22V3M5 4h13l-2.5 4.5L18 13H5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    sparkle: '<path d="M12 3l1.8 4.9L19 9.7l-5.2 1.8L12 16.5l-1.8-5L5 9.7l5.2-1.8z"/><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z"/>',
    external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    fit: '<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/>',
    minus: '<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/>',
    plus: '<circle cx="12" cy="12" r="10"/><path d="M8 12h8M12 8v8"/>'
  };

  const svg = (name) =>
    `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ` +
    `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

  // 節點裡的白色圖示（Cytoscape 只吃圖片，所以轉成 data URI）
  const iconUri = (name) =>
    'data:image/svg+xml;utf8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" ' +
      'stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
      ICONS[name] + '</svg>');

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  const $ = (id) => document.getElementById(id);
  const FONT = '"Noto Sans TC", "Microsoft JhengHei", sans-serif';

  // ── 把巢狀資料轉成 Cytoscape 元素（座標由 layout.js 算）──────
  function buildGraph(g) {
    const info = new Map();   // id → { raw, type, catId, parentId }
    const els = [];
    const node = (raw, type, pos, extra) => {
      els.push({
        group: 'nodes',
        data: Object.assign({ id: raw.id, label: raw.display || raw.label, type }, extra),
        position: pos
      });
    };
    const edge = (s, t, kind, cpd) => {
      els.push({
        group: 'edges',
        data: { id: `${kind}:${s}->${t}`, source: s, target: t, cpd },
        classes: kind
      });
    };

    const lay = window.KGLayout.layout(g);
    const pos = new Map(lay.nodes.map((nd) => [nd.raw.id, nd]));
    lay.nodes.forEach((nd) => {
      const { raw, type } = nd;
      info.set(raw.id, { raw, type, catId: nd.catId, parentId: nd.parentId });
      const extra = {};
      if (type !== 'center') extra.cat = nd.catId;
      if (type === 'sub') {
        // 標籤放在遠離類別的那一側，避免被連線穿過
        extra.labelPos = nd.y < pos.get(nd.parentId).y - 20 ? 'top' : 'bottom';
        if (raw.icon && ICONS[raw.icon]) extra.iconUri = iconUri(raw.icon);
      }
      node(raw, type, { x: nd.x, y: nd.y }, extra);
    });
    lay.edges.forEach(([s, t], i) => edge(s, t, 'belongs', i % 2 ? 13 : -13));

    (g.cross || []).forEach(([s, t], i) => {
      if (!info.has(s) || !info.has(t)) {
        console.warn(`[${g.id}] 跨類別連結找不到節點：${s} → ${t}`);
        return;
      }
      edge(s, t, 'cross', i % 2 ? 50 : -50);
    });

    return { info, els };
  }

  // ── Cytoscape 樣式 ─────────────────────────────────
  const STYLE = [
    {
      selector: 'node',
      style: {
        label: 'data(label)',
        'font-family': FONT,
        'text-wrap': 'wrap',
        'text-overflow-wrap': 'anywhere',
        'text-valign': 'center',
        'text-halign': 'center',
        'border-width': 4,
        'border-color': '#ffffff',
        'overlay-opacity': 0
      }
    },
    {
      selector: 'node[type="center"]',
      style: {
        width: 170, height: 170,
        'background-fill': 'radial-gradient',
        'background-gradient-stop-colors': '#C9AEFF #9C6CF8 #8350F0',
        'background-gradient-stop-positions': '0% 60% 100%',
        'border-width': 7,
        'border-color': '#E9DEFF',
        color: '#ffffff',
        'font-size': 32,
        'font-weight': 700,
        'text-max-width': 150,
        'line-height': 1.25
      }
    },
    {
      selector: 'node[type="category"]',
      style: {
        width: 122, height: 122,
        'background-color': '#2F7BF6',
        'border-width': 6,
        'border-color': '#DCE9FF',
        color: '#ffffff',
        'font-size': 21,
        'font-weight': 700,
        'text-max-width': 110,
        'line-height': 1.3
      }
    },
    {
      selector: 'node[type="sub"]',
      style: {
        width: 54, height: 54,
        'background-color': '#5FDDB9',
        'border-color': '#E3F8F1',
        color: '#334155',
        'font-size': 19,
        'text-valign': 'bottom',
        'text-margin-y': 8,
        'text-max-width': 160,
        'line-height': 1.3,
        'text-background-color': '#F2F5FB',
        'text-background-opacity': 0.85,
        'text-background-padding': 2,
        'text-background-shape': 'roundrectangle'
      }
    },
    { selector: 'node[labelPos="top"]', style: { 'text-valign': 'top', 'text-margin-y': -8 } },
    {
      selector: 'node[iconUri]',
      style: { 'background-image': 'data(iconUri)', 'background-width': '54%', 'background-height': '54%' }
    },
    {
      selector: 'edge',
      style: {
        width: 2,
        'line-color': '#5B93F5',
        'curve-style': 'unbundled-bezier',
        'control-point-distances': 'data(cpd)',
        'control-point-weights': 0.5
      }
    },
    {
      selector: 'edge.cross',
      style: {
        display: 'none',
        width: 2.2,
        'line-color': '#F59E0B',
        'line-style': 'dashed',
        'line-dash-pattern': [7, 5],
        'z-index': 5
      }
    },
    { selector: 'edge.cross.show', style: { display: 'element' } },
    { selector: 'node.hidden', style: { display: 'none' } },
    // 學生已完成這個節點的小測驗
    { selector: 'node.done', style: { 'border-color': '#22C55E', 'border-width': 6 } },
    {
      selector: 'node.hover',
      style: { 'underlay-color': '#93C5FD', 'underlay-padding': 6, 'underlay-opacity': 0.55, 'underlay-shape': 'ellipse' }
    },
    {
      selector: 'node.related',
      style: { 'underlay-color': '#F59E0B', 'underlay-padding': 6, 'underlay-opacity': 0.6, 'underlay-shape': 'ellipse' }
    },
    {
      selector: 'node.selected',
      style: { 'underlay-color': '#3B37D8', 'underlay-padding': 5, 'underlay-opacity': 1, 'underlay-shape': 'ellipse' }
    },
    { selector: 'node[type="sub"].selected', style: { color: '#1E293B' } }
  ];

  // ── 狀態 ──────────────────────────────────────────
  const graphs = window.KG_GRAPHS || [];
  const graphById = new Map(graphs.map((g) => [g.id, g]));
  const built = new Map(graphs.map((g) => [g.id, buildGraph(g)]));

  let cy;
  let current = null;       // 目前顯示的圖譜資料
  let info = new Map();     // 目前圖譜的節點索引
  let selectedId = null;
  let baseZoom = 1;         // 「符合畫面」時的縮放 = 100%
  let showAllCross = false;
  const hiddenCats = new Set();

  // ── 節點選取與詳情 ──────────────────────────────────
  function selectNode(id, opts = {}) {
    const n = cy.getElementById(id);
    if (n.empty()) return;
    const meta = info.get(id);
    if (meta.catId && hiddenCats.has(meta.catId)) toggleCategory(meta.catId);

    cy.nodes('.selected').removeClass('selected');
    n.addClass('selected');
    selectedId = id;
    refreshCross();
    renderDetail(id);
    if (opts.pan) cy.animate({ center: { eles: n }, duration: 350, easing: 'ease-in-out-cubic' });
  }

  function refreshCross() {
    cy.edges('.cross').forEach((e) => {
      const on = showAllCross || e.source().id() === selectedId || e.target().id() === selectedId;
      e.toggleClass('show', on);
    });
  }

  function crossNeighbors(id) {
    return cy.getElementById(id).connectedEdges('.cross').connectedNodes().filter((x) => x.id() !== id);
  }

  function pathOf(id) {
    const labels = [];
    let meta = info.get(id);
    while (meta && meta.parentId) {
      meta = info.get(meta.parentId);
      labels.unshift(meta.raw.label);
    }
    return labels.join(' › ');
  }

  function linkItem(item) {
    const icon = svg(item.icon || 'doc');
    const label = `<span>${esc(item.label)}</span>`;
    const sub = item.sub ? `<span class="sub">${esc(item.sub)}</span>` : '';
    if (item.target && info.has(item.target)) {
      return `<li><button type="button" class="link-item" data-target="${esc(item.target)}">${icon}${label}${sub}</button></li>`;
    }
    if (item.graph && graphById.has(item.graph)) {
      return `<li><button type="button" class="link-item" data-graph="${esc(item.graph)}">${icon}${label}${sub}</button></li>`;
    }
    return `<li><div class="link-item">${icon}${label}${sub}</div></li>`;
  }

  function renderSection(sec) {
    const title = `<h4>${sec.icon ? svg(sec.icon) : ''}${esc(sec.title || '')}</h4>`;
    if (sec.type === 'links') {
      return `<section class="dsec">${title}<ul class="links">${sec.items.map(linkItem).join('')}</ul></section>`;
    }
    const note = sec.note ? `<p class="note">${esc(sec.note)}</p>` : '';
    if (sec.type === 'code') {
      const output = sec.output
        ? `<div class="out-label">執行結果</div><pre class="out"><code>${esc(sec.output)}</code></pre>` : '';
      return `<section class="dsec">${title}<pre><code>${esc(sec.code)}</code></pre>${output}${note}</section>`;
    }
    if (sec.type === 'table') {
      const head = `<tr>${sec.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>`;
      const body = sec.rows.map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('');
      return `<section class="dsec">${title}<div class="table-scroll"><table class="info-table">` +
        `<thead>${head}</thead><tbody>${body}</tbody></table></div>${note}</section>`;
    }
    if (sec.type === 'list') {
      const tag = sec.ordered ? 'ol' : 'ul';
      return `<section class="dsec">${title}<${tag} class="plain-list">` +
        `${sec.items.map((i) => `<li>${esc(i)}</li>`).join('')}</${tag}>${note}</section>`;
    }
    if (sec.type === 'chart' || sec.type === 'dataset') {
      if (!window.KGCharts || !window.IRIS) {
        return `<section class="dsec">${title}<p class="note">無法載入 iris 資料（data/iris.js）。</p></section>`;
      }
      if (sec.type === 'chart') {
        return `<section class="dsec">${title}<div class="chart">${window.KGCharts[sec.kind](sec.variable, sec)}</div>${note}</section>`;
      }
      const options = ['all', ...window.KGCharts.SPECIES].map((s) =>
        `<option value="${s}">${s === 'all' ? '全部品種' : `${s}（${window.KGCharts.ZH[s]}）`}</option>`).join('');
      return `<section class="dsec">${title}<div class="ds-tools">` +
        `<select class="ds-filter" aria-label="篩選品種">${options}</select>` +
        `<button type="button" class="ds-download">下載 CSV</button></div>` +
        `<div class="ds-wrap">${window.KGCharts.datasetTable('all')}</div>` +
        `<p class="note ds-count">共 ${window.IRIS.rows.length} 筆</p>${note}</section>`;
    }
    // 文字段落可以用換行分段
    const paras = String(sec.text || '').split('\n').filter(Boolean).map((t) => `<p>${esc(t)}</p>`).join('');
    return `<section class="dsec">${title}${paras}${note}</section>`;
  }

  // 沒有手寫 sections 的節點，從圖譜結構自動產生
  function autoSections(id, meta) {
    if (meta.type === 'center') {
      return [{
        type: 'links', title: '核心類別',
        items: current.categories.map((c) => ({ label: c.label, icon: 'link', target: c.id }))
      }];
    }
    if (meta.type === 'category') {
      return [{
        type: 'links', title: '子類別',
        items: (meta.raw.children || []).map((k) => ({ label: k.label, icon: k.icon || 'doc', target: k.id }))
      }];
    }
    const items = crossNeighbors(id).map((nb) => {
      const m = info.get(nb.id());
      return { label: m.raw.label, icon: m.raw.icon || 'link', target: nb.id(), sub: info.get(m.catId).raw.label };
    });
    return items.length ? [{ type: 'links', title: '跨類別連結', items }] : [];
  }

  function renderDetail(id) {
    const meta = info.get(id);
    const raw = meta.raw;
    const bubbleIcon = raw.icon ? svg(raw.icon) : '';
    const crumb = pathOf(id);
    const desc = raw.desc
      ? `<p class="desc">${esc(raw.desc)}</p>`
      : (raw.sections ? '' : '<p class="desc muted">（尚無說明）</p>');
    const sections = (raw.sections || autoSections(id, meta)).map(renderSection).join('') +
      (window.KGQuiz ? window.KGQuiz.sectionHtml(current.id, id) : '');
    const action = raw.action
      ? `<button type="button" class="action-btn" id="detail-action">${svg(raw.action.icon || 'link')}${esc(raw.action.label)}</button>`
      : '';

    $('detail-body').innerHTML =
      (crumb ? `<div class="crumb">${esc(crumb)}</div>` : '') +
      `<div class="detail-head"><span class="bubble ${meta.type}">${bubbleIcon}</span><h3>${esc(raw.label)}</h3></div>` +
      desc + sections + action;

    if (raw.action) $('detail-action').addEventListener('click', () => runAction(id, raw.action));
    $('detail-body').parentElement.scrollTop = 0;
  }

  // ── 小測驗進度（js/quiz.js）────────────────────────
  function markDone() {
    if (!window.KGQuiz) return;
    cy.nodes().forEach((n) => n.toggleClass('done', window.KGQuiz.isDone(current.id, n.id())));
  }

  function refreshQuiz() {
    if (!window.KGQuiz) return;
    const g = current;
    window.KGQuiz.ensure(g.id).then(() => {
      if (current !== g) return;
      markDone();
      if (selectedId) renderDetail(selectedId);
    });
  }

  if (window.KGQuiz) {
    window.KGQuiz.onChange((kind) => (kind === 'login' ? refreshQuiz() : markDone()));
  }

  function runAction(id, action) {
    if (action.type === 'focus-related') {
      const rel = crossNeighbors(id);
      if (rel.empty()) return toast('這個節點沒有跨類別連結');
      cy.nodes('.related').removeClass('related');
      rel.addClass('related');
      cy.animate({ fit: { eles: rel.union(cy.getElementById(id)), padding: 90 }, duration: 450 });
      setTimeout(() => rel.removeClass('related'), 2200);
    } else if (action.type === 'select') {
      selectNode(action.target, { pan: true });
    } else if (action.type === 'open-graph') {
      loadGraph(action.graph);
    } else if (action.type === 'toast') {
      toast(action.message);
    }
  }

  $('detail-body').addEventListener('change', (e) => {
    if (!e.target.matches('.ds-filter')) return;
    const sec = e.target.closest('.dsec');
    sec.querySelector('.ds-wrap').innerHTML = window.KGCharts.datasetTable(e.target.value);
    sec.querySelector('.ds-count').textContent = `共 ${window.KGCharts.datasetRows(e.target.value).length} 筆`;
  });

  $('detail-body').addEventListener('click', (e) => {
    if (e.target.closest('.ds-download')) {
      const url = URL.createObjectURL(new Blob([window.KGCharts.csv()], { type: 'text/csv' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: 'iris.csv' });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    const btn = e.target.closest('.link-item[data-target], .link-item[data-graph]');
    if (!btn) return;
    if (btn.dataset.target) selectNode(btn.dataset.target, { pan: true });
    else loadGraph(btn.dataset.graph);
  });

  // ── 類別顯示／隱藏 ──────────────────────────────────
  function toggleCategory(catId) {
    const hide = !hiddenCats.has(catId);
    if (hide) hiddenCats.add(catId); else hiddenCats.delete(catId);
    cy.nodes(`[cat="${catId}"]`).toggleClass('hidden', hide);
    const btn = document.querySelector(`#cat-legend button[data-cat="${catId}"]`);
    if (btn) btn.setAttribute('aria-pressed', String(!hide));
    if (hide && selectedId && info.get(selectedId).catId === catId) selectNode(current.center.id);
  }

  // ── 搜尋（跨所有圖譜）──────────────────────────────
  let results = [];
  let activeIdx = 0;

  function runSearch() {
    const q = $('search').value.trim().toLowerCase();
    const list = $('search-results');
    if (!q) { list.hidden = true; results = []; return; }
    results = [];
    for (const g of graphs.filter((x) => x.subject === current.subject)) {   // 只搜同一科
      for (const [id, meta] of built.get(g.id).info) {
        if (meta.raw.label.toLowerCase().includes(q)) results.push({ graph: g, id, meta });
      }
    }
    // 目前圖譜的結果排前面
    results.sort((a, b) => (b.graph === current) - (a.graph === current));
    results = results.slice(0, 8);
    activeIdx = 0;
    list.innerHTML = results.length
      ? results.map((r, i) => {
        const where = r.graph === current ? '' : `${r.graph.tabLabel}・`;
        const cat = r.meta.catId ? built.get(r.graph.id).info.get(r.meta.catId).raw.label : '中心主題';
        return `<li><button type="button" data-i="${i}" class="${i === 0 ? 'active' : ''}">` +
          `<span>${esc(r.meta.raw.label)}</span><small>${esc(where + cat)}</small></button></li>`;
      }).join('')
      : '<li class="empty">找不到符合的概念或資源</li>';
    list.hidden = false;
  }

  function pickResult(i) {
    const r = results[i];
    if (!r) return;
    if (r.graph !== current) loadGraph(r.graph.id, r.id);
    else selectNode(r.id, { pan: true });
    $('search').value = '';
    $('search-results').hidden = true;
    $('search').blur();
  }

  $('search').addEventListener('input', runSearch);
  $('search').addEventListener('keydown', (e) => {
    const buttons = $('search-results').querySelectorAll('button');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!buttons.length) return;
      e.preventDefault();
      activeIdx = (activeIdx + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons.forEach((b, i) => b.classList.toggle('active', i === activeIdx));
    } else if (e.key === 'Enter') {
      pickResult(activeIdx);
    } else if (e.key === 'Escape') {
      $('search').value = '';
      $('search-results').hidden = true;
    }
  });
  $('search').addEventListener('blur', () => setTimeout(() => { $('search-results').hidden = true; }, 150));
  $('search-results').addEventListener('mousedown', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    e.preventDefault();
    pickResult(Number(btn.dataset.i));
  });

  // ── 縮放 ──────────────────────────────────────────
  function setZoom(level) {
    const l = Math.min(cy.maxZoom(), Math.max(cy.minZoom(), level));
    cy.zoom({ level: l, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } });
  }

  function updateZoomUI() {
    const pct = Math.round((cy.zoom() / baseZoom) * 100);
    $('zoom-slider').value = pct;
    $('zoom-label').textContent = `${pct}%`;
  }

  function fitAll(animate) {
    const eles = cy.elements(':visible');
    const padding = Math.min(40, Math.min(cy.width(), cy.height()) * 0.065);
    if (animate) cy.animate({ fit: { eles, padding }, duration: 350 });
    else cy.fit(eles, padding);
  }

  $('zoom-fit').addEventListener('click', () => fitAll(true));
  $('zoom-in').addEventListener('click', () => setZoom(cy.zoom() * 1.2));
  $('zoom-out').addEventListener('click', () => setZoom(cy.zoom() / 1.2));
  $('zoom-slider').addEventListener('input', (e) => setZoom((baseZoom * Number(e.target.value)) / 100));

  // ── 切換圖譜 ──────────────────────────────────────
  function loadGraph(gid, selectId) {
    const g = graphById.get(gid) || graphs[0];
    current = g;
    info = built.get(g.id).info;
    hiddenCats.clear();
    selectedId = null;

    cy.elements().remove();
    cy.add(built.get(g.id).els);

    $('graph-title').textContent = g.title;
    $('graph-subtitle').textContent = g.subtitle || '';
    $('detail-heading').textContent = g.detailHeading || '概念詳情';
    $('cat-count').textContent = `核心類別（${g.categories.length}）`;
    document.title = `${g.title}｜知識圖譜`;

    // 上方分頁只列同一科的圖譜
    $('graph-tabs').innerHTML = graphs.filter((x) => x.subject === g.subject).map((x) =>
      `<button type="button" role="tab" data-graph="${esc(x.id)}" aria-selected="${x.id === g.id}">` +
      `${esc(x.tabLabel || x.title)}</button>`).join('');
    // 分頁多到要捲動時，把目前這張捲進可見範圍（只捲分頁列，不動整頁）
    const tabsEl = $('graph-tabs');
    const activeTab = tabsEl.querySelector('[aria-selected="true"]');
    if (activeTab) {
      tabsEl.scrollLeft = activeTab.offsetLeft - (tabsEl.clientWidth - activeTab.offsetWidth) / 2 - tabsEl.offsetLeft;
    }
    const subject = (window.KG_SUBJECTS || []).find((s) => s.id === g.subject);
    $('subject-name').textContent = subject ? subject.name : '';
    if ($('map-link')) $('map-link').href = `map.html?graph=${encodeURIComponent(g.id)}`;
    $('ai-btn').hidden = !g.aiTask;

    $('cat-legend').innerHTML = g.categories.map((c) =>
      `<li><button type="button" data-cat="${esc(c.id)}" aria-pressed="true"><span class="ring"></span>${esc(c.label)}</button></li>`
    ).join('');

    const card = $('info-card');
    if (g.infoCard) {
      card.innerHTML = `<h3>${esc(g.infoCard.title)}</h3>` + g.infoCard.lines.map((l) => `<p>${esc(l)}</p>`).join('');
      card.hidden = false;
    } else {
      card.hidden = true;
    }

    fitAll(false);
    baseZoom = cy.zoom();
    updateZoomUI();
    const target = selectId && info.has(selectId) ? selectId : null;
    selectNode(target || g.initialSelected || g.center.id, { pan: Boolean(target) });
    refreshQuiz();

    if (location.hash.slice(1) !== g.id) history.replaceState(null, '', `#${g.id}`);
  }

  $('cat-legend').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-cat]');
    if (btn) toggleCategory(btn.dataset.cat);
  });

  $('show-all-cross').addEventListener('change', (e) => {
    showAllCross = e.target.checked;
    refreshCross();
  });

  // ── 其他 ──────────────────────────────────────────
  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  $('ai-btn').addEventListener('click', () => {
    if (location.protocol === 'file:') return toast('AI 學習空間需要執行 server.py 再開啟');
    location.href = `learn.html?task=${encodeURIComponent(current.aiTask)}`;
  });

  document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = svg(el.dataset.icon); });

  // ── 啟動 ──────────────────────────────────────────
  if (!window.cytoscape) {
    document.querySelector('.graph-area').innerHTML =
      '<p style="padding:24px">無法載入 Cytoscape.js，請確認網路連線。</p>';
    return;
  }
  if (!graphs.length) {
    document.querySelector('.graph-area').innerHTML = '<p style="padding:24px">data/graphs.js 沒有任何圖譜資料。</p>';
    return;
  }

  $('graph-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-graph]');
    if (btn && btn.dataset.graph !== current.id) loadGraph(btn.dataset.graph);
  });

  cy = cytoscape({
    container: $('cy'),
    style: STYLE,
    minZoom: 0.1,
    maxZoom: 3,
    autoungrabify: true,
    boxSelectionEnabled: false,
    selectionType: 'single'
  });

  cy.on('tap', 'node', (e) => selectNode(e.target.id()));
  cy.on('mouseover', 'node', (e) => { e.target.addClass('hover'); $('cy').style.cursor = 'pointer'; });
  cy.on('mouseout', 'node', (e) => { e.target.removeClass('hover'); $('cy').style.cursor = ''; });
  cy.on('zoom', updateZoomUI);

  // 圖譜區大小改變時重新符合畫面，並重新定義 100%
  let resizeTimer;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      cy.resize();
      fitAll(false);
      baseZoom = cy.zoom();
      updateZoomUI();
    }, 300);
  }).observe($('cy'));

  // 網址可以是 #圖譜id 或 #圖譜id/節點id（進度地圖的「去作答這個節點」會用到）
  const parseHash = () => location.hash.slice(1).split('/').map(decodeURIComponent);

  window.addEventListener('hashchange', () => {
    const [gid, nodeId] = parseHash();
    if (!graphById.has(gid)) return;
    if (gid !== current.id) loadGraph(gid, nodeId);
    else if (nodeId && info.has(nodeId)) selectNode(nodeId, { pan: true });
  });

  loadGraph(...parseHash());
})();
