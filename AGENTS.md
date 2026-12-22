# AGENTS.md — 給 Codex 等程式代理的說明

## 專案是什麼
「安心成分 Clear Label」：拍食品成分表或掃條碼，比對使用者選的過敏原、三高、蠶豆症（G6PD）。
這是大學期末作業，純靜態網站，部署在 GitHub Pages，介面是繁體中文，另有英文。

## 絕對不能改的限制
1. **不能使用深度學習**。不可引入 LSTM、CNN、Transformer、神經網路 OCR、TensorFlow.js、ONNX、瀏覽器內建的 AI 偵測 API。
   - Tesseract.js 只能用傳統引擎：`createWorker(..., 0, { legacyCore: true, legacyLang: true })`（OEM 0）。
   - 機器學習只用 TF-IDF + 邏輯迴歸（`python/train_model.py` 訓練後輸出 `model.js`）。
2. **純靜態**：不要加框架或建置流程（不要 React、Vite、npm build）。HTML + CSS + 原生 JS。
3. **照片不上傳**：OCR 在瀏覽器內執行；只有條碼查詢會連到 Open Food Facts、Open Beauty Facts、UPCitemdb。
4. **認不出成分時絕不顯示「安全」**：`evaluate()` 用 `textQuality()` 判斷亂碼，沒命中又品質差 → `verdict = "unknown"`。
5. 註解與介面文字用繁體中文（台灣用語）；英文翻譯放在 `I18N.en`。

## 分工（重要）
- **Claude 負責介面與互動**：`stage.js`（轉盤、飛入、印章、連線）、`play.js`（讀取印章、小查眼睛跟隨／眨眼／戳一下）、`style.css` 最後的「互動層」區塊、`index.html` 裡的小查 SVG 與標誌。
- **Codex 負責內部程式**：OCR、判讀、詞庫、測試。修改內部時請保留這些介面掛鉤：
  `Stage.flyFrom(id, rect)`、`Stage.spinTo(id)`、`Stage.stamp(verdict, label)`、`Stage.onFront(fn)`、`Stage.say(text, force)`、`#bun` 的 click、視窗的檔案拖放。
- 小查表情由 `#buddy[data-face]` 控制：idle / happy / think / worry / alarm / confused。

## 檔案
| 檔案 | 內容 |
|---|---|
| `index.html` | 結構：開場 → 01 選擇 → 02 掃描 → 03 結果，旅行過敏卡 `<dialog>` |
| `style.css` | 全部樣式，色彩變數在 `:root` |
| `app.js` | 主程式（IIFE）：I18N、步驟切換與返回鍵、選擇頁、拍照前處理與 OCR、條碼、判斷 `evaluate()`、結果畫面、分享、過敏卡、紀錄、PWA |
| `stage.js` | 餐盤與嚮導「小糰」：盤緣是使用者要避開的項目（貼紙），盤中是認出的成分，命中用虛線連起來；小糰依步驟與結果換表情、說提示（DOM + SVG） |
| `play.js` | 讀取印章、標誌快轉、小查眼睛跟著游標、眨眼、戳一下會跳 |
| `lexicon.js` | 成分詞庫（中英日韓）、斷詞 `tokenize()`、模糊比對 `fuzzyFind()`、`CONDITIONS` |
| `allergens.js` | 擴充過敏原資料庫（77 類） |
| `insight.js` | 可能含有／不含、營養紅綠燈、成分說明、過敏卡文字 |
| `glyph.js` | 照片錯字校正（字形相似度＋引擎混淆表＋詞庫）與兩次辨識合併 |
| `barcode.js` | 條碼照片強化：找線條、轉正、去模糊、檢查碼（傳統影像處理，解碼仍靠 ZXing） |
| `ml.js` / `model.js` | 邏輯迴歸推論與權重 |
| `sw.js`、`manifest.webmanifest`、`icons/` | 可安裝、離線 |
| `tests/` | `node tests/test_allergens.js`、`node tests/test_insight.js` |

