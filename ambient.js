/* =========================================================================
 * 背景與捲動效果
 *   1. 會呼吸的等高線背景（Canvas，約 30fps，分頁隱藏時暫停）
 *   2. 背景色隨捲動位置漸變（霧藍 → 霧綠 → 淡紫）
 *   3. [data-reveal] 區塊隨捲動漸入（與捲動位置連動，往回捲會反向）
 *   4. 首屏內容往上捲時淡出、引言隨捲動逐字亮起
 * ========================================================================= */
const Ambient = (() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;

  /* ---------- 1. 等高線 ---------- */
  const cv = document.getElementById("contours");
  const ctx = cv.getContext("2d");
  let W = 0, H = 0, dpr = 1, scrollTurn = 0;
  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    const cx = W * (0.5 + 0.03 * Math.sin(t * 0.07)), cy = H * 0.46;
    const step = Math.max(W, H) / 20;
    const breathe = 1 + 0.035 * Math.sin((t * 2 * Math.PI) / 9); // 9 秒一次呼吸
    const N = 150;
    for (let k = 1; k <= 17; k++) {
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2 + scrollTurn;
        const wobble = 1
          + 0.09 * Math.sin(3 * a + t * 0.22 + k * 0.45)
          + 0.05 * Math.sin(5 * a - t * 0.17 + k * 0.8)
          + 0.03 * Math.sin(2 * a + t * 0.31);
        const r = k * step * wobble * breathe;
        const x = cx + Math.cos(a) * r * 1.12, y = cy + Math.sin(a) * r;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      const fade = 1 - k / 19;
      ctx.strokeStyle = `rgba(255,255,255,${0.95 * fade})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  let last = 0, running = true;
  function loop(now) {
    if (!running) return;
    if (now - last > 33) { draw(now / 1000); last = now; }
    requestAnimationFrame(loop);
  }
  resize();
  addEventListener("resize", () => { resize(); if (reduce) draw(0); onScroll(); });
  if (reduce) draw(0);
  else {
    requestAnimationFrame(loop);
    document.addEventListener("visibilitychange", () => {
      running = !document.hidden;
      if (running) requestAnimationFrame(loop);
    });
  }

  /* ---------- 2–4. 捲動連動 ---------- */
  const STOPS = [
    [0, "#dde5f1", "#f3f6fa"],    // 霧藍
    [0.4, "#dcebe4", "#f3f8f5"],  // 霧綠
    [0.75, "#e4e1f1", "#f6f4fb"], // 淡紫
    [1, "#e9e4ec", "#f8f6f9"],
  ];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, f) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * f)).join(",")})`; };
  function bgAt(f) {
    for (let i = 0; i < STOPS.length - 1; i++) {
      const [p0, a0, b0] = STOPS[i], [p1, a1, b1] = STOPS[i + 1];
      if (f <= p1) { const g = (f - p0) / (p1 - p0); return [mix(a0, a1, g), mix(b0, b1, g)]; }
    }
    return [STOPS.at(-1)[1], STOPS.at(-1)[2]];
  }
  const clamp = (v) => Math.max(0, Math.min(1, v));

  let quoteSpans = [];
  function setQuote(text) {
    const el = document.getElementById("quote");
    el.innerHTML = "";
    quoteSpans = [...text].map((ch) => { const s = document.createElement("span"); s.textContent = ch; el.appendChild(s); return s; });
    el.setAttribute("aria-label", text);
    if (reduce) quoteSpans.forEach((s) => s.classList.add("lit"));
    onScroll();
  }

  let ticking = false;
  function update() {
    ticking = false;
    const vh = innerHeight, sy = scrollY;
    const max = Math.max(1, root.scrollHeight - vh);
    const [a, b] = bgAt(clamp(sy / max));
    root.style.setProperty("--bg-a", a);
    root.style.setProperty("--bg-b", b);
    scrollTurn = sy * 0.00035;
    if (reduce) return;

    const hero = document.getElementById("heroInner");
    if (hero) hero.style.setProperty("--out", clamp(sy / (vh * 0.75)).toFixed(3));

    document.querySelectorAll("[data-reveal]").forEach((el) => {
      const top = el.getBoundingClientRect().top;
      el.style.setProperty("--p", clamp((vh - top) / (vh * 0.32)).toFixed(3));
    });

    if (quoteSpans.length) {
      const r = document.getElementById("quote").getBoundingClientRect();
      const prog = clamp((vh * 0.85 - r.top) / (vh * 0.6));
      const lit = Math.round(prog * quoteSpans.length);
      quoteSpans.forEach((s, i) => s.classList.toggle("lit", i < lit));
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  addEventListener("scroll", onScroll, { passive: true });
  if (reduce) document.addEventListener("DOMContentLoaded", () => quoteSpans.forEach((s) => s.classList.add("lit")));

  return { setQuote, refresh: onScroll };
})();
