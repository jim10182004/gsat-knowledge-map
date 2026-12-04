// 首頁的科目清單。每張圖譜（data/graphs.js、data/graphs/*.js）用 subject 欄位標明屬於哪一科。
// status: 'ready' 已有內容、'soon' 製作中（首頁會顯示但不能點）。
window.KG_SUBJECTS = [
  {
    id: 'social', name: '社會', status: 'ready', color: '#E0752D', icon: 'landmark',
    desc: '歷史、地理、公民與社會。依 108 課綱部定必修整理概念，附學測風格練習題。'
  },
  {
    id: 'science', name: '自然', status: 'ready', color: '#16A34A', icon: 'leaf',
    desc: '物理、化學、生物、地球科學，加上探究與實作。依 108 課綱部定必修整理概念，附學測風格練習題。'
  },
  { id: 'math', name: '數學', status: 'ready', color: '#2F7BF6', icon: 'chart', desc: '數學 A、數學 B。從函數、幾何到機率與統計，附自編單選練習。' },
  { id: 'english', name: '英文', status: 'ready', color: '#8B5CF6', icon: 'book', desc: '字彙、閱讀、篇章結構、中譯英與寫作，附自編練習。' },
  { id: 'chinese', name: '國文', status: 'ready', color: '#DC2626', icon: 'book', desc: '國綜字詞與閱讀，以及國寫知性與情意練習。' },
  {
    id: 'literacy', name: '資料素養（專題）', status: 'ready', color: '#0EA5E9', icon: 'database', project: true,
    desc: '資料素養學習單元與「R 與 iris 資料分析」案例。'
  }
];
