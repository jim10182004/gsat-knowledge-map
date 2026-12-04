# Savanna World 3D 素材清單（授權與修改紀錄）

公開版的授權頁是 `assets/credits.html`（網站上可以點開），內容要跟這份清單一致。
新增素材的流程見 `docs/3D素材可行性清單.md` 第四節。**沒有填進這份清單的素材不可以部署。**

## 使用中

| 檔案 | 模型 | 作者 | 來源 | 授權 | 需署名 | 大小 | 三角形 | 動畫（已打開檔案確認） | 用途 |
|---|---|---|---|---|---|---|---|---|---|
| `animals/zebra.glb` | Zebra（Farm Animal Pack） | Quaternius | https://poly.pizza/m/iclPBR6SBZ | CC0 1.0 | 否 | 216,544 B | 1,354 | `Armature\|Idle` 6.25 s、`Armature\|Walk` 2.67 s、`Armature\|WalkSlow` 2.00 s、`Armature\|Run` 0.83 s、`Armature\|Jump` 1.50 s、`Armature\|Death` 1.08 s | 斑馬（正式） |
| `animals/lion.glb` | Lion Animated | Zee（@zamanozitech） | https://sketchfab.com/3d-models/lion-animated-d30f4862f2464284b157e377e6540d6c | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | **是** | 403,924 B | 10,447 | 檔案只有 `Take 001` 一條 5.00 s 示範動畫（頁面說明的 26 個動作不在下載檔裡）。切段：walk 1–40 影格、run 41–54、sniff 99–148（來回播放）。**沒有**站立待機與趴下休息 | 獅子（正式；實際是母獅） |
| `animals/giraffe.glb` | Reticulated Giraffe – Rigged & Animated | Animal Animator | https://sketchfab.com/3d-models/reticulated-giraffe-rigged-animated-b8a7cf34d2614b8c93e76d5300f9aaaa | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | **是**（作者另要求連結 https://animalanimator.com/download-your-free-ai-animated-giraffe-idle-walk-and-run-assets-included/） | 989,664 B | 9,277 | `01_Idle_Ruminating` 8.00 s、`02_Walk` 4.10 s、`03_Run_Gallop` 1.83 s、`04_Eat_Browsing` 10.00 s（原檔另有 `05_Attack_Kick` 6.00 s，已刪除） | 長頸鹿（正式） |
| `animals/antelope.glb` | Low Poly Gazelle | gameROYadvance（作者自製） | https://sketchfab.com/3d-models/low-poly-gazelle-6f6ebf9b249244d1a96bff6346941d8c | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | **是** | 279,048 B | 1,524 | `Armature\|Gazelle_Idle` 2.88 s、`Armature\|Gazelle_eating` 1.62 s、`Armature\|GazelleRun` 0.42 s（**沒有走路**：移動時用放慢的奔跑當小跑，動畫速度依實際移動速度換算） | 羚羊（正式） |

程式產生、沒有使用外部模型：獅子與長頸鹿的備案（只在 GLB 載入失敗時使用，`js/themes/savanna/procedural-animals.js`）、所有植被、岩石、地形、遠山、知識之樹。

## 修改紀錄

| 日期 | 檔案 | 修改內容 | 工具 |
|---|---|---|---|
| 2026-11-12 | zebra.glb、deer.glb | 從 `static.poly.pizza` 下載原檔（zebra 384,288 B、deer 1,007,564 B） | — |
| 2026-11-14 | deer.glb | 刪除 13 條重複動畫（`AnimalArmature|` 開頭，內容與無前綴的版本相同） | `tools/optimize_glb.mjs` |
| 2026-11-14 | zebra.glb、deer.glb | 動畫關鍵影格重新取樣、刪除沒用到的節點、網格量化（KHR_mesh_quantization）；外觀與動作不變 | glTF-Transform 4.1.1 |
| 2026-11-14 | lion.glb | 從 Sketchfab 下載官方轉出的 GLB（830,540 B；原始 FBX 封存 2,811,830 B 也只有同一條動畫，未使用）；重新取樣＋量化 → 403,924 B，外觀與動作逐格比對不變 | glTF-Transform 4.1.1 |
| 2026-11-14 | lion.glb（執行時） | 從 Take 001 切出 walk／run／sniff 三段；模型沒有貼圖，依高度上頂點色（腹部米黃 #D8B47C → 背部黃褐 #A4652B）；平面著色配合低多邊形場景；整體高度 18（略小於斑馬） | `animals.js` 的 `pickClip()`、`paintGradient()`、`harmonize()` |
| 2026-11-14 | giraffe.glb | 從 Sketchfab 下載 1K 貼圖版 GLB（9,862,904 B、58,915 三角形、7 張貼圖）。減面（身體 47,533 → 6,185）、刪除法線／金屬粗糙度貼圖與 specular／clearcoat 擴充、身體貼圖填補接縫後縮到 512 px、眼睛舌頭貼圖 64 px、刪除踢擊動畫、重新取樣＋量化 → 989,664 B；四段動畫逐格比對原檔一致 | `tools/slim_glb.mjs`（設定見 `_incoming_assets/giraffe_sketchfab/slim.json`） |
| 2026-11-14 | giraffe.glb（執行時） | 平滑著色、粗糙度 ≥ 0.85、乘上共用暖色調與 #F4E6D2；整體高度 58（約斑馬的 2.3 倍）；待機時隨機反芻或伸長脖子吃樹葉，偶爾小跑 | `animals.js` |
| 2026-11-14 | gazelle.glb | 從 Sketchfab 下載 1K 貼圖版 GLB（3,121,016 B，23 條動畫）。刪除 17 條用不到的動畫（打鬥、受擊、死亡、跳躍、趴下、喝水等）、貼圖 1024 px PNG → 填補接縫後 512 px JPEG、重新取樣＋量化 → 368,028 B；四段主要動畫逐格比對原檔一致 | `tools/slim_glb.mjs`（設定 `_incoming_assets/antelope_candidates/slim_gazelle.json`） |
| 2026-11-14 | gazelle.glb（執行時） | 原檔網格比例很小、而且離原點約 16 單位：載入時用骨架套用後的包圍盒統一縮放並把腳底置中到原點（所有動物都套用）；整體高度 15；粗糙度 ≥ 0.85、共用暖色調 | `animals.js` |
| 2026-11-14 | deer.glb | **停用並刪除**（原本暫代羚羊，已由 gazelle.glb 取代；舊檔留在 git 紀錄） | — |
| 2026-11-14 | （執行時） | 材質統一：改標準材質、金屬度 0、粗糙度 ≥ 0.8、乘上共用暖色調；斑馬黑白改成炭黑／米白 | `animals.js` 的 `harmonize()` |
| 2026-11-15 | gazelle.glb | **停用並刪除**：上傳者 planeta-elefante 的作品含 Zoo Tycoon 2、冰原歷險記的角色與 3DRT 付費模型，全部標 CC BY，授權不可信（舊檔留在 git 紀錄） | — |
| 2026-11-15 | antelope.glb | Sketchfab 原檔（644,264 B，3 段動畫）→ 貼圖轉 JPEG、重新取樣＋量化 → 279,048 B | `tools/slim_glb.mjs`（設定 `_incoming_assets/antelope_candidates/slim_lowpoly.json`） |
| 2026-11-15 | antelope.glb（執行時） | 高度 15；小跑速度 48、奔跑 112，動畫速度＝實際速度 ÷ 112（最低 0.42 倍） | `js/themes/savanna/animals.js`（`stride`、`minTimeScale`） |
