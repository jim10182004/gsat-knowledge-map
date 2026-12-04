// 學習狀態判斷（MVP 規則，之後依實際資料驗證再調整）。
// 只看「首答」：每一題第一次作答的對錯。這是初步指標，不代表確定的知識掌握程度。
// 個人（自己）與全班／全站分開計算，所有主題（Neon City、Savanna、Forest）共用同一套結果。

export const RULES = {
  minQuestions: 5,        // 至少要有幾道「不同題目」的首答才開始判斷
  goodRate: 0.6,          // 首答正確率達到多少算「表現良好」，低於就是「需要複習」
  minGroupStudents: 3     // 全班／全站統計至少要幾位學生（伺服器也用同一個門檻決定是否公開）
};

export const STATES = {
  none: { label: '尚無作答', short: '未作答' },
  insufficient: { label: '資料不足', short: '資料不足' },
  good: { label: '表現良好', short: '良好' },
  review: { label: '需要複習', short: '待複習' }
};

// 統一的統計格式：{ answered: 首答筆數, q_covered: 有首答的不同題目數, first_correct: 首答答對數, students?: 人數 }
export function classify(stat, { group = false } = {}) {
  if (!stat || !stat.answered) return 'none';
  if (group && (stat.students || 0) < RULES.minGroupStudents) return 'insufficient';
  if ((stat.q_covered || 0) < RULES.minQuestions) return 'insufficient';
  return stat.first_correct / stat.answered >= RULES.goodRate ? 'good' : 'review';
}

// 節點完成人數：老師版是學生 id 陣列，學生版（匿名）只有人數
export const doneCount = (nd) => (!nd ? 0 : Array.isArray(nd.done) ? nd.done.length : nd.done_count || 0);

// 個人：學生版 data.mine[節點]（伺服器只回傳給本人）
export function personalStat(mineNode) {
  if (!mineNode) return null;
  return { answered: mineNode.answered, q_covered: mineNode.answered, first_correct: mineNode.first_correct, q_total: mineNode.q_total };
}

// 個人：老師版學生明細（每題 tries / first_correct）
export function personalStatFromDetail(qs) {
  if (!qs) return null;
  const tried = qs.filter((q) => q.tries);
  return {
    answered: tried.length, q_covered: tried.length, q_total: qs.length,
    first_correct: tried.filter((q) => q.first_correct).length
  };
}

// 全班：老師版 data.nodes[節點]（有每題的首答統計與人數）
export function groupStatTeacher(nd) {
  if (!nd || !nd.questions) return null;
  const qs = Object.values(nd.questions);
  return {
    students: nd.students || 0, q_total: qs.length,
    q_covered: qs.filter((q) => q.answered).length,
    answered: qs.reduce((n, q) => n + q.answered, 0),
    first_correct: qs.reduce((n, q) => n + q.first_correct, 0)
  };
}

// 全站：學生版 data.nodes[節點].class（人數不足時伺服器回 null，只告訴你「有沒有人作答過」）
export function groupStatPublic(nd) {
  if (!nd) return null;
  if (nd.class) return nd.class;
  return nd.has_answers ? { answered: 1, q_covered: 0, first_correct: 0, students: 0, hidden: true } : null;
}

// 一次算出所有測驗節點的狀態：Map(節點 id → 'none' | 'insufficient' | 'good' | 'review')
export function nodeStates(data, scope, { teacher = false, detail = null } = {}) {
  const out = new Map();
  if (!data) return out;
  Object.entries(data.nodes).forEach(([id, nd]) => {
    let stat;
    if (scope === 'me') stat = teacher ? personalStatFromDetail(detail && detail[id]) : personalStat(data.mine && data.mine[id]);
    else stat = teacher ? groupStatTeacher(nd) : groupStatPublic(nd);
    out.set(id, classify(stat, { group: scope !== 'me' }));
  });
  return out;
}

export const rulesText = () =>
  `依每題的第一次作答計算；至少 ${RULES.minQuestions} 道不同題目的首答才判斷，首答正確率 ${Math.round(RULES.goodRate * 100)}% 以上為「表現良好」，` +
  `全班統計另需 ${RULES.minGroupStudents} 位以上學生。這只是初步指標（規則可調整），不代表確定的掌握程度。`;
