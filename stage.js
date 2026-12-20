/* =========================================================================
 * 安心成分 — 比對轉盤
 *   盤緣：你要避開的項目（貼紙），可以用手指或滑鼠「轉」它，像餐廳的轉盤；
 *         轉到最上面的那張會放大，小查會念出它是什麼。
 *   盤中：認出的成分；命中時用虛線連到貼紙。結果出來會蓋一個印章。
 *   只用 DOM + SVG + Web Animations，沒有 Canvas、沒有外部函式庫。
 * ========================================================================= */
const Stage = (() => {
  const $ = (s) => document.querySelector(s);
  const plate = $("#plate"), rim = $("#rim"), food = $("#food"), links = $("#links"), hint = $("#plateHint");
  const buddy = $("#buddy"), bubble = $("#bubble");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const EMOJI = {
    hypertension: "🧂", hyperglycemia: "🍬", hyperlipidemia: "🍟", g6pd: "🌿", lactose_intolerance: "🍦",
    egg: "🥚", milk: "🥛", gluten: "🌾", soy: "🌱", peanut: "🥜", shellfish: "🦐", fish: "🐟",
    tree_nut: "🌰", mango: "🥭", sulfite: "🍷", bee: "🍯",
  };
  let markers = [], hitMap = {}, sats = [];
  let onToggle = () => {}, onSat = () => {}, onFront = () => {}, onSpin = () => {};
  let focusTok = null, fly = null;

  /* ---------- 轉盤狀態 ---------- */
  let rot = 0, vel = 0, spinning = false, target = null, frontId = null;
  const TAU = Math.PI * 2;
  const step = () => (markers.length ? TAU / Math.min(markers.length, 12) : TAU);

  function setMarkers(list) {
    const prev = new Set(markers.map((m) => m.id));
    markers = list.filter((m) => m.selected);
    rim.innerHTML = "";
    markers.forEach((m, i) => {
      const b = document.createElement("div");
      b.className = "sticker"; b.dataset.id = m.id; b.dataset.i = i;
      const em = EMOJI[m.id];
      b.innerHTML = `<button type="button" class="em${em ? "" : " txt"}"></button><span class="nm"></span>` +
        `<button type="button" class="x" aria-label="remove">×</button>`;
      const btn = b.querySelector(".em");
      btn.textContent = em || m.label.slice(0, 1);
      btn.setAttribute("aria-label", m.label);
      b.querySelector(".nm").textContent = m.label;
      btn.addEventListener("click", () => { if (!dragMoved) spinTo(m.id); });
      b.querySelector(".x").addEventListener("click", (e) => { e.stopPropagation(); onToggle(m.id); });
      if (!prev.has(m.id) && !(fly && fly.id === m.id)) b.classList.add("pop");
      rim.appendChild(b);
    });
    layout();
    // 從標籤飛進盤子
    if (fly) {
      const el = rim.querySelector(`.sticker[data-id="${CSS.escape(fly.id)}"] .em`);
      if (el && !reduce) {
        const r = el.getBoundingClientRect();
        const dx = fly.rect.left + fly.rect.width / 2 - (r.left + r.width / 2), dy = fly.rect.top + fly.rect.height / 2 - (r.top + r.height / 2);
        el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(.6)`, opacity: .4 }, { transform: "translate(0,0) scale(1.25)", offset: .75 }, { transform: "none", opacity: 1 }],
          { duration: 650, easing: "cubic-bezier(.3,.8,.3,1)" });
      }
      const fid = fly.id;
      if (el) setTimeout(() => spinTo(fid), reduce ? 0 : 420);
      fly = null;
    }
    applyHits(false);
    drawLinks();
  }

  // 依角度擺貼紙：12 張以內一圈，更多就內外兩圈（內圈不跟著轉，避免太亂）
  function layout() {
    const n = markers.length, k = Math.min(n, 12);
    let best = null, bestD = 9;
    rim.querySelectorAll(".sticker").forEach((b) => {
      const i = +b.dataset.i, inner = i >= 12;
      const kk = inner ? n - 12 : k, j = inner ? i - 12 : i;
      const a = -Math.PI / 2 + (j / kk) * TAU + (inner ? Math.PI / kk : rot);
      const r = inner ? 30 : 42;
      b.style.left = 50 + Math.cos(a) * r + "%"; b.style.top = 50 + Math.sin(a) * r + "%";
      if (!inner) {
        let d = Math.abs(((a + Math.PI / 2) % TAU + TAU) % TAU); d = Math.min(d, TAU - d);
        if (d < bestD) { bestD = d; best = b; }
      }
    });
    rim.querySelectorAll(".sticker.front").forEach((b) => b !== best && b.classList.remove("front"));
    if (best && bestD < step() / 2.2) {
      best.classList.add("front");
      if (best.dataset.id !== frontId) { frontId = best.dataset.id; if (spinning || target != null) onFront(frontId); }
    }
  }

  /* 轉到某張貼紙在最上面 */
  function spinTo(id) {
    const i = markers.findIndex((m) => m.id === id);
    if (i < 0 || i >= 12) { focusOn(id); onFront(id); return; }
    const want = -(i / Math.min(markers.length, 12)) * TAU;
    let d = ((want - rot) % TAU + TAU) % TAU; if (d > Math.PI) d -= TAU;
    target = rot + d; frontId = null; kick();
  }
  function kick() { if (!spinning) { spinning = true; requestAnimationFrame(tick); } }
  function tick() {
    if (target != null) {
      const d = target - rot;
      rot += reduce ? d : d * 0.16;
      if (Math.abs(d) < 0.002) { rot = target; target = null; }
    } else if (!dragging) {
      rot += vel; vel *= 0.94;
      if (Math.abs(vel) < 0.002) {
        vel = 0;
        // 停下來時吸到最近的一格
        const s = step(), snap = Math.round(rot / s) * s;
        if (Math.abs(snap - rot) > 0.002) target = snap;
      }
    }
    layout(); drawLinks();
    if (target != null || vel !== 0 || dragging) requestAnimationFrame(tick);
    else spinning = false;
  }

  /* 拖曳、滑輪轉動 */
  let dragging = false, dragMoved = false, lastA = 0, lastT = 0, startX = 0, startY = 0;
  const angleOf = (e) => { const r = plate.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
  plate.addEventListener("pointerdown", (e) => {
    if (!markers.length || e.target.closest(".x, .chip-f")) return;
    dragging = true; dragMoved = false; target = null; vel = 0;
    lastA = angleOf(e); lastT = performance.now(); startX = e.clientX; startY = e.clientY;
    plate.setPointerCapture(e.pointerId);
  });
  plate.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    if (!dragMoved && Math.hypot(e.clientX - startX, e.clientY - startY) < 6) return;
    if (!dragMoved) { dragMoved = true; plate.classList.add("grab"); kick(); }
    const a = angleOf(e), now = performance.now();
    let d = a - lastA; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
    rot += d; vel = d / Math.max(1, now - lastT) * 16; lastA = a; lastT = now;
  });
  const end = () => { if (!dragging) return; dragging = false; plate.classList.remove("grab"); if (dragMoved) onSpin(); kick(); setTimeout(() => (dragMoved = false), 0); };
  plate.addEventListener("pointerup", end); plate.addEventListener("pointercancel", end);
  plate.addEventListener("wheel", (e) => {
    if (!markers.length) return;
    e.preventDefault(); target = null; vel += Math.sign(e.deltaY || e.deltaX) * 0.05; kick(); onSpin();
  }, { passive: false });

  /* ---------- 結果 ---------- */
  function setResult(hits, fresh) {
    hitMap = {};
    for (const h of hits) hitMap[h.key] = h.sev;
    applyHits(fresh);
    if (fresh) {
      const worst = hits.find((h) => h.sev === "danger") || hits[0];
      if (worst) setTimeout(() => spinTo(worst.key), reduce ? 0 : 700);
    }
  }
  function applyHits(fresh) {
    rim.querySelectorAll(".sticker").forEach((b) => {
      const sev = hitMap[b.dataset.id];
      b.classList.toggle("hit-danger", sev === "danger");
      b.classList.toggle("hit-caution", sev === "caution");
      if (fresh && sev && !reduce) { b.classList.remove("shake"); void b.offsetWidth; b.classList.add("shake"); }
    });
  }
  function focusOn(id) {
    const b = rim.querySelector(`.sticker[data-id="${CSS.escape(id)}"]`);
    if (!b) return;
    b.classList.remove("bounce"); void b.offsetWidth; b.classList.add("bounce");
    setTimeout(() => b.classList.remove("bounce"), 500);
  }

  /* 印章：結果出來時「蓋」在盤子上 */
  function stamp(verdict, label) {
    plate.querySelectorAll(".stamp").forEach((s) => s.remove());
    if (!label || verdict === "none") return;
    const s = document.createElement("div");
    s.className = "stamp " + verdict; s.textContent = label;
    plate.appendChild(s);
    if (verdict === "danger" && !reduce) plate.animate([{ transform: "translate(-50%,-50%)" }, { transform: "translate(calc(-50% - 6px),-50%)" }, { transform: "translate(calc(-50% + 5px),-50%)" }, { transform: "translate(-50%,-50%)" }], { duration: 300, delay: 380 });
  }

  /* ---------- 盤中成分 ---------- */
  const MAX_FOOD = 14;
  function setIngredients(list) {
    sats = list;
    food.innerHTML = "";
    hint.hidden = !!list.length;
    if (!list.length) plate.querySelectorAll(".stamp").forEach((s) => s.remove());
    list.slice(0, MAX_FOOD).forEach((it, i) => {
      const c = document.createElement("button");
      c.type = "button"; c.className = "chip-f" + (it.sev ? " " + it.sev : "");
      c.textContent = it.text; c.dataset.tok = it.tok;
      c.style.animationDelay = (reduce ? 0 : 200 + i * 45) + "ms";
      c.addEventListener("click", () => onSat(it));
      c.addEventListener("pointerenter", () => highlightIngredient(it.tok));
      c.addEventListener("pointerleave", () => highlightIngredient(null));
      food.appendChild(c);
    });
    if (list.length > MAX_FOOD) {
      const m = document.createElement("span"); m.className = "more-f"; m.textContent = `+${list.length - MAX_FOOD}`;
      food.appendChild(m);
    }
    setTimeout(drawLinks, reduce ? 0 : 900);
  }
  function highlightIngredient(tok) {
    focusTok = tok;
    food.querySelectorAll(".chip-f").forEach((c) => c.classList.toggle("focus", !!tok && c.dataset.tok === tok));
    drawLinks();
  }

  /* ---------- 連線：命中的成分 → 盤緣貼紙 ---------- */
  const COL = { danger: "#d9474f", caution: "#d08a12", maybe: "#d08a12" };
  function drawLinks() {
    const pr = plate.getBoundingClientRect();
    if (!pr.width) return;
    links.setAttribute("viewBox", `0 0 ${pr.width} ${pr.height}`);
    if (document.body.dataset.step !== "result") { links.innerHTML = ""; return; }
    let html = "";
    for (const it of sats.slice(0, MAX_FOOD)) {
      // 平常不畫線，只有指著（或點）某個成分時，才拉一條線到它影響的貼紙
      if (!it.sev || !it.targets || !it.targets.length || focusTok !== it.tok) continue;
      const c = food.querySelector(`.chip-f[data-tok="${CSS.escape(it.tok)}"]`);
      if (!c) continue;
      const cr = c.getBoundingClientRect();
      const x1 = cr.left + cr.width / 2 - pr.left, y1 = cr.top + cr.height / 2 - pr.top;
      for (const id of it.targets) {
        const e = rim.querySelector(`.sticker[data-id="${CSS.escape(id)}"] .em`);
        if (!e) continue;
        const er = e.getBoundingClientRect();
        const x2 = er.left + er.width / 2 - pr.left, y2 = er.top + er.height / 2 - pr.top;
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, cx = pr.width / 2, cy = pr.height / 2;
        const qx = mx + (mx - cx) * 0.25, qy = my + (my - cy) * 0.25;
        const op = 0.9;
        html += `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} Q${qx.toFixed(1)} ${qy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${COL[it.sev] || COL.caution}" opacity="${op}"/>`;
      }
    }
    links.innerHTML = html;
  }

  /* ---------- 掃描中：放大鏡在盤子上繞 ---------- */
  let glass = null;
  function setScanning(on) {
    if (on && !glass) { glass = document.createElement("div"); glass.className = "glass"; glass.textContent = "🔍"; plate.appendChild(glass); }
    if (!on && glass) { glass.remove(); glass = null; }
    face(on ? "think" : moodFace);
  }

  /* ---------- 小查的表情與對話 ---------- */
  const FACE = { idle: "idle", safe: "happy", caution: "worry", danger: "alarm", unknown: "confused", none: "idle" };
  let moodFace = "idle";
  function setMood(m) { moodFace = FACE[m] || "idle"; if (!glass) face(moodFace); }
  function face(f) { buddy.dataset.face = f; }
  let lastSay = "";
  function say(text, force) {
    const rb = document.getElementById("resBubble");   // 結果卡裡的小查也說同一句
    if (rb && text) rb.textContent = text;
    if (!text || (text === lastSay && !force)) return;
    lastSay = text;
    bubble.textContent = text;
    bubble.classList.remove("say"); void bubble.offsetWidth; bubble.classList.add("say");
  }

  let rt = 0;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(drawLinks, 120); });

  return {
    setMarkers, setResult, focusOn, spinTo, stamp, setIngredients, highlightIngredient, setScanning, setMood, say, face,
    measure: () => { layout(); drawLinks(); },
    flyFrom(id, rect) { fly = { id, rect }; },
    nudge(dir) { if (!markers.length) return; target = Math.round(rot / step()) * step() + dir * step(); frontId = null; kick(); },
    onToggle(fn) { onToggle = fn; },
    onIngredient(fn) { onSat = fn; },
    onFront(fn) { onFront = fn; },
    onSpin(fn) { onSpin = fn; },
  };
})();
