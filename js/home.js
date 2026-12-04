// 首頁：列出科目與各科的圖譜；有作答過的人顯示自己的完成進度。
(function () {
  'use strict';

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const subjects = window.KG_SUBJECTS || [];
  const graphs = window.KG_GRAPHS || [];
  const online = location.protocol !== 'file:';

  let student = null;
  try { student = JSON.parse(localStorage.getItem('kg-student')); } catch (e) { student = null; }

  // 圖譜裡有幾個概念（子類別節點）
  const conceptCount = (g) => g.categories.reduce((n, c) => n + (c.children || []).length, 0);

  function card(s) {
    const own = graphs.filter((g) => g.subject === s.id);
    const ready = s.status === 'ready' && own.length;
    const links = ready
      ? `<ul class="graph-links">${own.map((g) =>
        `<li><a href="index.html#${encodeURIComponent(g.id)}" data-graph="${esc(g.id)}">` +
        `<span class="gname">${esc(g.tabLabel || g.title)}</span>` +
        `<span class="gmeta">${conceptCount(g)} 個概念</span>` +
        `<span class="gprog" hidden></span></a></li>`).join('')}</ul>`
      : '<p class="soon">內容製作中</p>';
    return `<article class="subject-card${ready ? '' : ' is-soon'}" style="--accent:${esc(s.color)}">
      <div class="card-top"><span class="dot-accent"></span><h3>${esc(s.name)}</h3></div>
      <p class="card-desc">${esc(s.desc)}</p>${links}</article>`;
  }

  document.getElementById('subject-grid').innerHTML = subjects.filter((s) => !s.project).map(card).join('');
  const projects = subjects.filter((s) => s.project);
  document.getElementById('project-grid').innerHTML = projects.map(card).join('');
  // 沒有專題時（例如線上版不放資料素養專題）整區隱藏
  const projectSec = document.getElementById('project-grid').closest('section');
  if (projectSec) projectSec.hidden = projects.length === 0;

  // 有作答過的人：顯示每張圖譜完成了幾個概念
  async function showProgress() {
    if (!online || !student) return;
    for (const a of document.querySelectorAll('.graph-links a[data-graph]')) {
      const gid = a.dataset.graph;
      try {
        const [quiz, mine] = await Promise.all([
          fetch(`api/quizzes/${gid}`).then((r) => r.json()),
          fetch(`api/students/${student.id}/progress/${gid}`, { headers: { 'X-Player-Key': student.student_no || '' } }).then((r) => (r.ok ? r.json() : {}))
        ]);
        const nodes = Object.keys(quiz);
        const done = nodes.filter((n) => quiz[n].every((q) => mine[n] && mine[n][q.id])).length;
        if (!done) continue;
        const el = a.querySelector('.gprog');
        el.textContent = `已完成 ${done}/${nodes.length}`;
        el.hidden = false;
      } catch (e) { /* 離線或伺服器沒開，就不顯示進度 */ }
    }
  }
  showProgress();
})();
