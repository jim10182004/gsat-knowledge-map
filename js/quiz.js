// 學生端：節點小測驗。公開網站不用登入：第一次作答時自動建立匿名身分，進度存在這台瀏覽器。
// 題目從伺服器拿，答案在伺服器比對；答完會顯示全站答對率。
window.KGQuiz = (function () {
  'use strict';

  const KEY = 'kg-student';
  const online = location.protocol !== 'file:';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  let student = null;    // { id, dept, student_no, nickname }；匿名玩家的 dept 是「全站」
  const quizzes = {};    // 圖譜 id → { 節點 id: [題目] }
  const progress = {};   // 圖譜 id → { 節點 id: { 題目 id: 是否答對過 } }
  const feedback = {};   // `${圖譜}/${節點}/${題目}` → 最近一次作答結果
  const review = {};     // 圖譜 id → { 題目 id: { answer, explain, notes } }（答對過的題目才有）
  const listeners = [];

  try { student = JSON.parse(localStorage.getItem(KEY)); } catch (e) { student = null; }
  if (student && !student.student_no) student = null;   // 舊版格式，重新建立

  function notify(kind) { listeners.forEach((fn) => fn(kind)); }

  async function getJSON(url, body) {
    // 個人 API 只給本人：帶上登入時拿到的 student_no 當作金鑰（放在標頭，不放網址）
    const headers = student ? { 'X-Player-Key': student.student_no } : {};
    const opts = body === undefined ? { headers } : {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    };
    const res = await fetch(url, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `伺服器錯誤（${res.status}）`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  // ── 資料 ──────────────────────────────────────────
  async function ensure(graph) {
    if (!online) return;
    if (!(graph in quizzes)) {
      try { quizzes[graph] = await getJSON(`api/quizzes/${graph}`); } catch (e) { quizzes[graph] = {}; }
    }
    if (student && !(graph in progress)) await loadProgress(graph);
  }

  async function loadProgress(graph) {
    try {
      progress[graph] = await getJSON(`api/students/${student.id}/progress/${graph}`);
      review[graph] = await getJSON(`api/students/${student.id}/review/${graph}`).catch(() => ({}));
    } catch (e) {
      if (e.status === 404 || e.status === 403) setStudent(null);   // 找不到或身分不符，下次作答時重新建立
      progress[graph] = {};
    }
  }

  // 第一次作答時才建立匿名身分
  async function ensurePlayer() {
    if (student) return student;
    const s = await getJSON('api/players', {});
    setStudent({ id: s.id, dept: s.dept, student_no: s.student_no, nickname: s.nickname });
    return student;
  }

  function questions(graph, node) {
    return (quizzes[graph] && quizzes[graph][node]) || [];
  }

  function solvedCount(graph, node) {
    const p = (progress[graph] && progress[graph][node]) || {};
    return questions(graph, node).filter((q) => p[q.id]).length;
  }

  function isDone(graph, node) {
    const qs = questions(graph, node);
    return qs.length > 0 && solvedCount(graph, node) === qs.length;
  }

  // ── 畫面：詳情面板裡的「小測驗」區塊 ───────────────────
  function sectionHtml(graph, node) {
    const qs = questions(graph, node);
    if (!qs.length) return '';
    const status = isDone(graph, node)
      ? '<span class="quiz-status done">已完成</span>'
      : `<span class="quiz-status">答對 ${solvedCount(graph, node)} / ${qs.length}</span>`;
    const body = online
      ? qs.map((q, i) => {
        const intro = q.group && q.group.id !== qs[i - 1]?.group?.id ? groupHtml(q) : '';
        return intro + questionHtml(graph, node, q, i);
      }).join('')
      : '<p class="note">練習題需要透過伺服器開啟（執行 server.py）。</p>';
    return `<section class="dsec quiz-sec" data-graph="${esc(graph)}" data-node="${esc(node)}">` +
      `<h4>練習題 ${online ? status : ''}</h4>${body}</section>`;
  }

  function groupHtml(q) {
    const { title, intro, paragraphs, sharedOptions } = q.group;
    const passage = paragraphs.map((p) => `<p>${esc(p)}</p>`).join('');
    const options = sharedOptions
      ? `<ol type="A">${q.options.map((opt) => `<li>${esc(opt)}</li>`).join('')}</ol>`
      : '';
    return `<div class="quiz-passage"><h5>${esc(title)}</h5><p class="note">${esc(intro)}</p>${passage}${options}</div>`;
  }

  function questionHtml(graph, node, q, i) {
    const solved = progress[graph] && progress[graph][node] && progress[graph][node][q.id];
    const fb = feedback[`${graph}/${node}/${q.id}`];
    const rv = (fb && fb.correct) ? fb : (review[graph] && review[graph][q.id]);
    const opts = q.options.map((opt, ci) => {
      let cls = 'quiz-opt';
      if (fb && ci === fb.choice) cls += fb.correct ? ' right' : ' wrong';
      else if (solved && rv && ci === rv.answer) cls += ' right';
      const key = String.fromCharCode(65 + ci);
      const shared = q.group?.sharedOptions;
      const label = shared ? ` aria-label="${key}. ${esc(opt)}"` : '';
      return `<button type="button" class="${cls}" data-q="${esc(q.id)}" data-choice="${ci}"${label}${solved ? ' disabled' : ''}>` +
        `<span class="opt-key">${key}</span>${shared ? '' : esc(opt)}</button>`;
    }).join('');
    let msg = '';
    if (fb) {
      const rate = fb.stats && fb.stats.answered >= 5
        ? `<span class="quiz-stat">全站第一次就答對的比例：${Math.round((fb.stats.first_correct / fb.stats.answered) * 100)}%（${fb.stats.answered} 人作答）</span>`
        : '';
      msg = fb.correct
        ? `<p class="quiz-msg right">答對了！</p>${rate}${explainHtml(q, fb, true)}`
        : `<p class="quiz-msg wrong">再想想看，可以再選一次。` +
          `${fb.note ? `<span class="quiz-hint">這個選項的問題：${esc(fb.note)}</span>` : ''}</p>${rate}`;
    } else if (solved) {
      msg = `<p class="quiz-msg right">這題你答對過了。</p>${rv ? explainHtml(q, rv, false) : ''}`;
    }
    const choices = q.group?.sharedOptions ? `<div class="quiz-letters">${opts}</div>` : opts;
    return `<div class="quiz-q"><p class="quiz-text">${i + 1}. ${esc(q.q)}</p>${choices}${msg}</div>`;
  }

  // 詳解：解說（可多段，用換行分段）＋每個選項的分析
  function explainHtml(q, rv, open) {
    const paras = String(rv.explain || '').split('\n').filter(Boolean).map((t) => `<p>${esc(t)}</p>`).join('');
    const notes = (rv.notes || []).length === q.options.length
      ? `<ul class="opt-notes">${q.options.map((o, i) =>
        `<li class="${i === rv.answer ? 'ok' : ''}"><b>${String.fromCharCode(65 + i)}${i === rv.answer ? ' ✓' : ''}</b>` +
        `<span>${esc(rv.notes[i])}</span></li>`).join('')}</ul>`
      : '';
    if (!paras && !notes) return '';
    return `<details class="quiz-explain"${open ? ' open' : ''}><summary>詳解</summary>${paras}${notes}</details>`;
  }

  function rerender(graph, node) {
    const sec = document.querySelector(`.quiz-sec[data-graph="${graph}"][data-node="${node}"]`);
    if (sec) sec.outerHTML = sectionHtml(graph, node);
  }

  // ── 作答 ──────────────────────────────────────────
  let sending = false;
  async function answer(graph, node, qid, choice) {
    if (sending) return;
    sending = true;
    try {
      const firstTime = !student;
      await ensurePlayer();
      if (firstTime) await loadProgress(graph);
      const r = await getJSON('api/attempts', { student: student.id, graph, node, question: qid, choice });
      feedback[`${graph}/${node}/${qid}`] = { ...r, choice };
      if (r.correct) {
        review[graph] = review[graph] || {};
        review[graph][qid] = { answer: r.answer, explain: r.explain, notes: r.notes };
        progress[graph] = progress[graph] || {};
        progress[graph][node] = progress[graph][node] || {};
        progress[graph][node][qid] = true;
      }
      rerender(graph, node);
      notify('answer');
    } catch (e) {
      if (e.status === 404 || e.status === 403) {
        setStudent(null);   // 身分失效：清掉，下一次作答會自動建立新的匿名身分
        alert(`${e.message}（已重設身分，請再作答一次）`);
      } else {
        alert(e.message);
      }
    } finally {
      sending = false;
    }
  }

  document.addEventListener('click', (e) => {
    const opt = e.target.closest('.quiz-opt');
    if (opt && !opt.disabled) {
      const sec = opt.closest('.quiz-sec');
      answer(sec.dataset.graph, sec.dataset.node, opt.dataset.q, Number(opt.dataset.choice));
    }
  });

  // ── 匿名身分 ──────────────────────────────────────
  function setStudent(s) {
    student = s;
    try {
      if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY);
    } catch (e) { /* 無痕模式等情況可忽略 */ }
    Object.keys(progress).forEach((k) => delete progress[k]);
    Object.keys(feedback).forEach((k) => delete feedback[k]);
    renderChip();
  }

  function renderChip() {
    const chip = document.getElementById('student-chip');
    if (!chip) return;
    chip.hidden = !online;
    const mapLink = document.getElementById('map-link');
    if (mapLink) mapLink.hidden = !online;
    chip.textContent = student ? '匿名練習中' : '免登入，直接作答';
    chip.classList.toggle('signed-in', Boolean(student));
  }

  let modal;
  function openInfo() {
    if (!online) return;
    if (!modal) {
      modal = document.createElement('div');
      modal.className = 'modal-backdrop';
      modal.innerHTML = `<div class="modal" role="dialog" aria-labelledby="info-title">
        <h3 id="info-title">不用登入，直接練習</h3>
        <p class="note">第一次作答時，網站會在這台瀏覽器建立一個匿名身分，用來記住你答對了哪些題目。
          不會收集姓名、學號或任何個人資料。</p>
        <p class="note">換電腦、換瀏覽器或清除瀏覽紀錄後，進度會重新開始。</p>
        <div class="modal-actions">
          <button type="button" class="ghost" data-act="reset">清除我的進度</button>
          <button type="button" class="primary" data-act="close">知道了</button>
        </div>
      </div>`;
      document.body.appendChild(modal);
      modal.addEventListener('click', (e) => {
        const act = e.target.dataset.act;
        if (e.target === modal || act === 'close') modal.hidden = true;
        if (act === 'reset' && confirm('確定要清除這台瀏覽器上的練習進度，重新開始嗎？')) {
          setStudent(null);
          modal.hidden = true;
          notify('login');
        }
      });
    }
    modal.querySelector('[data-act="reset"]').hidden = !student;
    modal.hidden = false;
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderChip();
    const chip = document.getElementById('student-chip');
    if (chip) chip.addEventListener('click', openInfo);
  });

  return {
    ensure,
    isDone,
    sectionHtml,
    onChange: (fn) => listeners.push(fn),
    get student() { return student; }
  };
})();