## 怎麼測
```bash
node tests/test_allergens.js     # 1,202 個詞都要抓得到、沒有誤判
node tests/test_insight.js       # 可能含有、不含、營養標示、過敏卡
python3 -m http.server 8765      # 開 http://localhost:8765
```
改了 `.js` 後跑 `node --check 檔名`。每次改動 `.js`、`.css` 或快取清單，`sw.js` 的 `VERSION` 要加一，`index.html` 檔名後的 `?v=` 也要同號（cache.cjs 會檢查）。

## 已知問題 / 可以改進的地方（歡迎檢討）
- OCR 對網路縮小過的圖（每個字少於約 20 像素）幾乎認不出來；這是傳統引擎的限制，程式會用 `estimateCharPx()` 提醒使用者。
- 營養標示從 OCR 來時，表格欄位常錯位，數字可能對錯營養素。
- `app.js` 約 1,700 行，可考慮拆檔，但要維持不用建置工具（直接多個 `<script>`）。
- 無障礙：餐盤標記點目前 `tabIndex=-1`，鍵盤使用者靠右側面板的標籤操作；可再檢查對比度與焦點順序。
- 條碼查詢、OCR 需要網路才能第一次載入程式與語言檔，離線環境無法實測。

## 修改時請
- 保持每個按鈕文字說清楚會發生什麼（例如「開始掃描」「修正辨識文字」）。
- 新增介面文字要同時加 `I18N.zh` 和 `I18N.en`。
- 手機（寬 390px）與桌機都要能用，不能出現橫向捲動。

## 對照業界做法（2026/12 整理，給後續改進參考）
參考：Fig、Yuka、IngrediCheck、Spoonful、Spokin。
- 已做：掃描為主的底部選單（手機）、逐項說明「哪個成分觸發哪個項目」、不確定（可能含有／看不清）獨立標示、結果標出資料來源與時間、「接下來怎麼做」、「沒找到不等於安全」、手機震動回饋、轉盤可用鍵盤左右鍵。
- 建議 Codex 接手（內部程式）：
  1. **多人設定檔**（Fig、IngrediCheck 都有）：家人各一份清單，結果分別顯示「對誰不適合」。
  2. **回報問題**：辨識或判斷錯誤時，一鍵把文字與結果存成回報紀錄（本機即可）。
  3. **條碼資料的來源與更新時間**：Open Food Facts 有 `last_modified_t`，可顯示「資料更新於…」。
  4. 「可能含有」改成三級：明確含有／可能含有／沒有提到。

## v13 介面更新（Claude）
- `tour.js`：小查帶路教學（5 步：點標籤 → 轉盤 → 下一步 → 試範例 → 看結果）。第一次進「選擇」自動開始，完成或跳過後存 `cl_tour_done`；首頁有「跟小查走一遍」可重看。**自動化測試（`navigator.webdriver`）時不會自動跳出**，以免擋到測試點擊。
  app.js 用 `Tour.notify("pick" | "spin" | "scan" | "result")` 推進；`Stage.onSpin(fn)` 在使用者真的轉了盤子時呼叫。
- 家人設定檔改成頭像（`.avatar[data-avatar]`）；原本的 `#personPick` 下拉選單保留但視覺隱藏（給鍵盤與螢幕閱讀器）。請勿把頭像改用 `data-person`，那是結果頁 `.member-result` 用的。
- 結果卡多了印章 `.res-stamp` 與小查 `.res-buddy`（`#resBubble` 會跟著 `Stage.say()` 說同一句）。結果頁維持 Codex 的版面，不顯示轉盤。

