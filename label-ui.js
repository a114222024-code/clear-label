/* 標籤介面（Claude）：只重新呈現 app.js 已經算好的內容，不做任何判讀。 */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const zh = () => document.documentElement.lang.toLowerCase().startsWith("zh");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const LINE = "成分：小麥粉、棕櫚油、砂糖、<b>花生醬</b>、全脂奶粉、麥芽糊精、食鹽、大豆卵磷脂、碳酸氫鈉、香料、<b>亞硫酸鈉</b>、玉米澱粉、葡萄糖漿、乳清粉、可可粉、膨脹劑、脂肪酸甘油酯、維生素E、<b>薄荷醇</b>、胡蘿蔔素。本產品生產線亦處理蛋、堅果及甲殼類製品。";

  /* 首頁放大鏡 */
  function lens() {
    const intro = $("#intro"); if (!intro) return;
    const f = document.createElement("div"); f.className = "lens-field"; f.setAttribute("aria-hidden", "true");
    const text = `<p class="lens-text">${LINE.repeat(14)}</p>`;
    f.innerHTML = `${text}<div class="lens-glass">${text}</div>
      <svg class="lens-ring" viewBox="0 0 100 100"><path d="M84 84 116 118" stroke="#16302f" stroke-width="15" stroke-linecap="round"/><path d="M86 86 115 117" stroke="#ffd25e" stroke-width="9" stroke-linecap="round"/><circle cx="50" cy="50" r="49" fill="none" stroke="#16302f" stroke-width="7"/><circle cx="50" cy="50" r="49" fill="none" stroke="#ffd25e" stroke-width="4"/></svg>
      <img class="lens-bun" src="icons/bunny.svg" alt="">`;
    intro.prepend(f);
    let R = 0;
    const put = (x, y) => { const b = f.getBoundingClientRect(); f.style.setProperty("--x", Math.min(b.width - R * .5, Math.max(R * .5, x)) + "px"); f.style.setProperty("--y", Math.min(b.height - R * .5, Math.max(R * .5, y)) + "px"); };
    // 停在離中間最近的一個重點字上
    const home = () => {
      const b = f.getBoundingClientRect(); if (!b.width) return;
      R = Math.min(b.width, b.height) * (b.width < 600 ? .33 : .28); f.style.setProperty("--lr", R + "px");
      const cx = b.width * .44, cy = b.height * .45;
      const at = $$(":scope > .lens-text b", f).flatMap((e) => [...e.getClientRects()].slice(0, 1)).map((r) => [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2]).sort((p, q) => Math.hypot(p[0] - cx, p[1] - cy) - Math.hypot(q[0] - cx, q[1] - cy))[0] || [cx, cy];
      put(...at); return at;
    };
    let touched = false;
    const move = (e) => { touched = true; const b = f.getBoundingClientRect(); put(e.clientX - b.left, e.clientY - b.top); };
    f.addEventListener("pointerdown", (e) => { f.setPointerCapture(e.pointerId); move(e); });
    f.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || e.buttons) move(e); });
    const start = () => {
      const at = home(); if (!at || calm) return;
      const t0 = performance.now(), b = f.getBoundingClientRect();
      (function step(t) { if (touched) return; const k = Math.min(1, (t - t0) / 1900), e = 1 - (1 - k) ** 3; put(at[0] + (b.width * .85 - at[0]) * (1 - e), at[1] + Math.sin(k * Math.PI) * -b.height * .22 + b.height * .3 * (1 - e)); if (k < 1) requestAnimationFrame(step); })(t0);
    };
    (document.fonts?.ready || Promise.resolve()).then(start);
    addEventListener("resize", home);
  }

  /* 我的清單：一句話，字跟著選擇長出來 */
  function sentence() {
    const body = $("#profile .step-body"); if (!body) return;
    let p = $(".say", body); if (!p) { p = document.createElement("p"); p.className = "say"; body.prepend(p); }
    const picks = $$('.tag[aria-pressed="true"]', body).map((b) => ({ name: $("span", b).textContent, el: b }));
    const key = picks.map((x) => x.name).join("|") + document.documentElement.lang; if (p.dataset.key === key) return;
    const old = new Set((p.dataset.key || "").split("|")); p.dataset.key = key; p.replaceChildren(zh() ? "我要避開" : "I avoid ");
    if (!picks.length) { const s = document.createElement("span"); s.className = "blank"; s.textContent = zh() ? "　　　" : "          "; p.append(s, zh() ? "，點下面的字加進來。" : ". Tap words below."); return; }
    picks.forEach((x, i) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = x.name; b.setAttribute("aria-label", (zh() ? "移除" : "Remove ") + x.name);
      if (old.has(x.name) || calm) b.style.animation = "none"; b.onclick = () => x.el.click();
      const w = document.createElement("span"); w.className = "say-word"; w.append(b, i < picks.length - 1 ? (zh() ? "、" : ",") : (zh() ? "。" : "."));
      p.append(w, zh() ? "" : " ");
    });
  }

  /* 結果：把整段成分攤開，和你有關的字放大，點字在原地展開原因 */
  function reading() {
    const box = $("#resultBody"), src = box && $(".ingredient-text", box); if (!src || $(":scope > .reading", box)) return;
    const d = document.createElement("div"); d.className = "reading"; d.innerHTML = src.innerHTML;
    const hits = $$(".hit", box); let n = 0;
    for (const m of $$("mark", d)) {
      const cls = m.className, own = hits.filter((h) => $$("[data-tok]", h).some((k) => k.dataset.tok === m.dataset.tok));
      if (/\bneg\b/.test(cls)) continue;
      if (/\bdanger\b/.test(cls)) m.classList.add("hot"); else if (/\b(caution|maybe)\b/.test(cls)) m.classList.add("warm"); else continue;
      m.style.setProperty("--i", n++); if (!own.length) continue;
      m.setAttribute("aria-expanded", "false");
      const toggle = (e) => {
        e.stopPropagation(); e.preventDefault(); const open = m.getAttribute("aria-expanded") === "true";
        $$(".why-here", d).forEach((x) => x.remove()); $$('[aria-expanded="true"]', d).forEach((x) => x.setAttribute("aria-expanded", "false")); if (open) return;
        m.setAttribute("aria-expanded", "true"); const w = document.createElement("span"); w.className = "why-here"; w.setAttribute("role", "status");
        for (const h of own) { const b = document.createElement("b"); b.textContent = $(".hit-head b", h).textContent + "　" + ($(".sev", h)?.textContent || ""); w.append(b, $$(":scope > p, :scope > .note", h).map((x) => x.textContent.trim()).join(" ")); const r = $(".ev-rule", h); if (r) { const s = document.createElement("small"); s.textContent = r.textContent; w.append(s); } }
        m.after(w); w.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
      };
      m.addEventListener("click", toggle); m.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") toggle(e); });
    }
    if (n) { const s = document.createElement("span"); s.className = "reading-tip"; s.textContent = zh() ? "放大的字和你的清單有關，點一下看原因。" : "Large words match your list. Tap one to see why."; d.append(s); if (!calm) d.classList.add("play"); }
    $(".verdict", box)?.after(d);
    const list = $(":scope > .result-block:has(.hits)", box);
    if (list) { const f = document.createElement("details"); f.className = "hit-fold"; f.innerHTML = "<summary></summary>"; $("summary", f).textContent = $("h4", list)?.textContent || (zh() ? "逐項說明" : "Details"); $("h4", list)?.remove(); list.before(f); f.append(list); }
  }

  function shutter() {
    const a = $("#input .act.primary"); if (!a || $(".shutter-art", a)) return;
    const s = document.createElement("span"); s.className = "shutter-art"; s.setAttribute("aria-hidden", "true"); s.innerHTML = `<p>${LINE.replace(/<\/?b>/g, "").repeat(6)}</p><i></i>`; a.prepend(s);
  }
  lens(); shutter(); sentence(); reading();
  new MutationObserver(() => { sentence(); reading(); }).observe($("#panel"), { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
})();
