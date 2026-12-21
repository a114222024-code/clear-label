/* =========================================================================
 * 安心成分 — 進階檢查（全部是規則與統計，不使用深度學習）
 *   F16 配方變更提醒：同一條碼這次的成分和上次不同，就列出新增與移除
 *   F17 證據：每個警告對到原文哪一段、哪一條規則
 *   F18 每月報告與安心圖鑑：本機紀錄統計
 *   F19 標示健檢：依衛福部「食品過敏原標示規定」（109 年 7 月 1 日施行）檢查警語
 * ========================================================================= */
const Checkup = (() => {
  /* ---------- F19 標示健檢 ---------- */
  // 11 類強制標示過敏原 → 對應 CONDITIONS 的項目；豁免品（高度精製大豆油、葡萄糖漿、麥芽糊精、乳糖醇等）
  // 在詞庫的 danger 清單裡本來就不屬於這些類別，所以不會被算進去。
  const TW11 = [
    { key: "shellfish", zh: "甲殼類", en: "Crustaceans", kw: /甲殼|蝦|蟹|龍蝦/ },
    { key: "mango", zh: "芒果", en: "Mango", kw: /芒果/ },
    { key: "peanut", zh: "花生", en: "Peanut", kw: /花生/ },
    { key: "milk", zh: "牛奶或羊奶", en: "Milk", kw: /奶|乳(?!化|酸)/ },
    { key: "egg", zh: "蛋", en: "Egg", kw: /蛋/ },
    { key: "tree_nut", zh: "堅果類", en: "Tree nuts", kw: /堅果|杏仁|核桃|腰果|榛果|胡桃|開心果|夏威夷豆|松子/ },
    { key: "sesame", zh: "芝麻", en: "Sesame", kw: /芝麻/ },
    { key: "gluten", zh: "含麩質之穀物", en: "Gluten cereals", kw: /麩質|小麥|大麥|黑麥|燕麥|麥/ },
    { key: "soy", zh: "大豆", en: "Soy", kw: /大豆|黃豆|黑豆|毛豆/ },
    { key: "fish", zh: "魚類", en: "Fish", kw: /魚/ },
    { key: "sulfite", zh: "亞硫酸鹽", en: "Sulfites", kw: /亞硫酸|二氧化硫/ },
  ];
  // 過敏原警語的常見寫法：「本產品含有○○」「過敏原資訊：○○」「含有○○，不適合對其過敏體質者食用」
  const STATEMENT = /(本產品含有|本品含有|本產品含|含有過敏原|過敏原(?:資訊|資料|標示|成分|提醒)?\s*[:：]|致敏(?:性)?(?:內容物|原|成分)\s*[:：]?)([^。；;\n]{1,80})/g;

  const EXEMPT = new Set(["maltodextrin", "glucose_syrup", "soybean_oil", "lactitol"]);
  function catsOfToken(tok, conditions) {
    return TW11.filter((c) => conditions[c.key] && conditions[c.key].danger.includes(tok)).map((c) => c.key);
  }
  function labelCheck(r, conditions, tokenize, inRanges) {
    const text = r.text || "";
    const han = (text.match(/[\u4e00-\u9fff]/g) || []).length, kana = /[\u3040-\u30ff]/.test(text), hangul = /[\uac00-\ud7af]/.test(text);
    // 只檢查中文標示：日韓文或英文包裝不適用台灣的規定
    if (han < 6 || kana || hangul) return { applies: false };
    // 成分裡「確定加入」的 11 類（可能含有、不含的句子不算）
    const found = new Map();   // 類別 → 原文成分
    // 規定明文豁免的成分（麥芽糊精、葡萄糖漿、高度精製大豆油、乳糖醇）：同一段文字被詞庫另外對到的類別也不算
    const exempt = r.tokens.filter((tk) => EXEMPT.has(tk.token)).map((tk) => [tk.start, tk.end]);
    for (const tk of r.tokens) {
      if (tk.ctx || exempt.some(([s, e]) => tk.start >= s && tk.start < e)) continue;
      for (const k of catsOfToken(tk.token, conditions)) {
        if (!found.has(k)) found.set(k, []);
        if (!found.get(k).includes(tk.text)) found.get(k).push(tk.text);
      }
    }
    // 警語
    const declared = new Set(), statements = [];
    for (const m of text.matchAll(STATEMENT)) {
      if (inRanges(m.index, r.maybeR || [])) continue;
      // 「不含有過敏原…」「本產品不含…」是否定句，不算警語
      if (/[不無无未非免][\s]*$/.test(text.slice(Math.max(0, m.index - 2), m.index))) continue;
      const body = m[2];
      statements.push((m[1] + body).trim());
      for (const tk of tokenize(body).tokens) for (const k of catsOfToken(tk.token, conditions)) declared.add(k);
      for (const c of TW11) if (c.kw.test(body)) declared.add(c.key);
    }
    // 規定也接受「在品名中標示所有過敏原」：品名本身寫了的類別視為已標示
    const nameM = text.match(/品\s*名\s*[:：]\s*([^。；;\n、,，]{1,40})/);
    const title = [nameM ? nameM[1] : "", r.productName || ""].join(" ");
    if (title.trim()) {
      for (const tk of tokenize(title).tokens) for (const k of catsOfToken(tk.token, conditions)) declared.add(k);
      for (const c of TW11) if (c.kw.test(title)) declared.add(c.key);
    }
    const byName = !!title.trim() && found.size > 0 && [...found.keys()].every((k) => k === "sulfite" || declared.has(k));
    const missing = [], ok = [];
    for (const [k, words] of found) {
      if (k === "sulfite") continue;            // 要殘留 10 mg/kg 以上才須標示，文字判斷不了
      (declared.has(k) ? ok : missing).push({ key: k, words });
    }
    return {
      applies: true, found, statements, declared, ok, missing,
      sulfite: found.has("sulfite") ? found.get("sulfite") : null,
      byName, noStatement: found.size > 0 && !statements.length && !byName,
    };
  }
  const catName = (key, lang) => { const c = TW11.find((x) => x.key === key); return c ? (lang === "zh" ? c.zh : c.en) : key; };

  /* ---------- F16 配方變更 ---------- */
  // 以「確定加入的成分」比較（可能含有、不含的句子另外算），忽略順序與標點
  function fingerprint(r) {
    const map = {};
    for (const tk of r.tokens) {
      // 營養數值改變判讀等級時，原料本身並沒有換配方。
      const key = tk.originalToken || tk.token;
      if (tk.ctx !== "neg" && !(key in map)) map[key] = tk.text;
    }
    return map;
  }
  function diff(prev, cur) {
    const added = Object.keys(cur).filter((k) => !(k in prev)).map((k) => ({ tok: k, text: cur[k] }));
    const removed = Object.keys(prev).filter((k) => !(k in cur)).map((k) => ({ tok: k, text: prev[k] }));
    return { added, removed, changed: added.length + removed.length > 0 };
  }

  /* ---------- F18 每月報告 ---------- */
  function monthKey(ts) { const d = new Date(ts); return d.getFullYear() * 100 + d.getMonth() + 1; }
  function report(log, now = Date.now()) {
    const cur = monthKey(now), prevKey = monthKey(new Date(new Date(now).getFullYear(), new Date(now).getMonth() - 1, 15).getTime());
    const month = log.filter((e) => monthKey(e.ts) === cur), last = log.filter((e) => monthKey(e.ts) === prevKey);
    const count = (arr, v) => arr.filter((e) => e.v === v).length;
    const top = new Map();
    for (const e of month) if (e.v === "danger" || e.v === "caution") for (const n of e.names || []) top.set(n, (top.get(n) || 0) + 1);
    // 安心圖鑑：結果為「沒找到」的商品，同名只留最新一次
    const seen = new Set(), dex = [];
    for (const e of [...log].sort((a, b) => b.ts - a.ts)) {
      if (e.v !== "safe" || !e.title || seen.has(e.title)) continue;
      seen.add(e.title); dex.push(e);
    }
    return {
      checks: month.length, danger: count(month, "danger"), caution: count(month, "caution"),
      safe: count(month, "safe"), unknown: count(month, "unknown"), lastChecks: last.length,
      top: [...top.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3), dex: dex.slice(0, 24),
    };
  }

  /* ---------- F17 證據 ---------- */
  function snippets(r, tok, max = 2) {
    const out = [];
    for (const tk of r.tokens) {
      if (tk.token !== tok) continue;
      const s = Math.max(0, tk.start - 12), e = Math.min(r.text.length, tk.end + 12);
      out.push({ pre: (s > 0 ? "…" : "") + r.text.slice(s, tk.start), hit: r.text.slice(tk.start, tk.end), post: r.text.slice(tk.end, e) + (e < r.text.length ? "…" : ""), ctx: tk.ctx });
      if (out.length >= max) break;
    }
    return out;
  }

  return { TW11, labelCheck, catName, fingerprint, diff, report, snippets };
})();