## v14 功能更新（Claude，經負責人同意）
- `checkup.js`（純函式，無深度學習）：
  - **F16 配方變更提醒**：`Checkup.fingerprint(r)` / `Checkup.diff()`。條碼查詢或「照片＋未知條碼」檢查時，把確定加入的成分存進 `localStorage.cl_formula_v1`（條碼 → 成分），下次同條碼成分不同就在結果卡頂端顯示新增／不見了。`state.lastCode` 記住目前查的條碼。
  - **F17 證據**：每個命中項目下方的「證據」展開：原文前後 12 字片段＋「在詞庫屬於哪一項 → 你的設定」；模糊比對、條碼資料庫、營養標示、自訂詞各有說明。
  - **F18 每月報告與安心圖鑑**：每次檢查寫一筆到 `localStorage.cl_log_v1`（每位家人各自、最多 600 筆）；「紀錄」分頁頂端顯示本月檢查／擋下／提醒／沒找到、最常遇到的項目、上月次數，以及結果為「沒找到」的商品圖鑑（點一下重新檢查）。
  - **F19 標示健檢**：依衛福部「食品過敏原標示規定」（107/8/21 公告、109/7/1 施行，11 類）檢查**中文**標示：成分裡確定加入的類別，是否出現在「本產品含有…／過敏原資訊：…」警語中。規定的豁免品（麥芽糊精、葡萄糖漿、高度精製大豆油、乳糖醇）不算；亞硫酸鹽需殘留 10 mg/kg 以上才須標示，只提醒。日韓英文標示不套用。
- 測試：`node tests/test_checkup.js`（15 項）、`node tests/features.cjs`（模擬條碼資料庫，手機與桌機）。
- **給 Codex 的發現**：主判讀裡「麥芽糊精」會同時被詞庫對到 `x_barley`（大麥），使麩質項目出現假警告；台灣規定麥芽糊精豁免。建議在 lexicon 的傳播規則排除 `maltodextrin`（標示健檢已先自行排除）。

## v14.1 自我檢查修正（Claude，2026-12-20）

只修 Claude 在 v14 寫的程式，沒有改 Codex 的判斷邏輯。

- 標示健檢（checkup.js）
  - 「不含有過敏原花生」「本產品不含…」原本會被當成警語，現在跳過前面是「不／無／未／非／免」的句子。
  - 衛福部規定也接受「在品名標示所有過敏原」：會讀包裝上的「品名：」與商品資料庫的品名，已在品名出現的類別視為已標示（回傳新欄位 `byName`）。
  - 沒有警語時，提醒只列出真正沒標到的類別；品名已標出的另外列一行。
- 配方變更提醒（app.js runCheck）：只在辨識完整時比對與記錄（排除 quality.partial、拍照 weakRead），避免漏字被誤報成「成分不見了」。
- 每月報告（app.js）
  - 按「清除紀錄」或刪除家人時，cl_log_v1 裡該家人的紀錄一起刪掉（新增 `dropLog(id)`；在 #clearHistory 與刪除家人兩處各加一行呼叫）。
  - 同名安心商品只保留最新一筆原文，控制 localStorage 用量。
- 畫面：標示健檢改用全站一致的＋／－收合記號；中文提醒文案修正。
- sw.js VERSION → cl-v15（檔案內容有變，要讓手機更新快取）。
- 測試：test_checkup.js 增加 5 項（共 20 項）；features.cjs 增加「清除紀錄後報告歸零」。所有測試通過。

### 交給 Codex 判斷（Claude 沒有改）

1. 麥芽糊精被主判斷同時算成大麥（x_barley），造成麩質誤報（v14 已提）。
2. 燕麥（oat、x_oat）目前不在 CONDITIONS.gluten.danger。衛福部公告只寫「含麩質之穀物」沒列舉穀物，請確認要不要把燕麥算進麩質；確認後標示健檢會自動跟著詞庫走。

### 實拍標籤測試（負責人提供 2 張照片，2026-12-20）

這個工作環境載不到 tesseract.js，本機 Tesseract 也只有 LSTM 語言檔、沒有 legacy 元件，所以**照片辨識率還沒驗證**。這次是人工轉寫標籤文字，再送進網站的判斷流程。

- 統一花生夾心麵包（台灣標示）：過敏、三高、乳糖不耐的判斷都正確；標示健檢提醒「大豆卵磷脂」沒列在過敏原警語（照片裡警語有一部分被反光遮住，需要對照實品）。已加進 test_checkup.js。
- 曼秀雷敦藥用護唇膏（日文）：l-メントール、dl-カンフル 正確判為蠶豆症要避開；標示健檢正確不套用。
- Claude 修正：標示健檢的類別名稱「牛奶、羊奶」改為「牛奶或羊奶」，免得讓人以為警語寫了羊奶。

### 再交給 Codex 判斷（Claude 沒有改）

