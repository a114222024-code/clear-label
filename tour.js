/* =========================================================================
 * 安心成分 — 小查帶路教學
 *   聚光燈圈出要操作的地方，小查說明；使用者真的做了那個動作才進下一步
 *   （也可以按「下一步」或「跳過」）。不擋操作：聚光燈本身點得穿。
 *   每一步都屬於某一頁：使用者點到別頁，說明就換成那一頁的；那一頁沒有教學就先收起來，回來再繼續。
 * ========================================================================= */
const Tour = (() => {
  let steps = [], i = -1, ring = null, card = null, raf = 0, timer = 0, paused = false, onEnd = () => {};
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function build() {
    ring = document.createElement("div"); ring.className = "tour-ring"; ring.setAttribute("aria-hidden", "true");
    card = document.createElement("div"); card.className = "tour-card"; card.setAttribute("role", "dialog"); card.setAttribute("aria-live", "polite");
    document.body.append(ring, card);
    card.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tour]"); if (!b) return;
      if (b.dataset.tour === "skip") end(true);
      else if (b.dataset.tour === "next") next();
    });
  }
  function start(list, done) {
    steps = list; onEnd = done || (() => {}); i = -1;
    if (!ring) build();
    document.body.classList.add("touring");
    next();
  }
  function next() { show(i + 1); }
  function show(n) {
    clearTimeout(timer); timer = 0; i = n;
    if (i >= steps.length) { end(false); return; }
    const s = steps[i];
    pause(false);
    const last = i === steps.length - 1;
    card.innerHTML = `<img src="icons/bunny.svg" alt=""><div><p class="tour-n">${i + 1} / ${steps.length}</p><p class="tour-t"></p>
      <div class="tour-b"><button type="button" class="tour-skip" data-tour="skip"></button>${s.waitOnly ? "" : `<button type="button" class="tour-next" data-tour="next"></button>`}</div></div>`;
    card.querySelector(".tour-t").textContent = s.text();
    card.querySelector(".tour-skip").textContent = s.label("skip");
    const nb = card.querySelector(".tour-next"); if (nb) nb.textContent = s.label(last ? "done" : "next");
    card.classList.remove("in"); void card.offsetWidth; card.classList.add("in");
    // 目標不在畫面上（例如在面板下方）就先捲過去
    setTimeout(() => { const el = s.target && document.querySelector(s.target); if (el) el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" }); }, 50);
    if (!raf) raf = requestAnimationFrame(place);
  }
  // 聚光燈與說明卡跟著目標移動（捲動、轉場、換版面都跟得上）
  function place() {
    raf = 0;
    if (i < 0 || i >= steps.length || paused) return;
    const el = steps[i].target && document.querySelector(steps[i].target);
    const vis = el && el.getClientRects().length;
    if (vis) {
      const r = el.getBoundingClientRect(), pad = 8;
      ring.style.borderRadius = steps[i].round ? "50%" : "18px";
      Object.assign(ring.style, { opacity: 1, left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" });
      // 說明卡不能蓋住要操作的地方：先試下方、再試上方、再試左右，都不行就貼在畫面底部
      const cw = card.offsetWidth, ch = card.offsetHeight, W = innerWidth, H = innerHeight;
      const bottomBar = document.getElementById("tabbar")?.offsetHeight || 0;
      const clampX = (x) => Math.min(W - cw - 12, Math.max(12, x)), clampY = (y) => Math.min(H - ch - 12 - bottomBar, Math.max(12, y));
      let left = clampX(r.left + r.width / 2 - cw / 2), top;
      if (r.bottom + 16 + ch <= H - 12 - bottomBar) top = r.bottom + 16;
      else if (r.top - ch - 16 >= 12) top = r.top - ch - 16;
      else if (r.right + 16 + cw <= W - 12) { left = r.right + 16; top = clampY(r.top + r.height / 2 - ch / 2); }
      else if (r.left - 16 - cw >= 12) { left = r.left - 16 - cw; top = clampY(r.top + r.height / 2 - ch / 2); }
      else top = H - ch - 12 - bottomBar;
      card.style.left = left + "px"; card.style.top = top + "px";
    } else {
      ring.style.opacity = 0;
      card.style.left = Math.max(12, innerWidth / 2 - card.offsetWidth / 2) + "px"; card.style.top = innerHeight - card.offsetHeight - 90 + "px";
    }
    raf = requestAnimationFrame(place);
  }
  // app.js 在使用者做了某個動作時通知；符合這一步等待的動作就前進
  function notify(evt) {
    if (i < 0 || i >= steps.length || paused) return;
    if (steps[i].waitFor === evt && !timer) timer = setTimeout(next, reduce ? 0 : 450);
  }
  function pause(on) {
    paused = on; ring.hidden = card.hidden = on;
    document.body.classList.toggle("touring", !on);
    if (!on && !raf) raf = requestAnimationFrame(place);
  }
  // 換頁（點選、返回鍵、上一頁都算）：說明一定要跟目前這一頁一致
  function sync(scene) {
    if (i < 0) return;
    clearTimeout(timer); timer = 0;
    if (steps[i].scene === scene) { if (paused) pause(false); return; }
    const n = steps.findIndex((s) => s.scene === scene);
    if (n < 0) pause(true); else show(n);
  }
  // 切換語言時換成新語言
  function refresh() { if (i >= 0 && !paused) show(i); }
  function end(skipped) {
    if (raf) cancelAnimationFrame(raf);
    clearTimeout(timer); raf = timer = 0; i = -1; paused = false;
    document.body.classList.remove("touring");
    ring?.remove(); card?.remove(); ring = card = null;
    onEnd(skipped);
  }
  return { start, notify, sync, refresh, end, get active() { return i >= 0; } };
})();
