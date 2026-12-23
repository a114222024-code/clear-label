/* =========================================================================
 * 安心成分 CLEAR LABEL — 主程式
 *   場景：開場 → 我的狀況 → 掃描 → 結果（用按鈕、滾一下或滑一下切換，鏡頭自動縮放飛過去）
 *   拍照：影像前處理 → Tesseract OSD 自動偵測文字種類與方向 → 傳統引擎（OEM 0）辨識 → 自動比對
 *   條碼：我的商品庫 → Open Food Facts → UPCitemdb → 用商品名稱比對
 *   判斷：lexicon.js 規則比對（含編輯距離模糊比對）＋ ml.js 邏輯斯迴歸
 *   全程不使用深度學習
 * ========================================================================= */
(() => {
  "use strict";

  const TESSERACT_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
  const ZXING_URL = "https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js";
  const OFF_FIELDS = "product_name,product_name_zh,product_name_ja,product_name_ko,brands,ingredients_text,ingredients_text_zh,ingredients_text_en,ingredients_text_ja,ingredients_text_ko,lang,ingredients_tags,allergens_tags,traces_tags,image_front_small_url,code,last_modified_t";
  const OFF_PRODUCT = (code) => `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`;
  const OFF_SEARCH = (q) => `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=8&fields=${OFF_FIELDS}`;
  const OBF_PRODUCT = (code) => `https://world.openbeautyfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`;
  const UPC_LOOKUP = (code) => `https://api.upcitemdb.com/prod/trial/lookup?upc=${encodeURIComponent(code)}`;

  /* ---------------- 文字（中／英） ---------------- */
  const I18N = {
    zh: {
      navProfile: "選擇", navScan: "掃描", navResult: "結果",
      sceneNames: { profile: "我的狀況", scan: "掃描成分", result: "檢查結果" },
      sceneCodes: { intro: "L00 開場", profile: "L01 我的狀況", scan: "L02 掃描", result: "L03 結果" },
      opLive: "● 活體樣本 001｜放大中", opStat: "中・英・日・韓 自動辨識", opTitle: "每一口食物，都藏著看不見的成分。",
      opLead: "拍下成分表，系統自動辨識語言，比對你需要避開的過敏原與三高風險。", opCta: "開始", opHint: "↓ 滾一下或滑一下進入",
      profileCode: "STEP 01 / PROFILE", profileTitle: "你需要避開什麼？", profileSub: "可複選。保養品與日用品請輸入包裝上的成分名稱。",
      groupHealth: "飲食與體質", groupAllergen: "常見食品過敏原",
      customLabel: "其他要避開的成分", customPh: "例如：亞硝酸鈉、香菜（用逗號分隔）",
      g6pdNote: "蠶豆症會特別檢查蠶豆、薄荷腦、樟腦、水楊酸甲酯（冬青油）等成分；薄荷類列為留意。",
      introKicker: "CLEAR LABEL / 成分風險辨識", introL1: "看不懂的成分，", introL2a: "就是", decodeWord: "看不見的風險", introEnd: "。",
      introLead: "先選要避開的項目，再拍成分表或貼上文字，就能看到哪些成分需要留意。", introCta: "選擇要避開的成分", introNote: "不使用深度學習・照片不上傳",
      hudSelectedSub: "項避開條件", hudHits: "命中 {n} 項", hudVerdict: { danger: "避免", caution: "留意", safe: "未命中", none: "—" },
      globeTip: "拖曳旋轉星球・點標記即可選取", tickDb: "資料庫 {n} 類・{a} 個成分寫法",
      extraTitle: "搜尋或自訂成分", extraPh: "例如：酒精、香精、乳糖、洋蔥…",
      extraQuick: "常見：", extraNote: "查不到？輸入成分全名，再點「加入」即可。",
      addFree: "加入「{q}」為自訂", addFreeSub: "資料庫沒有也會照字比對（容許一個錯字）",
      hintTouch: "試試看：上下滑動或雙指縮放來調焦，也可以轉右側的對焦輪", hintMouse: "試試看：滾輪調焦，或拖曳右側的對焦輪",
      markIntro: "開場", dialCap: "FOCUS",
      pickedN: "已選 {n} 項：", pickedNone: "還沒選擇，點標籤或星球上的標記", clear: "清除", toScan: "下一步：掃描成分 →",
      scanTitle: "掃描成分", scanSub: "選一種方式。拍照後請先核對文字，再按「檢查成分」。", trySample: "試用餅乾範例", sampleName: "範例・奶油餅乾", demoText: "成分：小麥麵粉、砂糖、奶油、全脂奶粉、雞蛋、食鹽。可能含有花生。", review: "請對照包裝，補上漏字並確認過敏警語，再按「檢查成分」。", weakRead: "有幾處可能沒讀清楚。按「補拍一行」重拍那一行，或對照包裝直接修改下方文字。",
      actPhoto: "拍成分表", actPhotoSub: "拍完核對文字", actGallery: "從相簿", actGallerySub: "選一張照片",
      actBarcode: "掃條碼", actBarcodeSub: "查商品資料庫", actText: "貼上文字", actTextSub: "貼上或試範例",
      langChanged:"語言已更改，按「重新辨識」套用。", filmHit:"候選成分與設定相符",filmNote:"只比對到部分文字，可能漏掉成分或警語。請核對包裝後再判斷。",filmWait:"尋找包裝上的白字…",filmReview:"只讀到部分候選詞。點詞看原圖，核對「不含」和「可能含有」，再刪改或補上漏字。",filmDone:"找到部分文字，請核對原圖",labelLang:"標籤語言", autoLang:"自動偵測（較慢）", readTimeout:"等待過久，已停止。請檢查連線，或框選成分表後重試。", stopRead:"停止辨識", stopped:"已停止。可框選文字後重試，或直接輸入成分。", steps: ["處理照片", "載入語言", "辨識文字", "核對文字"],
      langNames: { chi_tra: "繁體中文", chi_sim: "簡體中文", jpn: "日文", kor: "韓文", eng: "英文" },
      detected: "語言：{lang}{rot}", rotated: "，已自動轉正",
      cropHint: "結果不準？在照片上框出成分那一段，再按「重新辨識」。", cropDone: "已框選範圍，按「重新辨識」。",
      ocrAgain: "重新辨識", rotate: "旋轉", resetCrop: "取消框選", enhance: "黑白強化", processedSummary: "看看影像前處理後的樣子",
      ocrLoadingLib: "載入辨識程式…", ocrLoadingLang: "下載{lang}辨識資料 {p}%（只有第一次）", ocrInit: "準備辨識引擎…",
      ocrRunning: "辨識文字中 {p}%", ocrDone: "辨識完成，請核對下方文字。",
      ocrEmpty: "沒有辨識出文字。試著框小一點、拍清楚一點，或關掉「黑白強化」再試。",
      badImage: "無法開啟照片，畫面仍保留原內容。請換一張 JPG 或 PNG。",
      ocrFail: "辨識失敗：{msg}。請確認網路連線（第一次需要下載辨識資料）。",
      scanStart: "開啟相機掃描", scanStop: "停止掃描", barcodePhoto: "拍條碼照片", barcodeLabel: "條碼數字", lookup: "查詢",
      nameLabel: "或用商品名稱搜尋", namePh: "例如：Pocky、辛拉麵、Oreo", search: "搜尋",
      barcodeNote: "條碼會送往商品資料庫查詢。請核對品名與包裝，查不到時改拍成分表。",
      fallbackPhoto: "改拍這個商品的成分表",
      camDenied: "無法使用相機：{msg}。可以改用「拍條碼照片」。", scanning: "把條碼放進框裡，保持穩定…",
      decoded: "讀到條碼 {code}，查詢中…", noBarcode: "照片裡找不到條碼。讓條碼佔畫面一半以上、對好焦再拍，或直接輸入數字。", secondLook: "有些字不清楚，換個方式再讀一次…", tooBlurry: "這張照片太糊，多數成分讀不出來。請靠近一點、點一下畫面對焦後重拍。", fixedWords: "依字形校正了 {n} 處，請對照包裝：", readingCode: "正在找條碼…", badCheck: "這組數字的檢查碼不對，可能有一碼打錯。", fromTrace: "商品資料庫標示可能含有", badCode: "請輸入 8 到 14 位數字的條碼。",
      srcLocal: "我的商品庫", srcOff: "Open Food Facts", srcUpc: "UPCitemdb", srcSimilar: "名稱相近的商品",
      found: "找到了（{src}），已帶入成分。",
      foundNoIng: "找到「{name}」，但沒有成分資料。拍一次成分表，下次就能直接查到。",
      notFound: "各資料庫都沒有 {code}。拍一次成分表，下次就能直接查到。", lookupFail: "查詢失敗，請確認網路連線。",
      savedLocal: "已把這個商品存進「我的商品庫」，下次掃條碼直接找到。",
      searching: "搜尋中…", noResults: "找不到相符的商品。", pickResult: "點選商品帶入成分：",
      samplesTitle: "沒有商品在手邊？試試範例：",
      samples: [
        ["奶油餅乾", "小麥麵粉、砂糖、奶油、棕櫚油、全脂奶粉、雞蛋、食鹽、碳酸氫鈉、大豆卵磷脂、香料"],
        ["泡麵調味包", "食鹽、味精、醬油粉、砂糖、棕櫚油、蝦粉、辣椒粉、大蒜粉、酵母萃取、香料"],
        ["日本餅乾", "小麦粉（国内製造）、砂糖、ショートニング、全粉乳、ぶどう糖、食塩、乳化剤、香料、（一部に小麦・乳成分・大豆を含む）"],
        ["韓國泡麵", "밀가루(밀:미국산), 팜유, 정제소금, 설탕, 간장, 새우, 대두유, 고춧가루, 마늘, 우유 함유"],
        ["薄荷喉糖", "砂糖、麥芽糖漿、薄荷腦、薄荷油、檸檬酸、香料"],
        ["無糖綠茶", "水、綠茶、維生素C"],
      ],
      textLabel: "成分文字（可以修改）", textPh: "例如：小麥麵粉、砂糖、棕櫚油、全脂奶粉、食鹽",
      checkBtn: "檢查成分", profileCount: "比對 {n} 項", profileNone: "還沒選要避開的項目", needText: "請先放入成分文字。",
      resultTitle: "檢查結果", tabResult: "結果", tabHistory: "紀錄", againBtn: "再掃一次", editProfile: "修改項目",
      resultEmpty: "先選要避開的項目，再掃描標籤。",
      verdict: {
        danger: ["找到要避開的成分", "含有 {n} 項你需要避開的成分。"],
        caution: ["有需要留意的成分", "有 {n} 項需要留意份量或可能含有的成分。"],
        safe: ["這段文字未找到相符項目", "仍請以包裝上的完整標示為準。"],
        none: ["還沒選要避開的項目", "回到「我的狀況」選好，才能做個人化判斷。下方先提供整體風險參考。"],
      },
      textBlock: "成分標示", recognized: "共認出 {n} 種成分", legDanger: "建議避免", legCaution: "需要留意", legOther: "已認出的成分",
      hitsBlock: "逐項說明", sevDanger: "避免", sevCaution: "留意", guessPrefix: "疑似", fromDb: "商品資料庫標示含此過敏原",
      customReason: "你自訂要避開的成分。",
      mlTitle: "食品模型參考（不適用於非食品）", mlDesc: "用 {n} 項超商商品的營養標示訓練的邏輯斯迴歸模型，只看有哪些成分，不看你的個人設定。",
      mlLabels: { safe: "低風險", moderate_risk: "中度", high_risk: "高風險" }, mlWhy: "影響判斷最多的成分：", mlUp: "↑ 風險", mlDown: "↓ 風險",
      mlFoot: "模型 5 折交叉驗證 Macro-F1 {f1}。資料量小，僅供參考。", mlUnknown: "認得的成分太少，模型無法判斷。",
      historyDesc: "只存在這台裝置的瀏覽器裡。", clearAll: "全部清除", historyEmpty: "還沒有紀錄。", again: "再看一次", remove: "刪除",
      src: { photo: "拍照", barcode: "條碼", text: "輸入" },
      footer2: "僅比對標籤文字，未命中不代表安全。請核對完整包裝，飲食相關規則只適用於食品。",
      mag: "MAG ×{n}",
      cond: {
        hypertension: ["高血壓", "控鈉", "含鹽、鈉或醃製加工成分，高血壓的人要控制鈉攝取。"],
        hyperglycemia: ["高血糖", "控糖", "含糖、糖漿或精緻澱粉，容易讓血糖快速上升。"],
        hyperlipidemia: ["高血脂", "控油", "含反式脂肪、氫化油或飽和脂肪較高的油脂（棕櫚油、豬油、奶油等）。"],
        g6pd: ["蠶豆症", "G6PD", "含蠶豆或薄荷腦、樟腦等成分，G6PD 缺乏者可能引發溶血。"],
        lactose_intolerance: ["乳糖不耐", "", "含乳糖或乳製品，可能造成腹脹、腹瀉。"],
        milk: ["牛奶", "", "含乳蛋白或乳製品，牛奶過敏者應避免。"],
        egg: ["蛋", "", "含蛋或蛋製品。卵磷脂可能來自蛋或大豆，列為留意。"],
        gluten: ["麩質・小麥", "", "含小麥、大麥、黑麥或麩質。燕麥、醬油常有麩質污染，列為留意。"],
        soy: ["大豆", "", "含大豆或大豆製品。精製大豆油的過敏蛋白較少，列為留意。"],
        peanut: ["花生", "", "含花生成分，花生過敏可能很嚴重，請務必避免。"],
        shellfish: ["甲殼類", "蝦蟹", "含蝦、蟹、龍蝦等甲殼類。"],
        fish: ["魚類", "", "含魚肉、魚露、柴魚等魚類成分。"],
        tree_nut: ["堅果", "", "含杏仁、核桃、腰果、榛果等堅果。"],
        sesame: ["芝麻", "", "含芝麻或芝麻油。"],
        bee: ["蜂產品", "", "含蜂蜜、蜂膠或蜂王乳。"],
      },
    },
    en: {
      navProfile: "My profile", navScan: "Scan", navResult: "Result",
      sceneNames: { profile: "My profile", scan: "Scan", result: "Result" },
      sceneCodes: { intro: "L00 INTRO", profile: "L01 PROFILE", scan: "L02 SCAN", result: "L03 RESULT" },
      opLive: "● LIVE SPECIMEN 001 · MAGNIFYING", opStat: "AUTO-DETECTS ZH · EN · JA · KO", opTitle: "Every bite hides ingredients you can't see.",
      opLead: "Snap a label. We detect the language and check it against the allergens and conditions you avoid.", opCta: "Start", opHint: "↓ Scroll or swipe to enter",
      profileCode: "STEP 01 / PROFILE", profileTitle: "What do you avoid?", profileSub: "Select multiple items or enter names from your product label.",
      groupHealth: "Conditions", groupAllergen: "Common food allergens",
      customLabel: "Other ingredients to avoid", customPh: "e.g. sodium nitrite, cilantro (comma separated)",
      g6pdNote: "G6PD checks fava beans, menthol, camphor and methyl salicylate; mint is flagged as caution.",
      introKicker: "CLEAR LABEL / INGREDIENT RISK CHECK", introL1: "Ingredients you can't read", introL2a: "are ", decodeWord: "risks you can't see", introEnd: ".",
      introLead: "Choose what to avoid, then photograph a label or paste the text to see matches.", introCta: "Choose what to avoid", introNote: "No deep learning · photos stay on device",
      hudSelectedSub: "conditions to avoid", hudHits: "{n} hit(s)", hudVerdict: { danger: "AVOID", caution: "CAUTION", safe: "NO HIT", none: "—" },
      globeTip: "Drag to rotate · tap a marker to select", tickDb: "{n} allergen types · {a} ingredient terms",
      extraTitle: "Search or add ingredients", extraPh: "Try alcohol, parfum or lactose",
      extraQuick: "Common:", extraNote: "Missing an ingredient? Type the full name and select Add.",
      addFree: "Add “{q}” as custom", addFreeSub: "Matched literally, even if not in the database (one typo allowed)",
      hintTouch: "Tip: swipe up/down or pinch to focus, or turn the dial on the right", hintMouse: "Tip: scroll to focus, or drag the dial on the right",
      markIntro: "Intro", dialCap: "FOCUS",
      pickedN: "{n} selected: ", pickedNone: "Nothing selected. Tap a tag or a point on the globe.", clear: "Clear", toScan: "Next: scan →",
      scanTitle: "Scan ingredients", scanSub: "Choose a method. After a photo, review the text and select Check ingredients.", trySample: "Try cookies", sampleName: "Example · Butter cookies", demoText: "Ingredients: wheat flour, sugar, butter, whole milk, egg, salt. May contain peanuts.", review: "Check the text and allergen warnings against the package before continuing.", weakRead: "Some parts may be misread. Use Retake a line for that line, or fix the text below against the label.",
      actPhoto: "Snap label", actPhotoSub: "Review the text", actGallery: "Gallery", actGallerySub: "Pick a photo",
      actBarcode: "Barcode", actBarcodeSub: "Look up a product", actText: "Paste text", actTextSub: "Paste or try a sample",
      langChanged:"Select Read again to use this language.", filmHit:"Possible matches",filmNote:"Only part of the label was read. Check all ingredients and warnings on the package.",filmWait:"Locating light text…",filmReview:"Partial suggestions only. Tap to locate each term. Check exclusions and may-contain warnings, then edit the text below.",filmDone:"Partial reading. Check the photo.",labelLang:"Label language", autoLang:"Auto (slower)", readTimeout:"Timed out. Check the connection or crop the label and retry.", stopRead:"Stop reading", stopped:"Stopped. Crop and retry or enter the text.", steps: ["Prepare", "Load language", "Read text", "Review text"],
      langNames: { chi_tra: "Traditional Chinese", chi_sim: "Simplified Chinese", jpn: "Japanese", kor: "Korean", eng: "English" },
      detected: "Language: {lang}{rot}", rotated: ", auto-rotated",
      cropHint: "Not right? Drag over the ingredient section, then tap “Read again”.", cropDone: "Area selected. Tap “Read again”.",
      ocrAgain: "Read again", rotate: "Rotate", resetCrop: "Clear selection", enhance: "B&W boost", processedSummary: "See the preprocessed image",
      ocrLoadingLib: "Loading reader…", ocrLoadingLang: "Downloading {lang} data {p}% (first time only)", ocrInit: "Starting engine…",
      ocrRunning: "Reading text {p}%", ocrDone: "Review the recognized text below.",
      ocrEmpty: "No text found. Select a smaller area, retake the photo, or turn off the boost.",
      badImage: "Cannot open photo. Your previous input is unchanged. Try a JPG or PNG.",
      ocrFail: "Reading failed: {msg}. Check your connection (language data downloads the first time).",
      scanStart: "Open camera scanner", scanStop: "Stop scanning", barcodePhoto: "Photo of barcode", barcodeLabel: "Barcode number", lookup: "Look up",
      nameLabel: "Or search by product name", namePh: "e.g. Pocky, Shin Ramyun, Oreo", search: "Search",
      barcodeNote: "Barcodes are sent to product databases. Verify the label or take a photo if unavailable.",
      fallbackPhoto: "Snap this product's label instead",
      camDenied: "Camera unavailable: {msg}. Try “Photo of barcode”.", scanning: "Hold the barcode inside the frame…",
      decoded: "Read {code}. Looking it up…", noBarcode: "No barcode found. Fill half the frame, focus and retry, or type the digits.", secondLook: "Some words are unclear. Reading once more…", tooBlurry: "This photo is too blurry to read most ingredients. Move closer, tap to focus and retake.", fixedWords: "{n} words corrected by shape. Check the package: ", readingCode: "Looking for a barcode…", badCheck: "The check digit doesn't match. One digit may be wrong.", fromTrace: "Product database lists traces", badCode: "Enter an 8–14 digit barcode.",
      srcLocal: "My products", srcOff: "Open Food Facts", srcUpc: "UPCitemdb", srcSimilar: "Similar product",
      found: "Found ({src}). Ingredients added.",
      foundNoIng: "Found “{name}” but no ingredients. Snap the label once to save it.",
      notFound: "No database has {code}. Snap the label once to save it.", lookupFail: "Lookup failed. Check your connection.",
      savedLocal: "Saved to My products. Scanning this barcode will find it next time.",
      searching: "Searching…", noResults: "No matching products.", pickResult: "Tap a product to use its ingredients:",
      samplesTitle: "No product at hand? Try a sample:",
      samples: [
        ["Butter cookies", "小麥麵粉、砂糖、奶油、棕櫚油、全脂奶粉、雞蛋、食鹽、碳酸氫鈉、大豆卵磷脂、香料"],
        ["Noodle seasoning", "食鹽、味精、醬油粉、砂糖、棕櫚油、蝦粉、辣椒粉、大蒜粉、酵母萃取、香料"],
        ["Japanese biscuits", "小麦粉（国内製造）、砂糖、ショートニング、全粉乳、ぶどう糖、食塩、乳化剤、香料、（一部に小麦・乳成分・大豆を含む）"],
        ["Korean ramyun", "밀가루(밀:미국산), 팜유, 정제소금, 설탕, 간장, 새우, 대두유, 고춧가루, 마늘, 우유 함유"],
        ["English label", "Enriched Wheat Flour, Partially Hydrogenated Soybean Oil, High Fructose Corn Syrup, Salt, Whey, Peanuts"],
        ["Green tea", "水、綠茶、維生素C"],
      ],
      textLabel: "Ingredient text (editable)", textPh: "e.g. wheat flour, sugar, palm oil, milk powder, salt",
      checkBtn: "Check ingredients", profileCount: "Checking {n}", profileNone: "Nothing selected", needText: "Add the ingredient text first.",
      resultTitle: "Result", tabResult: "Result", tabHistory: "History", againBtn: "Scan again", editProfile: "Edit profile",
      resultEmpty: "No result yet. Pick your profile, then scan.",
      verdict: {
        danger: ["Ingredients to avoid found", "Contains {n} item(s) you need to avoid."],
        caution: ["Check these ingredients", "{n} item(s) to watch or that may be present."],
        safe: ["No matches in the supplied text", "Always double-check the full package label."],
        none: ["Nothing selected yet", "Go to My profile for a personal check. Overall risk is shown below."],
      },
      textBlock: "Ingredient list", recognized: "{n} ingredients recognized", legDanger: "Avoid", legCaution: "Watch", legOther: "Recognized",
      hitsBlock: "Details", sevDanger: "Avoid", sevCaution: "Watch", guessPrefix: "Possibly", fromDb: "Listed as an allergen in the product database",
      customReason: "An ingredient you asked to avoid.",
      mlTitle: "Food model only · not for non-food products", mlDesc: "Logistic regression trained on the nutrition labels of {n} convenience-store products. It looks only at the ingredients, not your profile.",
      mlLabels: { safe: "Low", moderate_risk: "Moderate", high_risk: "High" }, mlWhy: "Ingredients that mattered most:", mlUp: "↑ risk", mlDown: "↓ risk",
      mlFoot: "5-fold cross-validated macro-F1 {f1}. Small dataset; for reference only.", mlUnknown: "Too few known ingredients for the model to judge.",
      historyDesc: "Stored only in this browser.", clearAll: "Clear all", historyEmpty: "No checks yet.", again: "View again", remove: "Delete",
      src: { photo: "Photo", barcode: "Barcode", text: "Typed" },
      footer2: "Always check the full label. No match does not guarantee safety. Dietary rules apply to food only.",
      mag: "MAG ×{n}",
      cond: {
        hypertension: ["High blood pressure", "sodium", "Contains salt, sodium or cured ingredients; limit sodium."],
        hyperglycemia: ["High blood sugar", "sugar", "Contains sugars, syrups or refined starch that raise blood sugar quickly."],
        hyperlipidemia: ["High blood lipids", "fats", "Contains trans fat, hydrogenated oil or saturated fats such as palm oil, lard or butter."],
        g6pd: ["G6PD deficiency", "", "Contains fava beans, menthol or camphor, which can trigger hemolysis."],
        lactose_intolerance: ["Lactose intolerance", "", "Contains lactose or dairy; may cause bloating or diarrhea."],
        milk: ["Milk", "", "Contains milk protein or dairy."],
        egg: ["Egg", "", "Contains egg. Lecithin may come from egg or soy, so it's flagged as caution."],
        gluten: ["Wheat / gluten", "", "Contains wheat, barley, rye or gluten. Oats and soy sauce are often contaminated."],
        soy: ["Soy", "", "Contains soy. Refined soybean oil has little allergenic protein, so it's caution."],
        peanut: ["Peanut", "", "Contains peanut. Reactions can be severe."],
        shellfish: ["Shellfish", "", "Contains shrimp, crab or lobster."],
        fish: ["Fish", "", "Contains fish, fish sauce or bonito."],
        tree_nut: ["Tree nuts", "", "Contains almonds, walnuts, cashews, hazelnuts, etc."],
        sesame: ["Sesame", "", "Contains sesame or sesame oil."],
        bee: ["Bee products", "", "Contains honey, propolis or royal jelly."],
      },
    },
  };

  I18N.zh.dietSkipped = "這是日用品標示，未套用三高飲食規則。請核對其他成分。";
  I18N.en.dietSkipped = "Dietary checks do not apply to this personal care label. Review the other ingredients.";
  I18N.zh.verdict.unknown = ["資訊不足，無法判斷", "辨識內容不足，可能有遺漏。請核對包裝上的成分和警語。"];
  I18N.en.verdict.unknown = ["Can't read the ingredients", "The text is incomplete. Check the full label and warnings."];
  I18N.zh.hudVerdict.unknown = "未知"; I18N.en.hudVerdict.unknown = "UNKNOWN";
  I18N.zh.shorteningZero = "營養標示寫 0 g，但烤酥油仍可能含少量反式脂肪。";
  I18N.en.shorteningZero = "The label lists 0 g of trans fat, but shortening may still contain a small amount.";
  Object.assign(I18N.zh, {
    introKicker: "小查的成分筆記", introL1: "你在意的成分，", introL2a: "一起", decodeWord: "查一查", introEnd: "。", introLead: "拍下食品、保養品或日用品的標籤，對照你想避開的成分。", introCta: "選擇要避開的項目", introNote: "照片只在這台裝置上辨識", careSample: "試用乳液範例", careTitle: "範例・乳液", careText: "成分：水、甘油、乙醇、香精、苯甲酸鈉。",
    plateHint: "成分比對",
    pickedNone: "可選多項",
    buddy: {
      intro: "嗨！我是小查。告訴我你在意什麼，我幫你盯成分表。",
      pick: "點選你想避開的項目。",
      picked: "記住了：{list}。好了就按下一步！",
      scanNone: "你還沒告訴我要避開什麼喔，先回去選一下？",
      scan: "拍成分表的時候靠近一點、避開反光，我比較看得清楚！",
      review: "我讀完了！幫我對一下包裝，有錯字就直接改。",
      reading: "我看看……",
      danger: "等一下！這裡有「{what}」，你說「{who}」要避開的。",
      caution: "這個要小心：「{what}」（{who}）。",
      maybe: "標示寫可能含有「{what}」，過敏嚴重的話別冒險喔。",
      safe: "沒看到你要避開的東西～不過包裝還是要再看一眼喔！",
      unknown: "字太糊了，我看不清楚 😵 框選成分那幾行再試一次好嗎？",
      none: "你還沒選要避開什麼，我只能先把成分列出來。",
      empty: "還沒有結果，先去掃一個吧！",
    },
  });
  Object.assign(I18N.en, {
    introKicker: "Pip’s label notes", introL1: "Your label,", introL2a: "made ", decodeWord: "clear", introEnd: ".", introLead: "Check labels on food, skincare and household products for ingredients you want to avoid.", introCta: "Choose what to avoid", introNote: "Photos stay on your device", careSample: "Try lotion", careTitle: "Sample · Lotion", careText: "Ingredients: Aqua, Glycerin, Ethanol, Parfum, Sodium Benzoate.",
    plateHint: "Ingredient matches",
    pickedNone: "Choose items",
    buddy: {
      intro: "Hi! I'm Pip. Tell me what you avoid and I'll watch the labels for you.",
      pick: "Tap to select the ingredients you avoid.",
      picked: "Got it: {list}. Tap Next when you're ready!",
      scanNone: "You haven't told me what to avoid yet. Pick some first?",
      scan: "Get close and avoid glare so I can read the label!",
      review: "Done reading! Check it against the package and fix any typos.",
      reading: "Let me see…",
      danger: "Wait! This has “{what}”, which you avoid ({who}).",
      caution: "Careful: “{what}” ({who}).",
      maybe: "The label says it may contain “{what}”. Don't risk it if your allergy is severe.",
      safe: "I didn't spot anything you avoid. Still, give the package a quick look!",
      unknown: "The text is too blurry for me 😵 Try cropping just the ingredient lines?",
      none: "You haven't picked anything to avoid, so I can only list the ingredients.",
      empty: "No result yet. Go scan something!",
    },
  });
  Object.assign(I18N.zh.buddy, {
    frontHit: "「{who}」：這次有{what}，要小心！", frontClear: "「{who}」：這次沒看到，放心一點～", frontCustom: "這是你自己加的，我也會幫你找。",
    tips: ["盤子可以用手指或滑鼠轉轉看，轉到最上面那張我會念給你聽。", "電腦上可以直接把照片拖進來給我看！", "成分照得越近越清楚，我越不會看錯。", "結果裡的成分都可以點，我會解釋它是什麼。", "出國吃飯可以打開「過敏卡」給店員看喔。"],
  });
  Object.assign(I18N.en.buddy, {
    frontHit: "“{who}”: found {what} this time. Careful!", frontClear: "“{who}”: not found this time.", frontCustom: "You added this one yourself. I'll look for it too.",
    tips: ["Spin the plate with your finger or mouse. I'll read whatever lands on top.", "On a computer you can drop a photo right onto the page!", "The closer the photo, the fewer mistakes I make.", "Tap any ingredient in the result and I'll explain it.", "Eating abroad? Show the allergy card to the staff."],
  });
  Object.assign(I18N.zh, {
    tabList: "我的清單", tabScan: "掃描", tabHis: "紀錄", nextTitle: "接下來怎麼做",
    src: { photo: "來源：拍照辨識，你已核對文字", photoWeak: "來源：拍照辨識（部分文字可能有誤）", barcode: "來源：條碼商品資料庫", text: "來源：你輸入的文字", sample: "來源：範例資料" },
    next: {
      danger: ["先不要吃，也不要給有相同狀況的人吃。", "配方可能會改，每次買都再看一次包裝標示。", "不確定時，打包裝上的客服電話問廠商。"],
      caution: ["看清楚份量，以及「可能含有」的說明。", "嚴重過敏的人，標示「可能含有」也要避開。", "有疑問時詢問廠商、醫師或營養師。"],
      safe: ["「沒找到」不等於保證安全：只比對到這段文字。", "配方可能會改，每次買都再看一次包裝標示。"],
      unknown: ["文字沒讀清楚，這次的結果不能當作安全。", "拍近一點、框選成分那幾行，或直接輸入文字。"],
    },
  });
  Object.assign(I18N.en, {
    tabList: "My list", tabScan: "Scan", tabHis: "History", nextTitle: "What to do next",
    src: { photo: "Source: photo, text reviewed by you", photoWeak: "Source: photo (some text may be wrong)", barcode: "Source: barcode product database", text: "Source: text you entered", sample: "Source: example data" },
    next: {
      danger: ["Don't eat it, and don't serve it to anyone with the same condition.", "Recipes change. Check the label every time you buy.", "If unsure, call the manufacturer's number on the package."],
      caution: ["Check the serving size and any “may contain” statement.", "With a severe allergy, avoid “may contain” too.", "Ask the manufacturer, your doctor or a dietitian if unsure."],
      safe: ["“No match” is not a safety guarantee: only this text was checked.", "Recipes change. Check the label every time you buy."],
      unknown: ["The text wasn't readable, so this is not a safe result.", "Move closer, crop the ingredient lines, or type them in."],
    },
  });
  Object.assign(I18N.zh, {
    switchedTo: "換成{name}的清單了！轉盤上是{name}要避開的。",
    tour: { s1: "嗨！先點一個你要避開的東西，例如「花生」。它會飛進盤子裡喔。", s2: "看到盤子了嗎？用手指或滑鼠拖一下，它會轉！轉到最上面的我會念給你聽。", s3: "選好了就按這裡，去掃描成分。", s4: "手邊沒有商品也沒關係，先用餅乾範例試試看！", s5: "這就是結果：印章告訴你能不能吃，下面每個成分都可以點開看說明。你學會了！",
      skip: "跳過", next: "下一步", done: "開始使用", again: "跟小查走一遍（30 秒）" },
  });
  Object.assign(I18N.en, {
    switchedTo: "Switched to {name}'s list. The plate now shows what {name} avoids.",
    tour: { s1: "Hi! Tap something you avoid, like “Peanut”. Watch it fly onto the plate.", s2: "See the plate? Drag it and it spins! I'll read whatever lands on top.", s3: "When you're done, tap here to scan.", s4: "No product nearby? Try the cookie example first!", s5: "Here's the result: the stamp tells you if it's OK, and every ingredient can be tapped for details. You've got it!",
      skip: "Skip", next: "Next", done: "Let's go", again: "Take the 30-second tour" },
  });
  Object.assign(I18N.zh.buddy, { formula: "這個商品的配方和上次不一樣！像是「{what}」，先看一下再吃。" });
  // D 分享避開清單（Claude）
  Object.assign(I18N.zh, {
    shareLimit:"清單太長，無法完整分享。請縮短自訂文字或減少項目後再試。", shareList: "分享", shareTitle: "分享「{name}」的避開清單", shareEmpty: "清單還是空的，先選要避開的項目再分享。",
    shareNote: "對方打開連結或掃 QR code，就能套用同一份清單。內容只放在連結裡，不會上傳。",
    shareWithName: "連結附上名字「{name}」", shareQrOff: "現在無法產生 QR code，請改用複製連結。", shareQr: "分享用 QR code",
    shareCopy: "複製連結", shareNative: "傳給…", shareCopied: "已複製連結", shareCopyFail: "無法自動複製，請長按下方連結複製。", shareClose: "完成",
    shareText: "這是我在「安心成分」的避開清單，打開就能套用：",
    importTitle: "收到一份避開清單", importFrom: "這是「{name}」分享的清單。確認內容後再套用。", importNote: "這份清單來自分享連結。確認內容後再套用。",
    importAs: "新增為家人，名稱", importAdd: "新增為家人", importReplace: "改成取代「{name}」目前的清單", imported: "已加入「{name}」的清單",
    replaced: "已更新「{name}」的清單", importBad: "這個分享連結無法讀取，可能不完整。",
  });
  Object.assign(I18N.en, {
    shareLimit:"List too long to share in full. Shorten custom text or select fewer items.", shareList: "Share", shareTitle: "Share {name}'s avoid list", shareEmpty: "The list is empty. Pick what to avoid first.",
    shareNote: "Whoever opens the link or scans the QR code can use the same list. The list lives only in the link and is never uploaded.",
    shareWithName: "Include the name “{name}”", shareQrOff: "Can't make a QR code right now. Copy the link instead.", shareQr: "QR code for sharing",
    shareCopy: "Copy link", shareNative: "Send…", shareCopied: "Link copied", shareCopyFail: "Couldn't copy. Long-press the link below to copy it.", shareClose: "Done",
    shareText: "My avoid list on Clear Label. Open it to use the same list:",
    importTitle: "You received an avoid list", importFrom: "{name} shared this list. Check it before using it.", importNote: "This list came from a share link. Check it before using it.",
    importAs: "Add as a person named", importAdd: "Add person", importReplace: "Replace {name}'s current list instead", imported: "Added {name}'s list",
    replaced: "Updated {name}'s list", importBad: "This share link can't be read. It may be incomplete.",
  });
  Object.assign(I18N.en.buddy, { formula: "This product's recipe changed since last time, e.g. “{what}”. Take a look first." });
  Object.assign(I18N.zh, {
    formula: { title: "配方變更提醒", desc: "和你 {date} 掃這個條碼時比，成分有變化。", added: "新增", removed: "不見了", note: "廠商改配方很常見，吃了很久的東西也要再確認。", scope: "只比對新的條碼掃描；從紀錄重看或搜尋商品名稱，不會比對、也不會更新比對基準。" },
    ev: { title: "證據", rule: "原文「{what}」在詞庫屬於「{who}」→ 你的設定：{sev}", ruleMaybe: "原文「{what}」出現在「可能含有／同一生產線」的句子 → {who}：{sev}", fuzzy: "模糊比對：原文「{a}」和「{b}」只差一個字，請對照包裝確認", db: "條碼資料庫的過敏原欄位標示含有這一項", nutri: "營養標示「{what}」超過紅綠燈的偏高門檻", custom: "你自己加的詞「{what}」，在原文中直接找到" },
    label: { title: "標示健檢", badgeOk: "沒發現問題", badgeWarn: "可能漏標", quote: "找到的警語：", noneFound: "成分裡沒有 11 類強制標示的過敏原。", noStatement: "成分有「{list}」，但沒找到「本產品含有…」這類過敏原警語。也可能寫在品名或包裝的其他面，請對照實品。", missing: "成分有「{words}」（{cat}），但警語沒有提到{cat}。", ok: "警語有列出：{list}。", byName: "品名已標出：{list}（規定也接受在品名標示）。", sulfite: "亞硫酸鹽要在成品殘留 10 mg/kg 以上才須標示，無法從文字判斷。", partial: "辨識只對到部分文字，健檢結果可能不完整。", basis: "依衛福部「食品過敏原標示規定」（109 年 7 月 1 日起施行，11 類）檢查中文標示，只供參考，不是法律判定。" },
    month: { title: "{m} 月小查報告", checks: "檢查", blocked: "擋下", warned: "提醒", clear: "沒找到", saved: "這個月小查幫你擋下 {n} 次！", calm: "這個月還沒遇到要避開的成分，繼續保持～", none: "這個月還沒有檢查紀錄，去掃一個吧！", top: "最常遇到：", vsLast: "上個月共檢查 {n} 次", dex: "安心圖鑑", dexN: "{n} 件", dexEmpty: "檢查結果是「沒找到」的商品會收進這裡，下次採買直接翻。" },
  });
  Object.assign(I18N.en, {
    formula: { title: "Recipe changed", desc: "The ingredients changed since you scanned this barcode on {date}.", added: "Added", removed: "Gone", note: "Manufacturers change recipes. Re-check even foods you've eaten for years.", scope: "Only new barcode scans are compared. Re-checks from history and product-name searches don't compare or update the baseline." },
    ev: { title: "Evidence", rule: "“{what}” in the label belongs to “{who}” → your setting: {sev}", ruleMaybe: "“{what}” appears in a may-contain sentence → {who}: {sev}", fuzzy: "Fuzzy match: “{a}” differs from “{b}” by one character. Check the package.", db: "The barcode database lists this allergen", nutri: "Nutrition value “{what}” is above the traffic-light high threshold", custom: "Your own term “{what}” was found in the text" },
    label: { title: "Label check", badgeOk: "No issues", badgeWarn: "May be missing", quote: "Statements found: ", noneFound: "None of Taiwan's 11 mandatory allergen groups are in the ingredients.", noStatement: "Contains {list}, but no allergen statement such as “本產品含有…” was found. It may be on another side of the pack.", missing: "Ingredients include “{words}” ({cat}), but the statement doesn't mention {cat}.", ok: "The statement lists: {list}.", byName: "The product name already shows: {list} (allowed by the rules).", sulfite: "Sulfites need labelling only above 10 mg/kg residue, which text can't show.", partial: "Only part of the text was read; this check may be incomplete.", basis: "Checks Chinese labels against Taiwan's Food Allergen Labeling Regulations (11 groups, effective 2020-07-01). For reference only, not a legal ruling." },
    month: { title: "Month {m} report", checks: "Checks", blocked: "Blocked", warned: "Warned", clear: "No match", saved: "Pip blocked {n} this month!", calm: "Nothing to avoid this month. Keep it up!", none: "No checks this month yet. Go scan something!", top: "Most common: ", vsLast: "{n} checks last month", dex: "Safe shelf", dexN: "{n} items", dexEmpty: "Products with a “no match” result are kept here for your next shopping trip." },
  });
  Object.assign(I18N.zh, { stamp: { danger: "避免", caution: "留意", safe: "沒找到", unknown: "看不清", none: "" }, loading: "小查準備中", dropHere: "放開，交給小查看", spinHint: "轉轉看 ↻" });
  Object.assign(I18N.en, { stamp: { danger: "AVOID", caution: "CAREFUL", safe: "NO MATCH", unknown: "UNCLEAR", none: "" }, loading: "Getting ready", dropHere: "Drop it, I'll read it", spinHint: "Spin me ↻" });
  Object.assign(I18N.zh, {
    introScan: "開始掃描", introEdit: "修改我的設定", introMine: "你要避開：", andMore: "等 {n} 項",
    checkingFor: "正在比對：", change: "修改", noProfileWarn: "還沒選要避開的項目，結果只會列出成分。", goPick: "去選擇",
    cleared: "已清除 {n} 項", undo: "復原", fixText: "修正文字",
    photoTips: "先選包裝上的語言，拍清楚成分那幾行。",
  });
  Object.assign(I18N.en, {
    introScan: "Start scanning", introEdit: "Edit my profile", introMine: "You avoid: ", andMore: "+{n} more",
    checkingFor: "Checking for: ", change: "Change", noProfileWarn: "Nothing selected yet, so results only list ingredients.", goPick: "Choose",
    cleared: "Cleared {n}", undo: "Undo", fixText: "Fix the text",
    photoTips: "Select the label language and fill the frame with the ingredients.",
  });
  Object.assign(I18N.zh, {
    unknownHow: "這樣通常就認得出來：",
    tinyText: "字太小，容易漏字。請用原圖，或靠近成分表重拍。",
    unknownTips: ["在照片上只框「成分／原材料／有効成分」那幾行，再按重新辨識", "拍近一點、讓字佔滿畫面，避開反光", "包裝上有條碼的話，改用掃條碼", "或直接把成分打進文字框"],
    fixCrop: "回去框選成分", fixType: "改用打字", fixBarcode: "改掃條碼", fixPhoto: "重新拍照",
    recheckFrom: "重看 {when} 的紀錄", noPhoto: "原照片沒有保存",
    noPhotoTips: ["重拍一張：靠近成分表、讓字佔滿畫面、避開反光", "包裝上有條碼的話，改掃條碼", "或直接把成分打進文字框"],
    noPhotoNext: ["文字沒讀清楚，這次的結果不能當作安全。", "原照片沒有保存，請重拍或直接輸入文字。"],
    buddyPartial: "拍近一點、只框成分那幾行，我再看一次！", buddyRecheck: "這是舊紀錄，照片沒存下來。重拍一張或改打字，我再幫你看！",
    cropGuide: "用手指在照片上拖出一個框，框住成分那幾行，再按「重新辨識」。",
    incomplete: "辨識品質不好，可能還有沒認出的成分。建議框選成分那一段重新辨識再確認一次。",
    ocrRetry: "認出的成分太少，換一種影像處理方式再試…",
    ocrBarcodeTry: "文字認不清楚，改用照片裡的條碼 {code} 查詢…", ocrBarcodeOk: "已用照片裡的條碼 {code} 找到商品成分。",
    srcObf: "Open Beauty Facts",
  });
  Object.assign(I18N.en, {
    unknownHow: "This usually fixes it:",
    tinyText: "Small print may be missed. Use the original photo or move closer.",
    unknownTips: ["Drag a box around just the ingredient lines, then tap Recognize again", "Move closer so the text fills the frame, avoid glare", "If there's a barcode, scan it instead", "Or type the ingredients in"],
    fixCrop: "Crop the ingredients", fixType: "Type instead", fixBarcode: "Scan barcode",
    fixPhoto: "Take a new photo", recheckFrom: "Re-check of your {when} record", noPhoto: "original photo not saved",
    noPhotoTips: ["Take a new photo: move closer so the text fills the frame, avoid glare", "If there's a barcode, scan it instead", "Or type the ingredients in"],
    noPhotoNext: ["The text wasn't readable, so this is not a safe result.", "The original photo wasn't saved. Take a new one or type the ingredients."],
    buddyPartial: "Move closer and box just the ingredient lines. I'll look again!", buddyRecheck: "This is an old record and the photo wasn't saved. Take a new one or type it in!",
    cropGuide: "Drag a box over the ingredient lines on the photo, then tap Recognize again.",
    incomplete: "Low recognition quality; some ingredients may be missing. Crop the ingredient lines and try again to be sure.",
    ocrRetry: "Too few ingredients found; retrying with another image method…",
    ocrBarcodeTry: "Text unreadable; looking up barcode {code} found in the photo…", ocrBarcodeOk: "Found the product via barcode {code} in the photo.",
    srcObf: "Open Beauty Facts",
  });
  Object.assign(I18N.zh, {
    appName: "安心成分",
    share: "分享結果", copied: "已複製", shareFoot: "（安心成分判讀，僅供參考）", close: "關閉",
    cardOpen: "過敏卡", cardCtaTitle: "出國吃飯？出示多語過敏卡", cardCtaSub: "依你的選擇自動產生中、英、日、韓文，給店員看就好",
    cardTitle: "旅行過敏卡", cardSub: "把手機給店員看。依你在「選擇」頁設定的項目產生。", cardEmpty: "還沒選要避開的項目。先回「選擇」頁點選，過敏卡會自動產生。",
    cardLangs: { zh: "中文", en: "English", ja: "日本語", ko: "한국어" }, cardCopy: "複製文字", cardShare: "分享", cardFull: "全螢幕",
    maybeTitle: "可能含有：", maybeDesc: "標示提到同一生產線或可能含有「{list}」。嚴重過敏的人也要避開。",
    maybeReason: "沒有直接加入，但標示寫同一生產線或可能含有，嚴重過敏的人仍有風險。",
    sevMaybe: "可能含有", legNeg: "標示為不含", tapHint: "點成分看說明",
    explainKicker: "INGREDIENT", explainNone: "這個成分沒有特別需要注意的地方。", explainMine: "影響你的：", explainOther: "也會影響：",
    explainMaybe: "這段寫的是「可能含有／同一生產線」，不是直接加入的成分。", explainNeg: "標示寫「不含」這個成分，所以不列入判斷。",
    recent: "最近查過",
    install: "安裝", installDone: "已安裝",
    nutri: {
      title: "營養紅綠燈", serving: "份", dv: "每份佔每日 {p}%", high: "偏高", mid: "中等", low: "低",
      names: { energy: "熱量", fat: "脂肪", sat: "飽和脂肪", trans: "反式脂肪", sugar: "糖", sodium: "鈉" },
      note100: "顏色依英國食品標準局每 100 公克的紅綠燈標準；百分比是每份佔每日參考值。",
      noteServ: "標示只有每份數值，顏色依每份佔每日參考值：25% 以上偏高、10–25% 中等。",
    },
  });
  Object.assign(I18N.en, {
    appName: "Clear Label",
    share: "Share", copied: "Copied", shareFoot: "(Checked with Clear Label. For reference only.)", close: "Close",
    cardOpen: "Allergy card", cardCtaTitle: "Eating abroad? Show an allergy card", cardCtaSub: "Made from your picks in Chinese, English, Japanese and Korean",
    cardTitle: "Travel allergy card", cardSub: "Hand your phone to the staff. Built from what you selected.", cardEmpty: "Nothing selected yet. Pick items on the Select step and the card fills in.",
    cardLangs: { zh: "中文", en: "English", ja: "日本語", ko: "한국어" }, cardCopy: "Copy text", cardShare: "Share", cardFull: "Full screen",
    maybeTitle: "May contain:", maybeDesc: "The label mentions a shared line or traces of “{list}”. Avoid if your allergy is severe.",
    maybeReason: "Not added directly, but made on shared equipment. Still a risk for severe allergies.",
    sevMaybe: "May contain", legNeg: "Labeled free of", tapHint: "tap for details",
    explainKicker: "INGREDIENT", explainNone: "Nothing in particular to watch for.", explainMine: "Affects you:", explainOther: "Also affects:",
    explainMaybe: "This part is a “may contain / shared line” warning, not an added ingredient.", explainNeg: "The label says it's free of this, so it isn't counted.",
    recent: "Recent",
    install: "Install", installDone: "Installed",
    nutri: {
      title: "Nutrition traffic light", serving: "serving", dv: "{p}% DV / serving", high: "High", mid: "Medium", low: "Low",
      names: { energy: "Energy", fat: "Fat", sat: "Saturated fat", trans: "Trans fat", sugar: "Sugars", sodium: "Sodium" },
      note100: "Colors follow the UK FSA per-100 g traffic light; percentages are per serving of the daily value.",
      noteServ: "Only per-serving values found; colors use % of daily value: 25%+ high, 10–25% medium.",
    },
  });
  const CHIPS_SAMPLE = "成分：馬鈴薯、植物油（棕櫚油）、食鹽、葡萄糖、調味料（味精、蝦粉）。本產品生產線也處理含有花生、牛奶之產品。\n營養標示 每一份量30公克 本包裝含4份\n每份 每100公克\n熱量 160大卡 533大卡\n蛋白質 2.0公克 6.7公克\n脂肪 10.2公克 34.0公克\n飽和脂肪 4.8公克 16.0公克\n反式脂肪 0公克 0公克\n碳水化合物 15.3公克 51.0公克\n糖 0.6公克 2.0公克\n鈉 186毫克 620毫克";
  I18N.zh.samples.splice(0, 0, ["洋芋片（含營養標示）", CHIPS_SAMPLE]);
  I18N.en.samples.splice(0, 0, ["Potato chips + nutrition", CHIPS_SAMPLE]);
  I18N.zh.samples.push(["無麩質餅乾", "米粉、砂糖、奶油、杏仁粉、食鹽。不含麩質。May contain traces of peanuts."]);
  I18N.en.samples.push(["Gluten-free cookies", "Rice flour, sugar, butter, almond flour, salt. Gluten-free. May contain traces of peanuts."]);

  // 擴充資料庫的名稱與說明
  for (const e of ALLERGEN_DB) {
    if (!I18N.zh.cond[e.id]) I18N.zh.cond[e.id] = [e.zh, "", `含有${e.zh}相關成分，對${e.zh}過敏或需要避開的人請注意。`];
    if (!I18N.en.cond[e.id]) I18N.en.cond[e.id] = [e.en, "", `Contains ${e.en.toLowerCase()} or related ingredients.`];
  }

  /* ---------------- 狀態與儲存 ---------------- */
  Object.assign(I18N.zh, {
    me:"我", people:"家人設定檔", newPerson:"新增家人", managePerson:"管理", personName:"名稱或暱稱", applyPerson:"儲存", leavePerson:"取消",
    deletePerson:"刪除此人", deletePrompt:"要刪除「{name}」的清單、紀錄和回報嗎？這個動作無法復原。", invalidPerson:"請輸入不重複的名稱。",
    familyHelp:"清單和紀錄分開保存。掃描一次可比對所有人，詳細結果和過敏卡以目前選擇的人為準。",
    familyTitle:"家人比對", familyHint:"點名字切換詳細結果。未提及不代表安全。", currentDetail:"目前查看", seeDetail:"看詳情", emptyPerson:"還沒設定要避開的項目", activeFor:"目前設定檔", familyScan:"同時比對 {n} 人",
    levels:{negated:"標示不含",direct:"明確含有",possible:"可能含有",absent:"未提及",unknown:"資料不足",verify:"有待核對",nutrition:"營養標示"},
    reportIssue:"回報問題（存於本機）", reportSaved:"已存到此人的回報紀錄", reportList:"本機回報", reportHint:"只保留這台裝置上的成分文字與判讀結果，不含照片，也不會傳送。", deleteReport:"刪除回報", noReports:"尚無回報", storageError:"瀏覽器無法儲存，變更只在本次使用有效。", reportError:"無法儲存回報，請檢查瀏覽器儲存空間。", updatedOn:"資料更新於", editedSource:"文字已修改", localTime:"本機儲存於", noDate:"未提供更新時間"
  });
  Object.assign(I18N.en, {
    me:"Me", people:"Family profiles", newPerson:"Add person", managePerson:"Manage", personName:"Name or nickname", applyPerson:"Save", leavePerson:"Cancel",
    deletePerson:"Delete profile", deletePrompt:"Delete the checklist, history and reports for “{name}”? This cannot be undone.", invalidPerson:"Enter a unique name.",
    familyHelp:"Each person has a separate list and history. One scan checks everyone. Details and the allergy card use the active profile.",
    familyTitle:"Family results", familyHint:"Select a name for details. Not mentioned does not mean safe.", currentDetail:"Viewing", seeDetail:"Details", emptyPerson:"Nothing selected yet", activeFor:"Active profile", familyScan:"Checking {n} people",
    levels:{negated:"Label excludes",direct:"Listed",possible:"May contain",absent:"Not mentioned",unknown:"Insufficient data",verify:"Verify",nutrition:"Nutrition"},
    reportIssue:"Report issue locally", reportSaved:"Saved to this profile’s reports", reportList:"Local reports", reportHint:"Only the text and result are saved on this device. No photos or uploads.", deleteReport:"Delete report", noReports:"No reports yet", storageError:"Changes are temporary because browser storage is unavailable.", reportError:"Could not save. Check browser storage.", updatedOn:"Data updated", editedSource:"Text edited", localTime:"Saved locally", noDate:"Update date unavailable"
  });

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  };
  const family=Household.load(store);
  let active=family.people.find(p=>p.id===family.active);
  const state = {
    lang: store.get("cl_lang", (navigator.language || "zh").startsWith("zh") ? "zh" : "en"),
    profile: active.profile,
    history: active.history,
    meta:null,
    products: store.get("cl_products", {}),   // 我的商品庫：條碼 → { name, text }
    mode: null,
    source: "text",
    offAllergens: [],
    offTraces: [],
    productName: "",
    pendingBarcode: null,
    lastResult: null,
  };
  const t = () => I18N[state.lang];
  const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => (o[k] ?? ""));
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp01 = (x) => Math.max(0, Math.min(1, x));

  const ICON = {
    safe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
    caution: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M12 6v8M12 18v.5"/></svg>',
    danger: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    none: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 9v4M12 16v.5"/></svg>',
    unknown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M9 9.5a3 3 0 1 1 4 2.8c-.7.3-1 .9-1 1.7v.5M12 18v.5"/></svg>',
  };

  const SVG = {
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7"/></svg>',
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h6M7 14h10"/><circle cx="17" cy="9.5" r="1.2"/></svg>',
  };

  /* ---------------- 外部函式庫延遲載入 ---------------- */
  const scriptCache = {};
  function loadScript(src) {
    if (!scriptCache[src]) {
      scriptCache[src] = new Promise((res, rej) => {
        const s = document.createElement("script");
        s.src = src; s.async = true; s.crossOrigin = "anonymous";
        s.onload = res; s.onerror = () => { delete scriptCache[src]; rej(new Error("script load failed")); };
        document.head.appendChild(s);
      });
    }
    return scriptCache[src];
  }
  function setBlob(stateName) {
    document.body.dataset.mood = ["safe", "caution", "danger"].includes(stateName) ? stateName : "idle";
  }

  /* ---------------- 輸入方式 ---------------- */
  let revision = 0;
  function setMode(mode) {
    $(".ocr-choice").hidden = !!mode && mode !== "photo";
    if (mode !== state.mode) { if (state.mode === "barcode") cancelProductRequest(); if (ocrBusy) stopReading(); revision++; }
    $("#filmCheck").hidden=!(state.partial && state.source==="photo" && $("#filmTerms").childElementCount && (mode==="text"||mode==="photo"));
    state.mode = mode; $("#textError").hidden = true;
    document.querySelectorAll("[data-panel]").forEach((p) => (p.hidden = p.dataset.panel !== mode));
    document.querySelectorAll(".act[data-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
    $(".acts").classList.toggle("compact", !!mode);
    // 還沒選輸入方式時不顯示「檢查成分」，畫面只留下要選的四個入口
    $(".demos").hidden = !!mode;
    $(".textfield").hidden = $(".check-row").hidden = !mode || (mode === "barcode" && !$("#ingredientText").value);
    $("#reviewText").hidden = (mode !== "photo" && $("#filmCheck").hidden) || !$("#ingredientText").value;
    if (mode === "text" && scene === "scan") $("#ingredientText").focus();
    updateHud();
    if (mode !== "barcode") stopScanner();
  }
  document.querySelectorAll(".act[data-mode]").forEach((b) => b.addEventListener("click", () => setMode(state.mode === b.dataset.mode ? null : b.dataset.mode)));

  /* =======================================================================
   * 步驟：開場 → 01 選擇 → 02 掃描 → 03 結果
   *   星球一直在畫面上；右側（手機在下方）的面板依步驟切換。
   * ======================================================================= */
  const STEPS = ["intro", "profile", "scan", "result"];
  let scene = "intro";
  function goScene(name, opts = {}) {
    if (!STEPS.includes(name)) return;
    const prev = scene;
    scene = name;
    // 手機的「返回」鍵：每換一步就記一筆瀏覽紀錄，按返回回到上一步
    if (!opts.fromHistory && prev !== name) {
      if (opts.replace) history.replaceState({ s: name }, "", "#" + name);
      else history.pushState({ s: name }, "", "#" + name);
    }
    if (name !== "result") closeExplain();
    renderScanProfile();
    renderIntroActions();
    Tour.sync(name);
    // 第一次進到「選擇」：小查主動帶路（自動化測試時不跳出來）
    if (name === "profile" && !tourDone && !Tour.active && !navigator.webdriver) setTimeout(() => { if (scene === "profile" && !Tour.active) startTour(); }, 700);
    setTimeout(syncTabbar, 0);
    document.body.dataset.step = name;
    $("#intro").inert = name !== "intro";
    document.querySelectorAll("#stepNav [data-go]").forEach((b) => {
      const i = STEPS.indexOf(b.dataset.go), cur = STEPS.indexOf(name);
      b.setAttribute("aria-current", String(i === cur));
      b.classList.toggle("done", i < cur);
    });
    document.querySelectorAll("[data-step-panel]").forEach((p) => {
      const on = p.dataset.stepPanel === name;
      p.classList.toggle("active", on);
      p.inert = !on;
      if (on) { const body = p.querySelector(".step-body"); if (body && prev !== name) body.scrollTop = 0; }
    });
    if (prev !== name && $("#assistDialog").open) assist.close();
    if (prev === "scan" && name !== "scan") { if(ocrBusy) stopReading(); cancelProductRequest(); revision++; stopScanner(); }
    const title = document.querySelector(`[data-step-panel="${name}"] h2`);
    if (title && prev !== name) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
    setTimeout(() => Stage.measure(), 30); setTimeout(() => Stage.measure(), 900);
    updateHud();
  }
  document.addEventListener("click", (e) => {
    const go = e.target.closest("[data-go]");
    if (go) { e.preventDefault(); goScene(go.dataset.go); }
    const tab = e.target.closest("[data-tab]");
    if (tab) showTab(tab.dataset.tab);
  });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && scene === "intro") goScene("profile");
  });
  function showTab(name) {
    document.body.dataset.resultTab=name;
    $("#result .step-body").scrollTop=0;
    closeExplain();
    document.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === name)));
    document.querySelectorAll("[data-tabpanel]").forEach((p) => (p.hidden = p.dataset.tabpanel !== name));
  }
  $("#againBtn").addEventListener("click", () => { resetProduct(); setMode(null); goScene("scan"); });
  $("#fixTextBtn").addEventListener("click", () => {
    goScene("scan"); setMode("text");
    setTimeout(() => { const ta = $("#ingredientText"); ta.focus(); ta.scrollIntoView({ block: "center" }); }, 350);
  });

  /* 文字解碼效果：亂碼逐字變成正確文字 */
  const GLYPHS = "▚▞▙▟░▒▓01ΔΣΩ#%&<>/";
  function decode(el, text, speed = 28) {
    if (reduceMotion) { el.textContent = text; return; }
    clearInterval(el._dec);
    let k = 0;
    const chars = [...text];
    el._dec = setInterval(() => {
      k++;
      el.textContent = chars.map((ch, i) => (i < k / 2 || ch === " " ? ch : GLYPHS[(i * 7 + k) % GLYPHS.length])).join("");
      if (k / 2 >= chars.length) { clearInterval(el._dec); el.textContent = text; }
    }, speed);
  }

  /* ---------------- HUD 與狀態列 ---------------- */
  /* 小查說的話：依步驟、選了什麼、結果是什麼 */
  function updateHud() {
    const T = t(), B = T.buddy, names = profileNames(), r = state.lastResult;
    let msg;
    if (scene === "intro") msg = B.intro;
    else if (scene === "profile") msg = names.length ? fmt(B.picked, { list: names.slice(0, 3).join("、") + (names.length > 3 ? "…" : "") }) : B.pick;
    else if (scene === "scan") msg = !names.length ? B.scanNone : state.mode === "photo" && $("#ingredientText").value ? B.review : B.scan;
    else if (!r) msg = B.empty;
    else if (r.verdict === "danger") {
      const h = r.hits.find((x) => x.sev === "danger");
      msg = fmt(B.danger, { what: h.items[0].text, who: h.name });
    } else if (r.verdict === "caution") {
      const h = r.hits[0];
      msg = fmt(h.onlyMaybe ? B.maybe : B.caution, { what: h.items[0].text, who: h.name });
    } else msg = B[r.verdict] || B.empty;
    if(scene==="result" && r && (r.quality.partial || r.verdict==="unknown") && noPhotoNow() && state.recheck) msg=T.buddyRecheck;
    else if(scene==="result" && r?.quality.partial) msg=T.buddyPartial;
    if(scene==="result" && r?.formula) msg=fmt(B.formula,{what:(r.formula.added[0]||r.formula.removed[0]).text});
    if(scene==="result" && r && family.people.length>1) msg=memberName(active)+" · "+msg;
    Stage.say(msg);
    $("#plateHint").textContent = scene !== "result" && names.length ? T.spinHint : T.plateHint;
    document.body.dataset.drop = T.dropHere;
    Stage.setMood(scene === "result" && r ? r.verdict : "idle");
  }
  const TOTAL_ALIASES = Object.values(ALIASES).reduce((s, a) => s + a.length, 0);

  /* ---------------- 01 選擇 ---------------- */
  const HEALTH = ["hypertension", "hyperglycemia", "hyperlipidemia", "g6pd", "lactose_intolerance"];
  const ALLERGENS = ["egg", "milk", "gluten", "soy", "peanut", "shellfish", "fish", "tree_nut", "sesame", "mango", "sulfite", "bee"];
  const memberName = p => p.name || t().me;
  function persistFamily() {
    active.profile = state.profile;
    active.history = state.history;
    const ok = store.set("cl_household_v1", family);
    if (!ok) toast(t().storageError);
    return ok;
  }
  function peopleControls() {
    const T=t();
    // 頭像一排：點一下就換人；下拉選單保留給螢幕閱讀器與鍵盤
    const AV = ["#216965", "#d2725b", "#7a6ad8", "#c48a1c", "#3f8fbf", "#b0558f"];
    return `<div class="people-bar">
      <span class="person-title" id="peopleLabel">${esc(T.people)}</span>
      <div class="avatars" role="group" aria-labelledby="peopleLabel">${family.people.map(p=>{const nm=memberName(p);return `<button type="button" class="avatar" data-avatar="${p.id}" aria-pressed="${p===active}" style="--av:${AV[(p.id-1)%AV.length]}"><i aria-hidden="true">${esc([...nm][0]||"?")}</i><span>${esc(nm)}</span></button>`;}).join("")}
        <button type="button" id="addPerson" class="avatar add"><i aria-hidden="true">＋</i><span>${esc(T.newPerson)}</span></button>
      </div>
      <div class="person-tools sr-select"><select id="personPick" aria-label="${esc(T.people)}">${family.people.map(p=>`<option value="${p.id}" ${p===active?"selected":""}>${esc(memberName(p))}</option>`).join("")}</select></div>
      <p class="people-note">${esc(T.familyHelp)} <button type="button" id="sharePerson" class="link">${esc(T.shareList)}</button> <button type="button" id="managePerson" class="link">${esc(T.managePerson)}</button></p></div>`;
  }
  function activate(p) {
    if (!p) return;
    active=p;
    family.active=p.id;
    state.profile=p.profile;
    state.history=p.history;
    clearTimeout(toastTimer);
    $("#toast").hidden=true;
    $("#toast").replaceChildren();
    persistFamily();
    closeExplain();
    renderProfile();
    renderHistory();
    if (state.lastResult) runCheck({silent:true});
    if ($("#cardDlg").open) renderCard();
    if (scene==="profile") $(".avatar[aria-pressed=true]")?.focus();
    if (scene==="result") $("#resultBody [aria-pressed=true]")?.focus({preventScroll:true});
  }
  const personDlg=$("#personDialog");
  function editPerson(mode) {
    const T=t(), add=mode==="new", deleting=mode==="delete";
    personDlg.innerHTML=`<form id="personForm">
      <h3 id="personHeading">${esc(add?T.newPerson:deleting?T.deletePerson:T.managePerson)}</h3>
      ${deleting?`<p>${esc(fmt(T.deletePrompt,{name:memberName(active)}))}</p>`:`
      <label for="personName">${esc(T.personName)}</label>
      <input id="personName" required maxlength="24" autocomplete="off" value="${add?"":esc(memberName(active))}">
      <p id="personError" role="alert"></p>`}
      <div class="row"><button class="btn" id="cancelPerson" type="button">${esc(T.leavePerson)}</button>
      <button class="btn ${deleting?"remove":"primary"}" type="submit" id="savePerson">${esc(deleting?T.deletePerson:T.applyPerson)}</button></div>
      ${!add&&!deleting&&family.people.length>1?`<button class="btn remove" type="button" id="removePerson">${esc(T.deletePerson)}</button>`:""}
    </form>`;
    if (!personDlg.open) personDlg.showModal();
    $("#cancelPerson").onclick=()=>personDlg.close();
    if ($("#removePerson")) $("#removePerson").onclick=()=>editPerson("delete");
    if (deleting) $("#cancelPerson").focus();
    else { $("#personName").focus(); $("#personName").select(); }
    $("#personForm").onsubmit=e=>{
      e.preventDefault();
      if (deleting) {
        if (family.people.length<2) return;
        dropLog(active.id); family.people=family.people.filter(p=>p!==active);
        personDlg.close(); activate(family.people[0]); return;
      }
      const name=$("#personName").value.trim();
      const normalized=v=>v.normalize("NFKC").toLowerCase();
      if (!name || family.people.some(p=>(add||p!==active)&&normalized(memberName(p))===normalized(name)) ||
          (family.people.some(p=>!p.name && (add||p!==active)) && ["我","me"].includes(normalized(name)))) {
        $("#personError").textContent=T.invalidPerson; $("#personName").focus(); return;
      }
      let next=active;
      if(add){
        next=Household.member(Math.max(...family.people.map(p=>p.id))+1,name);
        family.people.push(next);
      } else if(name!==memberName(active)) active.name=name;
      personDlg.close(); activate(next);
    };
  }
  $("#profile").addEventListener("change",e=>{
    if(e.target.id==="personPick")activate(family.people.find(p=>p.id===Number(e.target.value)));
  });
  $("#profile").addEventListener("click",e=>{
    const av=e.target.closest(".avatar[data-avatar]");
    if(av){const p=family.people.find(x=>x.id===Number(av.dataset.avatar)); if(p&&p!==active){activate(p); Stage.say(fmt(t().switchedTo,{name:memberName(p)}),true);} return;}
    if(e.target.closest("#addPerson")) editPerson("new");
    if(e.target.closest("#managePerson")) editPerson("edit");
    if(e.target.closest("#sharePerson")) openShare();
  });
  /* ---- D 分享避開清單 ---- */
  const KNOWN = () => [...new Set([...ALLERGENS, ...HEALTH, ...Object.keys(CONDITIONS)])];
  const listItems = (p) => [...p.conds.map((k) => (t().cond[k] ? t().cond[k][0] : k)), ...String(p.custom || "").split(/[,，、;；\n]+/).map((x) => x.trim()).filter(Boolean)];
  function openShare() {
    const T = t(), p = state.profile, name = memberName(active);
    if (!p.conds.length && !String(p.custom || "").trim()) { toast(T.shareEmpty); return; }
    personDlg.innerHTML = `<form id="shareForm" class="share-form">
      <h3 id="personHeading">${esc(fmt(T.shareTitle, { name }))}</h3>
      <ul class="share-items">${listItems(p).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <p class="share-note">${esc(T.shareNote)}</p>
      ${active.name ? `<label class="share-name"><input type="checkbox" id="shareWithName"> ${esc(fmt(T.shareWithName, { name }))}</label>` : ""}
      <div class="share-qr" id="shareQr" role="img" aria-label="${esc(T.shareQr)}"></div>
      <input id="shareLink" class="share-link" readonly hidden aria-label="${esc(T.shareCopy)}">
      <div class="row">${navigator.share ? `<button class="btn" type="button" id="shareNative">${esc(T.shareNative)}</button>` : ""}
        <button class="btn primary" type="button" id="shareCopy">${esc(T.shareCopy)}</button></div>
      <button class="btn link" type="button" id="shareDone">${esc(T.shareClose)}</button>
    </form>`;
    if (!personDlg.open) personDlg.showModal();
    const qrBox=$("#shareQr"),linkBox=$("#shareLink"),withName=$("#shareWithName");
    let current="";
    const draw = () => {
      const code=ShareList.encode(p,withName?.checked ? active.name : "");
      current=code ? ShareList.link(location.href,code) : "";
      const u=current;
      linkBox.hidden=true; linkBox.value="";
      $("#shareCopy").disabled=!u;
      if($("#shareNative"))$("#shareNative").disabled=!u;
      qrBox.textContent=u?"":T.shareLimit;
      if(!u)return;
      ShareList.qr().then(q=>{
        if(current!==u || !qrBox.isConnected || !personDlg.open)return;
        const c=q(0,"M");c.addData(u);c.make();qrBox.innerHTML=c.createSvgTag(4,8);
      }).catch(()=>{if(current===u)qrBox.textContent=T.shareQrOff;});
    };
    draw();
    withName?.addEventListener("change",draw);
    $("#shareDone").onclick = () => personDlg.close();
    $("#shareCopy").onclick = () => {
      const u = current, box = linkBox;
      (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast(T.shareCopied))
        .catch(() => { if(u!==current || !box.isConnected)return; box.value = u; box.hidden = false; box.select(); toast(T.shareCopyFail); });
    };
    if ($("#shareNative")) $("#shareNative").onclick = () => navigator.share({ title: "安心成分 Clear Label", text: T.shareText, url: current }).catch(() => {});
  }
  function openImport(sh) {
    const T = t();
    personDlg.innerHTML = `<form id="importForm" class="share-form">
      <h3 id="personHeading">${esc(T.importTitle)}</h3>
      <p class="share-note">${esc(sh.name ? fmt(T.importFrom, { name: sh.name }) : T.importNote)}</p>
      <ul class="share-items">${listItems(sh).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <label for="personName">${esc(T.importAs)}</label>
      <input id="personName" required maxlength="24" autocomplete="off" value="${esc(sh.name)}">
      <p id="personError" role="alert"></p>
      <div class="row"><button class="btn" type="button" id="cancelPerson">${esc(T.leavePerson)}</button>
        <button class="btn primary" type="submit" id="importAdd">${esc(T.importAdd)}</button></div>
      <button class="btn link" type="button" id="importReplace">${esc(fmt(T.importReplace, { name: memberName(active) }))}</button>
    </form>`;
    if (!personDlg.open) personDlg.showModal();
    const profile = () => ({ conds: [...sh.conds], custom: sh.custom });
    $("#cancelPerson").onclick = () => personDlg.close();
    $("#importReplace").onclick = () => { active.profile = profile(); personDlg.close(); activate(active); goScene("profile"); toast(fmt(T.replaced, { name: memberName(active) })); };
    $("#importForm").onsubmit = (e) => {
      e.preventDefault();
      const name = $("#personName").value.trim(), norm = (v) => v.normalize("NFKC").toLowerCase();
      if (!name || family.people.some((p) => norm(memberName(p)) === norm(name)) || ["我", "me"].includes(norm(name))) {
        $("#personError").textContent = T.invalidPerson; $("#personName").focus(); return;
      }
      const next = Household.member(Math.max(...family.people.map((p) => p.id)) + 1, name, profile());
      family.people.push(next);
      personDlg.close(); activate(next); goScene("profile"); toast(fmt(T.imported, { name }));
    };
  }
  function takeShare(hash) {
    if (!/^#?share=/.test(hash || "")) return false;
    const sh = ShareList.decode(hash, KNOWN());
    history.replaceState({ s: scene }, "", "#" + scene);   // 清單不要留在網址列與瀏覽紀錄
    if (sh) openImport(sh); else toast(t().importBad);
    return true;
  }

  function statusRows(r,profile) {
    const T=t();
    const choices=profile.conds.map(key=>{
      const rule=CONDITIONS[key];
      const excluded=rule && [...rule.danger,...rule.caution].some(token=>r.negated.has(token));
      return {key,name:T.cond[key]?.[0]||key,excluded,skipped:r.dietSkipped && Object.hasOwn(Insight.NUTRI_FOR,key)};
    })
      .concat(customTerms(profile).map(name=>({name,key:"custom",excluded:r.excludedTerms.has(name)})));
    if(!choices.length)return `<span>${esc(T.emptyPerson)}</span>`;
    const groups=Household.classify(r,choices);
    return Object.entries(groups).filter(([,items])=>items.length).map(([key,items])=>
      `<span class="${key}"><b>${esc(T.levels[key])}</b>${esc(items.join(state.lang==="zh"?"、":", "))}</span>`).join("");
  }
  function comparison(r) {
    const T=t();
    if(family.people.length===1)return "";
    const rows=family.people.map(p=>{
      const result=p===active?r:evaluate(r.raw,p.profile);
      return `<button type="button" class="member-result" data-person="${p.id}" aria-pressed="${p===active}">
        <strong>${esc(memberName(p))}<small>${esc(p===active?T.currentDetail:T.seeDetail)}</small></strong>
        ${statusRows(result,p.profile)}</button>`;
    });
    return `<section class="match-list"><strong>${esc(T.familyTitle)}</strong>${rows.join("")}<p class="match-note">${esc(T.familyHint)}</p></section>
      `;
  }
  function originText(meta) {
    if(!meta)return "";
    const T=t(), name=T[meta.provider]||T.src.barcode;
    const date=meta.updated?new Date(meta.updated).toLocaleString(state.lang==="zh"?"zh-TW":"en"):"";
    return [name,date?(meta.provider==="srcLocal"?T.localTime:T.updatedOn)+" "+date:T.noDate,meta.edited?T.editedSource:""].filter(Boolean).join(" · ");
  }
  function renderReports(){
    const T=t();
    $("#historyOwner").textContent=memberName(active)+(state.lang==="zh"?"的紀錄":" · History");
    $("#reports").hidden=!active.reports.length;
    $("#reports").innerHTML=`<summary>${esc(T.reportList)} (${active.reports.length})</summary>
      <p class="people-note">${esc(T.reportHint)}</p><div id="reportList">${active.reports.map((v,i)=>`
        <article class="report-entry"><strong>${esc(new Date(v.time).toLocaleString(state.lang==="zh"?"zh-TW":"en"))}</strong>
        <small>${esc(v.source)}</small><p>${esc(v.text)}</p><p>${esc(v.result)}</p>
        <button class="btn small remove" type="button" data-drop-report="${i}">${esc(T.deleteReport)}</button></article>`).join("")||esc(T.noReports)}</div>`;
  }
  $("#reports").addEventListener("click",e=>{
    const btn=e.target.closest("[data-drop-report]");
    if(btn){active.reports.splice(Number(btn.dataset.dropReport),1);persistFamily();renderReports();}
  });
  $("#resultBody").addEventListener("click",e=>{
    const row=e.target.closest("[data-person]");
    if(row){activate(family.people.find(p=>p.id===Number(row.dataset.person)));return;}
    if(!e.target.closest("#reportIssue")||!state.lastResult)return;
    const r=state.lastResult;
    const result=[$("#resultBody .verdict").innerText, $("#resultBody .member-result[aria-pressed=true], #resultBody div.member-result")?.innerText || ""].join("\n");
    const source=[state.productName,$("#resultBody .src-line").innerText,originText(r.meta)].filter(Boolean).join(" · ");
    active.reports.unshift({time:Date.now(),text:r.raw,source,result});
    if (!persistFamily()){active.reports.shift();toast(t().reportError);return;}
    renderReports();toast(t().reportSaved);
  });

  function renderProfile() {
    const T = t();
    const tag = (key) => {
      const [name, sub] = T.cond[key];
      return `<button type="button" class="tag" data-cond="${key}" aria-pressed="${state.profile.conds.includes(key)}"><i></i><span>${esc(name)}</span>${sub ? `<small>${esc(sub)}</small>` : ""}</button>`;
    };
    $("#profile").innerHTML = `
      <header class="step-head"><span class="mono">01 / SELECT</span><h2 id="profileTitle">${esc(T.profileTitle)}</h2><p>${esc(T.profileSub)}</p></header>
      <div class="step-body">
        ${peopleControls()}
        <h3 class="group-t g-extra"><span>${esc(T.extraTitle)}</span></h3>
        <div class="extra">
          <div class="extra-search">
            <input type="text" id="extraInput" autocomplete="off" placeholder="${esc(T.extraPh)}" role="combobox" aria-expanded="false" aria-controls="extraList" aria-label="${esc(T.extraTitle)}">
            <ul id="extraList" role="listbox" hidden></ul>
          </div>
          <div class="extra-chips" id="extraChips"></div>
          <div class="extra-quick" id="extraQuick"></div>
          <p class="extra-note">${esc(fmt(T.extraNote, { n: ALLERGEN_DB.length }))}</p>
        </div>
        <h3 class="group-t g-allergen"><span>${esc(T.groupAllergen)}</span></h3><div class="tags t-allergen">${ALLERGENS.map(tag).join("")}</div>
        <h3 class="group-t g-health"><span>${esc(T.groupHealth)}</span></h3><div class="tags t-health">${HEALTH.map(tag).join("")}</div>
        <div class="note warn" id="g6pdNote" hidden>${esc(T.g6pdNote)}</div>
        <button class="card-cta" type="button" data-card>
          ${SVG.card}<span><b>${esc(T.cardCtaTitle)}</b><small>${esc(T.cardCtaSub)}</small></span>
        </button>
      </div>
      <footer class="step-foot">
        <span id="pickedText"></span>
        <button class="btn ghost small" type="button" id="clearProfile">${esc(T.clear)}</button>
        <button class="btn primary" type="button" data-go="scan">${esc(T.toScan)}</button>
      </footer>`;
    $("#g6pdNote").hidden = !state.profile.conds.includes("g6pd");
    if (scene === "profile") $("#profile").classList.add("active");
    renderExtras();
    updateCount();
  }

  /* 星球上的標記：主要的 17 項＋使用者加的其他過敏原 */
  function syncGlobe() {
    const T = t();
    const extras = state.profile.conds.filter((k) => CONDITIONS[k] && CONDITIONS[k].extra);
    const list = [...HEALTH, ...ALLERGENS, ...extras].map((id) => ({
      id, label: T.cond[id] ? T.cond[id][0] : id, selected: state.profile.conds.includes(id), extra: extras.includes(id),
    }));
    // 自己輸入的成分也放上盤緣，用 custom: 開頭的 id 區分
    for (const term of customTerms()) list.push({ id: "custom:" + term, label: term, selected: true, extra: true });
    Stage.setMarkers(list);
  }
  function toggleCond(k) {
    setTimeout(() => Tour.notify("pick"), 0);
    if (k.startsWith("custom:")) {
      state.profile.custom = customTerms().filter((x) => x !== k.slice(7)).join("、");
      saveProfile(); renderProfile();
      if (state.lastResult) runCheck({ silent: true });
      return;
    }
    const list = state.profile.conds, i = list.indexOf(k);
    if (i >= 0) list.splice(i, 1); else list.push(k);
    document.querySelectorAll(`.tag[data-cond="${k}"]`).forEach((b) => b.setAttribute("aria-pressed", String(i < 0)));
    $("#g6pdNote").hidden = !list.includes("g6pd");
    saveProfile();
    if (i < 0) Stage.focusOn(k);
    if (state.lastResult) runCheck({ silent: true });
  }
  Stage.onToggle(toggleCond);

  /* ---------------- 其他過敏原：搜尋資料庫（中英日韓都可以打） ---------------- */
  const dbName = (e) => (state.lang === "zh" ? e.zh : e.en);
  function renderExtras() {
    const T = t();
    const chosen = state.profile.conds.filter((k) => CONDITIONS[k] && CONDITIONS[k].extra);
    const free = customTerms();
    $("#extraChips").innerHTML = [
      ...chosen.map((k) => `<span class="xchip"><i></i>${esc(dbName(DB_BY_ID[k]))}<button type="button" data-unextra="${k}" aria-label="${esc(T.remove)}">×</button></span>`),
      ...free.map((w, i) => `<span class="xchip free"><i></i>${esc(w)}<button type="button" data-unfree="${i}" aria-label="${esc(T.remove)}">×</button></span>`),
    ].join("");
    const quick = ["alcohol","benzoate","sorbate"].map(id => DB_BY_ID[id]).filter(e => e && !state.profile.conds.includes(e.id));
    $("#extraQuick").innerHTML = quick.length ? `<span class="mono">${esc(T.extraQuick)}</span>` + quick.map((e) => `<button type="button" class="qchip" data-extra="${e.id}">＋ ${esc(dbName(e))}</button>`).join("") : "";
  }
  function addExtra(id) {
    if (!state.profile.conds.includes(id)) state.profile.conds.push(id);
    saveProfile(); renderExtras(); closeExtraList();
    setTimeout(() => Stage.focusOn(id), 50);
    if (state.lastResult) runCheck({ silent: true });
  }
  function addFree(word) {
    const w = word.trim(); if (!w) return;
    const list = customTerms(); if (!list.includes(w)) list.push(w);
    state.profile.custom = list.join("、");
    saveProfile(); renderExtras(); closeExtraList();
    if (state.lastResult) runCheck({ silent: true });
  }
  function closeExtraList() { const l = $("#extraList"); if (l) { l.hidden = true; $("#extraInput").setAttribute("aria-expanded", "false"); } }
  function showExtraList(q) {
    const T = t(), list = $("#extraList");
    const res = Lexicon.searchDb(q).filter((e) => !state.profile.conds.includes(e.id)).slice(0, 6);
    if (!q.trim()) { closeExtraList(); return; }
    list.innerHTML = res.map((e, i) => {
      const hit = e.aliases.find((a) => a.toLowerCase().includes(q.trim().toLowerCase()));
      return `<li role="option"><button type="button" data-extra="${e.id}" class="${i === 0 ? "first" : ""}"><b>${esc(dbName(e))}</b><small>${esc(hit && hit !== e.zh ? hit : (state.lang === "zh" ? e.en : e.zh))}</small></button></li>`;
    }).join("") + `<li role="option"><button type="button" data-free="1" class="${res.length ? "" : "first"}"><b>${esc(fmt(T.addFree, { q: q.trim() }))}</b><small>${esc(T.addFreeSub)}</small></button></li>`;
    list.hidden = false; $("#extraInput").setAttribute("aria-expanded", "true");
  }
  document.addEventListener("pointerdown", (e) => { if (!e.target.closest(".extra-search")) closeExtraList(); });
  $("#profile").addEventListener("input", (e) => { if (e.target.id === "extraInput") showExtraList(e.target.value); });
  $("#profile").addEventListener("keydown", (e) => {
    if (e.target.id !== "extraInput") return;
    if (e.isComposing) return;
    if (e.key === "Enter") { e.preventDefault(); const first = $("#extraList button.first"); if (first) first.click(); }
    if (e.key === "Escape") closeExtraList();
  });
  $("#profile").addEventListener("pointerover", (e) => {
    const tg = e.target.closest(".tag[data-cond]");
    if (tg && matchMedia("(hover: hover)").matches) Stage.focusOn(tg.dataset.cond);
  });
  function customTerms(profile=state.profile) {
    return profile.custom.split(/[,，、;；\n]+/).map((s) => s.trim()).filter(Boolean);
  }
  /* 開場：已經設定過的人，直接給「開始掃描」 */
  function renderIntroActions() {
    const box = $("#introActions"); if (!box) return;
    const T = t(), names = profileNames();
    if (names.length) {
      box.innerHTML = `<button class="btn primary" type="button" data-go="scan"><span>${esc(T.introScan)}</span><span aria-hidden="true">→</span></button>
        <button class="btn" type="button" data-go="profile">${esc(T.introEdit)}</button>
        <p class="intro-mine">${family.people.length>1?esc(memberName(active))+" · ":""}${esc(T.introMine)}<b>${esc(names.slice(0, 4).join("、"))}${names.length > 4 ? ` ${fmt(T.andMore, { n: names.length - 4 })}` : ""}</b></p>`;
    } else {
      box.innerHTML = `<button class="btn primary" type="button" data-go="profile"><span>${esc(T.introCta)}</span><span aria-hidden="true">→</span></button>
        <span class="mono faint">${esc(T.introNote)}</span>`;
    }
    box.insertAdjacentHTML("beforeend", `<button class="link tour-link" type="button" data-tour-start>${esc(T.tour.again)}</button>`);
  }
  /* 掃描頁最上面：正在比對哪些項目；還沒選就提醒 */
  function renderScanProfile() {
    const box = $("#scanProfile"); if (!box) return;
    const T = t(), names = profileNames();
    box.className = "scan-profile" + (names.length ? "" : " empty");
    box.innerHTML = names.length
      ? `<span>${esc(T.checkingFor)}</span><b>${esc(names.slice(0, 3).join("、"))}${names.length > 3 ? ` ${fmt(T.andMore, { n: names.length - 3 })}` : ""}</b><button class="link" type="button" data-go="profile">${esc(T.change)}</button>`
      : `<span>${esc(T.noProfileWarn)}</span><button class="btn small primary" type="button" data-go="profile">${esc(T.goPick)}</button>`;
    if(family.people.length>1)box.insertAdjacentHTML("afterbegin",`<strong style="width:100%;overflow-wrap:anywhere">${esc(memberName(active))} · ${esc(fmt(T.familyScan,{n:family.people.length}))}</strong>`);
  }
  function profileNames() {
    const T = t();
    return [...state.profile.conds.map((k) => (T.cond[k] ? T.cond[k][0] : k)), ...customTerms()];
  }
  function updateCount() {
    const T = t();
    const names = [...state.profile.conds.map((k) => (T.cond[k] ? T.cond[k][0] : k)), ...customTerms()];
    const n = names.length;
    $("#profileCount").textContent = n ? fmt(T.profileCount, { n }) : T.profileNone;
    const pt = $("#pickedText");
    if (pt) { const head = fmt(T.pickedN, { n }), sep = (head.match(/[:：]\s*$/) || [""])[0];
      pt.innerHTML = n ? `<span class="pk-n">${esc(head.slice(0, head.length - sep.length))}</span><span class="pk-names">${esc(sep)}<b>${esc(names.slice(0, 3).join("、"))}${n > 3 ? "…" : ""}</b></span>` : esc(T.pickedNone); }
    if (pt && family.people.length>1) pt.prepend(memberName(active)+" · ");
    const cp = $("#clearProfile"); if (cp) cp.hidden = !n;
    renderScanProfile(); renderIntroActions();
    syncGlobe();
    updateHud();
  }
  function saveProfile() { persistFamily(); updateCount(); }
  $("#profile").addEventListener("click", (e) => {
    const ex = e.target.closest("[data-extra]"), fr = e.target.closest("[data-free]");
    const ux = e.target.closest("[data-unextra]"), uf = e.target.closest("[data-unfree]");
    if (e.target.closest("#clearProfile")) {
      const backup = JSON.parse(JSON.stringify(state.profile));
      const owner=active;
      const n = profileNames().length;
      state.profile = { conds: [], custom: "" }; saveProfile(); renderProfile();
      if (state.lastResult) runCheck({ silent: true });
      toast(fmt(t().cleared, { n }), t().undo, () => {
        if(active!==owner)return;
        state.profile = backup; saveProfile(); renderProfile();
        if (state.lastResult) runCheck({ silent: true });
      });
      return;
    }
    if (ex) { addExtra(ex.dataset.extra); $("#extraInput").value = ""; return; }
    if (fr) { addFree($("#extraInput").value); $("#extraInput").value = ""; return; }
    if (ux) { state.profile.conds = state.profile.conds.filter((k) => k !== ux.dataset.unextra); saveProfile(); renderExtras(); if (state.lastResult) runCheck({ silent: true }); return; }
    if (uf) { const l = customTerms(); l.splice(+uf.dataset.unfree, 1); state.profile.custom = l.join("、"); saveProfile(); renderExtras(); if (state.lastResult) runCheck({ silent: true }); return; }
    const opt = e.target.closest(".tag[data-cond]");
    if (opt) {
      if (suppressTagClick) { suppressTagClick = false; return; }
      if (opt.getAttribute("aria-pressed") !== "true") Stage.flyFrom(opt.dataset.cond, opt.getBoundingClientRect());
      toggleCond(opt.dataset.cond);
    }
  });

  /* 用滑鼠把標籤「拖」進盤子（觸控螢幕直接點就會飛進去） */
  let suppressTagClick = false, tagDrag = null;
  $("#profile").addEventListener("pointerdown", (e) => {
    const tg = e.target.closest(".tag[data-cond]");
    if (!tg || e.pointerType === "touch" || e.button !== 0) return;
    tagDrag = { tg, x: e.clientX, y: e.clientY, ghost: null };
  });
  addEventListener("pointermove", (e) => {
    if (!tagDrag) return;
    if (!tagDrag.ghost) {
      if (Math.hypot(e.clientX - tagDrag.x, e.clientY - tagDrag.y) < 8) return;
      const g = tagDrag.tg.cloneNode(true); g.className = "tag drag-ghost"; document.body.appendChild(g);
      tagDrag.ghost = g; document.body.classList.add("tag-dragging");
    }
    tagDrag.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%) rotate(-4deg)`;
    $("#plate").classList.toggle("drop-hot", overPlate(e));
  });
  addEventListener("pointerup", (e) => {
    if (!tagDrag) return;
    const { tg, ghost } = tagDrag; tagDrag = null;
    if (!ghost) return;
    const k = tg.dataset.cond, hit = overPlate(e);
    if (hit) {
      if (tg.getAttribute("aria-pressed") !== "true") { Stage.flyFrom(k, ghost.getBoundingClientRect()); toggleCond(k); }
      else Stage.spinTo(k);
    }
    ghost.remove(); document.body.classList.remove("tag-dragging"); $("#plate").classList.remove("drop-hot");
    suppressTagClick = true; setTimeout(() => (suppressTagClick = false), 50);
  });
  function overPlate(e) { const r = $("#plate").getBoundingClientRect(); return Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) < r.width / 2; }

  /* 手機底部選單：我的清單／掃描／紀錄（和一般 App 一樣，拇指搆得到） */
  function syncTabbar() {
    const his = scene === "result" && $('[data-tab="his"]')?.getAttribute("aria-selected") === "true";
    const cur = his ? "his" : scene === "profile" ? "profile" : scene === "intro" ? "" : "scan";
    document.querySelectorAll("[data-tabbar]").forEach((b) => b.setAttribute("aria-current", String(b.dataset.tabbar === cur)));
  }
  $("#tabbar").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tabbar]"); if (!b) return;
    const k = b.dataset.tabbar;
    if (k === "his") { goScene("result"); showTab("his"); }
    else if (k === "scan" && scene === "scan") { setMode(null); }
    else goScene(k);
    syncTabbar();
  });
  document.addEventListener("click", (e) => { if (e.target.closest("[data-tab]")) setTimeout(syncTabbar, 0); });

  /* 轉盤也能用鍵盤轉 */
  $("#plate").tabIndex = 0;
  $("#plate").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault(); Stage.nudge(e.key === "ArrowRight" ? 1 : -1);
  });

  /* ---------------- 小查帶路教學 ---------------- */
  let tourDone = false;
  try { tourDone = localStorage.getItem("cl_tour_done") === "1"; } catch { /* 無痕 */ }
  function startTour() {
    const step = (scene, key, target, more) => ({ scene, target, text: () => t().tour[key], label: (k) => t().tour[k], ...more });
    goScene("profile");
    Tour.start([
      step("profile", "s1", "#profile .tags", { waitFor: "pick" }),
      step("profile", "s2", "#plate", { waitFor: "spin", round: true }),
      step("profile", "s3", '#profile [data-go="scan"]', { waitOnly: true }),
      step("scan", "s4", "#trySample", { waitOnly: true }),
      step("result", "s5", "#resultBody .verdict"),
    ], () => { tourDone = true; try { localStorage.setItem("cl_tour_done", "1"); } catch { /* 無痕 */ } });
  }
  document.addEventListener("click", (e) => { if (e.target.closest("[data-tour-start]")) startTour(); });

  /* 轉盤轉到哪一張，小查就念哪一張 */
  Stage.onSpin(() => Tour.notify("spin"));
  Stage.onFront((id) => {
    const T = t(), r = state.lastResult, B = T.buddy;
    const name = id.startsWith("custom:") ? id.slice(7) : T.cond[id] ? T.cond[id][0] : id;
    // 結果頁不顯示轉盤（Codex 的版面），轉盤自動轉動時不要蓋掉結果卡上小查的話
    if (scene === "result" && getComputedStyle($("#plateWrap")).display === "none") return;
    if (scene === "result" && r) {
      const h = r.hits.find((x) => x.key === id || "custom:" + x.name === id);
      Stage.say(h ? fmt(B.frontHit, { who: name, what: h.items.slice(0, 3).map((i) => i.text).join("、") }) : fmt(B.frontClear, { who: name }), true);
    } else {
      const why = id.startsWith("custom:") ? B.frontCustom : T.cond[id] ? T.cond[id][2] : "";
      Stage.say(`${name}：${why}`, true);
    }
  });
  /* 戳小查：換一句小提示 */
  let tipI = 0;
  $("#bun").addEventListener("click", () => { const tips = t().buddy.tips; Stage.say(tips[tipI++ % tips.length], true); });

  /* 把照片拖進視窗：直接交給小查辨識 */
  let dragDepth = 0;
  const hasFile = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
  addEventListener("dragenter", (e) => { if (!hasFile(e)) return; dragDepth++; document.body.classList.add("file-over"); });
  addEventListener("dragleave", (e) => { if (!hasFile(e)) return; if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove("file-over"); } });
  addEventListener("dragover", (e) => { if (hasFile(e)) e.preventDefault(); });
  addEventListener("drop", (e) => {
    if (!hasFile(e)) return;
    e.preventDefault(); dragDepth = 0; document.body.classList.remove("file-over");
    const f = [...e.dataTransfer.files].find((x) => x.type.startsWith("image/"));
    if (f) { state.pendingBarcode = null; loadPhoto(f); }
  });

  /* 結果同步到星球：命中的點變色、震波、轉到最嚴重的點 */
  function syncResult(r, fresh) {
    if(r && (fresh || $("#plate .stamp")?.textContent!==t().stamp[r.verdict])) Stage.stamp(r.verdict,t().stamp[r.verdict]);
    if (fresh && r) {
      // 手機震動回饋：有問題震兩下、要留意震一下
      const buzz = { danger: [40, 70, 40], caution: [30], safe: [12] }[r.verdict];
      if (buzz && navigator.vibrate && !reduceMotion) try { navigator.vibrate(buzz); } catch { /* 不支援 */ }
    }
    Stage.setMood(r && r.verdict !== "none" ? r.verdict : "idle");
    Stage.setResult(r ? r.hits.map((h) => (h.key === "custom" ? { ...h, key: "custom:" + h.name } : h)) : [], fresh);
    // 成分星軌：命中的成分排在前面，其餘依出現順序
    if (r) {
      const seen = new Set(), list = [];
      for (const tk of r.tokens) {
        if (tk.ctx === "neg" || seen.has(tk.token)) continue;
        seen.add(tk.token);
        const cls = r.tokenSev.get(tk.token) || "";
        const sev = tk.ctx === "maybe" ? (cls ? "maybe" : "") : cls === "maybe" ? "" : cls;
        const same = list.find((x) => x.text === tk.text);
        const targets = sev ? [...(r.tokenConds.get(tk.token) || [])] : [];
        if (same) {   // 同一個寫法對應多個標準詞（例如「味精」），合併成一顆
          same.targets = [...new Set([...same.targets, ...targets])];
          if (SEV_RANK[sev] < SEV_RANK[same.sev]) { same.sev = sev; same.tok = tk.token; }
          continue;
        }
        list.push({ tok: tk.token, text: tk.text, sev, targets });
      }
      // 自己輸入的成分命中時，也連到盤緣那張貼紙
      for (const h of r.hits.filter((x) => x.key === "custom")) for (const it of h.items) {
        const c = list.find((x) => x.text === it.text || it.text.includes(x.text) || x.text.includes(it.text));
        if (c) { c.targets = [...new Set([...c.targets, "custom:" + h.name])]; c.sev = "danger"; }
      }
      list.sort((a, b) => SEV_RANK[a.sev] - SEV_RANK[b.sev]);
      Stage.setIngredients(list);
    }
    updateHud();
  }

  /* ---------------- 拍照：影像前處理 ---------------- */
  const photo = { request: 0, src: null, rotation: 0, crop: null };
  const photoCanvas = $("#photoCanvas");

  async function loadPhoto(file) {
    if (!file) return;
    if(ocrBusy) stopReading();
    const request = ++revision;
    const loadId = ++photo.request;
    $("#checkBtn").disabled = true;
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch {
      try { bmp = await createImageBitmap(file); }
      catch {
        if(request===revision) toast(t().badImage);
        return;
      }
    }
    finally { if (photo.request === loadId) $("#checkBtn").disabled = false; }
    if (request !== revision) { bmp.close(); return; }
    const pending = state.pendingBarcode, name = state.productName;
    resetProduct();
    if (pending) { state.pendingBarcode = pending; state.productName = name; }
    drag=null; photo.src = bmp;photo.autoTurn=false; photo.rotation = 0; photo.crop = null;
    state.source = "photo";
    state.offAllergens = []; state.offTraces = [];
    setMode("photo");
    if (scene !== "scan") goScene("scan");
    drawPhoto();
    // Claude 可在此讀取取景提示，決定是否先讓使用者重拍。
    try { photo.quality = LabelData.inspect(bmp); } catch { photo.quality = null; }
    $("#cropHint").textContent = t().cropHint;
    runOcr();
  }
  $("#cameraInput").addEventListener("change", (e) => { state.pendingBarcode = null; loadPhoto(e.target.files[0]); e.target.value = ""; });
  $("#fallbackInput").addEventListener("change", (e) => { loadPhoto(e.target.files[0]); e.target.value = ""; });
  $("#galleryInput").addEventListener("change", (e) => { state.pendingBarcode = null; loadPhoto(e.target.files[0]); e.target.value = ""; });

  /* 把原圖依旋轉角度畫到指定 canvas，長邊限制在 maxSide */
  function renderRotated(target, maxSide) {
    const img = photo.src;
    const rot = photo.rotation % 360;
    const swap = rot === 90 || rot === 270;
    const w0 = swap ? img.height : img.width, h0 = swap ? img.width : img.height;
    const scale = Math.min(1, maxSide / Math.max(w0, h0));
    target.width = Math.round(w0 * scale); target.height = Math.round(h0 * scale);
    const ctx = target.getContext("2d");
    ctx.save();
    ctx.translate(target.width / 2, target.height / 2);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.scale(scale, scale);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore();
  }
  function drawPhoto() { renderRotated(photoCanvas, 1400); showCrop(); }
  $("#rotateBtn").addEventListener("click", () => { if(ocrBusy) stopReading(); photo.autoTurn=false;photo.rotation = (photo.rotation + 90) % 360; photo.crop = null; drawPhoto(); });
  $("#resetCropBtn").addEventListener("click", () => { photo.crop = null; showCrop(); $("#cropHint").textContent = t().cropHint; });

  /* 框選範圍（以 0~1 比例記錄，與顯示大小無關） */
  const pStage = $("#photoStage"), cropBox = $("#cropBox");
  let drag = null;
  function rel(e) {
    const r = photoCanvas.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  }
  pStage.addEventListener("pointerdown", (e) => { if (!photo.src) return; pStage.setPointerCapture(e.pointerId); drag = rel(e); photo.crop = null; });
  pStage.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const p = rel(e);
    photo.crop = { x: Math.min(drag.x, p.x), y: Math.min(drag.y, p.y), w: Math.abs(p.x - drag.x), h: Math.abs(p.y - drag.y) };
    showCrop();
  });
  pStage.addEventListener("pointercancel", () => {
    drag=null; photo.crop=null; showCrop(); $("#cropHint").textContent=t().cropHint;
  });
  pStage.addEventListener("pointerup", () => {
    drag = null;
    if (photo.crop && (photo.crop.w < 0.04 || photo.crop.h < 0.03)) photo.crop = null;
    showCrop();
    $("#cropHint").textContent = photo.crop ? t().cropDone : t().cropHint;
  });
  function showCrop() {
    const c = photo.crop;
    cropBox.hidden = !c;
    if (!c) return;
    Object.assign(cropBox.style, { left: c.x * 100 + "%", top: c.y * 100 + "%", width: c.w * 100 + "%", height: c.h * 100 + "%" });
  }

  /* 傳統影像處理：灰階 → 對比拉伸 → （可選）Otsu 自動門檻二值化 */
  // 對橫排文字估計傾斜：在縮圖上比較不同行斜率的水平投影集中程度。
  function deskew(full,x,y,w,h){
    if(w<130||h<32)return null;
    const k=Math.min(1,850/Math.max(w,h));
    const small=document.createElement("canvas");
    const W=small.width=Math.round(w*k), H=small.height=Math.round(h*k);
    const g=small.getContext("2d",{willReadFrequently:true});
    g.drawImage(full,x,y,w,h,0,0,W,H);
    const d=g.getImageData(0,0,W,H).data;
    const xs=[],ys=[];
    for(let j=2;j<H-2;j++)for(let i=1;i<W-1;i++){
      const p=(j*W+i)*4+1;
      if(Math.abs(d[p-W*4]-d[p+W*4])>64){xs.push(i);ys.push(j);}
    }
    if(xs.length<120||xs.length>100000)return null;
    const rows=new Uint16Array(H+200);
    function score(slope){
      rows.fill(0);
      for(let i=0;i<xs.length;i++)rows[Math.round(ys[i]-xs[i]*slope)+100]++;
      let sum=0;
      for(const n of rows)sum+=n*n;
      return sum;
    }
    const base=score(0);
    let best=base,slope=0;
    for(let n=-24;n<=24;n++){
      const a=n*.004, val=score(a);
      if(val>best){slope=a;best=val;}
    }
    if(best<base*1.13||Math.abs(slope)<.007)return null;
    const angle=-Math.atan(slope);
    const c=document.createElement("canvas");
    c.width=Math.ceil(w+h*Math.abs(slope));c.height=Math.ceil(h+w*Math.abs(slope));
    const ctx=c.getContext("2d");
    // 用四角的背景亮度填滿轉正後的邊緣，避免陰影形成額外假筆畫。
    const bg=ctx.createLinearGradient(0,0,c.width,0);
    for(const pos of [0,1]){
      const left=pos*(W-1);
      const level=Math.round((d[4*left+1]+d[4*((H-1)*W+left)+1])/2);
      bg.addColorStop(pos,"rgb("+level+","+level+","+level+")");
    }
    ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);
    ctx.translate(c.width/2,c.height/2);ctx.rotate(angle);
    ctx.drawImage(full,x,y,w,h,-w/2,-h/2,w,h);
    return c;
  }

  function preprocess(method = "local") {
    let full = document.createElement("canvas");
    renderRotated(full, 3000);
    const c = photo.crop || { x: 0, y: 0, w: 1, h: 1 };
    let sx = Math.round(c.x * full.width), sy = Math.round(c.y * full.height);
    let sw = Math.max(1, Math.round(c.w * full.width)), sh = Math.max(1, Math.round(c.h * full.height));
    // 按字高調整解析度，避免短標籤被放大過頭，也限制長條照片的記憶體。
    const straight = $("#enhanceToggle").checked && deskew(full,sx,sy,sw,sh);
    if(straight){full=straight;sx=sy=0;sw=full.width;sh=full.height;}
    state.printed = null;
    state.charPx = estimateCharPx(full, sx, sy, sw, sh);
    const target = method === "sharp" ? 52 : method === "restore" ? 27 : $("#ocrLang").value === "eng" ? 32 : 40;
    const scale = Math.min(2.6, 2560 / Math.max(sw, sh), Math.sqrt(3200000 / (sw * sh)),
      state.charPx ? Math.max(0.65, target / state.charPx) : Math.max(1, 1150 / sw));
    const out = $("#processedCanvas");
    out.width = Math.max(1,Math.round(sw * scale)); out.height = Math.max(1,Math.round(sh * scale));
    const ctx = out.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(full, sx, sy, sw, sh, 0, 0, out.width, out.height);

    const img = ctx.getImageData(0, 0, out.width, out.height);
    const d = img.data, n = d.length / 4;
    const gray = new Uint8ClampedArray(n);
    const hist = new Uint32Array(256);
    let vivid = 0;
    for (let i = 0; i < n; i++) {
      if (i % 16 === 0) {
        const r=d[i*4], green=d[i*4+1], b=d[i*4+2];
        if (Math.max(r,green,b)-Math.min(r,green,b)>90) vivid++;
      }
      const g = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) | 0;
      gray[i] = g; hist[g]++;
    }
    // 高彩度整包照片的裝飾、條碼與多欄文字不適合視為單一文字區。
    state.colorPage = !photo.crop && $("#enhanceToggle").checked && n>800000 && vivid*16>n*.55;
    // 對比拉伸：把第 1% 與第 99% 亮度拉到 0~255
    let lo = 0, hi = 255, acc = 0;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > n * 0.01) { lo = v; break; } }
    acc = 0;
    for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > n * 0.01) { hi = v; break; } }
    const range = Math.max(1, hi - lo);
    const stretched = new Uint8ClampedArray(n);
    const h2 = new Uint32Array(256);
    for (let i = 0; i < n; i++) { const v = ((gray[i] - lo) * 255) / range; stretched[i] = v; h2[stretched[i]]++; }

    // 若背景比文字暗（深色包裝），先反相成白底黑字
    let dark = 0; for (let i = 0; i < n; i++) if (stretched[i] < 128) dark++;
    const lean = polarity(stretched, out.width, out.height), invert = Math.abs(lean) > 0.04 ? lean < 0 : dark > n * 0.55;
    if (invert) { for (let i = 0; i < n; i++) stretched[i] = 255 - stretched[i]; h2.reverse(); }

    // 對焦不清楚的照片：先二值化會把糊在一起的筆畫變成雜點，改成銳化後的灰階交給引擎判斷。
    if (method === "local") state.sharpness = edgeSharpness(stretched, out.width, out.height);
    const glyph = Math.max(12, Math.round((state.charPx || 26) * scale)), clean = $("#enhanceToggle").checked;
    const even = clean && !state.colorPage ? evenPaper(stretched, out.width, out.height, glyph * 1.6) : null, paper = even || stretched;
    const flat = even ? notText(even, out.width, out.height, glyph, state.charPx && state.charPx < 14) : null;
    if (method === "sharp") {
      const strong = unsharp(paper, out.width, out.height, state.charPx ? (state.charPx * scale) / 17 : 3, 5);
      for (let i = 0; i < n; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = flat?.[i] ? 255 : strong[i]; d[i * 4 + 3] = 255; }
      ctx.putImageData(img, 0, 0);
      return out;
    }

    // 第二種讀法：失焦還原（維納反卷積）後放大；輕微的只做溫和銳化。兩次結果再逐項合併。
    if (method === "restore") {
      const clear = wiener(paper, out.width, out.height, state.charPx ? Math.min(3, state.charPx * scale * 0.066) : 1.8, 0.01);
      for (let i = 0; i < n; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = flat?.[i] ? 255 : clear[i]; d[i * 4 + 3] = 255; }
      const small = document.createElement("canvas"); small.width = out.width; small.height = out.height; small.getContext("2d").putImageData(img, 0, 0);
      const k = Math.min(1.95, 2560 / Math.max(out.width, out.height)); out.width = Math.round(small.width * k); out.height = Math.round(small.height * k);
      ctx.imageSmoothingQuality = "high"; ctx.drawImage(small, 0, 0, out.width, out.height);
      return out;
    }
    if (method === "mild") {
      const soft = unsharp(paper, out.width, out.height, 3, 2.5);
      for (let i = 0; i < n; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = flat?.[i] ? 255 : soft[i]; d[i * 4 + 3] = 255; }
      ctx.putImageData(img, 0, 0);
      return out;
    }

    // 明暗不均的標籤採局部閾值，均勻底色採全域閾值。
    const shades=[];
    for(let y=0;y<6;y++)for(let x=0;x<6;x++){
      let peak=0;
      for(let j=Math.floor(y*out.height/6);j<(y+1)*out.height/6;j+=3)
        for(let i=Math.floor(x*out.width/6);i<(x+1)*out.width/6;i+=3)
          peak=Math.max(peak,stretched[j*out.width+i]);
      shades.push(peak);
    }
    shades.sort((a,b)=>a-b);
    if ($("#enhanceToggle").checked && method === "local" && (straight || shades[31]-shades[4]>38)) {
      // Sauvola 區域門檻：每個像素用周圍一塊區域的平均與標準差決定黑白。
      // 照片有反光、陰影、底色不均時，全域門檻會把小字整片洗掉，區域門檻能保留下來。
      sauvola(stretched, out.width, out.height, d);
      if (flat) for (let i = 0; i < n; i++) if (flat[i]) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255;
      ctx.putImageData(img, 0, 0);
      return out;
    }
    let threshold = -1;
    if ($("#enhanceToggle").checked) {
      // Otsu：找讓前景／背景「類間變異數」最大的門檻
      let sum = 0; for (let v = 0; v < 256; v++) sum += v * h2[v];
      let sumB = 0, wB = 0, best = 0;
      for (let v = 0; v < 256; v++) {
        wB += h2[v]; if (!wB) continue;
        const wF = n - wB; if (!wF) break;
        sumB += v * h2[v];
        const mB = sumB / wB, mF = (sum - sumB) / wF;
        const between = wB * wF * (mB - mF) ** 2;
        if (between > best) { best = between; threshold = v; }
      }
    }
    for (let i = 0; i < n; i++) {
      let v = stretched[i];
      if (flat?.[i]) v = 255; else if (threshold >= 0) v = v > threshold ? 255 : 0;
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }

  /* 筆畫邊緣有多俐落：最強的邊緣處，一個像素的落差佔整段明暗變化的比例（橫、直取較好的） */
  function edgeSharpness(g, W, H) {
    const axis = (step, line, len, count) => {
      const hist = new Uint32Array(256), list = [];
      for (let pass = 0; pass < 2; pass++) {
        let cut = 0;
        if (pass) { let acc = 0, all = hist.reduce((x, y) => x + y, 0); for (let v = 255; v > 0; v--) { acc += hist[v]; if (acc > all * 0.04) { cut = v * 0.7; break; } } if (cut < 25) return 1; }
        for (let j = 2; j < count - 2; j += 3) for (let i = 0; i < len - 4; i += 2) {
          const p = j * line + i * step; let lo = 255, hi = 0, one = 0;
          for (let q = 0; q < 5; q++) { const v = g[p + q * step]; if (v < lo) lo = v; if (v > hi) hi = v; if (q) one = Math.max(one, Math.abs(v - g[p + (q - 1) * step])); }
          if (!pass) hist[hi - lo]++; else if (hi - lo > cut) list.push(one / (hi - lo));
        }
      }
      list.sort((x, y) => x - y); return list.length > 50 ? list[list.length >> 1] : 1;
    };
    return Math.max(axis(1, W, W, H), axis(W, 1, H, W));
  }
  /* 白底黑字還是黑底白字：文字一定比紙少，所以看每一小區塊的平均偏向亮還是暗，對比越強的區塊票越重。
     不能只數整張的暗點，桌面或陰影暗就會誤判。回傳正數＝白底黑字。 */
  function polarity(g, W, H) {
    const cw = Math.max(4, Math.round(W / 26)), h = new Uint32Array(256); let vote = 0, total = 0;
    for (let y = 0; y + cw <= H; y += cw) for (let x = 0; x + cw <= W; x += cw) {
      h.fill(0); let n = 0, s = 0; for (let j = y; j < y + cw; j += 2) for (let i = x; i < x + cw; i += 2) { const v = g[j * W + i]; h[v]++; s += v; n++; }
      let acc = 0, lo = 0, hi = 255; for (; lo < 255; lo++) { acc += h[lo]; if (acc > n * 0.04) break; } acc = 0; for (; hi > 0; hi--) { acc += h[hi]; if (acc > n * 0.04) break; }
      const c = hi - lo; if (c < 34) continue;
      const lean = (s / n - (hi + lo) / 2) / c; vote += lean * c * c; total += c * c * 0.5;
    }
    return total ? vote / total : 0;
  }
  /* 去底色：分格取較亮的值當作紙的顏色，除掉之後陰影、桌面、有色紙都變成均勻的白 */
  function evenPaper(g, W, H, cell) {
    const cw = Math.max(2, Math.ceil(W / cell)), ch = Math.max(2, Math.ceil(H / cell)), top = new Float32Array(cw * ch), h = new Uint32Array(256);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      h.fill(0); let n = 0;
      for (let j = Math.floor((y * H) / ch); j < Math.floor(((y + 1) * H) / ch); j += 2) for (let i = Math.floor((x * W) / cw); i < Math.floor(((x + 1) * W) / cw); i += 2) { h[g[j * W + i]]++; n++; }
      let acc = 0, v = 255; for (; v > 0; v--) { acc += h[v]; if (acc >= n * 0.2) break; } top[y * cw + x] = Math.max(40, v);
    }
    const out = new Uint8ClampedArray(g.length);
    for (let y = 0; y < H; y++) {
      const fy = Math.max(0, Math.min(ch - 1, ((y + 0.5) * ch) / H - 0.5)), y0 = Math.floor(fy), y1 = Math.min(ch - 1, y0 + 1), b = fy - y0;
      for (let x = 0; x < W; x++) {
        const fx = Math.max(0, Math.min(cw - 1, ((x + 0.5) * cw) / W - 0.5)), x0 = Math.floor(fx), x1 = Math.min(cw - 1, x0 + 1), a = fx - x0;
        const paper = (top[y0 * cw + x0] * (1 - a) + top[y0 * cw + x1] * a) * (1 - b) + (top[y1 * cw + x0] * (1 - a) + top[y1 * cw + x1] * a) * b;
        out[y * W + x] = (g[y * W + x] / paper) * 272;
      }
    }
    return out;
  }
  /* 只留文字：先抹掉細雜點，把墨塊一塊一塊標出來，大小像字的才保留；
     標籤邊框、圖案、桌面紋理不是字的尺寸，之後整片塗白，才不會被讀成一堆亂碼 */
  function notText(paper, W, H, glyph, tiny) {
    const R = Math.max(1, Math.round(glyph * 0.05)), N = W * H, t = new Float32Array(N), s0 = new Uint8Array(N), ink = new Uint8Array(N), n = 2 * R + 1;
    for (let y = 0; y < H; y++) { let s = 0; const r = y * W; for (let i = -R; i <= R; i++) s += paper[r + Math.max(0, i)]; for (let x = 0; x < W; x++) { t[r + x] = s / n; s += paper[r + Math.min(W - 1, x + R + 1)] - paper[r + Math.max(0, x - R)]; } }
    for (let x = 0; x < W; x++) { let s = 0; for (let i = -R; i <= R; i++) s += t[Math.max(0, i) * W + x]; for (let y = 0; y < H; y++) { const v = s / n; ink[y * W + x] = v; s0[y * W + x] = v < 205 ? 1 : 0; s += t[Math.min(H - 1, y + R + 1) * W + x] - t[Math.max(0, y - R) * W + x]; } }
    const stack = new Int32Array(N), blobs = [];
    for (let p = 0; p < N; p++) {
      if (s0[p] !== 1) continue;
      let top = 0, x0 = W, x1 = 0, y0 = H, y1 = 0, area = 0, dark = 255; stack[top++] = p; s0[p] = 2;
      while (top) {
        const c = stack[--top], x = c % W, y = (c - x) / W; area++; if (ink[c] < dark) dark = ink[c];
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x && s0[c - 1] === 1) { s0[c - 1] = 2; stack[top++] = c - 1; } if (x < W - 1 && s0[c + 1] === 1) { s0[c + 1] = 2; stack[top++] = c + 1; }
        if (y && s0[c - W] === 1) { s0[c - W] = 2; stack[top++] = c - W; } if (y < H - 1 && s0[c + W] === 1) { s0[c + W] = 2; stack[top++] = c + W; }
      }
      if (area >= 6 && dark < 178) blobs.push({ x0, x1, y0, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, area });
    }
    // 字高估錯時（雜點太多）用墨塊自己的高度修正
    const hs = blobs.filter((b) => b.h >= 6 && b.h < H * 0.3 && b.w < W * 0.3).map((b) => b.h).sort((p, q) => p - q);
    if (hs.length < 6) return null;
    const own = hs[Math.floor(hs.length * 0.8)] * 1.05, g = own > glyph * 1.7 ? own : glyph;
    if (tiny && g === glyph) return null;   // 真的是極小字：筆畫太細，寧可保留雜點也不能塗掉字
    const keep = blobs.filter((b) => b.h <= g * 2 && b.w <= Math.max(g * 9, W * 0.35) && Math.max(b.w, b.h) >= g * 0.12 && !(b.w > g * 2.5 && b.h < g * 0.25) && !(b.h > g * 1.4 && b.w < g * 0.14));
    if (keep.length < 6) return null;
    const mask = new Uint8Array(N).fill(1), pad = Math.round(g * 0.3);
    for (const b of keep) for (let y = Math.max(0, b.y0 - pad); y <= Math.min(H - 1, b.y1 + pad); y++) mask.fill(0, y * W + Math.max(0, b.x0 - pad), y * W + Math.min(W - 1, b.x1 + pad) + 1);
    return mask;
  }
  /* 維納反卷積：失焦近似高斯模糊，在頻率域把被壓低的細節放大回來，noise 控制雜訊放大的上限 */
  function fft(re, im, n, inv) {
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) {
      const h = len >> 1, a = ((inv ? 2 : -2) * Math.PI) / len, C = new Float32Array(h), S = new Float32Array(h); for (let k = 0; k < h; k++) { C[k] = Math.cos(a * k); S[k] = Math.sin(a * k); }
      for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) { const p = i + k, q = p + h, x = re[q] * C[k] - im[q] * S[k], y = re[q] * S[k] + im[q] * C[k]; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; }
    }
  }
  function wiener(g, W, H, sigma, noise) {
    const pow = (v) => { let n = 1; while (n < v) n <<= 1; return n; }, pad = 24, PW = pow(W + pad * 2), PH = pow(H + pad * 2);
    const re = new Float32Array(PW * PH), im = new Float32Array(PW * PH), edge = (v, n) => { v -= pad; if (v < 0) v = -v; if (v >= n) v = 2 * n - 2 - v; return Math.max(0, Math.min(n - 1, v)); };
    for (let y = 0; y < PH; y++) { const r = edge(y, H) * W; for (let x = 0; x < PW; x++) re[y * PW + x] = g[r + edge(x, W)]; }
    const rows = (inv) => { for (let y = 0; y < PH; y++) fft(re.subarray(y * PW, (y + 1) * PW), im.subarray(y * PW, (y + 1) * PW), PW, inv); };
    const cols = (inv) => { const a = new Float32Array(PH), b = new Float32Array(PH); for (let x = 0; x < PW; x++) { for (let y = 0; y < PH; y++) { a[y] = re[y * PW + x]; b[y] = im[y * PW + x]; } fft(a, b, PH, inv); for (let y = 0; y < PH; y++) { re[y * PW + x] = a[y]; im[y * PW + x] = b[y]; } } };
    rows(false); cols(false);
    const c = -2 * Math.PI * Math.PI * sigma * sigma, N = PW * PH;
    for (let y = 0; y < PH; y++) { const fy = Math.min(y, PH - y) / PH; for (let x = 0; x < PW; x++) { const fx = Math.min(x, PW - x) / PW, G = Math.exp(c * (fx * fx + fy * fy)), k = G / (G * G + noise) / N * (1 + noise); re[y * PW + x] *= k; im[y * PW + x] *= k; } }
    cols(true); rows(true);
    const out = new Uint8ClampedArray(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = re[(y + pad) * PW + x + pad];
    return out;
  }
  /* 把校正過的字列出來，讓使用者對照包裝 */
  const fixNote = () => (state.fixes?.length ? " " + fmt(t().fixedWords, { n: state.fixes.length }) + state.fixes.slice(0, 8).map((f) => `${f.from}→${f.to}`).join("、") : "");
  /* 反銳化遮罩：原圖加上「原圖 − 模糊圖」，用三次方框模糊近似高斯 */
  function unsharp(g, W, H, sigma, amount) {
    let a = Float32Array.from(g), b = new Float32Array(g.length);
    const pass = (src, dst, R, step, line, len, count) => {
      for (let j = 0; j < count; j++) { let s = 0; const at = (i) => src[j * line + Math.max(0, Math.min(len - 1, i)) * step];
        for (let i = -R; i <= R; i++) s += at(i);
        for (let i = 0; i < len; i++) { dst[j * line + i * step] = s / (2 * R + 1); s += at(i + R + 1) - at(i - R); } }
    };
    const smooth = (R) => { for (let k = 0; k < 3; k++) { pass(a, b, R, 1, W, W, H); pass(b, a, R, W, 1, H, W); } };
    smooth(Math.max(1, Math.round(sigma)));
    const out = new Uint8ClampedArray(g.length);
    for (let i = 0; i < g.length; i++) out[i] = g[i] + amount * (g[i] - a[i]);
    return out;
  }

  /* 估計照片裡「一個字有幾個像素高」：連通區塊標記（union-find）後取區塊高度的第 80 百分位。
   *   原圖解析度不夠時（例如網路上縮小過的圖，一個字只有十幾個像素），再好的 OCR 也很難認，先告訴使用者。 */
  function estimateCharPx(src, sx, sy, sw, sh) {
    const k = Math.min(1, 1400 / Math.max(sw, sh));
    const W = Math.max(1, Math.round(sw * k)), H = Math.max(1, Math.round(sh * k));
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(src, sx, sy, sw, sh, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data, n = W * H;
    const gray = new Uint8Array(n), hist = new Uint32Array(256);
    for (let i = 0; i < n; i++) { const v = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) | 0; gray[i] = v; hist[v]++; }
    let lo = 0, hi = 255, acc = 0;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > n * 0.01) { lo = v; break; } }
    acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > n * 0.01) { hi = v; break; } }
    const mid = (lo + hi) / 2;
    let dark = 0; for (let i = 0; i < n; i++) if (gray[i] < mid) dark++;
    const lean = polarity(gray, W, H), inkIsDark = Math.abs(lean) > 0.04 ? lean > 0 : dark < n / 2;
    if(language.value==="chi_tra" && hi-lo>115 && k===1 && $("#enhanceToggle").checked){
      const bits=new Uint8Array(n);
      // 依上下邊緣的局部底色調整門檻，減輕側光影響。
      for(let x=0;x<W;x++){
        const bg=(gray[x]+gray[x+(H-1)*W])/2;
        const cut=inkIsDark?(Math.max(bg,mid)+lo)*.5:(Math.min(bg,mid)+hi)*.5;
        for(let i=x;i<n;i+=W)bits[i]=(gray[i]<cut)===inkIsDark;
      }
      state.printed=PrintedLabel.read(bits,W,H);
    }
    // 水平列投影：優先估計整行字高，中文字的部件常分離。
    const rows = [];
    let start = -1, last = -1;
    for (let y=0;y<H;y++) {
      let count=0;
      for(let x=0;x<W;x++) if ((gray[y*W+x]<mid)===inkIsDark) count++;
      if(count>=Math.max(2,W*.009) && count<W*.82){
        if(start<0) start=y;
        last=y;
      }
      if(start>=0 && (y-last>2 || y===H-1)){
        if(last-start>=7 && last-start<104) rows.push(last-start+1);
        start=-1;
      }
    }
    if(rows.length && rows.reduce((a,b)=>a+b,0)>H*.12){
      rows.sort((a,b)=>a-b);
      return Math.round(rows[Math.floor(rows.length/2)]/k);
    }
    const parent = new Int32Array(n).fill(-1);
    const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if ((gray[i] < mid) !== inkIsDark) continue;
      parent[i] = i;
      if (x > 0 && parent[i - 1] >= 0) parent[find(i)] = find(i - 1);
      if (y > 0 && parent[i - W] >= 0) { const a = find(i), b = find(i - W); if (a !== b) parent[a] = b; }
    }
    const top = new Map();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (parent[i] < 0) continue;
      const r = find(i), b = top.get(r);
      if (!b) top.set(r, [y, y, x, x]); else { if (y > b[1]) b[1] = y; if (x < b[2]) b[2] = x; if (x > b[3]) b[3] = x; }
    }
    const hs = [];
    for (const [y0, y1, x0, x1] of top.values()) {
      const h = y1 - y0 + 1, w = x1 - x0 + 1;
      if (h >= 3 && w >= 2 && h < H / 12 && w < W / 12) hs.push(h);
    }
    if (hs.length < 6) return null;
    hs.sort((a, b) => a - b);
    const all = hs[Math.floor(hs.length * 0.8)], big = hs[Math.floor(hs.length * 0.97)] * 0.35, real = hs.filter((h) => h >= big);
    // 糊又有雜訊時，小雜點比字還多，會把字高估得太低：改看大塊的
    const solid = real[Math.floor(real.length * 0.8)];
    return Math.round((all / k < 14 && real.length < hs.length * 0.6 && solid > all * 1.8 ? solid : all) / k);
  }
  const TINY_PX = 18;

  /* Sauvola 二值化（滑動視窗：記憶體只用到一列的大小，手機也跑得動）
   *   T(x,y) = m · (1 + k · (s / 128 − 1))，m、s 是視窗內的平均與標準差 */
  function sauvola(src, W, H, outRGBA, k = 0.2) {
    const r = Math.max(7, Math.round(Math.min(W, H) / 70)) | 0;
    const colSum = new Float64Array(W), colSq = new Float64Array(W);
    const pS = new Float64Array(W + 1), pQ = new Float64Array(W + 1);
    const addRow = (y, sgn) => { const o = y * W; for (let x = 0; x < W; x++) { const v = src[o + x]; colSum[x] += sgn * v; colSq[x] += sgn * v * v; } };
    for (let y = 0; y <= Math.min(r, H - 1); y++) addRow(y, 1);
    for (let y = 0; y < H; y++) {
      if (y > 0) { if (y + r < H) addRow(y + r, 1); if (y - r - 1 >= 0) addRow(y - r - 1, -1); }
      const rows = Math.min(H - 1, y + r) - Math.max(0, y - r) + 1;
      for (let x = 0; x < W; x++) { pS[x + 1] = pS[x] + colSum[x]; pQ[x + 1] = pQ[x] + colSq[x]; }
      const o = y * W;
      for (let x = 0; x < W; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(W - 1, x + r), cnt = rows * (x1 - x0 + 1);
        const m = (pS[x1 + 1] - pS[x0]) / cnt;
        const sd = Math.sqrt(Math.max(0, (pQ[x1 + 1] - pQ[x0]) / cnt - m * m));
        const v = src[o + x] > m * (1 + k * (sd / 128 - 1)) ? 255 : 0;
        const j = (o + x) * 4;
        outRGBA[j] = outRGBA[j + 1] = outRGBA[j + 2] = v; outRGBA[j + 3] = 255;
      }
    }
  }

  /* =======================================================================
   * 拍照：全自動辨識
   *   1. 影像前處理（上面的 preprocess）
   *   2. Tesseract OSD（傳統引擎）偵測文字種類（漢字／假名／韓文／拉丁字母）與方向，自動轉正
   *   3. 依指定語言載入傳統引擎（OEM 0），整齊的繁中標籤先比對字形
   *   4. 保留辨識文字供使用者核對
   * ======================================================================= */
  const workers = new Map();
  const language = $("#ocrLang");
  language.value = store.get("cl_ocr_lang8","chi_tra");
  if (!language.value) language.value = "chi_tra";
  language.addEventListener("change", () => {
    store.set("cl_ocr_lang8",language.value);
    if (state.mode === "photo" && photo.src) $("#cropHint").textContent = t().langChanged;
  });
  let stopJob;
  function stopReading() {
    if (!ocrBusy) return;
    revision++; queuedPhoto=null;
    for(const w of workers.values()) w.then(x=>x.terminate()).catch(()=>{});
    workers.clear();
    FilmLabel.cancel(); stopJob?.();
    setProgress(0,t().stopped);
  }
  $("#stopOcr").addEventListener("click",stopReading);
  let ocrBusy = false, queuedPhoto = null;
  const prog = $("#ocrProgress");
  function setProgress(p, text, err) {
    prog.hidden = false;
    prog.querySelector("i").style.width = Math.round(p * 100) + "%";
    const el = prog.querySelector(".progress-text");
    el.textContent = text; el.classList.toggle("err", !!err);
  }
  function renderSteps(active, detail) {
    $("#ocrSteps").innerHTML = t().steps.map((s, i) =>
      `<li class="${i < active ? "done" : i === active ? "active" : ""}"><span>${esc(s)}</span>${i === 1 && detail ? `<em>${esc(detail)}</em>` : ""}</li>`).join("");
  }
  const langLabel = (lang) => lang.split("+").map((l) => t().langNames[l] || l).join("＋");

  async function getWorker(lang) {
    if (workers.has(lang)) return workers.get(lang);
    // 同時最多留住 OSD 加一個語言，省手機記憶體
    for (const [k, w] of workers) if (k !== "osd") { (await w).terminate(); workers.delete(k); }
    if (!window.Tesseract) await loadScript(TESSERACT_URL);
    const packed = window.localOCR?.(lang);
    const p = Tesseract.createWorker(packed?.languages || lang.split("+"), 0, {
      ...packed?.options,     // OEM 0 = 只用傳統引擎，不載入 LSTM 神經網路
      legacyCore: true, legacyLang: true,
      errorHandler: () => {},
      logger: (m) => {
        if(!workers.has(lang) || !ocrBusy) return;
        if (m.status === "recognizing text") setProgress(0.5 + m.progress * 0.45, fmt(t().ocrRunning, { p: Math.round(m.progress * 100) }));
        else if (/load/.test(m.status) && /language|traineddata/.test(m.status)) setProgress(0.1 + m.progress * 0.35, fmt(t().ocrLoadingLang, { lang: langLabel(lang), p: Math.round(m.progress * 100) }));
      },
    }).then(async (w) => { if (lang !== "osd") await w.setParameters({ preserve_interword_spaces: "1" }); return w; });
    workers.set(lang, p);
    p.catch(() => { if(workers.get(lang)===p) workers.delete(lang); });
    return p;
  }
  const SCRIPT_LANG = (script) => (/hangul/i.test(script) ? "kor" : /japanese|katakana|hiragana/i.test(script) ? "jpn" : /han/i.test(script) ? "chi_tra" : /latin/i.test(script) ? "eng" : null);

  const assist = LabelAssist.init({
    i18n:I18N,lang:()=>state.lang,recognize,
    commit(){
      revision++;
      state.weakRead=true;
      if(state.lastResult) invalidateResult();
      $("#reviewText").hidden=false;
      $("#reviewText").textContent=state.partial?t().filmReview:t().weakRead;
    },
    cancelRead(lang){
      const worker=workers.get(lang);
      if(worker){workers.delete(lang);worker.then(w=>w.terminate()).catch(()=>{});}
    }
  });

  // 英文標示常把營養表和成分並排。密集頁面由傳統引擎先分區。
  function englishPage(canvas) {
    const w = Math.min(canvas.width, 480), h = Math.min(canvas.height, 480);
    if (w < 160 || h < 160) return false;
    const sample = document.createElement("canvas");
    sample.width=w; sample.height=h;
    const ctx=sample.getContext("2d");
    ctx.drawImage(canvas,0,0,w,h);
    const data=ctx.getImageData(0,0,w,h).data;
    let dense=0;
    for (let y=0; y<h; y+=2) {
      let edges=0;
      for (let i=y*w*4+4; i<(y+1)*w*4; i+=4) {
        if (Math.abs(data[i]-data[i-4])>70) edges++;
      }
      if (edges>24) dense++;
    }
    return dense>=40;
  }

  async function recognize(canvas, lang, singleLine=false, colorPage=false) {
    const w = await getWorker(lang);
    const chinese=lang.startsWith("chi_"), square=chinese || lang==="jpn";
    const segment = !singleLine && ((lang==="eng" && englishPage(canvas)) || (chinese && colorPage));
    const { data } = await w.recognize(canvas, {
      tessedit_pageseg_mode: singleLine ? "7" : segment ? "3" : "6",
      // 日文和中文都是方塊字，拆字會把一個字拆成好幾塊
      textord_use_cjk_fp_model: square?"1":"0",
      chop_enable:square?"0":"1", enable_assoc:square?"0":"1"
    }, { text: true, blocks: !singleLine, hocr: false, tsv: false });
    const text = cleanOcr(data.text || "");
    const confidence = Number.isFinite(data.confidence) ? data.confidence : null;
    const lines=(data.blocks||[]).flatMap(b=>b.paragraphs||[]).flatMap(p=>p.lines||[])
      .map(l=>({text:cleanOcr(l.text||""),confidence:l.confidence,bbox:l.bbox})).filter(l=>l.text);
    return { text, lang, confidence, lines };
  }

  /* 認出的成分種類數（同一段文字的資料庫延伸項不重複算） */
  const readScore = (r) => new Set(Lexicon.tokenize(r.text || "").tokens.map((x) => x.start + ":" + x.end)).size;
  const latinShare = (s) => { const w = (s.match(/[a-z]/gi) || []).length, h = (s.match(/[぀-ヿ一-鿿가-힯]/g) || []).length; return w / Math.max(1, w + h * 2); };
  function poorRead(r) {
    if (!r.text || readScore(r) < 4 || latinShare(r.text) > 0.7) return true;
    return (r.confidence != null && r.confidence < 77) || (r.lines || []).some((l) => l.confidence != null && l.confidence < 65);
  }
  // 中文引擎讀日文包裝時，這幾個日文漢字還是會讀對，是最可靠的線索
  const JAPANESE_HINT = /原材料|[塩剤麦]/;
  async function reReadPlan(canvas, first) {
    if (JAPANESE_HINT.test(first.text || "")) return { lang: "jpn", rotation: 0 };
    if (latinShare(first.text || "") > 0.7 && readScore(first) >= 4) return { lang: "eng", rotation: 0 };
    const { data } = await (await getWorker("osd")).detect(canvas);
    const deg = Math.round(data.orientation_degrees || 0), turn = [90, 180, 270].includes(deg) && data.orientation_confidence >= (readScore(first) < 4 ? 0.1 : 0.9);
    const found = SCRIPT_LANG(data.script || ""), sure = data.script_confidence || 0;
    const lang = found === "eng" ? (sure >= 5 ? "eng" : null) : found === "kor" ? (sure >= 0.5 ? "kor" : null) : found;
    if (!turn && (!lang || lang === "chi_tra")) return null;
    return { lang: lang || "chi_tra", rotation: turn ? 360 - deg : 0 };
  }

  function showFilm(result){
    if(result.vertical){photo.rotation=270;photo.autoTurn=true;drawPhoto();}
    state.source="photo";state.partial=true;state.weakRead=true;state.charPx=null;
    $("#ingredientText").value=result.unique.join("、");
    assist.offer();
    $("#filmCheck").hidden=false;
    const review=$("#reviewText");
    review.textContent=t().filmReview;review.hidden=false;
    const {preview,x0,y0,size}=result;
    const strip=$("#filmStrip"),zoom=$("#filmZoom"),box=$("#filmTerms");
    strip.width=preview.width;strip.height=preview.height;
    const ctx=strip.getContext("2d");
    ctx.drawImage(preview,0,0);
    const processed=$("#processedCanvas");
    processed.width=preview.width;processed.height=preview.height;
    processed.getContext("2d").drawImage(preview,0,0);
    box.replaceChildren();
    for(const word of result.unique){
      const btn=document.createElement("button");
      btn.type="button";btn.textContent=word;btn.setAttribute("aria-pressed","false");
      btn.onclick=()=>{
        ctx.drawImage(preview,0,0);
        for(const child of box.children)child.setAttribute("aria-pressed",String(child===btn));
        ctx.lineWidth=4;ctx.strokeStyle="#ffeb60";
        const hits=result.list.filter(c=>c.word===word);
        for(const hit of hits)ctx.strokeRect(hit.x-x0-3,hit.line.t-y0-4,size*word.length+6,hit.line.h+8);
        zoom.scrollLeft=(hits[0].x-x0+size*word.length/2)*strip.clientWidth/strip.width-zoom.clientWidth/2;
      };
      box.appendChild(btn);
    }
    renderSteps(4);setProgress(1,t().filmDone,true);
  }

  async function runOcr() {
    if (!photo.src) return;
    if (ocrBusy) { queuedPhoto = photo.src; return; }
    assist.reset();
    ocrBusy = true; language.disabled=true;
    $(".check-row").hidden = $(".textfield").hidden = true;
    $("#ingredientText").value = "";
    state.partial=false;
    $("#reviewText").hidden = true; state.fixes = [];
    $("#filmCheck").hidden=true;$("#filmTerms").replaceChildren();
    invalidateResult();
    const job = ++revision;
    const btn = $("#ocrBtn"); btn.disabled = true;
    $("#stopOcr").hidden = false;
    const canceled = new Promise((_,reject) => { stopJob=()=>reject(new Error("cancel")); });
    canceled.catch(()=>{});
    const waitFor = task => Promise.race([task,canceled]);
    const timeout=setTimeout(()=>{ if(job===revision){stopReading();setProgress(0,t().readTimeout,true);} },45000);
    $("#sweep").hidden = false; Stage.setScanning(true); Stage.say(t().buddy.reading);
    try {
      renderSteps(0);
      setProgress(0.03, t().ocrLoadingLib);
      
      await new Promise(resolve=>requestAnimationFrame(resolve));
      if(job !== revision) return;
      if((!photo.rotation||photo.autoTurn) && !photo.crop && $("#enhanceToggle").checked && ["auto","chi_tra","chi_tra+eng"].includes(language.value)){
        setProgress(.08,t().filmWait);
        const film=await waitFor(FilmLabel.detect(photo.src).catch(()=>null));
        if(job!==revision)return;
        if(film){showFilm(film);return;}
      }
      let canvas = preprocess(), method = "local";
      // 沒對到焦（字夠大但邊緣很糊）就直接用銳化後的灰階讀，並一律提醒核對
      const blurry = !state.printed && $("#enhanceToggle").checked && state.charPx >= 14 && state.sharpness < (state.charPx >= 23 ? 0.41 : 0.375);
      if (blurry) { method = "sharp"; canvas = preprocess(method); }
      if (!state.printed && !window.Tesseract) await waitFor(loadScript(TESSERACT_URL));
      if (job !== revision) return;

      // 偵測文字種類與方向
      renderSteps(1);
      let lang = language.value === "auto" ? null : language.value, rotatedNow = false;
      if (!lang) try {
        const osd = await waitFor(getWorker("osd"));
        const { data } = await waitFor(osd.detect(canvas));
        if (job !== revision) return;
        lang = SCRIPT_LANG(data.script || "");
        const deg = Math.round(data.orientation_degrees || 0);
        if (!photo.crop && deg && [90, 180, 270].includes(deg) && (data.orientation_confidence ?? 3) > 1.5) {
          photo.rotation = (photo.rotation + 360 - deg) % 360; photo.crop = null;
          drawPhoto(); canvas = preprocess(method); rotatedNow = true;
        }
      } catch (err) { console.warn("OSD 偵測失敗，改用預設語言", err); }
      if(job !== revision) return;
      let primary = lang || "chi_tra";
      renderSteps(2, fmt(t().detected, { lang: langLabel(primary), rot: rotatedNow ? t().rotated : "" }));

      const startedAt = performance.now();
      let best = state.printed ? {text:cleanOcr(state.printed),confidence:null,lang:primary} : await waitFor(recognize(canvas, primary, false, state.colorPage));
      if (job !== revision) return;
      // 讀得不好才再試一次：由方向與文字種類偵測決定怎麼重讀，不是只看成分數就亂換語言。
      // 使用者自己框選、旋轉或指定其他語言時不介入；重讀結果一律提醒核對。
      let retried = false;
      const firstPick = language.value === "chi_tra";
      if (!state.printed && !photo.crop && !photo.rotation && firstPick && performance.now() - startedAt < 20000 && (poorRead(best) || JAPANESE_HINT.test(best.text))) {
        const plan = await waitFor(reReadPlan(canvas, best).catch(() => null));
        if (job !== revision) return;
        if (plan) {
          if (plan.rotation) { photo.rotation = plan.rotation; photo.autoTurn = true; drawPhoto(); canvas = preprocess(method); }
          renderSteps(2, fmt(t().detected, { lang: langLabel(plan.lang), rot: plan.rotation ? t().rotated : "" }));
          // 重讀太久就放棄，保留第一次的結果，不讓整次辨識逾時
          const limit = new Promise((done) => setTimeout(done, Math.max(4000, 38000 - (performance.now() - startedAt)), "late"));
          const again = await waitFor(Promise.race([recognize(canvas, plan.lang, false, state.colorPage), limit])).then((r) => {
            if (r !== "late") return r;
            const w = workers.get(plan.lang); workers.delete(plan.lang); w?.then((x) => x.terminate()).catch(() => {}); return null;
          }).catch((err) => { if (err.message === "cancel") throw err; return null; });
          if (job !== revision) return;
          if (again && readScore(again) > readScore(best)) { best = again; primary = plan.lang; retried = true; rotatedNow = !!plan.rotation; }
          else if (plan.rotation) { photo.rotation = 0; photo.autoTurn = false; drawPhoto(); }
        }
      }
      // 字形校正（glyph.js）；還有讀不懂的項目，就換一種前處理再讀一次，逐項合併
      let fixes = [];
      if (!state.printed && best.text && $("#enhanceToggle").checked) {
        const one = GlyphFix.correct(best.text); fixes = one.changes; best = { ...best, text: one.text };
        const spent = performance.now() - startedAt;
        if ((blurry || GlyphFix.unclear(one.text)) && !state.colorPage && spent < 16000) {
          setProgress(0.9, t().secondLook);
          const limit = new Promise((done) => setTimeout(done, Math.min(15000, 38000 - spent), "late"));
          const other = await waitFor(Promise.race([recognize(preprocess(blurry ? "restore" : "mild"), primary, false, false), limit])).then((r) => {
            if (r !== "late") return r;
            const w = workers.get(primary); workers.delete(primary); w?.then((x) => x.terminate()).catch(() => {}); return null;
          }).catch((err) => { if (err.message === "cancel") throw err; return null; });
          if (job !== revision) return;
          if (other?.text) { const two = GlyphFix.correct(other.text), text = GlyphFix.merge(one.text, two.text); fixes = [...one.changes, ...two.changes].filter((f) => text.includes(f.to)); best = { ...best, text }; }
        }
      }
      state.fixes = [...new Map(fixes.map((f) => [f.from, f])).values()];
      if (!best.text) { setProgress(1, state.charPx && state.charPx < TINY_PX ? t().tinyText : t().ocrEmpty, true); renderSteps(2); return; }

      renderSteps(3, fmt(t().detected, { lang: langLabel(primary), rot: rotatedNow ? t().rotated : "" }));
      $("#ingredientText").value = best.text;
      state.source = "photo";
      const tiny = !state.printed && !!state.charPx && state.charPx < TINY_PX;
      const lost = !tiny && !state.printed && GlyphFix.lost(best.text);
      setProgress(1, tiny ? t().tinyText : lost ? t().tooBlurry : t().ocrDone, tiny || lost);
      renderSteps(4, fmt(t().detected, { lang: langLabel(primary), rot: rotatedNow ? t().rotated : "" }));
      if (scene === "scan" && state.mode === "photo") {
        // OCR 中無法解讀的完整片段可能就是漏掉的目標；保留原文並請使用者核對。
        const parts=best.text.split(/[、,，;；。:\n]/).map(v=>v.trim()).filter(v=>/[一-鿿]/.test(v));
        const incomplete=parts.length>=3 && parts.some(v=>! /^(成分|原料|過敏原|配料|內容物)$/.test(v) && !Lexicon.tokenize(v).tokens.length);
        state.weakRead = tiny || retried || blurry || state.fixes.length > 0 || (state.colorPage && primary.startsWith("chi_")) || (!state.printed && (incomplete || (best.confidence != null && best.confidence < 65)));
        if (best.lines?.some(l=>l.confidence!=null && l.confidence<65)) state.weakRead=true;
        if (state.weakRead) assist.offer(best);
        if (state.weakRead && tiny) setProgress(1,t().tinyText,true);
        const review = $("#reviewText");
        review.hidden = false;
        review.textContent = (state.weakRead ? t().weakRead : t().review) + fixNote();
        
      }
    } catch (err) {
      if (job !== revision) return;
      console.error(err);
      setProgress(1, fmt(t().ocrFail, { msg: err.message || err }), true);
    } finally {
      clearTimeout(timeout); ocrBusy = false; language.disabled=false; stopJob=null; $("#stopOcr").hidden=true; btn.disabled = false; $("#sweep").hidden = true; Stage.setScanning(false); updateHud();
      const retry = queuedPhoto && queuedPhoto === photo.src;
      queuedPhoto = null;
      if (state.mode === "photo" && scene === "scan") {
        $(".check-row").hidden = $(".textfield").hidden = false;
        if (retry) runOcr();
        else if (!$("#reviewText").hidden) $("#reviewText").scrollIntoView({ block: state.partial?"start":"center" });
      }
    }
  }
  $("#ocrBtn").addEventListener("click", runOcr);

  /* 日文：傳統引擎常把片假名認成相似漢字（バタ一→バター、ショ一卜二ング→ショートニング），只在緊鄰片假名時還原 */
  const KANA_LIKE = { "一": "ー", "卜": "ト", "二": "ニ", "夕": "タ", "口": "ロ", "力": "カ", "工": "エ", "八": "ハ", "千": "チ", "才": "オ" };
  function fixKana(s) {
    s = s.replace(/リ[ッツソンシ][プフブ](?=クリ|スティ|ステ)/g, "リップ");   // 護唇膏不是鮮奶油
    // 引擎固定會把這兩個過敏原拆壞，直接對回來
    if (/原材料|小[麦麥菱]粉|食塩|剤|[ぁ-んァ-ヶ]{2}/.test(s)) s = s.replace(/[\/〃ノハ]?[{(｛]?[蔔]?夕\s*[一ー\-ˉˍ_‵`]+/g, "バター").replace(/[7７フア]\s*[一ー\-ˉˍ_]\s*[壬モ]\s*[〉)）>〕ン]\s*[FＦド]/g, "アーモンド");
    if ((s.match(/[ぁ-んァ-ヶ]/g) || []).length < 4) return s;
    s = s.replace(/[ \t]*[ヽ`ˋ][ \t]*/g, "、").replace(/(?<=[ァ-ヶ一卜二夕口]) (?=[ァ-ヶ一卜二夕口])/g, "");
    const c = [...s], kana = (x) => /[ァ-ヶー]/.test(x || ""), han = (x) => /[一-鿿]/.test(x || "") && !(x in KANA_LIKE);
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < c.length; i++)
      if (c[i] in KANA_LIKE && (kana(c[i - 1]) || (kana(c[i + 1]) && !han(c[i - 1]) && c[i] !== "一")) && !(han(c[i + 1]))) c[i] = KANA_LIKE[c[i]];
    return c.join("");
  }

  /* OCR 後處理：去掉中日韓字之間多餘空白，保留警語 */
  function cleanOcr(s) {
    // 保留成分標題前的警語與行界，避免「不含」跨行影響後面的成分。
    return fixKana(Lexicon.normalize(s)).replace(/(?<=[一-鿿])[ \t]*[\\\x60ヽˋ‵][ \t]*(?=[一-鿿])/g,"、").replace(/^(成分|原料|配料|過敏原)[ \t]*\.{2}[ \t]*/gm,"$1:").replace(/\r\n?/g, "\n")
      .replace(/(?<=[一-鿿])[ \t]*ˍ{1,3}[ \t]*\n(?=[一-鿿])/g, "\n")
      .replace(/(?<=[぀-ヿ一-鿿])[ \t]+(?=[぀-ヿ一-鿿])/g, "")
      .replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
  }

  /* =======================================================================
   * 條碼：ZXing 解碼 → 多個來源依序查詢
   * ======================================================================= */
  let zxReader = null, scanning = false;
  const bStatus = (msg, cls = "") => { const el = $("#barcodeStatus"); el.textContent = msg; el.className = "status " + cls; };
  async function getReader() {
    await loadScript(ZXING_URL);
    if (!zxReader) {
      const hints = new Map(), F2 = ZXing.BarcodeFormat;
      hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [F2.EAN_13, F2.EAN_8, F2.UPC_A, F2.UPC_E, F2.CODE_128]);
      hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
      zxReader = new ZXing.BrowserMultiFormatReader(hints, 300);
    }
    return zxReader;
  }
  async function startScanner() {
    if (scanning) return;
    if (!navigator.mediaDevices?.getUserMedia) { bStatus(fmt(t().camDenied, { msg: "not supported" }), "err"); return; }
    try {
      const reader = await getReader();
      $("#scanner").hidden = false; scanning = true; updateScanBtn();
      bStatus(t().scanning);
      await reader.decodeFromConstraints({ video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 }, advanced: [{ focusMode: "continuous" }] } }, $("#scanVideo"), (result) => {
        const code = result && scanning && BarcodeTool.accept(result.getText());   // 檢查碼不對就繼續掃
        if (code) { if (navigator.vibrate) navigator.vibrate(60); stopScanner(); lookupBarcode(code); }
      });
    } catch (err) { stopScanner(); bStatus(fmt(t().camDenied, { msg: err.message || err.name }), "err"); }
  }
  function stopScanner() {
    if (zxReader) zxReader.reset();
    scanning = false;
    const sc = $("#scanner"); if (sc) sc.hidden = true;
    updateScanBtn();
  }
  function updateScanBtn() { const s = $("#scanBtn span"); if (s) s.textContent = scanning ? t().scanStop : t().scanStart; }
  $("#scanBtn").addEventListener("click", () => (scanning ? stopScanner() : startScanner()));
  $("#barcodePhotoInput").addEventListener("change", async (e) => {
    const file = e.target.files[0]; e.target.value = "";
    if (!file) return;
    changeQuery();
    const request = revision;
    let bmp;
    try {
      const reader = await getReader();
      if (request !== revision) return;
      bmp = await createImageBitmap(file);
      if (request !== revision) return;
      bStatus(t().readingCode);
      // 先用原本的方式讀，再由 barcode.js 確認；讀不到就找線條區塊、轉正與去模糊
      const c = document.createElement("canvas"), s = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
      c.width = bmp.width * s; c.height = bmp.height * s;
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      let code = await reader.decodeFromImageUrl(c.toDataURL("image/jpeg", 0.92)).then((r) => BarcodeTool.accept(r.getText()), () => null);
      if (request !== revision) return;
      code = await BarcodeTool.find(ZXing, bmp, () => request === revision, code);
      if (request !== revision) return;
      if (!code) throw new Error("no barcode");
      lookupBarcode(code);
    } catch {
      if (request === revision) bStatus(t().noBarcode, "err");
    } finally {
      bmp?.close();
    }
  });
  $("#lookupBtn").addEventListener("click", () => lookupBarcode($("#barcodeInput").value.trim()));
  $("#barcodeInput").addEventListener("keydown", (e) => { if (e.key === "Enter") lookupBarcode(e.target.value.trim()); });

  // 輸入改變就撤銷舊查詢。即使瀏覽器在取消後才回傳，revision 仍會攔下。
  let productRequest = null;
  function cancelProductRequest() {
    productRequest?.abort();
    productRequest = null;
  }
  function changeQuery() {
    revision++;
    cancelProductRequest();
    lastSearch = [];
    $("#nameResults").replaceChildren();
    $("#productCard").hidden = $("#barcodeFallback").hidden = true;
    if (state.pendingBarcode) {
      state.pendingBarcode = null;
      state.productName = "";
    }
    bStatus("");
  }
  $("#barcodeInput").addEventListener("input", changeQuery);
  $("#nameInput").addEventListener("input", changeQuery);
  async function getJson(url, ms = 9000) {
    cancelProductRequest();
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), ms);
    productRequest = ctl;
    try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); }
    finally { clearTimeout(timer); if (productRequest === ctl) productRequest = null; }
  }
  function pickIng(p) {
    const order = state.lang === "zh" ? ["zh", "", "en", "ja", "ko"] : ["en", "", "zh", "ja", "ko"];
    for (const l of order) { const v = p[l ? `ingredients_text_${l}` : "ingredients_text"]; if (v && v.trim()) return v.trim(); }
    return "";
  }
  const pickName = (p) => p.product_name_zh || p.product_name || p.product_name_ja || p.product_name_ko || "";
  /* 資料庫的成分是中英日韓以外的語言時，附上資料庫整理好的英文名稱，詞庫才比對得到 */
  function withEnglish(p, text) {
    if (!p.lang || /^(zh|en|ja|ko)/.test(p.lang) || text !== (p.ingredients_text || "").trim()) return text;
    const names = [...new Set((p.ingredients_tags || []).filter((x) => /^en:[a-z0-9-]+$/.test(x)).map((x) => x.slice(3).replace(/-/g, " ")))];
    return names.length ? `${text}\nIngredients: ${names.join(", ")}` : text;
  }
  const offKeys = (tags) => [...new Set((tags || []).map((tag) => OFF_ALLERGEN_MAP[tag]).filter(Boolean))];
  function showProduct(name, brand, code, img) {
    const card = $("#productCard");
    card.innerHTML = `${img ? `<img src="${esc(img)}" alt="">` : ""}<div><b>${esc(name || code)}</b><span>${esc(brand || "")} ${esc(code || "")}</span></div>`;
    card.hidden = false;
  }
  function useIngredients(text, { name, src, allergens = [], traces = [], updated, code = null }) {
    // 只把已成功查到的條碼綁定到本次成分，名稱搜尋不沿用上一筆。
    assist.reset();
    state.lastCode = code;
    state.meta=Household.metadata(src,updated);
    $("#ingredientText").value = text;
    state.source = "barcode"; state.productName = name || ""; state.offAllergens = allergens; state.offTraces = traces; state.pendingBarcode = null;
    $("#barcodeFallback").hidden = true;
    runCheck();
    return src;
  }

  async function lookupBarcode(raw, opts = {}) {
    const code = (raw || "").replace(/\D/g, "");
    if (code.length < 8 || code.length > 14) { bStatus(t().badCode, "err"); return false; }
    if (!opts.quiet) { resetProduct(); setMode("barcode"); }
    const request = revision;
    $("#barcodeInput").value = code;
    $("#barcodeFallback").hidden = true; $("#productCard").hidden = true; $("#nameResults").innerHTML = "";
    bStatus(fmt(t().decoded, { code }));
    const variants = BarcodeTool.variants(code);
    let name = "", brand = "", img = "", allergens = [], netError = 0;

    // 1. 我的商品庫
    for (const v of variants) {
      const hit = state.products[v];
      if (hit) { showProduct(hit.name, "", v); bStatus(fmt(t().found, { src: t().srcLocal }), "ok"); useIngredients(hit.text, { code, name: hit.name, src:"srcLocal", updated:hit.ts/1000 }); return true; }
    }
    // 2. Open Food Facts（食品）→ Open Beauty Facts（化妝品、藥妝，例如護唇膏、藥膏）
    for (const [api, srcName] of [[OFF_PRODUCT, t().srcOff], [OBF_PRODUCT, t().srcObf]]) {
      let found = false;
      for (const v of variants) {
        try {
          const data = await getJson(api(v));
          if (request !== revision) return false;
          if (data.status !== 1 || !data.product) continue;
          const p = data.product;
          name = name || pickName(p); brand = brand || p.brands || ""; img = img || p.image_front_small_url || "";
          allergens = offKeys(p.allergens_tags);
          const ing = withEnglish(p, pickIng(p));
          if (ing) { showProduct(pickName(p) || name, brand, v, img); bStatus(fmt(t().found, { src: srcName }), "ok"); useIngredients(ing, { code, name: pickName(p) || name, allergens, traces: offKeys(p.traces_tags), src:api===OFF_PRODUCT?"srcOff":"srcObf",updated:p.last_modified_t }); return true; }
          found = true; break;
        } catch { if (request !== revision) return false; netError++; }
      }
      if (found) break;
    }
    // 3. UPCitemdb（主要拿商品名稱，有時描述裡有成分）
    if (!name) {
      try {
        const data = await getJson(UPC_LOOKUP(code));
        if (request !== revision) return false;
        const it = data.items && data.items[0];
        if (it) {
          name = it.title || ""; brand = it.brand || ""; img = (it.images || [])[0] || "";
          const m = (it.description || "").match(/ingredients?\s*[:：]\s*([^.]+(\.[^.]+)?)/i);
          if (m) { showProduct(name, brand, code, img); bStatus(fmt(t().found, { src: t().srcUpc }), "ok"); useIngredients(m[1], { code, name, allergens,src:"srcUpc" }); return true; }
        }
      } catch { if (request !== revision) return false; netError++; }
    }
    // 同名商品可能有不同配方，只採用條碼相符的資料。
    if (name) showProduct(name, brand, code, img);
    // 5. 都沒有：請使用者拍一次，之後存進我的商品庫
    if (opts.quiet) return false;
    state.pendingBarcode = code; state.productName = name || "";
    $("#barcodeFallback").hidden = false;
    $(".check-row").hidden = $(".textfield").hidden = false;
    if (!name && !variants.some(BarcodeTool.valid)) bStatus(t().badCheck, "err");
    else if (netError >= 2 && !name) bStatus(t().lookupFail, "err");
    else bStatus(name ? fmt(t().foundNoIng, { name }) : fmt(t().notFound, { code }), "err");
    return false;
  }
  function saveLocalProduct(code, name, text) {
    state.products[code] = { name: name || code, text, ts: Date.now() };
    store.set("cl_products", state.products);
    state.pendingBarcode = null;
    bStatus(t().savedLocal, "ok");
  }

  /* 用商品名稱搜尋 */
  let lastSearch = [];
  async function searchByName() {
    const q = $("#nameInput").value.trim();
    if (!q) return;
    const list = $("#nameResults");
    list.innerHTML = `<li class="muted">${esc(t().searching)}</li>`;
    const request = ++revision;
    try {
      const data = await getJson(OFF_SEARCH(q));
      if (request !== revision) return;
      lastSearch = (data.products || []).filter((p) => pickIng(p)).slice(0, 6);
      list.innerHTML = lastSearch.length
        ? `<li class="muted">${esc(t().pickResult)}</li>` + lastSearch.map((p, i) => `<li><button type="button" data-pick="${i}">
            ${p.image_front_small_url ? `<img src="${esc(p.image_front_small_url)}" alt="">` : "<span class='ph'></span>"}
            <span><b>${esc(pickName(p) || p.code)}</b><small>${esc(p.brands || "")}</small></span></button></li>`).join("")
        : `<li class="muted">${esc(t().noResults)}</li>`;
    } catch { if (request !== revision) return; list.innerHTML = `<li class="muted">${esc(t().lookupFail)}</li>`; }
  }
  $("#nameBtn").addEventListener("click", searchByName);
  $("#nameInput").addEventListener("keydown", (e) => { if (e.key === "Enter") searchByName(); });
  $("#nameResults").addEventListener("click", (e) => {
    const b = e.target.closest("[data-pick]"); if (!b) return;
    const p = lastSearch[+b.dataset.pick];
    showProduct(pickName(p), p.brands, p.code, p.image_front_small_url);
    useIngredients(withEnglish(p, pickIng(p)), { name: pickName(p),src:"srcOff",updated:p.last_modified_t, allergens: offKeys(p.allergens_tags), traces: offKeys(p.traces_tags) });
  });

  /* ---------------- 文字範例 ---------------- */
  function renderSamples() {
    $("#samples").innerHTML = t().samples.map((s, i) => `<button type="button" class="chip" data-sample="${i}">${esc(s[0])}</button>`).join("");
  }
  function previewSample(care) {
    setMode("text");
    $("#ingredientText").value = care ? t().careText : t().demoText;
    assist.reset();
    state.source = "text"; state.offAllergens = []; state.offTraces = []; state.productName = care ? t().careTitle : t().sampleName; state.pendingBarcode = null;
    runCheck({ demo: true });
  }
  $("#trySample").addEventListener("click", () => previewSample(false));
  $("#careSample").addEventListener("click", () => previewSample(true));
  $("#samples").addEventListener("click", (e) => {
    const b = e.target.closest("[data-sample]"); if (!b) return;
    const s = t().samples[+b.dataset.sample];
    $("#filmCheck").hidden=true;$("#reviewText").hidden=true;
    $("#ingredientText").value = s[1];
    assist.reset();
    state.source = "text"; state.offAllergens = []; state.offTraces = []; state.productName = s[0]; state.pendingBarcode = null;
    runCheck();
  });
  function invalidateResult() {
    state.lastResult = null;
    $("#resultBody").innerHTML = '<div class="result-empty" data-i18n="resultEmpty">' + esc(t().resultEmpty) + '</div>';
    setBlob(); syncResult(null, false); Stage.setIngredients([]);
  }
  function resetProduct() {
    photo.request++; $("#checkBtn").disabled = false;
    assist.reset();
    state.lastCode = null; state.fixes = [];
    state.meta=null;
    $("#filmCheck").hidden=true; $("#filmTerms").replaceChildren();
    revision++; state.partial=false; photo.quality=null; photo.src?.close?.(); photo.src = null; state.weakRead = false; state.recheck = null;
    $("#ingredientText").value = "";
    state.productName = ""; state.pendingBarcode = null; state.offAllergens = []; state.offTraces = []; state.source = "text";
    $("#productCard").hidden = $("#barcodeFallback").hidden = true;
    $("#barcodeInput").value = ""; $("#nameResults").textContent = ""; bStatus("");
    invalidateResult();
  }
  $("#ingredientText").addEventListener("input", () => {
    if(state.source==="barcode" && state.meta)state.meta={...state.meta,edited:true};
    revision++;
    $("#textError").hidden = true; if (!$("#ingredientText").value.trim() && !state.pendingBarcode && state.source !== "photo") {
      state.productName = ""; state.offAllergens = []; state.offTraces = []; state.source = "text";
    }
    if (state.lastResult) invalidateResult();
  });

  /* ---------------- 判斷核心 ---------------- */
  const SEV_RANK = { danger: 0, caution: 1, maybe: 2, "": 3 };
  function evaluate(rawText,profile=state.profile) {
    const { text, tokens } = Lexicon.tokenize(rawText);
    // 句子層級的判讀：「不含…」排除、「可能含有／同一生產線…」降級為可能含有
    const negR = Insight.negRanges(text), maybeR = Insight.maybeRanges(text);
    for (const tk of tokens) tk.ctx = Insight.inRanges(tk.start, negR) ? "neg" : Insight.inRanges(tk.start, maybeR) ? "maybe" : "";
    // 僅把直接列出的烤酥油分開判讀，其他氫化油仍使用原規則。
    const zeroShortening = tokens.some(tk => !tk.ctx && tk.token === "trans_fat" && /^(?:食用|精製)?烤酥油$/.test(tk.text))
      && Insight.zeroTransFat(rawText);
    if (zeroShortening) {
      for (const tk of tokens) {
        if (tk.ctx || tk.token !== "trans_fat" || !/^(?:食用|精製)?烤酥油$/.test(tk.text)) continue;
        tk.originalToken = tk.token;
        tk.token = "shortening_zero";
      }
    }
    const present = new Map(), maybe = new Map(), negated = new Map();
    for (const tk of tokens) {
      const m = tk.ctx === "neg" ? negated : tk.ctx === "maybe" ? maybe : present;
      if (!m.has(tk.token)) m.set(tk.token, tk.text);
    }
    for (const k of present.keys()) maybe.delete(k);
    const hits = [];
    const tokenSev = new Map(); // 用於標示原文
    const tokenConds = new Map(); // 成分 → 命中的狀況
    // 限定已知日用品來源，或有明確洗護品名與配方線索的標示。
    const care = state.meta?.provider === "srcObf" ||
      (!/營養標示|nutrition facts/i.test(text) && (
        (/洗髮精|洗髮乳|沐浴乳|\b(?:shampoo|body wash)\b/i.test(text) &&
          /sodium\s+laureth\s+sulfate|cocamide|dimethicone|parfum|fragrance/i.test(text)) ||
        (/sodium\s+laureth\s+sulfate/i.test(text) && /\b(?:cocamide|dimethicone)\b/i.test(text))
      ));
    const nutrition = care ? null : Insight.parseNutrition(rawText);
    const dietSkipped = care && profile.conds.some(key=>Object.hasOwn(Insight.NUTRI_FOR,key));
    const T = t();

    for (const key of profile.conds) {
      const rule = CONDITIONS[key];
      if (!rule || (care && Object.hasOwn(Insight.NUTRI_FOR,key))) continue;
      const items = [];
      for (const tok of rule.danger) if (present.has(tok)) items.push({ tok, text: present.get(tok), sev: "danger" });
      for (const tok of rule.caution) if (present.has(tok)) items.push({ tok, text: present.get(tok), sev: "caution" });
      // 交叉污染只對過敏原有意義；三高看的是實際吃進去的量
      if (rule.group !== "health") {
        for (const tok of [...rule.danger, ...rule.caution]) if (maybe.has(tok)) items.push({ tok, text: maybe.get(tok), sev: "caution", maybe: true });
      }
      for (const g of Lexicon.fuzzyFind(rawText, [...rule.danger, ...rule.caution], [...present.keys(), ...maybe.keys(), ...negated.keys(), ...(zeroShortening ? ['trans_fat'] : [])])) {
        items.push({ tok: g.token, text: g.text, guess: g.guess, sev: rule.danger.includes(g.token) ? "danger" : "caution" });
      }
      if (state.offAllergens.includes(key) && !items.some((i) => i.sev === "danger")) items.push({ tok: null, text: T.fromDb, sev: "danger", db: true });
      else if ((state.offTraces || []).includes(key) && !items.length) items.push({ tok: null, text: T.fromTrace, sev: "caution", maybe: true, db: true });
      // 營養標示：三高對應的營養素超標也算
      if (nutrition && Insight.NUTRI_FOR[key]) {
        for (const row of nutrition.rows) {
          if (!Insight.NUTRI_FOR[key].includes(row.key) || !row.level || row.level === "low") continue;
          if (row.key === "fat" && row.level !== "high") continue;
          const strong = row.level === "high" && row.key !== "fat";
          items.push({ tok: null, nutri: row.key, text: `${T.nutri.names[row.key]} ${nutriValue(row)}`, sev: strong ? "danger" : "caution" });
        }
      }
      if (!items.length) continue;
      const seen = new Set();
      for (let j = items.length - 1; j >= 0; j--) { const k2 = items[j].text + "|" + (items[j].guess || ""); if (seen.has(k2)) items.splice(j, 1); else seen.add(k2); }
      items.sort((a, b) => (a.maybe === b.maybe ? 0 : a.maybe ? 1 : -1) || (a.sev === b.sev ? 0 : a.sev === "danger" ? -1 : 1));
      const sev = items.some((i) => i.sev === "danger") ? "danger" : "caution";
      const onlyMaybe = items.every((i) => i.maybe);
      let reason = onlyMaybe ? T.maybeReason : T.cond[key][2];
      if (key === "hyperlipidemia" && zeroShortening) {
        reason = T.shorteningZero + (items.length > 1 ? " " + reason : "");
      }
      hits.push({ key, name: T.cond[key][0], reason, sev, items, onlyMaybe });
      for (const it of items) {
        if (!it.tok || it.guess) continue;
        const cls = it.maybe ? "maybe" : it.sev;
        const prev = tokenSev.get(it.tok);
        if (!prev || SEV_RANK[cls] < SEV_RANK[prev]) tokenSev.set(it.tok, cls);
        if (!tokenConds.has(it.tok)) tokenConds.set(it.tok, new Set());
        tokenConds.get(it.tok).add(key);
      }
    }

    // 自訂成分：字面比對 → 標準詞比對 → 模糊比對
    const low = text.toLowerCase();
    const customSpans = [], excludedTerms = new Set();
    for (const term of customTerms(profile)) {
      const tl = Lexicon.normalize(term).toLowerCase();
      const items = [];
      if (!tl) continue;
      // 只展開完整詞條，直接成分優先於「可能含有」及「不含」。
      const aliases = new Set(Lexicon.tokenize(tl).tokens
        .filter(t=>t.start===0 && t.end===tl.length)
        .map(t=>t.token==="trans_fat" && zeroShortening && !present.has(t.token) ? "shortening_zero" : t.token));
      let direct="", possible="", excluded=false;
      function record(start,end) {
        if (Insight.inRanges(start,negR)) { excluded=true; return; }
        const uncertain=Insight.inRanges(start,maybeR);
        customSpans.push([start,end,uncertain?"maybe":"danger"]);
        const label=text.slice(start,end);
        if(uncertain) possible ||= label;
        else direct ||= label;
      }
      for(let i=low.indexOf(tl);i>=0;i=low.indexOf(tl,i+tl.length)) record(i,i+tl.length);
      for(const tk of tokens) if(aliases.has(tk.token)) record(tk.start,tk.end);
      if (direct || possible) items.push({text:direct || possible,sev:direct?"danger":"caution",maybe:!direct});
      else if (excluded) excludedTerms.add(term);
      else if (tl.length>=3) {
        // 等長字串的編輯距離為一，只可能是一個字替換。
        for(let i=0;i+tl.length<=low.length;i++){
          let diff=0;
          for(let j=0;j<tl.length && diff<2;j++) if(low[i+j]!==tl[j])diff++;
          if(diff!==1 || Insight.inRanges(i,negR) || /[、,;。\n]/.test(low.slice(i,i+tl.length)))continue;
          const maybe=Insight.inRanges(i,maybeR);
          items.push({text:text.slice(i,i+tl.length),guess:term,sev:maybe?"caution":"danger",maybe});
          break;
        }
      }
      if (items.length) hits.push({ key: "custom", name: term, reason: items[0].maybe ? T.maybeReason : T.customReason, sev: items[0].sev, onlyMaybe: !!items[0].maybe, items });
    }

    const nSel = profile.conds.length + customTerms(profile).length;
    const quality = textQuality(text, tokens);
    quality.partial=state.source==="photo" && !!state.partial;
    // 認不出成分時絕對不能說「安全」：沒有命中又品質差，就是「無法判斷」
    const verdict = !nSel ? "none" : hits.some((h) => h.sev === "danger") ? "danger" : hits.length ? "caution" : quality.poor || dietSkipped ? "unknown" : "safe";
    hits.sort((a, b) => (a.sev === b.sev ? (a.onlyMaybe === b.onlyMaybe ? 0 : a.onlyMaybe ? 1 : -1) : a.sev === "danger" ? -1 : 1));
    const ml = !care && profile===state.profile && !quality.poor && tokens.length ? RiskModel.predict(RiskModel.doc(tokens.filter((x) => x.ctx === "").map((x) => x.originalToken || x.token))) : null;
    const maybeTexts = [...maybe.values()], negTexts = [...negated.values()];
    return { text, tokens, present, maybe, negated, maybeTexts, negTexts, hits, verdict, ml, tokenSev, tokenConds, customSpans, excludedTerms, nutrition, dietSkipped, daily: care || state.source === 'photo' && quality.poor ? [] : LabelData.daily(rawText), maybeR, quality };
  }
  /* 文字品質：辨識出來的是不是亂碼？
   *   junk  = 不是文字也不是常見標點的字元比例（亂碼通常有大量 ` ~ [ ゛ 之類）
   *   cover = 認出的成分佔文字的比例 */
  function textQuality(text, tokens) {
    const chars = [...text.replace(/\s/g, "")];
    if (!chars.length) return { poor: true, junk: 1, cover: 0 };
    const word = /[\p{L}\p{N}]/u, punct = /[、，,。.()（）［］\[\]:：;；・･\-－–—\/％%＆&'’*＊]/;
    let junk = 0, words = 0;
    for (const c of chars) { if (word.test(c)) words++; else if (!punct.test(c)) junk++; }
    const covered = [...new Map(tokens.map(x => [x.start, x.end - x.start])).values()].reduce((a, b) => a + b, 0);
    const jr = junk / chars.length, cover = covered / Math.max(1, words);
    const poor = (state.source === "photo" && (state.weakRead === true || state.partial === true)) || !tokens.length || jr > 0.2 || (state.source === "photo" && words > 40 && cover < 0.08);
    return { poor, junk: jr, cover };
  }
  function nutriValue(row) {
    const T = t(), u = row.key === "sodium" ? "mg" : row.key === "energy" ? "kcal" : "g";
    const n = (v) => (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString();
    if (row.per100 != null) return `${n(row.per100)} ${u} / 100g`;
    return `${n(row.serving)} ${u} / ${T.nutri.serving}`;
  }

  function runCheck(opts = {}) {
    if (!opts.silent) revision++;
    $("#textError").hidden = true; const raw = $("#ingredientText").value.trim();
    if (!raw && !opts.allowEmpty) {
      if (!opts.silent) { $("#textError").hidden = false; $("#ingredientText").focus(); }
      return;
    }
    const r = evaluate(raw);
    r.raw=raw; r.meta=state.source==="barcode"?state.meta:null;
    r.checkedAt=opts.silent && state.lastResult ? state.lastResult.checkedAt : Date.now();
    // F16 配方變更：同一個條碼，這次的成分和上次不同
    const code = state.source === "barcode" ? (state.meta?.edited ? null : state.lastCode) : state.pendingBarcode;
    if (!opts.silent) {
      state.formula = null;
      // 只有讀得完整時才比對與記錄，免得拍照漏字被誤判成「成分不見了」
      if (code && !r.quality.poor && !r.quality.partial && !(state.source === "photo" && state.weakRead)) {
        const book = store.get("cl_formula_v1", {}), cur = Checkup.fingerprint(r), prev = book[code];
        if (prev) { const d = Checkup.diff(prev.toks, cur); if (d.changed) state.formula = { ...d, since: prev.ts, raw }; }
        book[code] = { name: state.productName || prev?.name || code, toks: cur, ts: Date.now() };
        store.set("cl_formula_v1", book);
      }
    }
    r.formula = state.formula && state.formula.raw === raw ? state.formula : null;
    state.lastResult = r;
    renderResult(r, !opts.silent);
    setBlob(r.verdict === "none" ? null : r.verdict);
    syncResult(r, !opts.silent);
    if (!opts.silent) {
      if (!opts.demo) { addHistory(raw, r.verdict); logCheck(r); renderMonthReport(); }
      if (state.pendingBarcode && raw && !r.quality.poor) saveLocalProduct(state.pendingBarcode, state.productName, raw);
      showTab("res"); goScene("result");
    }
  }
  $("#checkBtn").addEventListener("click", () => { runCheck(); });

  /* ---------------- 結果畫面 ---------------- */
  function highlight(r) {
    // 依位置把原文切段，加上標示；每個成分都可以點開看說明
    const marks = r.tokens.map((tk) => ({
      s: tk.start, e: tk.end, tok: tk.token,
      cls: tk.ctx === "neg" ? "neg" : tk.ctx === "maybe" ? (r.tokenSev.has(tk.token) ? "maybe" : "") : (r.tokenSev.get(tk.token) === "maybe" ? "" : r.tokenSev.get(tk.token) || ""),
    }));
    for (const [s, e, cls] of r.customSpans) marks.push({ s, e, cls, tok: "" });
    marks.sort((a, b) => a.s - b.s || b.e - a.e || SEV_RANK[a.cls] - SEV_RANK[b.cls]);
    let html = "", pos = 0;
    for (const m of marks) {
      if (m.s < pos) continue;
      html += esc(r.text.slice(pos, m.s)) + `<mark class="${m.cls}"${m.tok ? ` data-tok="${esc(m.tok)}" tabindex="0" role="button"` : ""}>${esc(r.text.slice(m.s, m.e))}</mark>`;
      pos = m.e;
    }
    return html + esc(r.text.slice(pos));
  }

  function nutritionBlock(r) {
    const T = t(), nu = r.nutrition;
    if (!nu) return "";
    const rows = nu.rows.filter((x) => T.nutri.names[x.key]);
    const lvl = { high: T.nutri.high, mid: T.nutri.mid, low: T.nutri.low };
    return `<div class="result-block"><h4>${esc(T.nutri.title)}</h4>
      <div class="nutri">${rows.map((x) => {
        const pct = x.pct != null ? Math.min(100, x.pct) : null;
        return `<div class="nrow ${x.level || "na"}">
          <span class="nlight" aria-hidden="true"></span>
          <span class="nname">${esc(T.nutri.names[x.key])}</span>
          <span class="nval mono">${esc(nutriValue(x))}</span>
          <span class="nlvl">${x.level ? esc(lvl[x.level]) : ""}</span>
          ${pct != null ? `<span class="ntrack" title="${esc(fmt(T.nutri.dv, { p: x.pct }))}"><i data-w="${pct}"></i></span><span class="npct mono">${esc(fmt(T.nutri.dv, { p: x.pct }))}</span>` : `<span class="ntrack empty"></span><span class="npct"></span>`}
        </div>`;
      }).join("")}</div>
      <p class="foot-note">${esc(nu.has100 ? T.nutri.note100 : T.nutri.noteServ)}</p></div>`;
  }

  // 一句話說清楚：哪一項、因為哪些成分
  function verdictLine(r, sub, n) {
    const T = t();
    if (!r.hits.length) return r.dietSkipped ? T.dietSkipped : fmt(sub, { n });
    const parts = r.hits.slice(0, 2).map((h) => `${h.name}：${h.items.slice(0, 3).map((i) => i.text + (i.maybe ? `（${T.sevMaybe}）` : "")).join("、")}${h.items.length > 3 ? "…" : ""}`);
    return parts.join("；") + (r.hits.length > 2 ? `；${fmt(T.andMore, { n: r.hits.length - 2 })}` : "");
  }
  /* 這個結果是怎麼來的：資料來源與時間（使用者才知道要不要相信它） */
  function sourceLine(r) {
    const T = t(), S = T.src;
    const key = state.source==="text" && Object.values(I18N).some(l=>state.productName===l.sampleName||state.productName===l.careTitle||l.samples.some(item=>item[0]===state.productName)) ? "sample" : state.source === "photo" ? (state.weakRead ? "photoWeak" : "photo") : state.source === "barcode" ? "barcode" : "text";
    const time = new Date(r.checkedAt).toLocaleTimeString(state.lang === "zh" ? "zh-TW" : "en", { hour: "2-digit", minute: "2-digit" });
    return `<p class="src-line"><span class="src-dot ${key}"></span>${esc(S[key])}<span class="src-time">${esc(time)}</span></p>${r.meta?`<p class="data-origin">${esc(originText(r.meta))}</p>`:""}`;
  }
  /* 從紀錄重看：說清楚是哪一次的紀錄、照片有沒有保存 */
  function noPhotoNow() { return state.source === "photo" && !photo.src; }
  function recheckLine() {
    if (!state.recheck) return "";
    const T = t(), when = new Intl.DateTimeFormat(state.lang === "zh" ? "zh-TW" : "en", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(state.recheck.ts);
    return `<p class="recheck-line"><span aria-hidden="true">↻</span> ${esc(fmt(T.recheckFrom, { when }))}${noPhotoNow() ? `<span class="rl-sep">・</span>${esc(T.noPhoto)}` : ""}</p>`;
  }
  /* 接下來怎麼做：依結果給 2–3 個具體動作 */
  function nextSteps(r) {
    const list = r.verdict === "unknown" && noPhotoNow() ? t().noPhotoNext : t().next[r.verdict];
    if (!list || !list.length) return "";
    return `<details class="next"><summary>${esc(t().nextTitle)}</summary><ul>${list.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>`;
  }
  // 結果卡裡的小查：複製左邊那隻（同一套表情）
  function miniBun() {
    const b = $("#bun"); if (!b) return "";
    return b.outerHTML.replace(' id="bun"', "").replace('class="bun"', 'class="bun mini" aria-hidden="true"').replace(' role="img"', "");
  }
  /* F17 證據：這個警告對到原文的哪一段、哪一條規則 */
  function evidence(r, h) {
    const E = t().ev, rows = [];
    for (const it of h.items) {
      if (it.guess) rows.push(`<li><b>${esc(fmt(E.fuzzy, { a: it.text, b: it.guess }))}</b></li>`);
      else if (it.db) rows.push(`<li>${esc(E.db)}</li>`);
      else if (it.nutri) rows.push(`<li>${esc(fmt(E.nutri, { what: it.text }))}</li>`);
      else if (h.key === "custom") rows.push(`<li>${esc(fmt(E.custom, { what: it.text }))}</li>`);
      else if (it.tok) {
        const sn = Checkup.snippets(r, it.tok);
        rows.push(`<li><span class="ev-rule">${esc(fmt(it.maybe ? E.ruleMaybe : E.rule, { what: it.text, who: h.name, sev: it.maybe ? t().sevMaybe : it.sev === "danger" ? t().sevDanger : t().sevCaution }))}</span>
          ${sn.map((x) => `<q class="ev-snip${x.ctx ? " " + x.ctx : ""}">${esc(x.pre)}<mark>${esc(x.hit)}</mark>${esc(x.post)}</q>`).join("")}</li>`);
      }
    }
    if (!rows.length) return "";
    return `<details class="evidence"><summary>${esc(E.title)}</summary><ul>${rows.join("")}</ul></details>`;
  }
  /* F19 標示健檢 */
  function labelBlock(r) {
    const L = t().label, c = Checkup.labelCheck({ ...r, productName: state.productName }, CONDITIONS, Lexicon.tokenize, Insight.inRanges);
    if (!c.applies || r.quality.poor) return "";
    const nm = (k) => Checkup.catName(k, state.lang);
    const items = [];
    if (!c.found.size) items.push(`<li class="ok">${esc(L.noneFound)}</li>`);
    else if (c.noStatement) items.push(`<li class="warn">${esc(fmt(L.noStatement, { list: c.missing.map((m) => nm(m.key)).join("、") }))}</li>`);
    else {
      for (const m of c.missing) items.push(`<li class="warn">${esc(fmt(L.missing, { cat: nm(m.key), words: m.words.slice(0, 3).join("、") }))}</li>`);
      if (c.ok.length) items.push(`<li class="ok">${esc(fmt(c.byName && !c.statements.length ? L.byName : L.ok, { list: c.ok.map((x) => nm(x.key)).join("、") }))}</li>`);
    }
    if (c.noStatement && c.ok.length) items.push(`<li class="ok">${esc(fmt(L.byName, { list: c.ok.map((x) => nm(x.key)).join("、") }))}</li>`);
    if (c.sulfite) items.push(`<li class="info">${esc(L.sulfite)}</li>`);
    if (r.quality.partial) items.push(`<li class="info">${esc(L.partial)}</li>`);
    const bad = items.some((x) => x.startsWith('<li class="warn"'));
    return `<details class="result-block label-check"${bad ? " open" : ""}><summary><h4>${esc(L.title)}</h4><span class="lc-badge ${bad ? "warn" : "ok"}">${esc(bad ? L.badgeWarn : L.badgeOk)}</span></summary>
      ${c.statements.length ? `<p class="lc-quote">${esc(L.quote)}${c.statements.map((x) => `「${esc(x)}」`).join("")}</p>` : ""}
      <ul class="lc-list">${items.join("")}</ul><p class="foot-note">${esc(L.basis)}</p></details>`;
  }
  function renderResult(r, animate) {
    const T = t();
    const n = r.verdict === "danger" ? r.hits.filter((h) => h.sev === "danger").length : r.hits.length;
    const [title, sub] = r.quality.partial && r.hits.length ? [T.filmHit,T.filmNote] : T.verdict[r.verdict];
    const st = r.verdict === "none" ? "idle" : r.verdict;
    let html = `
      ${family.people.length>1?"<strong>"+esc(memberName(active))+"</strong>":""}
      ${recheckLine()}
      <div class="verdict${animate && !reduceMotion ? " pop" : ""}" data-state="${st}">
        <div class="mini"><span class="blob-shape"></span><span class="icon">${ICON[r.verdict]}</span></div>
        <div><h3>${esc(title)}</h3><p>${esc(verdictLine(r, sub, n))}${state.productName ? `<br><span class="pname">${esc(state.productName)}</span>` : ""}</p></div>
        ${T.stamp[r.verdict] ? `<span class="res-stamp ${r.verdict}${animate && !reduceMotion ? " slam" : ""}" aria-hidden="true">${esc(T.stamp[r.verdict])}</span>` : ""}
      </div>
      <div class="res-buddy" data-face="${{ safe: "happy", caution: "worry", danger: "alarm", unknown: "confused" }[r.verdict] || "idle"}">${miniBun()}<p id="resBubble"></p></div>
      ${sourceLine(r)}
      ${family.people.length===1 && state.profile.conds.length+customTerms(state.profile).length>1 && r.verdict!=="none" ? `<div class="member-result">${statusRows(r,state.profile)}</div>` : comparison(r)}
      ${nextSteps(r)}
`;

    if (r.dietSkipped && r.hits.length) html += '<div class="note warn">'+esc(T.dietSkipped)+'</div>';
    if (r.verdict === "unknown" && (!r.dietSkipped || r.quality.poor)) {
      const canCrop = state.source === "photo" && photo.src;
      html += `<div class="unknown-help">
        ${state.source === "photo" && state.charPx && state.charPx < TINY_PX ? `<p class="tiny">${esc(T.tinyText)}</p>` : ""}
        <b>${esc(T.unknownHow)}</b>
        <ol>${(noPhotoNow() ? T.noPhotoTips : T.unknownTips).map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
        <div class="row">${noPhotoNow() ? `<button class="btn primary small" type="button" data-fix="photo">${esc(T.fixPhoto)}</button>` : ""}${canCrop ? `<button class="btn primary small" type="button" data-fix="crop">${esc(T.fixCrop)}</button>` : ""}
          <button class="btn small" type="button" data-fix="type">${esc(T.fixType)}</button>
          <button class="btn small" type="button" data-fix="barcode">${esc(T.fixBarcode)}</button></div>
      </div>`;
    } else if (r.quality.poor && r.text && r.verdict !== "none") {
      html += `<div class="note warn">${esc(r.quality.partial ? T.filmNote : T.incomplete)}</div>`;
    }

    // 交叉污染提醒（就算使用者沒選，也列出來讓他知道）
    if (r.maybeTexts.length) {
      html += `<div class="note maybe-note"><b>${esc(T.maybeTitle)}</b> ${esc(fmt(T.maybeDesc, { list: r.maybeTexts.join("、") }))}</div>`;
    }

    // F16 配方變更提醒
    if (r.formula) {
      const F = T.formula, df = new Intl.DateTimeFormat(state.lang === "zh" ? "zh-TW" : "en", { year: "numeric", month: "numeric", day: "numeric" });
      const chip = (x, cls) => `<span class="kw ${cls}${r.tokenSev.has(x.tok) ? " " + (r.tokenSev.get(x.tok) === "maybe" ? "maybe" : r.tokenSev.get(x.tok)) : ""}" data-tok="${esc(x.tok)}" role="button" tabindex="0">${esc(x.text)}</span>`;
      html += `<div class="formula" role="alert"><b>${esc(F.title)}</b><p>${esc(fmt(F.desc, { date: df.format(r.formula.since) }))}</p>
        ${r.formula.added.length ? `<div class="f-row"><span>${esc(F.added)}</span>${r.formula.added.map((x) => chip(x, "f-add")).join("")}</div>` : ""}
        ${r.formula.removed.length ? `<div class="f-row"><span>${esc(F.removed)}</span>${r.formula.removed.map((x) => `<span class="kw f-del">${esc(x.text)}</span>`).join("")}</div>` : ""}
        <p class="f-note">${esc(F.note)}</p><p class="f-scope">${esc(F.scope)}</p></div>`;
    }

    if (r.hits.length) {
      html += `<div class="result-block"><h4>${esc(T.hitsBlock)}</h4><ul class="hits">` +
        r.hits.map((h) => `<li class="hit ${h.sev}${h.onlyMaybe ? " only-maybe" : ""}" data-key="${esc(h.key)}">
          <div class="hit-head"><b>${esc(h.name)}</b><span class="sev ${h.onlyMaybe ? "maybe" : h.sev}">${esc(h.onlyMaybe ? T.sevMaybe : h.sev === "danger" ? T.sevDanger : T.sevCaution)}</span></div>
          <div>${h.items.map((it) => it.guess ? `<span class="kw guess">${esc(T.guessPrefix)}「${esc(it.text)}」≈ ${esc(it.guess)}</span>`
            : `<span class="kw${it.maybe ? " maybe" : ""}${it.nutri ? " nutri" : ""}"${it.tok ? ` data-tok="${esc(it.tok)}" role="button" tabindex="0"` : ""}>${esc(it.text)}${it.maybe ? `（${esc(T.sevMaybe)}）` : it.sev === "caution" && h.sev === "danger" ? `（${esc(T.sevCaution)}）` : ""}</span>`).join("")}</div>
          <p>${esc(h.reason)}</p>${evidence(r, h)}</li>`).join("") + `</ul></div>`;
    }
    html += labelBlock(r);

    html += `<details class="more-info"><summary>${state.lang==="zh"?"成分原文與分析":"Label and analysis"}</summary>`;
    html += nutritionBlock(r);

    if (r.text) {
      html += `<div class="result-block"><h4>${esc(T.textBlock)} <span class="h4-sub">${esc(fmt(T.recognized, { n: r.present.size + r.maybe.size }))}・${esc(T.tapHint)}</span></h4>
        <div class="ingredient-text">${highlight(r)}</div>
        <div class="legend"><span><i style="background:var(--danger)"></i>${esc(T.legDanger)}</span><span><i style="background:var(--caution)"></i>${esc(T.legCaution)}</span><span><i class="lg-maybe"></i>${esc(T.sevMaybe)}</span><span><i class="lg-neg"></i>${esc(T.legNeg)}</span><span><i style="border-bottom:2px dotted var(--faint);border-radius:0;height:8px"></i>${esc(T.legOther)}</span></div></div>`;
    }

    // 機器學習參考
    const meta = RiskModel.meta;
    html += `<details class="result-block ml"${r.verdict === "none" ? " open" : ""}><summary><h4>${esc(T.mlTitle)}</h4></summary><p class="why" style="margin:0">${esc(fmt(T.mlDesc, { n: meta ? meta.n : "?" }))}</p>`;
    if (r.ml && r.ml.known) {
      html += `<div class="bars">` + meta.labels.map((lb, i) => `<div class="bar"><span>${esc(T.mlLabels[lb])}</span><span class="track"><i class="${lb}" data-w="${(r.ml.proba[i] * 100).toFixed(1)}"></i></span><span class="pct">${Math.round(r.ml.proba[i] * 100)}%</span></div>`).join("") + `</div>`;
      const why = r.ml.contrib.filter((c) => Math.abs(c.value) > 0.05).slice(0, 5);
      if (why.length) {
        html += `<div class="why">${esc(T.mlWhy)} ` + why.map((c) => {
          const label = c.feature.split(" ").map((tk) => r.present.get(tk) || tk.replace(/_/g, " ")).join("＋");
          return `<span class="kw ${c.value > 0 ? "up" : "down"}">${esc(label)} ${esc(c.value > 0 ? T.mlUp : T.mlDown)}</span>`;
        }).join("") + `</div>`;
      }
      const f1 = meta.metrics?.LogisticRegression?.cv_macro_f1;
      html += `<p class="foot">${esc(fmt(T.mlFoot, { f1: f1 != null ? f1.toFixed(2) : "–" }))}</p>`;
    } else {
      html += `<p class="foot">${esc(T.mlUnknown)}</p>`;
    }
    html += `</details>`;

    html += `</details><details class="more-info tools"><summary>${state.lang==="zh"?"分享、卡片與回報":"Share, card and feedback"}</summary>
      <div class="quick">
        <button class="btn small" type="button" id="shareBtn">${SVG.share}<span>${esc(T.share)}</span></button>
        <button class="btn small" type="button" data-card>${SVG.card}<span>${esc(T.cardOpen)}</span></button>
      </div><button class="btn small" id="reportIssue" type="button">${esc(T.reportIssue)}</button></details>`;
    $("#resultBody").innerHTML = html;
    assist.attachQuestion(r,state.profile.conds.filter(k=>ALLERGENS.includes(k)).map(k=>T.cond[k][0]));
    closeExplain();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.querySelectorAll("#resultBody .track i, #resultBody .ntrack i").forEach((i) => (i.style.width = i.dataset.w + "%"));
    }));
  }

  /* ---------------- 底部提示（可復原） ---------------- */
  let toastTimer = 0;
  function toast(msg, actionLabel, action) {
    const el = $("#toast");
    el.innerHTML = `<span>${esc(msg)}</span>${actionLabel ? `<button type="button">${esc(actionLabel)}</button>` : ""}`;
    el.hidden = false; requestAnimationFrame(() => el.classList.add("show"));
    const btn = el.querySelector("button");
    if (btn) btn.onclick = () => { hide(); action(); };
    clearTimeout(toastTimer); toastTimer = setTimeout(hide, 5000);
    function hide() { el.classList.remove("show"); setTimeout(() => (el.hidden = true), 250); }
  }

  /* ---------------- 點成分看說明 ---------------- */
  function explain(tok, label) {
    const T = t(), r = state.lastResult;
    if (!tok) return;
    const text = label || r?.present.get(tok) || r?.maybe.get(tok) || r?.negated.get(tok) || tok.replace(/^x_/, "").replace(/_/g, " ");
    const info = tok === "shortening_zero" ? T.shorteningZero : Insight.info(tok, state.lang);
    // 這個成分會影響哪些狀況（只列出使用者選的；沒選的另外提示）
    const mine = [], other = [];
    for (const [key, rule] of Object.entries(CONDITIONS)) {
      const sev = rule.danger.includes(tok) ? "danger" : rule.caution.includes(tok) ? "caution" : null;
      if (!sev || !T.cond[key]) continue;
      (state.profile.conds.includes(key) ? mine : other).push({ key, sev, name: T.cond[key][0] });
    }
    const ctx = r?.tokens.find((x) => x.token === tok)?.ctx;
    const box = $("#explain");
    box.innerHTML = `<button class="x" type="button" data-close-explain aria-label="${esc(T.close)}">×</button>
      <span class="mono">${esc(T.explainKicker)}</span>
      <h5>${esc(text)}</h5>
      ${ctx === "maybe" ? `<p class="ctx maybe">${esc(T.explainMaybe)}</p>` : ctx === "neg" ? `<p class="ctx neg">${esc(T.explainNeg)}</p>` : ""}
      <p>${esc(info || T.explainNone)}</p>
      ${mine.length ? `<div class="ex-row"><span>${esc(T.explainMine)}</span>${mine.map((c) => `<b class="sev ${c.sev}">${esc(c.name)}</b>`).join("")}</div>` : ""}
      ${other.length ? `<div class="ex-row faint"><span>${esc(T.explainOther)}</span>${other.slice(0, 6).map((c) => `<i>${esc(c.name)}</i>`).join("")}</div>` : ""}`;
    box.hidden = false;
    requestAnimationFrame(() => box.classList.add("open"));
    Stage.highlightIngredient(tok);
    const target = [...(r?.tokenConds.get(tok) || [])][0];
    if (target && target !== "custom") Stage.focusOn(target);
  }
  function closeExplain() {
    const box = $("#explain");
    if (!box) return;
    box.classList.remove("open"); box.hidden = true;
    Stage.highlightIngredient(null);
  }
  $("#resultBody").addEventListener("click", (e) => {
    const m = e.target.closest("[data-tok]");
    if (m) { explain(m.dataset.tok); return; }
    const h = e.target.closest(".hit[data-key]");
    if (h && h.dataset.key !== "custom") Stage.focusOn(h.dataset.key);
  });
  $("#resultBody").addEventListener("keydown", (e) => {
    const m = e.target.closest("[data-tok]");
    if (m && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); explain(m.dataset.tok); }
  });
  document.addEventListener("click", (e) => { if (e.target.closest("[data-close-explain]")) closeExplain(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") closeExplain(); });
  Stage.onIngredient((it) => { if (scene !== "result") return; showTab("res"); explain(it.tok, it.text); });

  /* ---------------- 分享結果 ---------------- */
  function summaryText(r) {
    const T = t(), [title] = r.quality.partial ? [T.filmNote] : T.verdict[r.verdict];
    const lines = [`【${T.appName}】${state.productName ? state.productName + "：" : ""}${title}`];
    for (const h of r.hits) lines.push(`・${h.name}：${h.items.map((i) => i.text + (i.maybe ? `（${T.sevMaybe}）` : "")).join("、")}`);
    if (r.nutrition) {
      const hi = r.nutrition.rows.filter((x) => x.level === "high").map((x) => T.nutri.names[x.key]);
      if (hi.length) lines.push(`・${T.nutri.title}：${hi.join("、")} ${T.nutri.high}`);
    }
    lines.push(T.shareFoot);
    return lines.join("\n");
  }
  async function shareOrCopy(text, btn) {
    const T = t();
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ title: T.appName, text }); return; }
      await navigator.clipboard.writeText(text);
      flash(btn, T.copied);
    } catch (err) {
      if (err && err.name === "AbortError") return;
      // 舊瀏覽器：用 textarea 複製
      const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); flash(btn, T.copied); } catch { /* 放棄 */ }
      ta.remove();
    }
  }
  function flash(btn, msg) {
    if (!btn) return;
    const sp = btn.querySelector("span") || btn, old = sp.textContent;
    sp.textContent = msg; btn.classList.add("ok");
    setTimeout(() => { sp.textContent = old; btn.classList.remove("ok"); }, 1600);
  }
  $("#resultBody").addEventListener("click", (e) => {
    const f = e.target.closest("[data-fix]");
    if (f) {
      goScene("scan");
      if (f.dataset.fix === "crop") {
        setMode("photo");
        const hint = $("#cropHint"); hint.textContent = t().cropGuide; hint.classList.add("flash");
        setTimeout(() => hint.classList.remove("flash"), 2400);
        $("#photoStage").scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
      } else if (f.dataset.fix === "type") {
        setMode("text"); setTimeout(() => { const ta = $("#ingredientText"); ta.focus(); ta.select(); }, 350);
      } else if (f.dataset.fix === "photo") {
        setMode("photo"); $("#cameraInput").click();
      } else setMode("barcode");
      return;
    }
    const b = e.target.closest("#shareBtn");
    if (b && state.lastResult) shareOrCopy(summaryText(state.lastResult), b);
  });

  /* ---------------- 旅行過敏卡 ---------------- */
  let cardLang = state.lang === "zh" ? "ja" : "ja";
  function cardText(lang) {
    const c = Insight.card(lang, state.profile.conds, customTerms());
    return c;
  }
  function renderCard() {
    const T = t(), dlg = $("#cardDlg");
    const c = cardText(cardLang);
    $("#cardTabs").innerHTML = Insight.LANGS.map((l) => `<button type="button" role="tab" data-cl="${l}" aria-selected="${l === cardLang}">${esc(T.cardLangs[l])}</button>`).join("");
    const empty = !c.items.length && !c.reqs.length;
    $("#cardBody").innerHTML = empty ? `<p class="card-empty">${esc(T.cardEmpty)}</p>` : `
      <div class="card-sheet" lang="${cardLang === "zh" ? "zh-Hant" : cardLang}">
        <h3>${esc(c.title)}</h3>
        ${c.items.length ? `<p>${esc(c.lead)}</p><ul>${c.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${c.reqs.length ? `<p class="also">${esc(c.also)}</p><ul class="reqs">${c.reqs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        <p class="thanks">${esc(c.thanks)}</p>
      </div>`;
    $("#cardCopy").disabled = $("#cardShare").disabled = empty;
    dlg.dataset.empty = empty ? "1" : "";
  }
  function cardPlain() {
    const c = cardText(cardLang);
    return [c.title, c.items.length ? c.lead : "", ...c.items.map((x) => "・" + x), c.reqs.length ? c.also : "", ...c.reqs.map((x) => "・" + x), c.thanks].filter(Boolean).join("\n");
  }
  function openCard() {
    renderCard();
    const dlg = $("#cardDlg");
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-card]")) { openCard(); return; }
    const cl = e.target.closest("[data-cl]");
    if (cl) { cardLang = cl.dataset.cl; renderCard(); }
  });
  $("#cardClose").addEventListener("click", () => $("#cardDlg").close());
  $("#cardDlg").addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
  $("#cardCopy").addEventListener("click", (e) => shareOrCopy(cardPlain(), e.currentTarget));
  $("#cardShare").addEventListener("click", async (e) => {
    const T = t();
    if (navigator.share) { try { await navigator.share({ title: T.cardOpen, text: cardPlain() }); } catch { /* 取消 */ } }
    else shareOrCopy(cardPlain(), e.currentTarget);
  });
  $("#cardFull").addEventListener("click", () => {
    const el = $("#cardBody");
    if (document.fullscreenElement) document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
  });

  /* ---------------- 紀錄 ---------------- */
  function addHistory(text, verdict) {
    // 沒有商品名稱時，用前三個認出的成分當標題，比截一段原文好認
    const names = state.lastResult ? [...state.lastResult.present.values()].slice(0, 3) : [];
    const title = state.productName || (names.length ? names.join("、") + (state.lastResult.present.size > 3 ? "…" : "") : text.slice(0, 24) + (text.length > 24 ? "…" : ""));
    state.history = state.history.filter((h) => h.text !== text);
    state.history.unshift({ text, verdict, title, meta:state.lastResult.meta, src: state.source, partial:state.source==="photo" && !!state.partial, weakRead: state.source === "photo" && !!state.weakRead, allergens: state.offAllergens.slice(), traces: state.offTraces.slice(), ts: Date.now() });
    state.history = state.history.slice(0, 15);
    persistFamily();
    renderHistory();
  }
  function renderRecent() {
    const T = t(), box = $("#recent");
    const items = state.history.slice(0, 3);
    box.hidden = !items.length;
    box.innerHTML = items.length ? `<span class="mono">${esc(T.recent)}</span>` + items.map((h, i) => `<button type="button" class="chip recent-chip" data-recent="${i}"><i class="dot ${h.verdict}"></i>${esc(h.title)}</button>`).join("") : "";
  }
  function recheckHistory(h) {
    if (!h) return;
    // 紀錄只有當時的文字，不能冒用目前的照片、條碼或重寫配方基準。
    resetProduct();
    state.recheck = { ts: h.ts };
    $("#ingredientText").value = h.text;
    state.source = h.src;
    state.meta = h.meta || null;
    state.partial = !!h.partial;
    state.weakRead = !!h.weakRead;
    state.productName = h.title;
    state.offAllergens = h.allergens || []; state.offTraces = h.traces || [];
    runCheck();
  }
  $("#recent").addEventListener("click", (e) => {
    const b = e.target.closest("[data-recent]"); if (!b) return;
    const h = state.history[+b.dataset.recent];
    recheckHistory(h);
  });
  /* F18：每次檢查記一筆精簡紀錄（每位家人各自），給每月報告與安心圖鑑用 */
  function logCheck(r) {
    const all = store.get("cl_log_v1", {}), pid = String(active.id);
    const list = all[pid] || [], title = state.productName || state.history[0]?.title || "";
    // 同名商品只留最新一筆原文，避免紀錄越存越大
    if (r.verdict === "safe" && title) for (const e of list) if (e.title === title) e.text = "";
    list.unshift({ ts: Date.now(), v: r.verdict, title, names: r.hits.map((h) => h.name).slice(0, 6), text: r.verdict === "safe" ? (r.raw || "").slice(0, 600) : "" });
    all[pid] = list.slice(0, 600);
    store.set("cl_log_v1", all);
  }
  function renderMonthReport() {
    const box = $("#monthReport"); if (!box) return;
    const T = t(), M = T.month, log = (store.get("cl_log_v1", {})[String(active.id)]) || [];
    const rp = Checkup.report(log);
    const df = new Intl.DateTimeFormat(state.lang === "zh" ? "zh-TW" : "en", { month: "numeric", day: "numeric" });
    const line = rp.danger ? fmt(M.saved, { n: rp.danger }) : rp.checks ? M.calm : M.none;
    box.innerHTML = `<section class="month" aria-labelledby="monthTitle">
      <h4 id="monthTitle">${esc(fmt(M.title, { m: new Date().getMonth() + 1 }))}</h4>
      <div class="month-stats">
        <div><b>${rp.checks}</b><span>${esc(M.checks)}</span></div>
        <div class="d"><b>${rp.danger}</b><span>${esc(M.blocked)}</span></div>
        <div class="c"><b>${rp.caution}</b><span>${esc(M.warned)}</span></div>
        <div class="s"><b>${rp.safe}</b><span>${esc(M.clear)}</span></div>
      </div>
      <div class="month-say"><img src="icons/bunny.svg" alt=""><p>${esc(line)}${rp.top.length ? `<br><small>${esc(M.top)}${rp.top.map(([n, c]) => `${esc(n)} ×${c}`).join("、")}</small>` : ""}${rp.lastChecks ? `<br><small>${esc(fmt(M.vsLast, { n: rp.lastChecks }))}</small>` : ""}</p></div>
      <h4 class="dex-title">${esc(M.dex)} <small>${esc(fmt(M.dexN, { n: rp.dex.length }))}</small></h4>
      ${rp.dex.length ? `<ul class="dex">${rp.dex.map((e, i) => `<li><button type="button" data-dex="${i}"><span class="dex-badge" aria-hidden="true">✓</span><b>${esc(e.title)}</b><small>${esc(df.format(e.ts))}</small></button></li>`).join("")}</ul>` : `<p class="dex-empty">${esc(M.dexEmpty)}</p>`}
    </section>`;
    box._dex = rp.dex;
  }
  $("#monthReport").addEventListener("click", (e) => {
    const b = e.target.closest("[data-dex]"); if (!b) return;
    const it = $("#monthReport")._dex[+b.dataset.dex]; if (!it || !it.text) return;
    assist.reset();
    $("#ingredientText").value = it.text; state.source = "text"; state.productName = it.title; state.offAllergens = []; state.offTraces = []; state.pendingBarcode = null; state.meta = null;
    runCheck();
  });
  function renderHistory() {
    renderMonthReport();
    renderReports();
    const T = t();
    renderRecent();
    const list = $("#historyList");
    $("#clearHistory").hidden = state.history.length < 2;
    if (!state.history.length) { list.innerHTML = `<li class="result-empty" style="border:0;display:block">${esc(T.historyEmpty)}</li>`; return; }
    const tf = new Intl.DateTimeFormat(state.lang === "zh" ? "zh-TW" : "en", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
    list.innerHTML = state.history.map((h, i) => `<li>
      <span class="dot ${h.verdict}" aria-hidden="true"></span>
      <div class="h-main"><div class="h-title">${esc(h.title)}</div><div class="h-meta">${esc(tf.format(h.ts))}</div></div>
      <button class="btn small" type="button" data-again="${i}">${esc(T.again)}</button>
      <button class="btn ghost small" type="button" data-remove="${i}" aria-label="${esc(T.remove)}">${esc(T.remove)}</button></li>`).join("");
  }
  $("#historyList").addEventListener("click", (e) => {
    const a = e.target.closest("[data-again]"), d = e.target.closest("[data-remove]");
    if (a) {
      const h = state.history[+a.dataset.again];
      recheckHistory(h);
    } else if (d) {
      state.history.splice(+d.dataset.remove, 1); persistFamily(); renderHistory();
    }
  });
  $("#clearHistory").addEventListener("click", () => { state.history = []; dropLog(active.id); persistFamily(); renderHistory(); });
  // 清除紀錄或刪除家人時，每月報告與安心圖鑑也一起清掉
  function dropLog(id) { const all = store.get("cl_log_v1", {}); if (all[String(id)]) { delete all[String(id)]; store.set("cl_log_v1", all); } }

  /* ---------------- 語言切換與啟動 ---------------- */
  function applyLang() {
    const T = t();
    document.documentElement.lang = state.lang === "zh" ? "zh-Hant-TW" : "en";
    document.title = state.lang === "zh" ? "安心成分" : "Clear Label";
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const v = T[el.dataset.i18n];
      if (typeof v === "string") el.innerHTML = v;
    });
    document.querySelectorAll("[data-i18n-ph]").forEach((el) => (el.placeholder = T[el.dataset.i18nPh]));
    $("#langBtn").textContent = state.lang === "zh" ? "EN" : "中文";
    renderProfile(); renderSamples(); renderHistory(); updateScanBtn();
    if (state.mode === "photo" && photo.src && !ocrBusy) { renderSteps(4); $("#reviewText").textContent = !$("#filmCheck").hidden ? T.filmReview : (state.weakRead ? T.weakRead : T.review) + fixNote(); }
    if (state.lastResult) runCheck({ silent: true });
    else setBlob();
    if ($("#cardDlg").open) renderCard();
    $("#decode").textContent = T.decodeWord;
    updateHud();
    Tour.refresh();
  }
  $("#langBtn").addEventListener("click", () => {
    state.lang = state.lang === "zh" ? "en" : "zh"; store.set("cl_lang", state.lang); applyLang();
  });

  /* ---------------- 可安裝成 App（PWA） ---------------- */
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
  let installEvt = null;
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; $("#installBtn").hidden = false; });
  addEventListener("appinstalled", () => { $("#installBtn").hidden = true; });
  $("#installBtn").addEventListener("click", async () => {
    if (!installEvt) return;
    installEvt.prompt();
    try { await installEvt.userChoice; } catch { /* 忽略 */ }
    installEvt = null; $("#installBtn").hidden = true;
  });

  setMode(null);
  applyLang();
  const start = (location.hash || "").slice(1);
  const sharedHash = location.hash;
  goScene(STEPS.includes(start) ? start : "intro", { replace: true });
  history.replaceState({ s: scene }, "", "#" + scene);
  takeShare(sharedHash);
  // 部分瀏覽器同頁只送 hashchange。takeShare 會先移除片段，避免重複處理。
  addEventListener("hashchange",()=>{if(location.hash.startsWith("#share="))takeShare(location.hash);});
  addEventListener("popstate", (e) => {
    if(personDlg.open)personDlg.close();
    const dlg = $("#cardDlg");
    if (dlg.open) dlg.close();
    if ($("#assistDialog").open) assist.close();
    if (takeShare(location.hash)) return;
    const s2 = (e.state && e.state.s) || (location.hash || "").slice(1) || "intro";
    goScene(STEPS.includes(s2) ? s2 : "intro", { fromHistory: true });
  });
  
})();






