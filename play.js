/* =========================================================================
 * 安心成分 — 會回應你的小地方
 *   1. 開場讀取：印章轉一圈、0% → 100%（每次開瀏覽器只出現一次）
 *   2. 標誌：點一下會快轉
 *   3. 小查：眼睛跟著游標／手指、會眨眼、戳它會跳
 * ========================================================================= */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* 1. 開場讀取 */
  const loader = document.getElementById("loader"), num = document.getElementById("loadNum");
  let seen = false;
  try { seen = sessionStorage.getItem("cl_loaded") === "1"; sessionStorage.setItem("cl_loaded", "1"); } catch { /* 無痕模式 */ }
  if (seen || reduce || !loader) { if (loader) loader.remove(); }
  else {
    const t0 = performance.now(), MIN = 1100;
    let loaded = document.readyState === "complete";
    addEventListener("load", () => (loaded = true));
    const tick = (now) => {
      // 前 85% 照時間跑，最後一段等頁面真的載完
      const p = Math.min(loaded ? 1 : 0.85, (now - t0) / MIN);
      num.textContent = Math.round(p * 100) + "%";
      if (p < 1) requestAnimationFrame(tick);
      else { loader.classList.add("done"); setTimeout(() => loader.remove(), 700); }
    };
    requestAnimationFrame(tick);
  }

  /* 2. 標誌快轉 */
  document.querySelectorAll(".brand .seal").forEach((s) => s.closest(".brand").addEventListener("click", () => {
    s.classList.remove("whirl"); void s.getBoundingClientRect(); s.classList.add("whirl");
  }));

  /* 3. 小查的眼睛跟著你 */
  const bun = document.getElementById("bun");
  if (!bun) return;
  const eye = bun.querySelector(".b-eye"), lens = bun.querySelector(".b-lenseye");
  let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
  function look(x, y) {
    const r = bun.getBoundingClientRect();
    const dx = x - (r.left + r.width * 0.55), dy = y - (r.top + r.height * 0.5);
    const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 300);
    tx = (dx / d) * k; ty = (dy / d) * k;
    if (!raf) raf = requestAnimationFrame(move);
  }
  function move() {
    cx += (tx - cx) * 0.25; cy += (ty - cy) * 0.25;
    eye.setAttribute("transform", `translate(${(cx * 7).toFixed(2)} ${(cy * 6).toFixed(2)})`);
    lens.setAttribute("transform", `translate(${(cx * 12).toFixed(2)} ${(cy * 10).toFixed(2)})`);
    raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.01 ? requestAnimationFrame(move) : 0;
  }
  if (!reduce) {
    addEventListener("pointermove", (e) => look(e.clientX, e.clientY), { passive: true });
    addEventListener("pointerdown", (e) => look(e.clientX, e.clientY), { passive: true });
    // 眨眼：隨機間隔
    const blink = () => { bun.classList.add("blink"); setTimeout(() => bun.classList.remove("blink"), 160); setTimeout(blink, 2500 + Math.random() * 3500); };
    setTimeout(blink, 2000);
  }
  // 戳一下會跳（要說什麼由 app.js 決定）
  bun.addEventListener("click", () => {
    if (reduce) return;
    bun.animate([{ transform: "translateY(0)" }, { transform: "translateY(-22px) rotate(-6deg)" }, { transform: "translateY(0) rotate(4deg)" }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.3,.9,.4,1)" });
  });
})();
