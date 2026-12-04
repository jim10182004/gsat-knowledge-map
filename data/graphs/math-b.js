// 學測數學 B：依大考中心數學考科考試說明整理的概念。
window.KG_GRAPHS = (window.KG_GRAPHS || []).concat([{
  "id": "math-b",
  "subject": "math",
  "tabLabel": "數學 B",
  "title": "學測數學 B",
  "subtitle": "從票價、成長率、週期、圖形與資料出發，練習把生活情境寫成數學模型。",
  "center": {
    "id": "mb-root",
    "label": "數學 B",
    "desc": "從票價、成長率、週期、圖形與資料出發，練習把生活情境寫成數學模型。 圖譜有 27 個概念及 82 道單選題。"
  },
  "categories": [
    {
      "id": "mb-cat-numbers",
      "label": "實數與指數",
      "desc": "用實數、距離、科學記號與指數表示數量。",
      "children": [
        {
          "id": "mb-number",
          "label": "實數、科學記號與近似",
          "desc": "有限小數和循環小數可寫成有理數，無理數的小數展開不會循環。",
          "icon": "link",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "科學記號寫成 a×10ⁿ，係數的絕對值介於 1（含）與 10（不含）。",
                "用相鄰有理數夾出無理數的近似範圍。四捨五入只能保留原本可靠的精度。"
              ]
            }
          ]
        },
        {
          "id": "mb-absolute",
          "label": "絕對值方程與不等式",
          "desc": "∣x−a∣ 表示數線上 x 到 a 的距離。",
          "icon": "link",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "距離小於正數 r 表示在 a 的左右 r 單位之間。",
                "距離大於 r 時，解落在兩端之外。"
              ]
            }
          ]
        },
        {
          "id": "mb-power",
          "label": "分數指數與算幾不等式",
          "desc": "非負數的分數次方可用方根表示。",
          "icon": "link",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "正數 a、b 滿足 (a＋b)/2≥√(ab)，兩數相等時取等號。",
                "固定乘積時，兩正數相等會使和最小。"
              ]
            }
          ]
        }
      ]
    },
    {
      "id": "mb-cat-algebra",
      "label": "數與代數",
      "desc": "從距離限制、式子的零點和逐期變動建立算式。",
      "children": [
        {
          "id": "mb-poly",
          "label": "絕對值與多項式",
          "icon": "link",
          "desc": "絕對值可表示數線上的距離。多項式則可用代入判斷餘式與因式。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "r≥0 時，∣x−a∣≤r 表示 x 落在 [a−r,a＋r]。",
                "將 x＝a 代入 f(x) 可求除以 x−a 的餘式。",
                "已分解的多項式可用各因式的零點分區檢查正負。"
              ]
            }
          ]
        },
        {
          "id": "mb-sequence",
          "label": "數列與級數",
          "icon": "link",
          "desc": "每步增加固定量是等差變化，每步乘固定比例是等比變化。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "等差第 n 項為 a₁＋(n−1)d。",
                "等差級數的和為項數乘首末項的平均。",
                "有限等比級數可把各期款項、數量或折扣累加。"
              ]
            }
          ]
        },
        {
          "id": "mb-algebra-tools",
          "label": "多項式、根式與分式運算",
          "desc": "平方差、和差立方與展開公式可把代數式改寫為方便計算的形式。",
          "icon": "link",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "a³＋b³＝(a＋b)(a²−ab＋b²)。",
                "約分時須保留原分母不能為零的限制。可用共軛式化簡含根式的分母。"
              ]
            }
          ]
        },
        {
          "id": "mb-induction",
          "label": "數學歸納法",
          "desc": "先驗證起始情況，再證明任意一步能推出下一步。",
          "icon": "link",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "歸納假設只用在要推出下一步的證明。",
                "每次跨兩步時，需要各自覆蓋奇數與偶數的起點。"
              ]
            }
          ]
        }
      ]
    },
    {
      "id": "mb-cat-models",
      "label": "函數模型",
      "desc": "用函數表示最佳值、比例成長和週期變化。",
      "children": [
        {
          "id": "mb-quadratic",
          "label": "一次與二次函數",
          "icon": "chart",
          "desc": "一次函數的變化率固定，二次函數的頂點常對應情境中的最大值或最小值。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "斜率等於 y 的變化量除以 x 的變化量。",
                "配方後，a(x−h)²＋k 的頂點是 (h,k)。",
                "求實際情境的最值時，應檢查定義域與整數限制。"
              ]
            }
          ]
        },
        {
          "id": "mb-growth",
          "label": "指數成長與對數",
          "icon": "chart",
          "desc": "固定比率的成長與衰退是乘法累積。對數可以從總倍率反推經過的期數。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "每期增長 r 時，經過 t 期的數量為初值乘 (1＋r)ᵗ。",
                "先增加 20% 再減少 20%，合成倍率是 1.2×0.8。",
                "平均每期成長率應以連乘模型計算。"
              ]
            }
          ]
        },
        {
          "id": "mb-period",
          "label": "週期與弧度",
          "icon": "chart",
          "desc": "正弦模型可描述規律重複的變化。弧度把角度和圓弧長度連結起來。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "最高與最低值的差除以二是振幅，兩者平均是中線。",
                "週期是一個完整循環的時間，頻率為週期的倒數。",
                "半徑 r、圓心角 θ 弧度時，弧長為 rθ，扇形面積為 r²θ/2。"
              ]
            }
          ]
        },
        {
          "id": "mb-common-log",
          "label": "常用對數與科學記號",
          "desc": "log x 通常指以 10 為底的對數，真數 x 須為正。",
          "icon": "chart",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "10ⁿ≤x＜10^(n＋1) 時，n≤log x＜n＋1。",
                "正整數若介於 10ⁿ（含）與 10^(n＋1)（不含）之間，共有 n＋1 位數。"
              ]
            }
          ]
        },
        {
          "id": "mb-cubic",
          "label": "三次函數圖形",
          "desc": "寫成 a(x−h)³＋p(x−h)＋k 時，對稱中心是 (h,k)。",
          "icon": "chart",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "最高次項決定左右兩端的大致走勢。",
                "在 x 接近 h 時，三次項相對小，可用 y＝p(x−h)＋k 近似。"
              ]
            }
          ]
        }
      ]
    },
    {
      "id": "mb-cat-geometry",
      "label": "平面幾何與截痕",
      "desc": "透過比例、坐標及截面讀懂平面和立體圖形。",
      "children": [
        {
          "id": "mb-scale",
          "label": "平面比例與三角比",
          "icon": "link",
          "desc": "比例尺在長度上用同一倍率，面積要用倍率的平方。三角比可由角度推算高度或距離。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "比例尺 1:n 表示圖上 1 單位對應實際 n 單位。",
                "相似圖形的面積比是長度比的平方。",
                "直角三角形中，tan θ＝對邊長/鄰邊長。"
              ]
            }
          ]
        },
        {
          "id": "mb-line-circle",
          "label": "直線與圓",
          "icon": "link",
          "desc": "用斜率判讀兩直線關係；用圓的半徑與圓心到直線的距離比較位置。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "平行的非鉛直直線斜率相同。",
                "圓心為 (h,k)、半徑為 r 時，圓方程為 (x−h)²＋(y−k)²＝r²。",
                "圓心到直線的距離大於、等於、小於半徑時，交點分別有 0、1、2 個。"
              ]
            }
          ]
        },
        {
          "id": "mb-conic",
          "label": "圓錐截痕",
          "icon": "link",
          "desc": "同一個直雙圓錐用不同方向的平面截切，可以得到不同曲線。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "垂直於軸且避開頂點的截面形成圓。",
                "避開頂點且只截到一側並形成閉合曲線時，非圓的截痕是橢圓。",
                "平面平行於圓錐的一條母線且不經頂點時可形成拋物線；截到雙圓錐兩側可形成雙曲線。"
              ]
            }
          ]
        },
        {
          "id": "mb-coordinate",
          "label": "坐標對稱與半平面",
          "desc": "點對 y＝x 的鏡射交換兩個坐標。對坐標軸的鏡射只變更一個坐標的正負號。",
          "icon": "link",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "二元一次不等式先畫等號邊界，再用測試點判斷可行側。",
                "若 A 推出 B，則 B 是 A 的必要條件，A 是 B 的充分條件。"
              ]
            }
          ]
        },
        {
          "id": "mb-polar",
          "label": "廣義角與極坐標",
          "desc": "角度可描述旋轉方向，正角逆時針，負角順時針。",
          "icon": "link",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "極坐標 (r,θ) 對應到 (r cos θ,r sin θ)。",
                "兩個角若相差整圈，終邊相同。"
              ]
            }
          ]
        }
      ]
    },
    {
      "id": "mb-cat-vectors",
      "label": "向量與矩陣",
      "desc": "把方向和資料表格轉成可運算的數值。",
      "children": [
        {
          "id": "mb-vector",
          "label": "平面向量與內積",
          "icon": "link",
          "desc": "用坐標相減得到向量；用內積判斷垂直或算投影。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "由 A 指向 B 的向量是 B 的坐標減去 A 的坐標。",
                "兩個非零向量垂直時內積為 0。",
                "內積是兩個長度與夾角餘弦的乘積。"
              ]
            }
          ]
        },
        {
          "id": "mb-matrix",
          "label": "矩陣與資料表格",
          "icon": "link",
          "desc": "每一列、每一行的意義由題目決定。矩陣與直行向量相乘時，可一次算出多組加權合計。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "列和行對應到的分類必須按相同順序排列。",
                "可把二元一次方程組寫成 A x＝b。若 A 有反方陣，可左乘 A⁻¹ 求 x。",
                "二階方陣行列式不為零時，才有反方陣。"
              ]
            }
          ]
        }
      ]
    },
    {
      "id": "mb-cat-data",
      "label": "資料與機率",
      "desc": "用比率、統計量和條件機率判讀資料。",
      "children": [
        {
          "id": "mb-stats",
          "label": "平均數與資料判讀",
          "icon": "chart",
          "desc": "合併群組的平均要按人數加權。平均數和標準差分別回答中心位置與分散程度。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "總平均等於所有群組合計值除以總人數。",
                "所有資料同加常數，標準差不變。",
                "相關係數能描述線性關聯，單靠相關無法證明因果。"
              ]
            }
          ]
        },
        {
          "id": "mb-prob",
          "label": "條件機率與期望",
          "icon": "link",
          "desc": "已知某條件時，分母只計入符合該條件的樣本。期望值可用來比較長期平均結果。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "P(A ∣ B)＝P(A∩B)/P(B)，其中 P(B)＞0。",
                "P(A ∣ B) 和 P(B ∣ A) 的分母通常不同。",
                "期望值為各可能結果乘上各自的機率後加總。"
              ]
            }
          ]
        },
        {
          "id": "mb-counting",
          "label": "排列組合與二項式",
          "desc": "按步驟選擇時用乘法原理，互斥情況可相加。",
          "icon": "chart",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "若順序不重要，用組合；至少一項的計數可用總數扣除一項也沒有。",
                "二項式展開中，選 k 個因式取第二項的選法數為 C(n,k)。"
              ]
            }
          ]
        },
        {
          "id": "mb-regression",
          "label": "散布圖與最適直線",
          "desc": "用直線描述大致線性的成對資料。殘差是觀測值減預測值。",
          "icon": "chart",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "最小平方法比較垂直殘差的平方和。",
                "觀測值都落在直線上時，殘差平方和為零。"
              ]
            }
          ]
        },
        {
          "id": "mb-subjective",
          "label": "主觀機率與觀測頻率",
          "desc": "機率可依過往頻率或已知模型估計，也可反映個人對事件的判斷。",
          "icon": "chart",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "無論從何處得到的估計，都須介於 0 與 1。",
                "若 A 包含於 B，P(A) 不可大於 P(B)。"
              ]
            }
          ]
        }
      ]
    },
    {
      "id": "mb-cat-space",
      "label": "空間與球面",
      "desc": "從空間坐標、投影與展開圖理解立體關係和經緯度。",
      "children": [
        {
          "id": "mb-space",
          "label": "空間坐標與投影",
          "icon": "link",
          "desc": "空間位置以 (x,y,z) 表示。投影到坐標平面時，保留平面內的兩個分量。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "投影到 xy 平面時，將 z 改為 0。",
                "空間距離等於各方向坐標差平方和的平方根。",
                "長方體表面上跨相鄰面的路徑，可把相鄰面展開成同一平面後比較距離。"
              ]
            }
          ]
        },
        {
          "id": "mb-globe",
          "label": "球面經緯度與大圓",
          "desc": "赤道的平面通過球心，形成大圓。其他非退化的緯線是小圓。",
          "icon": "link",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "緯度 φ 的緯線半徑為 R cos φ，高度為 R sin φ。",
                "經度再決定水平投影的方向。"
              ]
            }
          ]
        },
        {
          "id": "mb-spatial",
          "label": "空間中的直線與平面",
          "desc": "兩條直線可以相交、平行、重合，或歪斜。",
          "icon": "link",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "兩個不同平面若相交，共同部分是一條直線。",
                "長方體相鄰的面所形成的兩面角是直角。"
              ]
            }
          ]
        }
      ]
    }
  ]
}]);