3. 「パラジメチルアミノ安息香酸オクチル」（防曬成分 Padimate O）被詞庫切出「安息香酸」，誤判為苯甲酸類防腐劑。建議：安息香酸後面接「オクチル／エチル／ベンジル…」等酯類名稱時不算。
4. 食用烤酥油對應 trans_fat 並列為「避免」，但同一張標籤營養標示寫反式脂肪 0 公克。建議：營養標示反式脂肪為 0 時，烤酥油降為「留意」。
v14.2 已完成 P01 兩項誤報修正。所有變更須取得負責人同意，並在同一份 PR 或推送內更新 docs/產品文件.md。驗證與部署見該文件末節。

## v14.3（Claude）與給 Codex 的決定
- `recheckHistory()` 會設 `state.recheck = { ts }`，`resetProduct()` 清掉；結果卡用 `recheckLine()` 顯示紀錄時間，`noPhotoNow()` 判斷照片是否還在，沒有照片時建議改成 `data-fix="photo"`（重新拍照）、改掃條碼、改用打字。
- 已刪除 ambient.js、opening.js（沒有頁面載入）。
- 負責人 2026-12-21 決定：燕麥維持「留意」；**營養標示反式脂肪 0 g 時，食用烤酥油降為「留意」，請 Codex 實作**。
- 產品文件以 repo 內 `docs/產品文件.md` 為唯一來源。

## v14.4 手機版面（Claude）
- style.css 最後的「v14.4 手機版面」區塊，只在 ≤480px 生效：設定／掃描頁轉盤縮小、整個 `.step` 捲動（`.step-body` 不再 overflow:auto）、`.step-foot` sticky。
- app.js renderProfile 的區塊加了 class（`g-extra`、`g-allergen`、`t-allergen`、`g-health`、`t-health`），手機用 CSS order 排序；請保留。
- 底部 `#pickedText` 拆成 `.pk-n`（數量）與 `.pk-names`（名稱），手機只顯示數量。
- tests/ui.cjs 有 375×667、360×780 的版面驗收；改版面時請一起確認。

## v14.6 試用功能
補拍與問店員在 assist.js，入口與 OCR 在 app.js。未核准雙商品比較。請參考 docs/產品文件.md 的待複核事項，維持手動套用、低信心保護與出示畫面隱私。

## v14.7 分享清單（Claude）與給 Codex 的提案 A、C
- share.js：`ShareList.encode/decode/link/qr`；app.js 的 `openShare()`、`openImport()`、`takeShare()`。開頁時若網址是 `#share=…` 會先移除再顯示確認框；decode 只接受 CONDITIONS 裡的項目。
- 負責人已核准提案 A（拍照前取景提示）與 C（每日額度），判讀規格在 docs/產品文件.md「待決事項」開頭，請 Codex 先做回傳資料，畫面由 Claude 接。
- Claude 對 v14.6 的複核結果也在產品文件，修正方案等負責人決定。

## v14.11（Codex）
- 19 張公開圖片來源、實驗範圍及限制在 docs/產品文件.md 開頭。密集英文與高彩度中文整圖採傳統分區，勿改單行補拍或省略低信心保護。日用品不套用三高飲食規則，詳見產品文件的適用條件。快取 cl-v25。

## v14.10（Codex）
- label-data.js 提供 LabelData.inspect(image) 和 LabelData.daily(raw)。Claude 請從 app.js 的 photo.quality、r.daily 接畫面，接口、實機驗收及低信心文案見 docs/產品文件.md 的 v14.10 和「給 Claude 的待複核事項」。
- 折行比對保留原文範圍，請勿全域消掉換行。低信心照片即使先清空再輸入仍保留來源。ShareList.encode 超過容量回傳 null，請勿分享部分清單。離線快取 cl-v24。

## v14.12（Claude）
- 2026-12-22 起負責人指示以 Claude 為主，辨識與判讀也由 Claude 接手；Codex 動工前請先看最新 main。
- 改詞庫或 insight.js 時請在 tests/judge-cases.js 加案例；漏報比誤報嚴重。
- negRanges 只否定每段列舉的第一個成分，請勿改回整段。
