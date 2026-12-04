# 古文明場景（埃及金字塔、古希臘學院）素材登錄

場景本身（地形、建築、植物、帆船、羊群、程式產生的駱駝備案）全部是程式產生，沒有外部素材。
外部 3D 模型只有下列兩個，公開授權頁在 `assets/credits.html`，查核過程在 `docs/3D素材可行性清單.md` 第八節。

| 檔案 | 名稱 | 作者 | 來源 | 授權 | 需要署名 | 大小 | 三角形 | 動畫（檔案實際內容） | 用途 |
|---|---|---|---|---|---|---|---|---|---|
| `animals/camel.glb` | Camel | eb78（@E.A.Cornell），作者自製（Blender） | https://sketchfab.com/3d-models/camel-99af7daa5baf450ea7b809937937e6d5 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | **是** | 449,096 B | 6,695 | `Armature\|Idle_01` 4.54 s、`Armature\|Idle_02` 4.54 s、`Armature\|WalkCycle` 1.62 s | 埃及：商隊（走路）、綠洲（待機） |
| `animals/donkey.glb` | Donkey | Quaternius | https://poly.pizza/m/qmX6nhnvp7 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 否 | 282,736 B | 2,000 | Idle 3.33 s、Idle_2 3.33 s、Idle_Headlow 3.33 s、Eating 6.00 s、Walk 1.17 s、Gallop 0.50 s | 埃及尼羅河畔、希臘橄欖園與葡萄園 |

## 修改紀錄

| 日期 | 檔案 | 修改內容 | 工具 |
|---|---|---|---|
| 2026-11-15 | camel.glb | Sketchfab 1K 貼圖版 GLB（9,863,288 B、25,914 面、7 張貼圖）→ 刪除半透明毛髮網格 `Camel_CamelHair_0`、身體減面 16,732 → 5,018、毯子 2,798 → 1,677、刪除法線／金屬粗糙度貼圖、貼圖 512 px JPEG（填補接縫）、重新取樣＋量化 → 449,096 B | `tools/slim_glb.mjs`（設定 `_incoming_assets/desert/slim_camel.json`） |
| 2026-11-15 | camel.glb（執行時） | 高度 27、粗糙度 ≥ 0.9、色調 #F6E6D0 再提亮 1.2 倍、乘上共用暖色調 | `js/themes/ancient/animals.js` |
| 2026-11-15 | donkey.glb | Poly Pizza 原檔（1,093,824 B，26 段動畫、每段重複兩份）→ 只留 6 段、重新取樣＋量化 → 282,736 B | `tools/slim_glb.mjs`（設定 `_incoming_assets/desert/slim_donkey.json`） |
| 2026-11-15 | donkey.glb（執行時） | 8 個純色網格合併成 1 個（顏色寫進頂點色），每隻從 8 次繪製變 1 次；高度 17 | `js/themes/ancient/animals.js` 的 `mergeByColor()` |
