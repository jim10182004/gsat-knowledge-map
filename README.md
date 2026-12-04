# 學測知識地圖 GSAT Knowledge Map

把學測範圍畫成互動知識圖譜的免費練習網站：點概念看重點、做學測風格的練習題，再到 3D 學習進度地圖上看自己學到哪裡。

**線上網站：** https://gsat-knowledge-map.jim20041018.workers.dev/

*A free, open-source study site for Taiwan's GSAT (學測, the national college entrance exam). The syllabus is drawn as interactive knowledge graphs; every concept links to practice questions with explanations, and a 3D progress map shows what you have mastered. See [English summary](#english-summary) below.*

## 功能

- **首頁**（`home.html`）：選科目
- **知識圖譜**（`index.html`）：點概念看「觀念解析」、比較表與例題，做學測風格練習題，每題都有詳解和逐選項解析。免登入
- **3D 學習進度地圖**（`map.html`）：每個概念是一棟建築或地標，完成的人越多，建築越高、越亮。學生端匿名顯示自己和其他練習者的位置
- **老師端**（`teacher.html`）：依系級看全班進度，需要老師密碼
- **多種 3D 場景**：草原（Savanna World）、霓虹城市（Neon City）；數學 A 是埃及金字塔，數學 B 是古希臘學院

## 內容範圍

21 張知識圖譜、342 個概念、1,680 題，依 108 課綱與大考中心考試說明編寫。

| 科目 | 圖譜 | 概念 | 題數 |
|---|---|---|---|
| 社會（歷史、地理、公民） | 11 | 197 | 1,062 |
| 自然（物理、化學、生物、地科、探究與實作） | 5 | 57 | 342 |
| 數學 A | 1 | 29 | 89 |
| 數學 B | 1 | 27 | 82 |
| 國文（國綜、國寫） | 2 | 17 | 55 |
| 英文 | 1 | 15 | 50 |

題目都是自編的，還在請老師校對。發現錯誤歡迎開 Issue。

## 技術架構

- 前端：原生 HTML / CSS / JavaScript，圖譜排版自寫，3D 場景用 [three.js](https://threejs.org/)（從 CDN 載入）
- 後端：[Cloudflare Workers](https://workers.cloudflare.com/) + Static Assets
- 資料庫：Cloudflare D1（SQLite），存匿名作答紀錄
- 題庫和答案打包在 Worker 裡，由伺服器判分，前端拿不到答案

## 檔案結構

```
├── home.html / index.html / map.html / teacher.html
├── css/                 樣式
├── js/                  前端程式
│   └── themes/          3D 場景（savanna、neon-city、egypt、greece …）
├── data/
│   ├── subjects.js      科目清單
│   ├── graphs/          21 張知識圖譜（概念、關係、觀念解析）
│   └── quizzes/         題庫（含答案與詳解）
├── assets/              3D 模型與授權清單
├── cloudflare/
│   ├── build.mjs        產生部署用的 public/ 與 src/quizzes.json
│   ├── src/worker.js    API（作答、判分、進度）
│   ├── schema.sql       D1 資料表
│   └── wrangler.jsonc   Cloudflare 設定
└── tests/
```

## 在自己的電腦上執行

需要 [Node.js](https://nodejs.org/) 18 以上。

```bash
cd cloudflare
npm install
npx wrangler d1 execute gsat-knowledge-map --local --file=schema.sql   # 第一次：建立本機資料表
npm run dev                                                             # 建置並啟動，開 http://localhost:8787
```

## 部署到自己的 Cloudflare

1. `npx wrangler d1 create gsat-knowledge-map`，把拿到的 `database_id` 填進 `cloudflare/wrangler.jsonc`
2. `npx wrangler d1 execute gsat-knowledge-map --remote --file=schema.sql`
3. （選用）設定老師密碼：`npx wrangler secret put TEACHER_PASSWORD`
4. `npm run deploy`

## 新增科目或圖譜

1. 在 `data/graphs/` 新增圖譜檔，在 `data/quizzes/` 新增同名題庫
2. 在 `data/subjects.js` 登記
3. 在 `home.html`、`index.html`、`map.html`、`teacher.html` 加上對應的 `<script>`
4. 重新 `npm run build`

## 授權

- 程式碼與題目內容：[MIT License](LICENSE)
- 3D 模型：各自保留原授權（CC0 1.0 或 CC BY 4.0），作者、來源與修改紀錄見 [`assets/credits.html`](assets/credits.html)、[`assets/savanna/CREDITS.md`](assets/savanna/CREDITS.md)、[`assets/ancient/CREDITS.md`](assets/ancient/CREDITS.md)

## 歡迎參與

歡迎老師、學生協助：校對題目、補充詳解、新增題目或回報錯誤。直接開 Issue 或 Pull Request 就可以。

---

## English summary

**GSAT Knowledge Map** is a free, open-source study platform for students preparing for Taiwan's GSAT (General Scholastic Ability Test).

- **21 knowledge graphs, 342 concepts, 1,680 original practice questions** across Social Studies, Natural Science, Math A/B, Chinese and English, aligned with Taiwan's 108 curriculum
- Every question comes with a worked explanation and an analysis of each option
- A **3D progress map** (three.js) turns each concept into a building or landmark that grows as more learners master it; themed worlds include a savanna, a neon city, ancient Egypt (Math A) and ancient Greece (Math B)
- No login required; answers are checked server-side so the answer key never reaches the browser
- Stack: vanilla JS + three.js on Cloudflare Workers, Static Assets and D1

Contributions (question proofreading, new questions, bug reports) are welcome via Issues and Pull Requests. Code and question content are MIT-licensed; third-party 3D models keep their own CC0 / CC BY 4.0 licenses (see `assets/credits.html`).

Maintainer: Chun-Han (Jim) Yang, Department of Data Science, Soochow University, Taiwan.
