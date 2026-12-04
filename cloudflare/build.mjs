// 產生部署用的檔案：
//   public/            ← 只複製可以公開的網頁、CSS、JS、圖譜資料（與 server.py 的白名單相同）
//   src/quizzes.json   ← 線上版圖譜的題庫（含答案），打包進 Worker，不會放到 public/
// 線上版不放「資料素養（專題）」：不複製 data/graphs.js、data/iris.js、js/charts.js、learn.html，
// 從 HTML 拿掉對應的 <script>，從 subjects.js 拿掉 literacy，也不打包 case-iris 的題庫。
// 本機版（server.py）不受影響，仍然有專題。
// 執行：node build.mjs（在 cloudflare 資料夾內）
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(here, 'public');

const HIDDEN_SUBJECTS = ['literacy'];                                    // 線上版不顯示的科目
const HIDDEN_FILES = ['data/graphs.js', 'data/iris.js', 'js/charts.js', 'learn.html'];
const HTML_FILES = ['index.html', 'home.html', 'teacher.html', 'map.html'];
const OTHER_FILES = ['data/subjects.js'];
const PUBLIC_DIRS = ['css', 'js', 'data/graphs', 'assets'];
const GRAPH_ASSETS = [
  'js/layout.js', 'js/app.js', 'js/quiz.js', 'css/style.css', 'js/progress-map.js', 'css/teacher.css',
  ...readdirSync(join(root, 'data', 'graphs')).filter((file) => file.endsWith('.js'))
    .map((file) => `data/graphs/${file}`)
];

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'data'), { recursive: true });
for (const d of PUBLIC_DIRS) cpSync(join(root, d), join(out, d), { recursive: true });
for (const f of HIDDEN_FILES) rmSync(join(out, f), { force: true });

// 依相依順序加上版本，地貌或場景登錄表變更時入口也會更新。
const mapImports = [
  ['js/themes/math-scenes.js', './math-terrain.js', 'js/themes/math-terrain.js'],
  ['js/themes/registry.js', './math-scenes.js', 'js/themes/math-scenes.js'],
  ['js/progress-map.js', './themes/registry.js', 'js/themes/registry.js']
];
for (const [importer, specifier, dependency] of mapImports) {
  const version = createHash('sha256').update(readFileSync(join(out, dependency))).digest('hex').slice(0, 12);
  const file = join(out, importer);
  const source = readFileSync(file, 'utf8');
  writeFileSync(file, source.replaceAll(`'${specifier}'`, `'${specifier}?v=${version}'`));
}

// 依內容標示圖譜資源版本，讓更新後的介面和題組資料一起載入。
const graphAssetVersions = GRAPH_ASSETS.map((file) => {
  const version = createHash('sha256').update(readFileSync(join(out, file))).digest('hex').slice(0, 12);
  return [file, version];
});

// HTML：拿掉被隱藏檔案的 <script>，並標示圖譜程式版本。
for (const f of HTML_FILES) {
  let html = readFileSync(join(root, f), 'utf8');
  for (const hidden of HIDDEN_FILES) {
    html = html.replace(new RegExp(`\\s*<script src="${hidden.replace('.', '\\.')}"></script>`, 'g'), '');
  }
  for (const [file, version] of graphAssetVersions) {
    html = html.replace(`"${file}"`, `"${file}?v=${version}"`);
  }
  writeFileSync(join(out, f), html);
}

// 科目清單：拿掉隱藏的科目
for (const f of OTHER_FILES) cpSync(join(root, f), join(out, f));
const subjCtx = { window: {} };
vm.runInNewContext(readFileSync(join(root, 'data/subjects.js'), 'utf8'), subjCtx);
const subjects = subjCtx.window.KG_SUBJECTS.filter((s) => !HIDDEN_SUBJECTS.includes(s.id));
writeFileSync(join(out, 'data/subjects.js'),
  '// 由 cloudflare/build.mjs 產生（線上版科目清單）\nwindow.KG_SUBJECTS = ' + JSON.stringify(subjects, null, 2) + ';\n');

// 線上版實際載入的圖譜（data/graphs/*.js），只打包這些圖譜的題庫
const graphCtx = { window: {} };
for (const name of readdirSync(join(out, 'data/graphs')).filter((n) => n.endsWith('.js'))) {
  vm.runInNewContext(readFileSync(join(out, 'data/graphs', name), 'utf8'), graphCtx);
}
const published = new Set(graphCtx.window.KG_GRAPHS
  .filter((g) => !HIDDEN_SUBJECTS.includes(g.subject)).map((g) => g.id));

const quizzes = {};
const quizDir = join(root, 'data', 'quizzes');
for (const name of readdirSync(quizDir).filter((n) => n.endsWith('.json'))) {
  const id = name.replace(/\.json$/, '');
  if (!published.has(id)) continue;
  const data = JSON.parse(readFileSync(join(quizDir, name), 'utf8'));
  quizzes[id] = Object.fromEntries(Object.entries(data).filter(([k]) => !k.startsWith('_')));
}
writeFileSync(join(here, 'src', 'quizzes.json'), JSON.stringify(quizzes));

const count = Object.values(quizzes).reduce((n, g) => n + Object.values(g).reduce((m, qs) => m + qs.length, 0), 0);
console.log(`public/ 已更新（隱藏：${HIDDEN_SUBJECTS.join('、')}）；圖譜 ${published.size} 張、題庫 ${Object.keys(quizzes).length} 份、共 ${count} 題已打包進 Worker`);
