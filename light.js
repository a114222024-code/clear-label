/* =========================================================================
 * 安心成分 — 光（主畫面）
 *   首頁是你的避開清單：點亮的字就是要避開的。
 *   拍完後照片留在畫面上暗下來，只有你要避開的字還亮著，鏡頭推近，說一句話。
 *   字的位置來自辨識結果（FilmLabel 或 Tesseract 傳統引擎），判斷沿用 app.js。
 * ========================================================================= */
const LightUI = (() => {
  const L = {
    zh: {
      ask: "你要避開什麼？", pick: "選好後，拍下成分表。", shoot: "已選 {n} 項。拍下成分表就會比對。", label: "成分表", other: "更多…", album: "相簿", code: "條碼", type: "打字", log: "紀錄",
      shutter: "拍成分表", reading: "正在讀。", stop: "停止", next: "下一個", all: "全部成分", again: "重拍", close: "關上",
      has: "有{x}。", may: "可能有{x}。", watch: "留意{x}。", like: "像是{x}。", high: "{x}偏高。",
      avoid: "要避開（{who}）", care: "要留意（{who}）", none: "沒有讀到。", noneSub: "讀到 {n} 種成分，沒有你避開的。照片可能漏字，請再看一眼包裝。",
      unsure: "還不確定。", unsureSub: "有些字沒讀清楚，不能當作沒有。靠近一點再拍，或自己核對文字。",
      blur: "看不清楚。", blurSub: "讓成分那一段佔滿畫面，避開反光，再拍一次。", empty: "還沒選。", emptySub: "讀到 {n} 種成分。先選你要避開的，才能比對。",
      choose: "選避開的", partial: "可能還有沒讀到的字，請對照包裝。", fix: "改文字", full: "完整分析", listNote: "這是照片裡讀到的字，可能有漏。請對照包裝確認。",
      neg: "標示不含", maybe: "可能含有", who: "現在是{name}，換人", addWho: "新增家人", edit: "編輯清單", nothing: "還沒選", photo: "你拍的照片", whose: "幫誰看？", home: "回首頁", unread: "沒有讀到成分。",
    },
    en: {
      ask: "What do you avoid?", pick: "Choose, then photograph the label.", shoot: "{n} chosen. Photograph the label to compare.", label: "Label", other: "More…", album: "Album", code: "Barcode", type: "Type", log: "History",
      shutter: "Photograph label", reading: "Reading.", stop: "Stop", next: "Next", all: "All ingredients", again: "Retake", close: "Close",
      has: "{x}.", may: "Maybe {x}.", watch: "Watch {x}.", like: "Looks like {x}.", high: "High {x}.",
      avoid: "Avoid ({who})", care: "Use caution ({who})", none: "Not found.", noneSub: "{n} ingredients read, none on your list. The photo may miss words, so check the package.",
      unsure: "Not sure.", unsureSub: "Some words were unclear, so this can't count as clear. Move closer and retake, or check the text.",
      blur: "Can't read it.", blurSub: "Fill the frame with the ingredients, avoid glare and try again.", empty: "Nothing chosen.", emptySub: "{n} ingredients read. Choose what you avoid to compare.",
      choose: "Choose", partial: "Some words may be missing. Check the package.", fix: "Edit text", full: "Full analysis", listNote: "Read from your photo and may be incomplete. Check the package.",
      neg: "Label excludes", maybe: "May contain", who: "Checking for {name}, switch", addWho: "Add a person", edit: "Edit list", nothing: "Nothing chosen", photo: "Your photo", whose: "Checking for", home: "Home", unread: "No ingredients read.",
    },
  };
  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
    album: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="3.5"/><circle cx="8.6" cy="9.4" r="1.5"/><path d="m4 17 4.6-4.4 3.2 3 3.4-3.6 5 4.8"/>'),
    log: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.4V12l3.2 2"/>'),
    close: svg('<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>'),
  };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));
  const squash = (s) => String(s).replace(/\s/g, "").toLowerCase();

  function init(app) {
    const { state, photo, esc } = app;
    const root = document.getElementById("lux"), $ = (s) => root.querySelector(s);
    const T = () => L[state.lang], fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");
    let mode = "", shot = false, job = 0, at = 0, steps = [], pieces = [], W = 1, H = 1, turned = 0, marks = null;

    root.innerHTML = `
      <div id="luxView"><div id="luxWorld"><canvas id="luxPhoto" role="img"></canvas><canvas id="luxDark" aria-hidden="true"></canvas><i id="luxBeam"></i></div></div>
      <div id="luxShade"></div>
      <header><button type="button" id="luxBrand"></button><button type="button" id="luxLang"></button><button type="button" id="luxWho"></button></header>
      <div id="luxHome"><h1></h1><p></p><div id="luxWords"></div></div>
      <div id="luxSay" aria-live="polite"><h2></h2><p></p></div>
      <div id="luxModes"><button type="button" data-lux="code"></button><b></b><button type="button" data-lux="type"></button></div>
      <div id="luxDock"><button type="button" data-lux="album">${ICON.album}<span></span></button><button type="button" id="luxShot"></button><button type="button" data-lux="log">${ICON.log}<span></span></button></div>
      <div id="luxFoot"></div>
      <div id="luxSheet" hidden></div>`;
    const world = $("#luxWorld");

    /* ---------- 首頁：清單就是畫面 ---------- */
    const labelOf = (k) => app.t().cond[k]?.[0] || k;
    function home() {
      const t = T(), conds = state.profile.conds, base = [...app.ALLERGENS, ...app.HEALTH];
      const list = [...base, ...conds.filter((k) => !base.includes(k))].map((k) => [k, labelOf(k), conds.includes(k)])
        .concat(app.customTerms().map((w) => ["custom:" + w, w, true]));
      const old = [...$("#luxWords").querySelectorAll("[data-k]")];
      if (old.length === list.length && old.every((b, i) => b.dataset.k === list[i][0] && b.textContent === list[i][1])) old.forEach((b, i) => b.setAttribute("aria-pressed", list[i][2]));
      else $("#luxWords").innerHTML = list.map(([k, n, on]) => `<button type="button" data-k="${esc(k)}" aria-pressed="${on}">${esc(n)}</button>`).join("") + `<button type="button" id="luxMore">${t.other}</button>`;
      const n = list.filter((x) => x[2]).length;
      $("h1").textContent = t.ask; $("#luxHome p").textContent = n ? fill(t.shoot, { n }) : t.pick; $("#luxModes b").textContent = t.label;
      const name = app.memberName(app.active());
      $("#luxWho").textContent = name; $("#luxWho").setAttribute("aria-label", fill(t.who, { name }));
      $("#luxLang").textContent = state.lang === "zh" ? "EN" : "中文";
      const inPhoto = mode !== "home";
      $("#luxBrand").innerHTML = inPhoto ? ICON.close : esc(app.t().appName); $("#luxBrand").setAttribute("aria-label", inPhoto ? t.home : app.t().appName);
      $("#luxShot").setAttribute("aria-label", t.shutter); $("#luxPhoto").setAttribute("aria-label", t.photo);
      for (const b of root.querySelectorAll("[data-lux]")) (b.querySelector("span") || b).textContent = t[b.dataset.lux];
    }

    function set(next) {
      mode = next;
      root.hidden = !next; root.dataset.mode = next;
      document.querySelector(".app").inert = !!next;
      if (next !== "home") $("#luxSheet").hidden = true;
      if (next) home();
    }

    /* ---------- 鏡頭 ---------- */
    const cover = () => { const a = innerWidth / W, b = innerHeight / H, lo = Math.min(a, b); return Math.max(lo, Math.min(Math.max(a, b), lo * 2.2)); };
    function cam(x, y, k, fy = 0.36, glide = true) {
      world.classList.toggle("go", glide && !calm);
      const fit = (v, view, size) => (size <= view ? (view - size) / 2 : Math.min(0, Math.max(view - size, v)));
      world.style.transform = `translate3d(${fit(innerWidth / 2 - x * k, innerWidth, W * k)}px,${fit(innerHeight * fy - y * k, innerHeight, H * k)}px,0) scale(${k})`;
    }
    function overview(glide = true) {
      const lit = pieces.filter((p) => p.box);
      if (!lit.length) return cam(W / 2, H / 2, cover(), 0.5, glide);
      const x0 = Math.min(...lit.map((p) => p.box.x - p.box.w / 2)), x1 = Math.max(...lit.map((p) => p.box.x + p.box.w / 2));
      const y0 = Math.min(...lit.map((p) => p.box.y)), y1 = Math.max(...lit.map((p) => p.box.y));
      cam((x0 + x1) / 2, (y0 + y1) / 2, Math.max(cover(), Math.min((innerWidth * 0.86) / (x1 - x0), (innerHeight * 0.4) / Math.max(1, y1 - y0), 2.4)), 0.33, glide);
    }
    function near(b) {
      const sharp = Math.max(photo.src?.width || 0, photo.src?.height || 0) / Math.max(W, H) || 1;
      cam(b.x, b.y, Math.max(cover(), Math.min((innerWidth * 0.62) / b.w, 104 / b.h, 3.4 * sharp)), 0.35);
    }

    /* ---------- 照片：原圖一張、暗的一張 ---------- */
    function draw() {
      const c = $("#luxPhoto"), d = $("#luxDark");
      app.renderRotated(c, 2000); W = c.width; H = c.height; turned = photo.rotation;
      world.style.width = W + "px"; world.style.height = H + "px";
      const k = Math.min(1, 1100 / Math.max(W, H)), g = d.getContext("2d");
      d.width = Math.round(W * k); d.height = Math.round(H * k);
      g.drawImage(c, 0, 0, d.width, d.height);
      g.globalCompositeOperation = "saturation"; g.fillStyle = "#777"; g.fillRect(0, 0, d.width, d.height);
      // 白底標籤要壓得更暗，亮起的字才跳得出來
      const px = g.getImageData(0, 0, d.width, d.height).data; let sum = 0, n = 0;
      for (let i = 1; i < px.length; i += 1604) { sum += px[i]; n++; }
      g.globalCompositeOperation = "source-over"; g.fillStyle = `rgba(13,13,13,${(0.82 + (sum / n / 255) * 0.09).toFixed(3)})`; g.fillRect(0, 0, d.width, d.height);
    }
    // 亮著的字：直接從原始照片裁出來，所以推近後仍是照片能給的最高清晰度
    function piece(text, box) {
      const px = box.h * 0.42, w = box.w + px * 2, h = box.h + px * 1.3, src = photo.src;
      const dens = Math.min(2.5, Math.max(1, Math.max(src.width, src.height) / Math.max(W, H)));
      const c = document.createElement("canvas"), g = c.getContext("2d");
      c.width = Math.ceil(w * dens); c.height = Math.ceil(h * dens);
      g.scale(dens, dens); g.translate(w / 2, h / 2); g.rotate(-box.a); g.translate(W / 2 - box.x, H / 2 - box.y);
      g.rotate((turned * Math.PI) / 180);
      const side = turned % 180 ? H : W, k = side / src.width;
      g.drawImage(src, -src.width * k / 2, -src.height * k / 2, src.width * k, src.height * k);
      c.style.cssText = `width:${w}px;height:${h}px;left:${box.x - w / 2}px;top:${box.y - h / 2}px;transform:rotate(${box.a}rad);--f:${px * 0.8}px`;
      world.append(c);
      return { text, box, el: c };
    }

    /* ---------- 文字在照片的哪裡 ---------- */
    // marks.film：FilmLabel 的字詞；marks.lines：Tesseract 每個字的位置＋前處理的換算資料
    function place(m, x0, y0, x1, y1) {
      let x = (x0 + x1) / 2 / m.scale + m.sx, y = (y0 + y1) / 2 / m.scale + m.sy, a = 0;
      if (m.skew) {
        const s = m.skew, c = Math.cos(s.angle), n = Math.sin(s.angle), u = x - s.cw / 2, v = y - s.ch / 2;
        x = u * c + v * n + s.w / 2 + s.x; y = -u * n + v * c + s.h / 2 + s.y; a = -s.angle;
      }
      const k = W / m.W;
      return { x: x * k, y: y * k, w: ((x1 - x0) / m.scale) * k, h: ((y1 - y0) / m.scale) * k, a };
    }
    function index() {
      if (!marks?.lines || !marks.map) return null;
      const glyphs = [];
      marks.lines.forEach((line, n) => line.forEach((s) => { for (const ch of Lexicon.normalize(s.text).replace(/\s/g, "")) glyphs.push({ ch: ch.toLowerCase(), n, b: s.bbox }); }));
      let str = glyphs.map((g) => g.ch).join("");
      const fixed = app.fixKana(str); if (fixed.length === str.length) str = fixed;
      return { glyphs, str };
    }
    function locate(text, idx) {
      if (marks?.film) {
        const f = marks.film, k = W / f.W;
        return f.list.filter((c) => c.word.includes(text) || text.includes(c.word)).map((c) => {
          const w = c.word.length * f.size, x = c.x + w / 2, h = Math.max(f.size, c.line.h);
          return { x: x * k, y: (c.line.t + c.line.h / 2 + f.slope * (x - f.W / 2)) * k, w: w * k, h: h * k, a: Math.atan(f.slope) };
        });
      }
      const key = squash(text), out = [];
      if (!idx || !key) return out;
      for (let i = idx.str.indexOf(key); i >= 0 && out.length < 6; i = idx.str.indexOf(key, i + key.length)) {
        const run = idx.glyphs.slice(i, i + key.length);
        for (const n of new Set(run.map((g) => g.n))) {
          const bs = run.filter((g) => g.n === n).map((g) => g.b);
          out.push(place(marks.map, Math.min(...bs.map((b) => b.x0)), Math.min(...bs.map((b) => b.y0)), Math.max(...bs.map((b) => b.x1)), Math.max(...bs.map((b) => b.y1))));
        }
      }
      return out.filter((b) => b.w > 2 && b.h > 2);
    }

    /* ---------- 結果：一個字一句話 ---------- */
    function plan(r) {
      const t = T(), seen = new Map();
      for (const h of r?.hits || []) for (const it of h.items) {
        const id = it.nutri || it.text;
        if (seen.has(id)) { const s = seen.get(id); if (!s.names.includes(h.name)) s.names.push(h.name); continue; }
        const food = !app.HEALTH.includes(h.key) && h.key !== "custom", x = food ? h.name : it.text;
        const say = it.nutri ? fill(t.high, { x: app.t().nutri.names[it.nutri] }) : fill(it.guess ? t.like : it.maybe ? t.may : it.sev === "danger" ? t.has : t.watch, { x: it.guess || (it.sev === "danger" || it.maybe ? x : it.text) });
        seen.set(id, { text: it.text, say, sev: it.sev, names: [h.name], food });
      }
      return [...seen.values()];
    }
    function say(big, small) {
      const s = $("#luxSay");
      s.classList.add("off");
      setTimeout(() => { $("#luxSay h2").textContent = big; $("#luxSay p").textContent = small; s.classList.remove("off"); }, calm || !$("#luxSay h2").textContent ? 0 : 380);
    }
    function foot(items) { const main = items[items.length === 3 ? 1 : items.length - 1]?.[0]; $("#luxFoot").innerHTML = items.map(([k, text]) => `<button type="button" data-do="${k}"${k === main ? ' class="main"' : ""}>${esc(text)}</button>`).join(""); }
    function glow(cur) {
      const hit = (p) => steps.findIndex((s) => p.text === s.text);
      for (const p of pieces) { const i = hit(p); p.el.className = i < 0 ? (steps.length ? "" : "dim") : i === cur ? "on" : "dim"; }
    }
    function show(i) {
      at = i;
      const t = T(), s = steps[i], p = pieces.find((x) => x.text === s.text && x.box);
      glow(i);
      if (p) near(p.box); else overview();
      const who = s.names.join("、");
      const why = s.food && s.names.length === 1 ? s.text : `${s.text}　${fill(s.sev === "danger" ? t.avoid : t.care, { who })}`;
      say(s.say, why + (steps.length > 1 ? `　${i + 1}／${steps.length}` : "") + (state.lastResult.quality.poor ? `\n${t.partial}` : ""));
    }
    function verdict() {
      const t = T(), r = state.lastResult;
      if (!r) { steps = []; say(t.blur, t.blurSub); foot([["type", t.type], ["again", t.again]]); return; }
      steps = plan(r);
      const n = new Set(r.tokens.filter((x) => x.ctx !== "neg").map((x) => x.text)).size;
      if (steps.length) { foot([["all", t.all], ...(steps.length > 1 ? [["next", t.next]] : []), ["again", t.again]]); show(0); return; }
      glow(-1); overview();
      if (r.verdict === "none") { say(t.empty, fill(t.emptySub, { n })); foot([["all", t.all], ["choose", t.choose]]); return; }
      const bad = r.verdict !== "safe";
      say(bad ? t.unsure : t.none, bad ? t.unsureSub : fill(t.noneSub, { n }));
      foot([["all", t.all], ["again", t.again]]);
    }

    function build() {
      pieces.forEach((p) => p.el.remove()); pieces = [];
      if (turned !== photo.rotation) draw();
      const r = state.lastResult; if (!r || !photo.src) return;
      const idx = index(), used = new Set();
      const texts = [...new Set([...r.hits.flatMap((h) => h.items.map((i) => i.text)), ...r.tokens.map((x) => x.text)])];
      for (const text of texts) for (const box of locate(text, idx)) {
        const key = Math.round(box.x / 6) + ":" + Math.round(box.y / 6);
        if (used.has(key) || pieces.length > 70) continue;
        used.add(key); pieces.push(piece(text, box));
      }
    }

    /* ---------- 全部成分、換人 ---------- */
    function sheet(title, html, focus) {
      const s = $("#luxSheet"); s.innerHTML = `<div id="luxGrab"><i></i></div><button type="button" id="luxShut" aria-label="${T().close}">${ICON.close}</button>` + html;
      s.setAttribute("role", "dialog"); s.setAttribute("aria-label", title);
      s.hidden = false; s.scrollTop = 0; (s.querySelector(focus) || $("#luxShut")).focus({ preventScroll: true });
    }
    function list() {
      const t = T(), r = state.lastResult; if (!r) return;
      // 彩色包裝讀到的是整個詞，直接列原詞；其他照片列認得的成分
      const words = marks?.film && state.partial ? marks.film.unique.map((text) => ({ text })) : r.tokens;
      const find = (x) => steps.find((s) => s.text === x) || (words !== r.tokens && steps.find((s) => x.includes(s.text)));
      const seen = new Set(), rows = [], extra = steps.filter((s) => !words.some((x) => find(x.text) === s)).map((s) => ({ text: s.text }));
      for (const x of [...extra, ...words]) {
        if (seen.has(x.text)) continue; seen.add(x.text);
        const s = find(x.text), note = s ? `${fill(s.sev === "danger" ? t.avoid : t.care, { who: s.names.join("、") })}${x.ctx === "maybe" ? `　${t.maybe}` : ""}` : x.ctx === "neg" ? t.neg : x.ctx === "maybe" ? t.maybe : "";
        rows.push(`<li class="${s ? (s.sev === "danger" ? "lit" : "lit soft") : ""}">${esc(x.text)}${note ? `<small>${esc(note)}</small>` : ""}</li>`);
      }
      sheet(t.all, `<h3>${t.all}</h3><ul>${rows.join("") || `<li>${t.unread}</li>`}</ul><p>${t.listNote}</p><div class="lux-row"><button type="button" data-do="fix">${t.fix}</button><button type="button" data-do="full">${t.full}</button></div>`);
    }
    function people() {
      const t = T(), cur = app.active();
      sheet(t.choose, `<h3>${t.whose}</h3><div class="lux-people">${app.family.people.map((p) => `<button type="button" data-person="${p.id}" aria-pressed="${p === cur}">${esc(app.memberName(p))}<small>${esc(app.listItems(p.profile).slice(0, 6).join("、") || t.nothing)}</small></button>`).join("")}</div>
        <div class="lux-row"><button type="button" data-do="choose">${t.edit}</button><button type="button" data-do="add">${t.addWho}</button></div>`, "[aria-pressed=true]");
    }
    const shut = () => { $("#luxSheet").hidden = true; };

    /* ---------- 操作 ---------- */
    const pick = (id) => document.getElementById(id).click();
    const act = {
      type() { leave(); app.goScene("scan"); app.setMode("text"); }, code() { leave(); app.goScene("scan"); app.setMode("barcode"); },
      album() { pick("galleryInput"); }, log() { leave(); app.goScene("result"); app.showTab("his"); },
      again() { pick("cameraInput"); }, all: list, next() { show((at + 1) % steps.length); },
      fix() { set(""); app.goScene("scan"); app.setMode("photo"); }, full() { set(""); app.showTab("res"); },
      choose() { shot = false; set(""); app.goScene("profile"); }, add() { shut(); app.editPerson("new"); }, stop() { app.stop(); app.goScene("intro"); },
    };
    function leave() { shot = false; }
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.k) app.toggleCond(b.dataset.k);
      else if (b.id === "luxMore") { app.goScene("profile"); setTimeout(() => document.getElementById("extraInput")?.focus(), 60); }
      else if (b.id === "luxShot") pick("cameraInput");
      else if (b.id === "luxLang") pick("langBtn");
      else if (b.id === "luxBrand") { if (mode !== "home") { if (mode === "read") app.stop(); shot = false; app.goScene("intro"); } }
      else if (b.id === "luxWho") people();
      else if (b.id === "luxShut") shut();
      else if (b.dataset.person) { shut(); app.activate(app.family.people.find((p) => p.id === +b.dataset.person)); }
      else act[b.dataset.lux || b.dataset.do]?.();
    });
    // 往下拉把手關閉
    let pull = null;
    $("#luxSheet").addEventListener("pointerdown", (e) => { if (e.target.closest("#luxGrab")) { pull = e.clientY; e.target.setPointerCapture(e.pointerId); } });
    $("#luxSheet").addEventListener("pointerup", (e) => { if (pull !== null && e.clientY - pull > 40) shut(); pull = null; });
    let down = null;
    $("#luxView").addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
    addEventListener("pointerup", (e) => {
      if (!down || mode !== "done") { down = null; return; }
      const dx = e.clientX - down[0], dy = e.clientY - down[1]; down = null;
      if (dy < -60 && -dy > Math.abs(dx)) list();
      else if (steps.length > 1) show((at + (dx > 40 ? steps.length - 1 : 1)) % steps.length);
    });
    addEventListener("keydown", (e) => {
      if (!mode) return;
      if (e.key === "Escape" && !$("#luxSheet").hidden) shut();
      else if (mode === "done" && $("#luxSheet").hidden && steps.length > 1 && /^Arrow(Right|Left)$/.test(e.key)) show((at + (e.key === "ArrowRight" ? 1 : steps.length - 1)) % steps.length);
    });
    addEventListener("resize", () => { if (mode === "read") cam(W / 2, H / 2, cover(), 0.5, false); else if (mode === "done") steps.length ? show(at) : overview(false); });

    return {
      get shot() { return shot; },
      scene(name) {
        if (name === "intro") { shot = false; job++; set("home"); }
        else if (name === "result" && shot && state.source === "photo" && photo.src) { /* 由 finish／checked 接手 */ }
        else if (!(name === "scan" && mode === "read")) set("");
      },
      begin() {
        shot = true; job++; marks = null; steps = [];
        pieces.forEach((p) => p.el.remove()); pieces = [];
        set("read"); draw(); cam(W / 2, H / 2, cover(), 0.5, false);
        $("#luxSay h2").textContent = ""; say(T().reading, ""); foot([["stop", T().stop]]);
      },
      marks(m) { marks = m; },
      progress(text) { if (mode === "read") $("#luxSay p").textContent = text; },
      // 讀完：直接比對；字先依序亮起，再推近到要避開的那一個
      async finish(ok) {
        if (!shot || mode !== "read") return;
        const j = ++job;
        if (ok) app.check();
        set("done"); build(); foot([]);
        if (pieces.length) {
          $("#luxSay").classList.add("off"); overview();
          const order = [...pieces].sort((a, b) => (Math.abs(a.box.y - b.box.y) < a.box.h * 0.7 ? a.box.x - b.box.x : a.box.y - b.box.y)), gap = Math.min(110, 1500 / order.length);
          await wait(700);
          for (const p of order) { if (j !== job) return; p.el.className = "on"; await wait(gap); }
          await wait(650);
        } else cam(W / 2, H / 2, cover(), 0.5);
        if (j === job) verdict();
      },
      // 改過文字再檢查、換人、改清單：不重播，直接換結果
      update(fresh) {
        if (mode === "home") home();
        else if (mode === "done") { home(); job++; build(); verdict(); }
        else if (mode === "" && fresh && shot && state.source === "photo" && photo.src) { set("done"); home(); if (turned !== photo.rotation) draw(); build(); verdict(); }
      },
      home,
    };
  }
  return { init };
})();
