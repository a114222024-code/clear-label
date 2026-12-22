/* 動手介面（Claude）：撕開包裝、把要避開的丟進籃子、搖篩子。
 * 只重新呈現 app.js 已經算好的內容，並代按原本的按鈕；不做任何判讀。 */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const zh = () => document.documentElement.lang.toLowerCase().startsWith("zh");
  const L = (a, b) => (zh() ? a : b);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = (tag, cls, html = "") => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };

  /* ---------- 圓球物理：重力、碰撞、可以抓起來丟 ---------- */
  class Pit {
    constructor(box, opt = {}) {
      this.box = box; this.balls = []; this.opt = opt; this.still = 0; this.on = false;
      box.addEventListener("pointerdown", (e) => this.grab(e));
      new ResizeObserver(() => { this.measure(); this.wake(); }).observe(box);
      new IntersectionObserver(([x]) => { this.seen = x.isIntersecting; if (this.seen) this.wake(); }).observe(box);
      this.measure();
    }
    measure() { this.w = this.box.clientWidth; this.h = this.box.clientHeight; }
    add({ text, f, cls = "", x, y, vx = 0, vy = 0, data = {} }) {
      const n = [...text].length, latin = /^[\x00-\x7f]+$/.test(text), per = latin ? Math.max(...text.split(/\s+/).map((w) => w.length)) : n <= 3 ? n : Math.ceil(Math.sqrt(n * 1.25)), rows = latin ? text.split(/\s+/).length : Math.ceil(n / per);
      const r = Math.max(22, Math.hypot(per * f * (latin ? .56 : 1), rows * f * 1.15) / 2 + f * .32);
      const e = document.createElement("button"); e.type = "button"; e.className = "ball " + cls; const t = document.createElement("span"); t.textContent = text; e.append(t);
      e.style.cssText = `width:${2 * r}px;height:${2 * r}px;font-size:${f}px;--per:${per * (latin ? .62 : 1.02)}em`;
      const b = { e, r, x, y, vx, vy, a: 0, data, text, m: r * r }; e._b = b; this.box.append(e); this.balls.push(b); this.paint(b); this.wake(); return b;
    }
    drop(b) { b.e.remove(); this.balls = this.balls.filter((x) => x !== b); }
    paint(b) { b.e.style.transform = `translate(${b.x - b.r}px,${b.y - b.r}px) rotate(${b.a}rad)`; }
    wake() { this.still = 0; if (!this.on && this.seen !== false) { this.on = true; this.t = performance.now(); requestAnimationFrame((t) => this.loop(t)); } }
    loop(t) {
      const dt = Math.min(.032, (t - this.t) / 1000 || .016); this.t = t; let e = 0;
      for (let i = 0; i < 3; i++) this.step(dt / 3);
      for (const b of this.balls) { e = Math.max(e, Math.abs(b.vx) + Math.abs(b.vy)); this.paint(b); }
      this.opt.tick?.(this); this.still = e < 14 && !this.held ? this.still + 1 : 0;
      if (this.still > 50 || this.seen === false || !this.box.isConnected) { this.on = false; return; }
      requestAnimationFrame((q) => this.loop(q));
    }
    step(dt) {
      const B = this.balls, G = this.opt.gravity || (() => 1500);
      for (const b of B) {
        if (b.held) { b.vx = (b.tx - b.x) * 16; b.vy = (b.ty - b.y) * 16; } else b.vy += G(b) * dt;
        b.vx *= 1 - .9 * dt; b.vy *= 1 - .5 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += (b.vx / b.r * .35 - b.a * 1.6) * dt;
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * .4; } if (b.x > this.w - b.r) { b.x = this.w - b.r; b.vx = -Math.abs(b.vx) * .4; }
        this.opt.wall?.(b, this);
      }
      for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
        const p = B[i], q = B[j]; if (p.gone || q.gone || p.inn !== q.inn) continue; const dx = q.x - p.x, dy = q.y - p.y, R = p.r + q.r, d2 = dx * dx + dy * dy; if (d2 >= R * R || !d2) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, o = (R - d) * .8, M = p.m + q.m;
        p.x -= nx * o * q.m / M; p.y -= ny * o * q.m / M; q.x += nx * o * p.m / M; q.y += ny * o * p.m / M;
        const v = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny; if (v < 0) { const k = -1.25 * v / M; p.vx -= k * q.m * nx; p.vy -= k * q.m * ny; q.vx += k * p.m * nx; q.vy += k * p.m * ny; }
      }
    }
    grab(ev) {
      const b = ev.target.closest(".ball")?._b; if (!b || b.gone) return; ev.preventDefault(); b.e.focus({ preventScroll: true });
      const o = this.box.getBoundingClientRect(), x0 = ev.clientX, y0 = ev.clientY, ox = b.x - x0, oy = b.y - y0; let far = 0;
      b.held = this.held = true; b.tx = b.x; b.ty = b.y; b.e.classList.add("held"); b.e.setPointerCapture(ev.pointerId); this.wake();
      const mv = (e) => { far = Math.max(far, Math.hypot(e.clientX - x0, e.clientY - y0)); b.tx = Math.max(b.r, Math.min(this.w - b.r, e.clientX + ox)); b.ty = Math.max(b.r * .5, Math.min(this.h - b.r * .5, e.clientY + oy)); };
      const up = () => { b.e.removeEventListener("pointermove", mv); b.held = this.held = false; b.e.classList.remove("held"); this.skip = b; setTimeout(() => (this.skip = null), 60); this.opt.release?.(b, far < 8, this); this.wake(); };
      b.e.addEventListener("pointermove", mv); b.e.addEventListener("pointerup", up, { once: true }); b.e.addEventListener("pointercancel", up, { once: true });
    }
  }
  const floor = (at) => (b, pit) => { const y = at(b, pit); if (y != null && b.y > y - b.r) { b.y = y - b.r; b.vy = Math.abs(b.vy) < 40 ? 0 : -b.vy * .32; b.vx *= .985; } };
  const keyTap = (pit, fn) => pit.box.addEventListener("click", (e) => { const b = e.target.closest(".ball")?._b; if (b && !pit.skip) fn(b); });

  /* ---------- 首頁：撕開包裝 ---------- */
  function tear() {
    const intro = $("#intro"); if (!intro) return;
    const f = el("div", "bagfield", `<div class="bag"><div class="bag-in"></div>
      <div class="bag-face"><p class="bag-name"></p><div class="bag-tag"><b></b><p></p></div><img src="icons/bunny.svg" alt=""></div>
      <button type="button" class="strip"><span></span></button></div>`);
    intro.prepend(f);
    const strip = $(".strip", f), bag = $(".bag", f);
    const words = () => { $(".bag-name", f).textContent = L("這包有什麼？", "What's inside?"); $(".bag-tag b", f).textContent = L("成分", "Ingredients"); $(".bag-tag p", f).textContent = L("小麥粉、棕櫚油、砂糖、花生醬、全脂奶粉、麥芽糊精、食鹽、大豆卵磷脂、碳酸氫鈉、香料、玉米澱粉、葡萄糖漿", "Wheat flour, palm oil, sugar, peanut butter, whole milk powder, maltodextrin, salt, soy lecithin, baking soda, flavor"); $("span", strip).textContent = L("從這裡撕開", "Tear here"); };
    words(); new MutationObserver(words).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    const pit = new Pit(f, { wall: floor((b, p) => p.h - 6), release: (b, tap) => { if (tap) b.vy = -620; } });
    let p = 0, open = false;
    const set = (v) => { p = Math.max(p, Math.min(1, v)); strip.style.setProperty("--p", p); if (p > .82) burst(); };
    function burst() {
      if (open) return; open = true; strip.style.setProperty("--p", 1); f.classList.add("open"); navigator.vibrate?.(25);
      const a = f.getBoundingClientRect(), b = bag.getBoundingClientRect(), x = b.left - a.left + b.width / 2, y = b.top - a.top + 30;
      const list = zh() ? [["花生醬", 1], ["砂糖"], ["棕櫚油"], ["全脂奶粉", 1], ["食鹽"], ["香料"], ["小麥粉", 2], ["碳酸氫鈉"], ["麥芽糊精"], ["可可粉"], ["膨脹劑"], ["玉米澱粉"]] : [["peanut butter", 1], ["sugar"], ["palm oil"], ["milk powder", 1], ["salt"], ["flavor"], ["wheat", 2], ["baking soda"], ["cocoa"], ["corn starch"]];
      const s = Math.min(1.25, a.width / 390);
      list.forEach(([t, k], i) => setTimeout(() => pit.add({ text: t, f: (k === 1 ? 27 : k ? 20 : 13) * s, cls: k === 1 ? "hot" : k ? "warm" : "", x: x + (Math.random() - .5) * 60, y, vx: (Math.random() - .5) * 620, vy: calm ? 0 : -520 - Math.random() * 330 }), calm ? 0 : i * 70));
    }
    strip.addEventListener("pointerdown", (e) => {
      if (open) return; strip.setPointerCapture(e.pointerId); const w = strip.offsetWidth, x0 = e.clientX; let far = 0; strip.classList.add("pull");
      const mv = (q) => { far = Math.abs(q.clientX - x0); set(far / (w * .72)); };
      strip.addEventListener("pointermove", mv); strip.addEventListener("pointerup", () => { strip.removeEventListener("pointermove", mv); strip.classList.remove("pull"); if (!open && far >= 6) { p = 0; strip.style.setProperty("--p", 0); } }, { once: true });
    });
    // 點一下或按 Enter 也能撕開
    strip.addEventListener("click", () => { if (open) return; if (calm) return burst(); let k = p; (function go() { k += .055; set(k); if (!open) requestAnimationFrame(go); })(); });
    // 再點包裝就重來一次
    $(".bag-face", f).addEventListener("click", () => { if (!open) return strip.click(); open = false; p = 0; strip.style.setProperty("--p", 0); f.classList.remove("open"); [...pit.balls].forEach((b) => pit.drop(b)); });
  }

  /* ---------- 我的清單：丟進籃子 ---------- */
  let bin;
  function basket() {
    const body = $("#profile .step-body"); if (!body) return;
    const tags = $$(".tag", body); if (!tags.length) return;
    if (!bin || !bin.box.isConnected) {
      const box = el("div", "bin", `<p class="bin-up"></p><p class="bin-down"></p>`); body.prepend(box);
      const old = bin?.balls; bin = new Pit(box, {
        gravity: (b) => (b.inn ? 1500 : -700),
        wall: (b, p) => { const mid = p.h * .54; if (b.y < b.r + 34) { b.y = b.r + 34; b.vy = Math.abs(b.vy) * .25; b.vx *= .98; } if (b.y > p.h - b.r - 6) { b.y = p.h - b.r - 6; b.vy = Math.abs(b.vy) < 40 ? 0 : -b.vy * .3; b.vx *= .98; } if (!b.inn && !b.held && b.y > mid - b.r) b.vy -= 60; },
        release: (b, tap, p) => { const below = b.y > p.h * .54; if (tap || below !== b.inn) flip(b); },
      });
      keyTap(bin, flip); bin.measure();
      const n = tags.length; tags.forEach((g, i) => {
        const inn = g.getAttribute("aria-pressed") === "true", was = old?.find((o) => o.data.key === g.dataset.cond), W = bin.w || 340, H = bin.h || 460;
        const b = bin.add({ text: $("span", g).textContent.replace("・", ""), f: Math.max(14, Math.min(23, Math.sqrt(W * H) / 26)), x: was?.x ?? 40 + (i * 83) % Math.max(60, W - 80), y: was?.y ?? (inn ? H * .7 + (i % 3) * 20 : 70 + (i / n) * H * .4), data: { key: g.dataset.cond } }); b.inn = inn;
      });
    }
    $(".bin-up", bin.box).textContent = L("飄著的：不用避開", "Floating: not on my list"); $(".bin-down", bin.box).textContent = L("丟進來，我要避開", "Drop here to avoid");
    for (const b of bin.balls) { const g = $(`.tag[data-cond="${b.data.key}"]`, body); const inn = g?.getAttribute("aria-pressed") === "true"; if (b.inn !== inn) { b.inn = inn; b.vy = inn ? 260 : -420; } b.e.classList.toggle("in", inn); b.e.setAttribute("aria-pressed", inn); }
    bin.wake();
  }
  function flip(b) { navigator.vibrate?.(12); $(`#profile .tag[data-cond="${b.data.key}"]`)?.click(); }

  /* ---------- 結果：搖篩子 ---------- */
  function sieve(d, box, marks) {
    const v = $(".verdict", box), state = v?.dataset.state; if (!v || state === "unknown" || !marks.length) return;   // 讀不清楚時不玩，直接請人核對
    const s = el("div", "sieve", `<p class="sv-tip"></p><div class="sv-bar" role="button" tabindex="0"><i></i><img src="icons/bunny.svg" alt=""></div><p class="sv-out" aria-live="polite"></p>`);
    d.before(s); const bar = $(".sv-bar", s), tell = el("div", "tell"); tell.hidden = true; tell.setAttribute("role", "status"); s.after(tell);
    let bx = 0, out = 0, energy = 0, last = 0;
    const small = marks.filter((m) => !m.k).length, keep = marks.length - small, Y = (p) => p.h - 104;
    const tip = () => { $(".sv-tip", s).textContent = out >= small ? (keep ? L("留下來的，點一下看原因", "Tap what's left to see why") : L("清單上的都沒留下，還是要核對包裝", "Nothing from your list stayed. Still check the pack")) : L("左右搖篩子", "Shake the sieve"); $(".sv-out", s).textContent = out ? L(`${out} 種和你的清單無關`, `${out} not on your list`) : ""; };
    const pit = new Pit(s, {
      wall: (b, p) => { const y = Y(p); if (!b.gone && b.y > y - b.r) { b.y = y - b.r; b.vy = Math.abs(b.vy) < 50 ? 0 : -b.vy * .3; b.vx *= .985; } if (b.y > p.h + b.r * 2) b.dead = true; },
      release: (b, tap) => { if (tap) show(b); },
      tick: (p) => { for (const b of p.balls.filter((x) => x.dead)) p.drop(b); },
    });
    keyTap(pit, show); pit.measure();
    function show(b) {
      b.vy = -380; pit.wake(); if (!b.data.k) { b.data.m.click(); return; }
      const w = d._why?.(b.data.m); if (!w) return; $$(".ball.on", s).forEach((x) => x.classList.remove("on")); b.e.classList.add("on"); tell.replaceChildren(w); tell.hidden = false; tell.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
    }
    function shake(dx) {
      bx = Math.max(-46, Math.min(46, bx + dx)); bar.style.setProperty("--bx", bx + "px"); energy += Math.abs(dx);
      for (const b of pit.balls) if (!b.gone && b.y > Y(pit) - b.r * 3.2) { b.vx += dx * (b.data.k ? 5 : 11); b.vy -= Math.abs(dx) * (b.data.k ? 1.5 : 6); }
      while (energy > 34) { energy -= 34; const b = pit.balls.filter((x) => !x.data.k && !x.gone).sort((p, q) => q.y - p.y)[0]; if (!b) break; b.gone = true; b.vy = 180; out++; navigator.vibrate?.(8); tip(); }
      pit.wake();
    }
    bar.addEventListener("pointerdown", (e) => { bar.setPointerCapture(e.pointerId); last = e.clientX; const mv = (q) => { shake(q.clientX - last); last = q.clientX; }; bar.addEventListener("pointermove", mv); bar.addEventListener("pointerup", () => { bar.removeEventListener("pointermove", mv); bx = 0; bar.style.setProperty("--bx", "0px"); }, { once: true }); });
    const auto = () => { let i = 0; (function go() { shake(Math.sin(i++ / 2.2) * 26); if (i < 26 + small * 3 && out < small) requestAnimationFrame(go); else { bx = 0; bar.style.setProperty("--bx", "0px"); } })(); };
    let px = 0; bar.addEventListener("pointerdown", (e) => (px = e.clientX), true); bar.addEventListener("click", (e) => { if (Math.abs(e.clientX - px) < 6) auto(); });
    bar.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); auto(); } }); bar.setAttribute("aria-label", L("搖篩子", "Shake the sieve"));
    const u = Math.min(1.35, (pit.w || 350) / 350), order = [...marks].sort((a, b) => a.k - b.k);
    order.forEach((m, i) => { const go = () => { const W = pit.w || 340; pit.add({ text: m.text, f: (m.k === 2 ? 33 : m.k ? 22 : 13) * u * (m.k && [...m.text].length > 6 ? .72 : 1), cls: m.k === 2 ? "hot" : m.k ? "warm" : "", x: W * (.2 + .6 * ((i * .37) % 1)), y: calm ? 60 + i * 6 : -60 - (i % 3) * 30, vx: (Math.random() - .5) * 200, data: m }); }; calm ? go() : setTimeout(go, 250 + i * 75); });
    if (calm) setTimeout(() => { while (out < small) shake(30); bx = 0; bar.style.setProperty("--bx", "0px"); }, 50);
    tip();
  }

  /* 結果：把整段成分攤開，和你有關的字放大，點字在原地展開原因 */
  function reading() {
    const box = $("#resultBody"), src = box && $(".ingredient-text", box); if (!src || $(":scope > .reading", box)) return;
    const d = document.createElement("div"); d.className = "reading"; d.innerHTML = src.innerHTML;
    const hits = $$(".hit", box), balls = new Map(); let n = 0;
    const why = (own) => { const w = document.createElement("span"); w.className = "why-here"; w.setAttribute("role", "status");
      for (const h of own) { const b = document.createElement("b"); b.textContent = $(".hit-head b", h).textContent + "　" + ($(".sev", h)?.textContent || ""); w.append(b, $$(":scope > p, :scope > .note", h).map((x) => x.textContent.trim()).join(" ")); const r = $(".ev-rule", h); if (r) { const s = document.createElement("small"); s.textContent = r.textContent; w.append(s); } } return w; };
    const ownOf = (m) => hits.filter((h) => $$("[data-tok]", h).some((k) => k.dataset.tok === m.dataset.tok));
    d._why = (m) => { const o = ownOf(m); return o.length ? why(o) : null; };
    for (const m of $$("mark", d)) {
      const cls = m.className, own = ownOf(m);
      if (/\bneg\b/.test(cls)) continue;
      const k = /\bdanger\b/.test(cls) ? 2 : /\b(caution|maybe)\b/.test(cls) ? 1 : 0, was = balls.get(m.textContent);
      if (!was || was.k < k) balls.set(m.textContent, { text: m.textContent, k, m });
      if (/\bdanger\b/.test(cls)) m.classList.add("hot"); else if (/\b(caution|maybe)\b/.test(cls)) m.classList.add("warm"); else continue;
      m.style.setProperty("--i", n++); if (!own.length) continue;
      m.setAttribute("aria-expanded", "false");
      const toggle = (e) => {
        e.stopPropagation(); e.preventDefault(); const open = m.getAttribute("aria-expanded") === "true";
        $$(".why-here", d).forEach((x) => x.remove()); $$('[aria-expanded="true"]', d).forEach((x) => x.setAttribute("aria-expanded", "false")); if (open) return;
        m.setAttribute("aria-expanded", "true"); const w = why(own);
        m.after(w); w.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
      };
      m.addEventListener("click", toggle); m.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") toggle(e); });
    }
    if (n) { const s = document.createElement("span"); s.className = "reading-tip"; s.textContent = zh() ? "放大的字和你的清單有關，點一下看原因。" : "Large words match your list. Tap one to see why."; d.append(s); if (!calm) d.classList.add("play"); }
    $(".verdict", box)?.after(d);
    const all = [...balls.values()]; sieve(d, box, [...all.filter((x) => x.k), ...all.filter((x) => !x.k).slice(0, 26)]);
    const list = $(":scope > .result-block:has(.hits)", box);
    if (list) { const f = document.createElement("details"); f.className = "hit-fold"; f.innerHTML = "<summary></summary>"; $("summary", f).textContent = $("h4", list)?.textContent || (zh() ? "逐項說明" : "Details"); $("h4", list)?.remove(); list.before(f); f.append(list); }
  }

  tear(); basket(); reading();
  new MutationObserver((ms) => { if (ms.every((m) => m.target.closest?.(".bin,.sieve"))) return; basket(); reading(); }).observe($("#panel"), { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
})();
