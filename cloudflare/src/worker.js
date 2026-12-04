// 學測知識地圖：Cloudflare Worker 版後端（對應本機版的 server.py ＋ progress.py）。
// 靜態檔案由 Workers Static Assets 提供（public/，由 build.mjs 產生）；作答紀錄存在 D1；
// 題庫（含答案）打包在 Worker 裡，不會公開給瀏覽器。
// 本機版的 AI 學習空間（需要長時間的對話狀態與 API 金鑰）不在線上版提供。
import QUIZZES from './quizzes.json';

const PUBLIC_DEPT = '全站';      // 公開網站的匿名玩家都歸在這裡
const ACTIVE_MINUTES = 5;        // 幾分鐘內有作答算「活躍中」
const EVENT_LIMIT = 40;
const STUDENT_NO = /^[A-Z0-9]{4,12}$/;

class ProgressError extends Error {}

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});

// 與本機版相同的時間格式：臺灣時間、不含時區，例如 2026-11-05T10:30:00
function twTime(minutesAgo = 0) {
  return new Date(Date.now() + 8 * 3600e3 - minutesAgo * 60e3).toISOString().slice(0, 19);
}

// ── 題目 ────────────────────────────────────────────
function loadQuizzes(graph) {
  return Object.prototype.hasOwnProperty.call(QUIZZES, graph) ? QUIZZES[graph] : null;
}

function publicQuizzes(graph) {
  const quizzes = loadQuizzes(graph);
  if (!quizzes) return null;
  const out = {};
  for (const [node, qs] of Object.entries(quizzes)) {
    out[node] = qs.map(({ id, q, options, group }) => ({ id, q, options, group }));
  }
  return out;
}

function findQuestion(graph, node, qid) {
  const quizzes = loadQuizzes(graph);
  if (!quizzes || !Object.prototype.hasOwnProperty.call(quizzes, node)) return null;
  return quizzes[node].find((q) => q.id === qid) || null;
}

const reviewOf = (q) => ({ answer: q.answer, explain: q.explain || '', notes: q.notes || [] });

// ── 學生 ────────────────────────────────────────────
async function getStudent(db, id) {
  if (!Number.isInteger(id)) return null;
  return db.prepare('SELECT * FROM students WHERE id = ?').bind(id).first();
}

// 個人資料只給本人：key 必須等於這位學生的 student_no（匿名玩家是隨機 12 碼）
async function verifyPlayer(db, id, key) {
  if (!Number.isInteger(id) || !key) return null;
  const s = await getStudent(db, id);
  if (!s) return null;
  const a = new TextEncoder().encode(String(key).trim().toUpperCase());
  const b = new TextEncoder().encode(s.student_no);
  if (a.length !== b.length) return null;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0 ? s : null;
}

const MIN_GROUP = 3;   // 公開的全站首答統計至少要幾位學生，人太少時不公開（避免推回個人表現）

// 公開地圖上的學生代號：用祕密鹽雜湊資料庫 id，外人無法拿代號去查個人 API
async function publicIdMaker(salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(salt), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return async (id) => {
    const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(String(id))));
    return sig.slice(0, 6).reduce((n, b) => n * 256 + b, 0);
  };
}

async function register(db, dept, studentNo, nickname) {
  dept = String(dept ?? '').trim();
  studentNo = String(studentNo ?? '').trim().toUpperCase();
  nickname = String(nickname ?? '').trim();
  if (!dept || dept.length > 20) throw new ProgressError('請輸入系級（20 字以內），例如：資管二');
  if (!STUDENT_NO.test(studentNo)) throw new ProgressError('學號格式不對，只能有英文字母和數字（4 到 12 碼）');
  if (!nickname || nickname.length > 12) throw new ProgressError('請輸入姓名或暱稱（12 字以內）');
  await db.prepare(
    'INSERT INTO students (dept, student_no, nickname, created) VALUES (?, ?, ?, ?) ' +
    'ON CONFLICT (student_no) DO UPDATE SET dept = excluded.dept, nickname = excluded.nickname'
  ).bind(dept, studentNo, nickname, twTime()).run();
  return db.prepare('SELECT * FROM students WHERE student_no = ?').bind(studentNo).first();
}

