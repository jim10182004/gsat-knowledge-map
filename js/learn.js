// AI 學習空間：真人學生教虛擬學生，右側研究者面板顯示知識狀態。
(function () {
  'use strict';

  const TASK_ID = new URLSearchParams(location.search).get('task') || 'iris-petal';
  const SESSION_KEY = `kg-session-${TASK_ID}`;
  const RESEARCH_KEY = 'kg-research-panel';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  let session = null;
  let busy = false;

  // ── API ───────────────────────────────────────────
  async function api(path, body) {
    const opts = body === undefined ? {} : {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    };
    const res = await fetch(path, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `伺服器錯誤（${res.status}）`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  // ── 對話 ──────────────────────────────────────────
  function studentMsg(h, name) {
    const chips = (h.used_knowledge || []).map((k) => `<span class="chip">${esc(k)}</span>`).join('');
    const inner = h.thinking || chips
      ? `<div class="inner">內心想法：${esc(h.thinking || '（無）')}${chips ? `<br>使用知識：${chips}` : ''}</div>`
      : '';
    return `<div class="msg student">
      <div class="who"><div class="avatar">${esc(name.slice(-1))}</div><small>虛擬學生<br>${esc(name)}</small></div>
      <div class="speech-wrap"><div class="speech">${esc(h.text)}</div>${inner}</div>
    </div>`;
  }

  function teacherMsg(text, pending) {
    return `<div class="msg teacher${pending ? ' pending' : ''}">
      <div class="who"><div class="avatar">我</div><small>真人學生</small></div>
      <div class="speech-wrap"><div class="speech">${esc(text)}</div></div>
    </div>`;
  }

  function renderMessages(extraHtml = '') {
    const name = session.task.student_name;
    $('messages').innerHTML = session.history.map((h) =>
      h.role === 'teacher' ? teacherMsg(h.text) : studentMsg(h, name)).join('') + extraHtml;
    $('messages').scrollTop = $('messages').scrollHeight;
  }

  // ── 研究者面板 ────────────────────────────────────
  function renderItems(changedIds) {
    $('state-items').innerHTML = session.items.map((it) => {
      const steps = it.levels.map((name, i) => {
        const cls = i === it.level ? 'current' : i < it.level ? 'done' : '';
        return `<span class="step ${cls}">${esc(name)}</span>`;
      }).join('');
      const meta = [];
      if (it.angles.length) meta.push(`充分教導角度：${it.angles.map(esc).join('、')}`);
      if (it.check) {
        const st = { pending: '等待確認', passed: '已通過' }[it.check.status] || it.check.status;
        meta.push(`理解確認（${st}）：${esc(it.check.question)}`);
      }
      return `<div class="item-card${changedIds.includes(it.id) ? ' flash' : ''}">
        <div class="item-head">
          <span class="id">${esc(it.id)}</span>
          <span class="kind${it.kind === '迷思' ? ' misc' : ''}">${esc(it.kind)}</span>
          <span class="name">${esc(it.name)}</span>
        </div>
        <div class="steps">${steps}</div>
        <p class="item-desc">${esc(it.desc)}</p>
        ${meta.length ? `<div class="item-meta">${meta.join('<br>')}</div>` : ''}
      </div>`;
    }).join('') + session.misconceptions.map((m, i) =>
      `<div class="item-card"><div class="item-head"><span class="id">M${i + 1}</span>` +
      `<span class="kind misc">新迷思</span><span class="name">${esc(m)}</span></div></div>`).join('');
  }

  function renderUpdate() {
    const u = session.last_update;
    if (!u) {
      $('last-update').innerHTML = '<p class="muted-box">還沒有教導紀錄。</p>';
      return;
    }
    const j = u.judgment;
    const lines = j.items.map((it) =>
      `<li><span class="ev ev-${esc(it.evidence)}">${esc(it.evidence)}</span>` +
      `<b>${esc(it.id)}</b>・${esc(it.teaching_type)}${it.angle !== '無' ? `・${esc(it.angle)}` : ''}<br>${esc(it.reason)}</li>`);
    if (!lines.length) lines.push('<li>這句話沒有涉及任何知識項目。</li>');
    u.changes.forEach((c) => lines.push(`<li class="change">${esc(c.id)}：${esc(c.from)} → ${esc(c.to)}</li>`));
    j.check_result.forEach((r) => lines.push(
      `<li>理解確認 ${esc(r.id)}：${r.conforms ? '符合' : '不符合'}・${esc(r.reason)}</li>`));
    u.notes.forEach((n) => lines.push(`<li class="note">${esc(n)}</li>`));
    j.anomalies.forEach((a) => lines.push(`<li class="anomaly">模擬異常：${esc(a)}</li>`));
    $('last-update').innerHTML = `<ul class="judge-list">${lines.join('')}</ul>`;
  }

  function render(changedIds = []) {
    const t = session.task;
    $('task-title').textContent = `任務：${t.title}`;
    $('table-title').textContent = `任務資料（單位：${t.unit}）`;
    $('task-table').innerHTML =
      `<thead><tr>${t.table.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>` +
      `<tbody>${t.table.rows.map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody>`;
    if (t.graph) $('back-link').href = `index.html#${t.graph}`;
    $('log-link').href = `api/sessions/${session.id}/log`;
    $('pending').textContent = session.pending_question || '無';
    renderMessages();
    renderItems(changedIds);
    renderUpdate();
  }

  // ── 送出 ──────────────────────────────────────────
  function setBusy(on) {
    busy = on;
    $('send').disabled = on;
  }

  async function send(text) {
    if (busy || !text) return;
    setBusy(true);
    const name = session.task.student_name;
    renderMessages(teacherMsg(text, true) +
      `<div class="msg student typing"><div class="who"><div class="avatar">${esc(name.slice(-1))}</div>` +
      `<small>虛擬學生<br>${esc(name)}</small></div><div class="speech-wrap"><div class="speech">${esc(name)}正在想<span class="dots"></span></div></div></div>`);
    $('input').value = '';
    try {
      const before = Object.fromEntries(session.items.map((it) => [it.id, it.level]));
      session = await api(`api/sessions/${session.id}/turn`, { message: text });
      const changed = session.items.filter((it) => it.level !== before[it.id]).map((it) => it.id);
      render(changed);
    } catch (err) {
      if (err.status === 404) {
        toast('伺服器重新啟動過，已開始新的對話');
        await startSession();
      } else {
        toast(err.message);
        renderMessages();
      }
      $('input').value = text;
    } finally {
      setBusy(false);
      $('input').focus();
    }
  }

  $('composer').addEventListener('submit', (e) => {
    e.preventDefault();
    send($('input').value.trim());
  });
  $('input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      send($('input').value.trim());
    }
  });

  // ── 其他 ──────────────────────────────────────────
  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
  }

  function setResearch(on) {
    document.body.classList.toggle('research', on);
    $('research-toggle').setAttribute('aria-pressed', String(on));
    try { localStorage.setItem(RESEARCH_KEY, on ? '1' : '0'); } catch (e) { /* 無痕模式等情況可忽略 */ }
  }

  $('research-toggle').addEventListener('click', () =>
    setResearch(!document.body.classList.contains('research')));

  $('restart').addEventListener('click', async () => {
    if (busy) return;
    if (session && session.turn > 0 && !confirm('確定要重新開始？目前的對話會結束（紀錄檔仍會保留）。')) return;
    await startSession();
  });

  async function startSession() {
    session = await api('api/sessions', { task: TASK_ID });
    try { sessionStorage.setItem(SESSION_KEY, session.id); } catch (e) { /* 可忽略 */ }
    render();
  }

  async function init() {
    let saved = null;
    try { saved = localStorage.getItem(RESEARCH_KEY); } catch (e) { /* 可忽略 */ }
    setResearch(saved !== '0');

    if (location.protocol === 'file:') {
      $('messages').innerHTML = '<p class="muted-box">AI 學習空間需要用伺服器開啟：執行 server.py 後到 http://localhost:8765/learn.html</p>';
      setBusy(true);
      return;
    }
    try {
      const status = await api('api/status');
      if (status.mode === 'mock') {
        $('mode-banner').textContent = '示範模式：伺服器沒有設定 ANTHROPIC_API_KEY，虛擬學生的回覆是寫死的，只用來測試介面。';
        $('mode-banner').hidden = false;
      }
      let sid = null;
      try { sid = sessionStorage.getItem(SESSION_KEY); } catch (e) { /* 可忽略 */ }
      if (sid) {
        try {
          session = await api(`api/sessions/${sid}`);
          render();
        } catch (e) {
          await startSession();
        }
      } else {
        await startSession();
      }
    } catch (err) {
      // 線上版（Cloudflare）沒有 AI 學習空間，會回 503 與說明文字
      $('messages').innerHTML = err.status === 503
        ? `<p class="muted-box">${esc(err.message)}</p>`
        : `<p class="muted-box">連不上伺服器：${esc(err.message)}</p>`;
      setBusy(true);
    }
  }

  init();
})();
