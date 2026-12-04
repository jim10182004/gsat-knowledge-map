window.KG_GRAPHS = (window.KG_GRAPHS || []).concat([{
  "id": "eng-gsat",
  "subject": "english",
  "tabLabel": "英文",
  "title": "學測英文｜詞彙、閱讀與寫作",
  "subtitle": "從英文語境、短篇閱讀練到翻譯和段落寫作。",
  "center": {
    "id": "eng-gsat-root",
    "label": "英文",
    "desc": "從英文語境、短篇閱讀練到翻譯和段落寫作。"
  },
  "categories": [
    {
      "id": "eng-gsat-cat-language",
      "label": "詞彙與句構",
      "desc": "根據上下文辨認詞義、搭配與文法。",
      "children": [
        {
          "id": "eng-gsat-vocab",
          "label": "詞彙與語境",
          "desc": "先找轉折、因果和例子，再選詞義符合的字。",
          "icon": "book",
          "sections": [
            {
              "type": "list",
              "title": "練習重點",
              "items": [
                "例如遇到 however，可檢查前後是否構成對比。",
                "選項意思相近時，回到句子檢查主語、動作和語氣。"
              ]
            }
          ]
        },
        {
          "id": "eng-gsat-collocation",
          "label": "搭配與片語",
          "desc": "有些字有固定搭配，需要把字和周圍的詞一起記。",
          "icon": "book",
          "sections": [
            {
              "type": "list",
              "title": "練習重點",
              "items": [
                "例如 take responsibility for、make room for。",
                "不要只靠單字的中文翻譯拼出搭配。"
              ]
            }
          ]
        },
        {
          "id": "eng-gsat-cloze",
          "label": "綜合測驗與句法",
          "desc": "先判斷空格的句法角色，再用前後文檢查時態、連接和語意。",
          "icon": "book",
          "sections": [
            {
              "type": "list",
              "title": "練習重點",
              "items": [
                "辨認主句和從屬子句；留意代名詞回指。",
                "有明確過去時間且事件已結束時，通常用過去式。"
              ]
            }
          ]
        }
      ]
    },
    {
      "id": "eng-gsat-cat-discourse",
      "label": "篇章填答",
      "desc": "結合局部語法和前後文，選擇合適詞語或句子。",
      "children": [
        {
          "id": "eng-gsat-word-bank",
          "label": "文意選填",
          "desc": "先從空格前後判斷詞性，再檢查哪一個詞能承接文意。",
          "icon": "book",
          "sections": [
            {
              "type": "list",
              "title": "練習重點",
              "items": [
                "選定後讀回整段，確認時間、語意和指涉一致。",
                "副詞可修飾動詞或形容詞；主詞與受詞位置通常需要名詞成分。"
              ]
            }
          ]
        },
        {
          "id": "eng-gsat-structure",
          "label": "篇章結構",
          "desc": "連接句要與前一句相接，也要讓後一句有合理的指涉。",
          "icon": "book",
          "sections": [
            {
              "type": "list",
              "title": "練習重點",
              "items": [
                "留意 this change、these steps 等詞回指什麼。",
                "先判斷段落在說原因、例子、轉折或結果，再選句。"
              ]
            }
          ]
        },
        {
          "id": "eng-gsat-structure-groups",
          "label": "篇章結構完整題組",
          "desc": "每篇四空、共用五個選項，每個句子至多使用一次。讀完全文再判斷各空相鄰線索。",
          "icon": "book",
          "sections": []
        },
        {
          "id": "eng-gsat-cloze-group",
          "label": "綜合測驗題組",
          "desc": "先通讀選文，再以語法、語意與段落轉折判斷每一空。",
          "icon": "book",
          "sections": []
        }
      ]
    },
    {
      "id": "eng-gsat-cat-read",
      "label": "閱讀理解",
      "desc": "找出文章主旨、細節、隱含資訊與資料關係。",
      "children": [
        {
          "id": "eng-gsat-main",
          "label": "主旨與作者目的",
          "desc": "主旨應涵蓋整篇重要內容。",
          "icon": "book",
          "sections": [
            {
              "type": "list",
              "title": "練習重點",
              "items": [
                "標題與首尾段可提供方向，仍要對照中間的論述。",
                "不要用單一數字或例子取代整篇主旨。"
              ]
            }
          ]
        },
        {
          "id": "eng-gsat-inference",
          "label": "細節、指涉與推論",
          "desc": "把題幹改寫成要找的證據，再定位原文。",
          "icon": "book",
          "sections": [
            {
              "type": "list",
              "title": "練習重點",
              "items": [
                "推論要能由資訊支持，例如同時滿足兩個限制。",
                "分辨推論與文本沒有說明的可能性。"
              ]
            }
          ]
        },
        {
          "id": "eng-gsat-integrate",
          "label": "混合題讀寫策略",
          "desc": "先辨認問的是哪一項證據或摘要資訊，再重組文本。",
          "icon": "book",
          "sections": [
            {
              "type": "list",
              "title": "練習重點",
              "items": [
                "若題目要求從文中取詞，核對詞性及單複數。",
                "自寫練習：The town put bottle-filling stations near two playgrounds. In the following month, both parks collected fewer disposable bottles. 用一句英文寫出措施和觀察結果，並避免斷言單一因果。"
              ]
            }
          ]
        },
        {
          "id": "eng-gsat-long-reading",
          "label": "長文閱讀題組",
          "desc": "一篇文章連續練習主旨、證據辨識、推論與作者目的。",
          "icon": "book",
          "sections": []
        }
      ]
    },
    {
      "id": "eng-gsat-cat-write",
      "label": "翻譯與作文",
      "desc": "練習寫出符合語意、組織清楚的句子和段落。",
      "children": [
        {
          "id": "eng-gsat-translation",
          "label": "中譯英",
          "desc": "先寫出句子的主語和主要動詞，再處理時態、介系詞和修飾語。",
          "icon": "book",
          "sections": [
            {
              "type": "list",
              "title": "練習重點",
              "items": [
                "遇到「自從」可檢查時間是否延續到現在。",
                "自寫練習：請翻譯「自從學校延長圖書館的開放時間，更多學生放學後會留下來讀書。」完成後檢查時態、主詞和放學後的表達。"
              ]
            }
          ]
        },
        {
          "id": "eng-gsat-paragraph",
          "label": "英文作文與段落",
          "desc": "依題目要求安排描述、個人經驗或觀點，每段有明確任務。",
          "icon": "book",
          "sections": [
            {
              "type": "list",
              "title": "練習重點",
              "items": [
                "以具體細節支持主題句；用連接詞說明邏輯。",
                "自寫練習：Some students study alone, while others prefer to study with friends. 第一段比較兩種方式，第二段說明偏好並用一次經驗支持。完成後檢查有無回應兩段任務。"
              ]
            }
          ]
        },
        {
          "id": "eng-gsat-translation-practice",
          "label": "中譯英實作",
          "desc": "先自行翻譯，再比對參考譯句。意思完整、語法正確的其他譯法也可能成立。",
          "icon": "book",
          "sections": [
            {
              "type": "text",
              "title": "翻譯第 1 組｜時間與變化",
              "text": "1. 自從社區中心增設夜間課程，更多居民開始在下班後參加活動。\n2. 如果報名人數超過上限，我們會另外開一個時段。\n參考譯句 1. Since the community center added evening classes, more residents have started attending activities after work.\n參考譯句 2. If more people sign up than we can accommodate, we will offer another time slot.\n自評：第 1 句是否保留「自從」及變化延續至今？第 2 句的條件和結果是否清楚？"
            },
            {
              "type": "text",
              "title": "翻譯第 2 組｜目的與對照",
              "text": "1. 為了讓第一次到訪的人更容易找到入口，館方在公車站旁設置了指示牌。\n2. 雖然新路線稍微長一點，走起來卻更安全。\n參考譯句 1. To help first-time visitors find the entrance more easily, the museum put up a sign near the bus stop.\n參考譯句 2. Although the new route is slightly longer, it is safer to walk.\n自評：目的子句的行動者是否和主句一致？讓步句有沒有同時保留距離與安全的對比？"
            }
          ]
        },
        {
          "id": "eng-gsat-essay-practice",
          "label": "英文作文實作",
          "desc": "依提示完成兩段作文，再用切題、組織和語言檢查。",
          "icon": "book",
          "sections": [
            {
              "type": "text",
              "title": "Essay 1 — Two Ways to Share School News",
              "text": "Your school can share announcements through a noticeboard near the entrance or a short weekly message sent to students. Some students see the entrance every day, while others often miss the noticeboard. Weekly messages are easy to check later, but students may ignore them when they get too many notifications.\nWrite an essay in two paragraphs. In the first, describe one advantage and one limitation of each method. In the second, propose a plan for your school and explain how it addresses at least one of the limitations.\n寫作示例開頭：A noticeboard can reach students as they enter the school, but it may miss those who use a different gate. A weekly message solves that problem, although it can be overlooked among other notifications.\n自評：第一段是否比較兩種方式？第二段有沒有具體方案？連接詞是否清楚說明轉折或理由？"
            },
            {
              "type": "text",
              "title": "Essay 2 — A Place to Wait",
              "text": "Imagine two bus stops. One has a roof, a bench, and a large printed schedule. The other has no bench, but it has a display showing when the next bus will arrive.\nWrite two paragraphs. First, compare the two stops and explain who might benefit from each design. Then say which feature you would improve first at a bus stop you know. Describe a real or imagined situation to support your choice.\n寫作示例開頭：The roof and bench make the first stop useful for people who cannot stand for long. At the second stop, the display helps passengers decide whether they have time to do something else before the bus arrives.\n自評：是否說明設備對哪些使用者有幫助？自己的情境是否支持改善選擇？動詞時態是否一致？"
            }
          ]
        }
      ]
    }
  ]
}]);