async function createPlayer(db) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let i = 0; i < 5; i++) {
    const bytes = crypto.getRandomValues(new Uint8Array(11));
    const token = 'P' + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
    const exists = await db.prepare('SELECT 1 FROM students WHERE student_no = ?').bind(token).first();
    if (!exists) return register(db, PUBLIC_DEPT, token, '匿名玩家');
  }
  throw new ProgressError('無法建立匿名身分，請再試一次');
}

// ── 作答 ────────────────────────────────────────────
async function questionStats(db, graph, node, qid) {
  const row = await db.prepare(
    'SELECT COUNT(*) AS answered, COALESCE(SUM(a.correct), 0) AS first_correct FROM attempts a ' +
    'JOIN (SELECT MIN(id) AS id FROM attempts WHERE graph = ? AND node = ? AND question = ? ' +
    'GROUP BY student_id) f ON f.id = a.id'
  ).bind(graph, node, qid).first();
  return { answered: row.answered, first_correct: row.first_correct };
}

async function recordAttempt(db, studentId, graph, node, qid, choice) {
  const q = findQuestion(graph, node, qid);
  if (!q) throw new ProgressError('找不到這一題');
  if (!(await getStudent(db, studentId))) throw new ProgressError('找不到這位學生，請重新登入');
  const c = Number(choice);
  if (choice === null || choice === undefined || choice === '' || !Number.isFinite(c)) throw new ProgressError('選項格式錯誤');
  const pick = Math.trunc(c);
  if (pick < 0 || pick >= q.options.length) throw new ProgressError('選項超出範圍');
  const correct = pick === q.answer;
  await db.prepare(
    'INSERT INTO attempts (student_id, graph, node, question, choice, correct, time) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).bind(studentId, graph, node, qid, pick, correct ? 1 : 0, twTime()).run();
  const result = { correct, stats: await questionStats(db, graph, node, qid) };
  const notes = q.notes || [];
  if (pick < notes.length) result.note = notes[pick];   // 這個選項為什麼對／錯（答錯時當提示，不透露正解）
  if (correct) Object.assign(result, reviewOf(q));
  return result;
}

async function studentProgress(db, studentId, graph) {
  const { results } = await db.prepare(
    'SELECT node, question, MAX(correct) AS ok FROM attempts WHERE student_id = ? AND graph = ? GROUP BY node, question'
  ).bind(studentId, graph).all();
  const out = {};
  for (const r of results) (out[r.node] = out[r.node] || {})[r.question] = Boolean(r.ok);
  return out;
}

async function studentReview(db, studentId, graph) {
  const progress = await studentProgress(db, studentId, graph);
  const solved = new Set();
  for (const qs of Object.values(progress)) for (const [qid, ok] of Object.entries(qs)) if (ok) solved.add(qid);
  const out = {};
  for (const qs of Object.values(loadQuizzes(graph) || {})) {
    for (const q of qs) if (solved.has(q.id)) out[q.id] = reviewOf(q);
  }
  return out;
}

// ── 老師端統計 ──────────────────────────────────────
async function deptList(db, graph) {
  const { results } = await db.prepare(
    'SELECT s.dept AS dept, COUNT(DISTINCT s.id) AS students FROM students s ' +
    'JOIN attempts a ON a.student_id = s.id AND a.graph = ? GROUP BY s.dept ORDER BY s.dept'
  ).bind(graph).all();
  return results;
}

async function deptProgress(db, graph, dept) {
  const quizzes = loadQuizzes(graph) || {};
  // 只列出作答過這張圖的學生（公開網站的匿名玩家很多，不必全部讀出）
  const [studentsRes, attemptsRes] = await db.batch([
    db.prepare(
      'SELECT * FROM students WHERE dept = ? AND id IN (SELECT DISTINCT student_id FROM attempts WHERE graph = ?) ORDER BY student_no'
    ).bind(dept, graph),
    db.prepare(
      'SELECT a.* FROM attempts a JOIN students s ON s.id = a.student_id WHERE a.graph = ? AND s.dept = ? ORDER BY a.id'
    ).bind(graph, dept)
  ]);
  const students = studentsRes.results;
  const attempts = attemptsRes.results;

  const activeSince = twTime(ACTIVE_MINUTES);
  const solved = new Map();   // `${學生}|${節點}` → 答對過的題目
  const first = new Map();    // `${學生}|${節點}|${題目}` → 第一次作答
  const last = new Map();     // 學生 → 最後一次作答
  const wrong = new Map();    // 學生 → 答錯次數
  const nodeStudents = new Map();   // 節點 → 有首答的學生
  for (const a of attempts) {
    const sid = a.student_id;
    if (!nodeStudents.has(a.node)) nodeStudents.set(a.node, new Set());
    nodeStudents.get(a.node).add(sid);
    if (a.correct) {
      const key = `${sid}|${a.node}`;
      if (!solved.has(key)) solved.set(key, new Set());
      solved.get(key).add(a.question);
    } else {
      wrong.set(sid, (wrong.get(sid) || 0) + 1);
    }
    const fk = `${sid}|${a.node}|${a.question}`;
    if (!first.has(fk)) first.set(fk, a);
    last.set(sid, a);
  }

  const nodes = {};
  for (const [node, qs] of Object.entries(quizzes)) {
    const done = students.filter((s) => {
      const got = solved.get(`${s.id}|${node}`);
      return got && qs.every((q) => got.has(q.id));
    }).map((s) => s.id);
    const questions = {};
    for (const q of qs) {
      const firsts = students.map((s) => first.get(`${s.id}|${node}|${q.id}`)).filter(Boolean);
      const choices = new Array(q.options.length).fill(0);
      for (const f of firsts) if (f.choice < choices.length) choices[f.choice] += 1;
      questions[q.id] = {
        q: q.q, options: q.options, answer: q.answer, misconception: q.misconception ?? null,
        answered: firsts.length,
        first_correct: firsts.reduce((n, f) => n + (f.correct ? 1 : 0), 0),
        choices
      };
    }
    nodes[node] = { done, questions, students: nodeStudents.has(node) ? nodeStudents.get(node).size : 0 };
  }

  const outStudents = [];
  for (const s of students) {
    const la = last.get(s.id);
    if (!la) continue;
    outStudents.push({
      id: s.id, dept: s.dept, student_no: s.student_no, nickname: s.nickname,
      location: la.node, last_active: la.time, active: la.time >= activeSince,
      done: Object.keys(quizzes).filter((n) => nodes[n] && nodes[n].done.includes(s.id)),
      wrong: wrong.get(s.id) || 0
    });
  }

  const names = new Map(students.map((s) => [s.id, s]));
  const events = attempts.slice(-EVENT_LIMIT).map((a) => ({
    id: a.id, time: a.time, student: a.student_id,
    student_no: names.get(a.student_id).student_no, nickname: names.get(a.student_id).nickname,
    node: a.node, question: a.question, correct: Boolean(a.correct)
  }));

  return { graph, dept, time: twTime(), students: outStudents, nodes, events };
}

async function publicProgress(db, graph, dept, me, salt) {
  // 匿名版（與 progress.py 的 public_progress 相同）：
  // 其他人只有隨機代號、所在節點與是否活躍；自己（me 已驗證）才有完成清單、首答統計與錯題；
  // 全站首答統計要有 MIN_GROUP 位以上學生才公開。
  const full = await deptProgress(db, graph, dept);
  const publicId = await publicIdMaker(salt);
  const nodes = {};
  for (const [node, nd] of Object.entries(full.nodes)) {
    const qs = Object.values(nd.questions);
    nodes[node] = {
      done_count: nd.done.length,
      has_answers: nd.students > 0,
      class: nd.students >= MIN_GROUP ? {
        students: nd.students, q_total: qs.length,
        q_covered: qs.filter((q) => q.answered).length,
        answered: qs.reduce((n, q) => n + q.answered, 0),
        first_correct: qs.reduce((n, q) => n + q.first_correct, 0)
      } : null
    };
  }
  const students = [];
  for (const s of full.students) {
    const row = { id: await publicId(s.id), me: s.id === me, location: s.location, last_active: s.last_active, active: s.active };
    if (s.id === me) row.done = s.done;
    students.push(row);
  }
  const total = full.students.length;
  const out = {
    graph, dept, time: full.time, min_group: MIN_GROUP,
    avg_done: total ? Math.round((full.students.reduce((n, s) => n + s.done.length, 0) / total) * 100) / 100 : 0,
    students, nodes,
    events: full.events.map((e) => ({ id: e.id, time: e.time, me: e.student === me, node: e.node, correct: e.correct }))
  };
  if (me !== null && me !== undefined) out.mine = await myNodeStats(db, graph, me);
  return out;
}

async function myNodeStats(db, graph, studentId) {
  // 自己在每個節點的首答統計與錯題（不含正解）
  const quizzes = loadQuizzes(graph) || {};
  const { results: rows } = await db.prepare(
    'SELECT node, question, choice, correct FROM attempts WHERE student_id = ? AND graph = ? ORDER BY id'
  ).bind(studentId, graph).all();
  const out = {};
  for (const [node, qs] of Object.entries(quizzes)) {
    let answered = 0;
    let firstCorrect = 0;
    const wrong = [];
    for (const q of qs) {
      const tries = rows.filter((r) => r.node === node && r.question === q.id);
      if (!tries.length) continue;
      answered += 1;
      if (tries[0].correct) firstCorrect += 1;
      const picks = tries.filter((r) => !r.correct && r.choice < q.options.length).map((r) => q.options[r.choice]);
      if (picks.length) {
        wrong.push({ id: q.id, q: q.q, wrong_choices: picks, first_correct: Boolean(tries[0].correct), solved: tries.some((r) => r.correct) });
      }
    }
    if (answered) out[node] = { q_total: qs.length, answered, first_correct: firstCorrect, wrong };
  }
  return out;
}

async function studentDetail(db, graph, studentId) {
  const quizzes = loadQuizzes(graph) || {};
  const { results: rows } = await db.prepare(
    'SELECT node, question, choice, correct, time FROM attempts WHERE student_id = ? AND graph = ? ORDER BY id'
  ).bind(studentId, graph).all();
  const detail = {};
  for (const [node, qs] of Object.entries(quizzes)) {
    detail[node] = qs.map((q) => {
      const tries = rows.filter((r) => r.node === node && r.question === q.id);
      return {
        id: q.id, q: q.q, tries: tries.length,
        solved: tries.some((r) => r.correct),
        first_correct: Boolean(tries.length && tries[0].correct),
        wrong_choices: tries.filter((r) => !r.correct).map((r) => q.options[r.choice])
      };
    });
  }
  return detail;
}

// ── 路由 ────────────────────────────────────────────
const readBody = (request) => request.json().catch(() => ({}));
const toInt = (s) => (/^\d+$/.test(String(s ?? '')) ? Number(s) : null);

async function handleApi(request, env, url) {
  const db = env.DB;
  const path = url.pathname;
  const method = request.method;
  let m;

  // AI 學習空間只在本機版提供
  if (path === '/api/status' || path.startsWith('/api/sessions')) {
    return json({ mode: 'offline', error: 'AI 學習空間目前只在本機版提供（需要執行 server.py 並設定 API 金鑰）' }, 503);
  }

  if (method === 'POST' && path === '/api/players') return json(await createPlayer(db));

  if (method === 'POST' && path === '/api/students') {
    const b = await readBody(request);
    return json(await register(db, b.dept, b.student_no, b.nickname));
  }

  if (method === 'GET' && (m = path.match(/^\/api\/quizzes\/([\w-]+)$/))) return json(publicQuizzes(m[1]) || {});

  if (method === 'GET' && (m = path.match(/^\/api\/students\/(\d+)\/(progress|review)\/([\w-]+)$/))) {
    const sid = Number(m[1]);
    if (!(await getStudent(db, sid))) return json({ error: '找不到這位學生，請重新登入' }, 404);
    if (!(await verifyPlayer(db, sid, request.headers.get('X-Player-Key')))) return json({ error: '身分驗證失敗，請重新登入' }, 403);
    return json(m[2] === 'progress' ? await studentProgress(db, sid, m[3]) : await studentReview(db, sid, m[3]));
  }

  if (method === 'POST' && path === '/api/attempts') {
    const b = await readBody(request);
    const sid = typeof b.student === 'number' ? b.student : toInt(b.student);
    if (!(await getStudent(db, sid))) return json({ error: '找不到這位學生，請重新登入' }, 404);
    if (!(await verifyPlayer(db, sid, request.headers.get('X-Player-Key')))) return json({ error: '身分驗證失敗，請重新登入' }, 403);
    return json(await recordAttempt(db, sid, String(b.graph ?? ''), String(b.node ?? ''), String(b.question ?? ''), b.choice));
  }

  if (method === 'GET' && (m = path.match(/^\/api\/public\/progress\/([\w-]+)$/))) {
    // 「我」要用標頭驗證，不接受網址上的 ?me=（否則任何人都能冒用別人的 id）
    const pid = toInt(request.headers.get('X-Player-Id'));
    const me = (await verifyPlayer(db, pid, request.headers.get('X-Player-Key'))) ? pid : null;
    const salt = String(env.PUBLIC_ID_SALT || env.TEACHER_PASSWORD || 'kg-public').trim();
    return json(await publicProgress(db, m[1], url.searchParams.get('dept') || '', me, salt));
  }

  if (path.startsWith('/api/teacher/')) {
    const password = String(env.TEACHER_PASSWORD || '').trim();   // 去掉設定時可能多出的換行
    if (password && request.headers.get('X-Teacher-Key') !== password) return json({ error: '需要老師密碼' }, 401);
    if (method === 'GET' && path === '/api/teacher/check') return json({ ok: true, password_required: Boolean(password) });
    if (method === 'GET' && (m = path.match(/^\/api\/teacher\/depts\/([\w-]+)$/))) return json(await deptList(db, m[1]));
    if (method === 'GET' && (m = path.match(/^\/api\/teacher\/progress\/([\w-]+)$/))) {
      return json(await deptProgress(db, m[1], url.searchParams.get('dept') || ''));
    }
    if (method === 'GET' && (m = path.match(/^\/api\/teacher\/students\/(\d+)\/([\w-]+)$/))) {
      const student = await getStudent(db, Number(m[1]));
      if (!student) return json({ error: '找不到這位學生' }, 404);
      return json({ student, detail: await studentDetail(db, m[2], student.id) });
    }
  }

  return json({ error: '找不到這個 API' }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, env, url);
      } catch (e) {
        if (e instanceof ProgressError) return json({ error: e.message }, 400);
        console.error(e);
        return json({ error: '伺服器錯誤，請稍後再試' }, 500);
      }
    }
    if (url.pathname === '/') return env.ASSETS.fetch(new Request(new URL('/home.html', url), request));
    return env.ASSETS.fetch(request);
  }
};
