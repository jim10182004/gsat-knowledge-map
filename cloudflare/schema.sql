-- 學測知識地圖：D1 資料表（與本機版 progress.py 的 SQLite 結構相同）
CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dept TEXT NOT NULL,
  student_no TEXT NOT NULL UNIQUE,
  nickname TEXT NOT NULL,
  created TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id),
  graph TEXT NOT NULL,
  node TEXT NOT NULL,
  question TEXT NOT NULL,
  choice INTEGER NOT NULL,
  correct INTEGER NOT NULL,
  time TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS attempts_by_graph ON attempts (graph, student_id);
CREATE INDEX IF NOT EXISTS attempts_by_question ON attempts (graph, node, question);
CREATE INDEX IF NOT EXISTS attempts_by_student ON attempts (student_id, graph);
CREATE INDEX IF NOT EXISTS students_by_dept ON students (dept);
