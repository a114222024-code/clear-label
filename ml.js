/* =========================================================================
 * 在瀏覽器重現 scikit-learn 的 TfidfVectorizer + LogisticRegression 推論
 * 權重來自 python/train_model.py 匯出的 model.js（window.CLEAR_MODEL）
 * ========================================================================= */
const RiskModel = (() => {
  const M = (typeof window !== "undefined" ? window : globalThis).CLEAR_MODEL;
  const featureNames = M ? Object.keys(M.vocab).sort((a, b) => M.vocab[a] - M.vocab[b]) : [];

  /* 與 sklearn 預設相同：(?u)\b\w\w+\b，再組 1~2 gram */
  function analyze(doc) {
    const words = (doc.toLowerCase().match(/[\p{L}\p{N}_]{2,}/gu) || []);
    const grams = [...words];
    for (let i = 0; i + 1 < words.length; i++) grams.push(words[i] + " " + words[i + 1]);
    return grams;
  }

  function vectorize(doc) {
    const counts = new Map();
    for (const g of analyze(doc)) {
      const idx = M.vocab[g];
      if (idx === undefined) continue;
      counts.set(idx, (counts.get(idx) || 0) + 1);
    }
    let norm = 0;
    const vec = new Map();
    for (const [idx, c] of counts) {
      const v = c * M.idf[idx];
      vec.set(idx, v);
      norm += v * v;
    }
    norm = Math.sqrt(norm) || 1;
    for (const [idx, v] of vec) vec.set(idx, v / norm);
    return vec;
  }

  /* tokenString：以空白分隔的標準詞，例如 "sugar palm_oil salt" */
  function predict(tokenString) {
    if (!M) return null;
    const vec = vectorize(tokenString);
    const scores = M.coef.map((row, k) => {
      let s = M.intercept[k];
      for (const [idx, v] of vec) s += row[idx] * v;
      return s;
    });
    const mx = Math.max(...scores);
    const ex = scores.map((s) => Math.exp(s - mx));
    const sum = ex.reduce((a, b) => a + b, 0);
    const proba = ex.map((e) => e / sum);
    const best = proba.indexOf(Math.max(...proba));

    // 解釋：哪些詞把結果推向「高風險」或「安全」（權重 × TF-IDF 值）
    const hi = M.labels.indexOf("high_risk");
    const lo = M.labels.indexOf("safe");
    const contrib = [...vec].map(([idx, v]) => ({
      feature: featureNames[idx],
      value: (M.coef[hi][idx] - M.coef[lo][idx]) * v,
    })).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));

    return { label: M.labels[best], proba, known: vec.size, contrib: contrib.slice(0, 6) };
  }

  /* 訓練時只看「有哪些標準成分」：去掉重複，也不看過敏原延伸（x_）與一般名稱（k_） */
  const doc = (tokens) => [...new Set(tokens)].filter((t) => t && !/^[xk]_/.test(t)).join(" ");

  return { predict, analyze, doc, ready: !!M, meta: M ? { metrics: M.metrics, n: M.n_samples, labels: M.labels } : null };
})();
