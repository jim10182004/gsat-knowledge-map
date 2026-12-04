import { classify, nodeStates, RULES } from '../js/learning-state.js';
let pass = 0, total = 0;
const t = (name, got, want) => { total++; const ok = got === want; if (ok) pass++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}：${got}${ok ? '' : `（應為 ${want}）`}`); };
t('沒有任何首答 → 尚無作答', classify(null), 'none');
t('答 1 題就答錯 → 資料不足（不會直接判弱點）', classify({ answered: 1, q_covered: 1, first_correct: 0 }), 'insufficient');
t('答 2 題都錯 → 資料不足', classify({ answered: 2, q_covered: 2, first_correct: 0 }), 'insufficient');
t('答 4 題全錯 → 資料不足（未達 5 題門檻）', classify({ answered: 4, q_covered: 4, first_correct: 0 }), 'insufficient');
t('5 題對 3（60%）→ 表現良好', classify({ answered: 5, q_covered: 5, first_correct: 3 }), 'good');
t('5 題對 2（40%）→ 需要複習', classify({ answered: 5, q_covered: 5, first_correct: 2 }), 'review');
t('全班：同一題被很多人答（筆數多但只涵蓋 2 題）→ 資料不足', classify({ answered: 30, q_covered: 2, first_correct: 5, students: 15 }, { group: true }), 'insufficient');
t('全班：5 題但只有 2 人 → 資料不足', classify({ answered: 10, q_covered: 5, first_correct: 2, students: 2 }, { group: true }), 'insufficient');
t('全班：5 題 3 人、正確率 40% → 需要複習', classify({ answered: 15, q_covered: 5, first_correct: 6, students: 3 }, { group: true }), 'review');
// 個人與全班分開：同一份資料，個人良好、全班需要複習
const data = { nodes: { n1: { done_count: 1, has_answers: true, class: { students: 4, q_total: 5, q_covered: 5, answered: 20, first_correct: 8 } } },
  mine: { n1: { q_total: 5, answered: 5, first_correct: 5, wrong: [] } } };
t('個人與全班分開算：個人', nodeStates(data, 'me').get('n1'), 'good');
t('個人與全班分開算：全站', nodeStates(data, 'class').get('n1'), 'review');
t('全站人數不足（伺服器回 null）但有人答過 → 資料不足', nodeStates({ nodes: { n2: { done_count: 0, has_answers: true, class: null } } }, 'class').get('n2'), 'insufficient');
t('全站沒人答過 → 尚無作答', nodeStates({ nodes: { n3: { done_count: 0, has_answers: false, class: null } } }, 'class').get('n3'), 'none');
console.log(`\n規則：${JSON.stringify(RULES)}\n${pass}/${total} 通過`);
