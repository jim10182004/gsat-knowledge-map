// 學測數學 A：依大考中心數學考科考試說明整理的概念。
window.KG_GRAPHS = (window.KG_GRAPHS || []).concat([{
  "id": "math-a",
  "subject": "math",
  "tabLabel": "數學 A",
  "title": "學測數學 A",
  "subtitle": "從代數與函數出發，練習三角函數、向量、空間方程、矩陣與機率。",
  "center": {
    "id": "ma-root",
    "label": "數學 A",
    "desc": "從代數與函數出發，練習三角函數、向量、空間方程、矩陣與機率。 圖譜有 29 個概念及 89 道單選題。"
  },
  "categories": [
    {
      "id": "ma-cat-numbers",
      "label": "實數與指數",
      "desc": "用實數、距離、科學記號與指數表示數量。",
      "children": [
        {
          "id": "ma-number",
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
          "id": "ma-absolute",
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
          "id": "ma-power",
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
      "id": "ma-cat-algebra",
      "label": "數與代數",
      "desc": "用方程、不等式和數列表示數量關係。",
      "children": [
        {
          "id": "ma-poly",
          "label": "多項式與不等式",
          "icon": "link",
          "desc": "餘式定理將除法問題化為代入。因式分解後可用零點把數線分區，判斷每一區的正負。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "f(x) 除以 x−a 的餘式為 f(a)。",
                "若 f(a)＝0，則 x−a 是 f(x) 的因式。",
                "先解等號，再用測試值判斷區間。遇到 ≤ 或 ≥ 時，符合定義的零點要納入。"
              ]
            }
          ]
        },
        {
          "id": "ma-sequence",
          "label": "數列與遞迴",
          "icon": "link",
          "desc": "遞迴式從前項決定下一項。等比數列每一步乘相同公比，級數則是把各項相加。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "首項為 a₁、公比為 r 時，第 n 項為 a₁r^(n−1)。",
                "從第 1 項走到第 n 項，總共走 n−1 步。",
                "若每一期先依比例變動再增加固定量，應按題意寫出先乘後加的遞迴式。"
              ]
            }
          ]
        },
        {
          "id": "ma-algebra-tools",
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
          "id": "ma-induction",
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
      "id": "ma-cat-functions",
      "label": "函數與模型",
      "desc": "在式子、圖形和情境之間轉換。",
      "children": [
        {
          "id": "ma-quadratic",
          "label": "二、三次函數",
          "icon": "chart",
          "desc": "二次函數可配方找頂點。三次函數若寫成 a(x−h)³＋p(x−h)＋k，圖形的對稱中心為 (h,k)。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "在閉區間找二次函數的最值時，要比較端點與位於區間內的頂點。",
                "三次函數兩端的走勢由最高次項決定。",
                "三次函數在對稱中心附近可用 y＝p(x−h)＋k 近似。"
              ]
            }
          ]
        },
        {
          "id": "ma-exp",
          "label": "指數與對數",
          "icon": "chart",
          "desc": "固定比例成長用指數函數描述；已知倍率求期數時，可改寫成對數問題。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "aˣ＝b 與 logₐ b＝x 等價，其中 a＞0、a≠1、b＞0。",
                "同底數下，乘積的對數是對數之和。",
                "解對數方程式時先限制真數為正，再檢查解是否符合。"
              ]
            }
          ]
        },
        {
          "id": "ma-trig",
          "label": "三角函數與和差角",
          "icon": "chart",
          "desc": "用弧度表示角度，從振幅、週期及相位判讀函數，也可用和差角公式計算或化簡。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "A sin(bx＋c) 的振幅為 ∣A∣、基本週期為 2π/∣b∣，其中 A、b 皆非零。",
                "正弦和角公式為 sin(α＋β)＝sin α cos β＋cos α sin β。",
                "當 a、b 不全為零，a sin x＋b cos x 可疊合為一個正弦函數，振幅為 √(a²＋b²)。"
              ]
            }
          ]
        },
        {
          "id": "ma-common-log",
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
          "id": "ma-radian",
          "label": "弧度、弧長與扇形",
          "desc": "180° 等於 π 弧度。",
          "icon": "chart",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "半徑 r、圓心角 θ 弧度的弧長為 rθ。",
                "同一扇形的面積為 r²θ/2。"
              ]
            }
          ]
        },
        {
          "id": "ma-tangent",
          "label": "正切函數的圖形",
          "desc": "正切是正弦與餘弦的比，餘弦為零時無定義。",
          "icon": "chart",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "tan x 的最小正週期是 π，值域為全體實數。",
                "tan(bx) 的最小正週期為 π/∣b∣，其中 b≠0。"
              ]
            }
          ]
        }
      ]
    },
    {
      "id": "ma-cat-geometry",
      "label": "平面與三角",
      "desc": "用坐標、距離和角度描述平面圖形。",
      "children": [
        {
          "id": "ma-line-circle",
          "label": "直線與圓",
          "icon": "link",
          "desc": "直線與圓的位置關係可用圓心到直線的距離判斷。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "圓心 (h,k)、半徑 r 的圓為 (x−h)²＋(y−k)²＝r²。",
                "點 (x₀,y₀) 到直線 ax＋by＋c＝0 的距離為 ∣ax₀＋by₀＋c∣/√(a²＋b²)。",
                "圓心到直線的距離等於半徑時相切，小於半徑時相交於兩點。"
              ]
            }
          ]
        },
        {
          "id": "ma-triangle",
          "label": "三角比與測量",
          "icon": "link",
          "desc": "正弦、餘弦和正切連結角度與邊長。非直角三角形可用正弦或餘弦定理。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "已知兩邊 a、b 與夾角 C，可用 c²＝a²＋b²−2ab cos C。",
                "三角形面積可用 ab sin C/2。",
                "極坐標 (r,θ) 可轉為 (r cos θ,r sin θ)。"
              ]
            }
          ]
        },
        {
          "id": "ma-vector",
          "label": "平面向量",
          "icon": "link",
          "desc": "內積用於判斷夾角或算投影，二階行列式的絕對值可求平行四邊形面積。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "若兩個非零向量內積為 0，兩者垂直。",
                "u 投影到 v 的帶符號長度為 (u·v)/∣v∣，其中 v 非零。",
                "向量 (a,b)、(c,d) 張出的平行四邊形面積是 ∣ad−bc∣。"
              ]
            }
          ]
        },
        {
          "id": "ma-coordinate",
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
          "id": "ma-polar",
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
      "id": "ma-cat-space",
      "label": "空間幾何與向量",
      "desc": "用坐標、向量和方程式描述立體空間。",
      "children": [
        {
          "id": "ma-plane",
          "label": "空間直線與平面",
          "icon": "link",
          "desc": "平面以法向量表示，直線則以通過的點與方向向量表示。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "平面 ax＋by＋cz＝d 的法向量可取 (a,b,c)。",
                "直線可寫成 P＋tv。將這個坐標代入平面方程，可找交點或判斷位置關係。",
                "兩平面法向量平行時，兩平面平行或重合。"
              ]
            }
          ]
        },
        {
          "id": "ma-space-vector",
          "label": "空間向量與外積",
          "icon": "link",
          "desc": "空間向量可算距離、夾角、面積或體積。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "外積 u×v 垂直於 u 與 v；其大小是兩向量張出的平行四邊形面積。",
                "由 u、v、w 張出的平行六面體體積是 ∣(u×v)·w∣。",
                "坐標相減得位移向量，再把三個分量平方相加開根號可得長度。"
              ]
            }
          ]
        },
        {
          "id": "ma-spatial",
          "label": "空間關係與坐標投影",
          "desc": "空間中不平行且不相交的兩直線是歪斜線。",
          "icon": "link",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "投影到坐標平面時，將垂直於該平面的坐標改成零。",
                "三垂線定理把空間中的垂直問題轉為平面投影的垂直問題。"
              ]
            }
          ]
        },
        {
          "id": "ma-vector-bound",
          "label": "三角不等式與柯西不等式",
          "desc": "兩向量和的長度介於兩向量長度的差與和之間。",
          "icon": "link",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "內積絕對值至多等於兩向量長度的乘積。",
                "比較線性式的最大值時，可用柯西不等式並檢查等號是否能成立。"
              ]
            }
          ]
        }
      ]
    },
    {
      "id": "ma-cat-data",
      "label": "資料與機率",
      "desc": "判讀資料分布，用樣本空間、條件機率與期望值解題。",
      "children": [
        {
          "id": "ma-stats",
          "label": "統計與相關",
          "icon": "chart",
          "desc": "平均數表示中心，標準差描述散布，相關係數衡量線性關聯。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "所有數值同加常數，平均數平移，標準差不變。",
                "所有數值同乘 k，標準差乘 ∣k∣。",
                "對任一變量平移不改變相關係數；只對一個變量乘負數會翻轉相關的正負。"
              ]
            }
          ]
        },
        {
          "id": "ma-prob",
          "label": "計數、條件機率與期望",
          "icon": "link",
          "desc": "在給定事件發生後，將樣本空間縮小到該事件。期望值是各個結果依機率加權的平均。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "P(A ∣ B)＝P(A∩B)/P(B)，前提是 P(B)＞0。",
                "有順序用排列或乘法原理，無順序用組合。",
                "檢查獨立可比較 P(A∩B) 與 P(A)P(B)。"
              ]
            }
          ]
        },
        {
          "id": "ma-counting",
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
          "id": "ma-regression",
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
          "id": "ma-subjective",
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
      "id": "ma-cat-matrix",
      "label": "聯立方程與矩陣",
      "desc": "用矩陣描述方程組、線性變換及比例轉移。",
      "children": [
        {
          "id": "ma-matrix",
          "label": "矩陣與線性變換",
          "icon": "link",
          "desc": "矩陣可表示方程組、平面線性變換和狀態間的比例變動。",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "矩陣乘積的每一格是左矩陣的橫列與右矩陣的直行對應相乘再相加。",
                "用直行向量時，先做 A 再做 B 的總變換是 BA。",
                "轉移矩陣使用前要看題目如何定義各狀態的排列與方向。"
              ]
            }
          ]
        },
        {
          "id": "ma-systems",
          "label": "二元與三元聯立方程",
          "desc": "一次方程組可用消去法，或以係數矩陣表達。",
          "icon": "link",
          "sections": [
            {
              "type": "list",
              "title": "重點",
              "items": [
                "二元方程組的係數行列式不為零時，可用克拉瑪公式。",
                "消去後若得到 0 等於非零常數，方程組無解。"
              ]
            }
          ]
        }
      ]
    }
  ]
}]);
