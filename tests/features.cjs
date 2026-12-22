// v14 功能測試：配方變更（模擬條碼資料庫）、證據、標示健檢、每月報告與安心圖鑑
// 執行：python3 -m http.server 8765，然後 node tests/features.cjs
const { chromium } = require("playwright");
const assert = require("assert");
const URL = process.env.APP_URL || "http://localhost:8765/";
(async () => {
  const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
  for (const [w, h] of [[1366, 768], [390, 844]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, reducedMotion: "reduce", serviceWorkers: "block" });
    const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    let recipe = "成分：小麥粉、砂糖、奶油、全脂奶粉。本產品含有小麥、牛奶。";
    await p.route(/openfoodfacts\.org\/api\/v2\/product/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ status: 1, product: { product_name: "測試奶油餅乾", ingredients_text: recipe } }) }));
    await p.addInitScript(() => { localStorage.setItem("cl_lang", '"zh"'); localStorage.setItem("cl_tour_done", "1"); if (!localStorage.getItem("cl_household_v1")) localStorage.setItem("cl_profile", JSON.stringify({ conds: ["milk", "soy"], custom: "" })); });
    await p.goto(URL + "#scan"); await p.waitForTimeout(600);
    const lookup = async () => { if (await p.isHidden("#barcodeInput")) await p.click('.act[data-mode="barcode"]'); await p.fill("#barcodeInput", "4710000000017"); await p.click("#lookupBtn", { force: true }); await p.waitForSelector("#resultBody .verdict"); await p.waitForTimeout(400); };
    await lookup();
    assert.equal(await p.$("#resultBody .formula"), null, "第一次查詢不該有配方變更");
    // 標示健檢：警語有列小麥、牛奶
    assert.match(await p.textContent("#resultBody .label-check"), /警語有列出/);
    // 證據
    await p.click("#resultBody .hit-fold > summary");
    await p.click("#resultBody .evidence summary");
    assert.match(await p.textContent("#resultBody .evidence"), /全脂奶粉/);
    // 配方改了：加了大豆卵磷脂，警語沒改
    recipe = "成分：小麥粉、砂糖、奶油、全脂奶粉、大豆卵磷脂。本產品含有小麥、牛奶。";
    await p.goto(URL + "#scan"); await p.waitForTimeout(400);
    await lookup();
    const f = await p.textContent("#resultBody .formula");
    assert.match(f, /配方變更提醒/); assert.match(f, /大豆卵磷脂/);
    assert.match(await p.textContent("#resultBody .label-check"), /警語沒有提到大豆/);
    assert.match(await p.textContent("#bubble"), /配方/);
    // 每月報告與安心圖鑑
    await p.click("#againBtn"); await p.waitForTimeout(400);
    if (await p.isHidden("#ingredientText")) await p.click('.act[data-mode="text"]');
    await p.fill("#ingredientText", "成分：米、水、食鹽。"); await p.click("#checkBtn"); await p.waitForTimeout(500);
    await p.click('[data-tab="his"]', { force: true }); await p.waitForTimeout(300);
    const m = await p.textContent("#monthReport");
    assert.match(m, /小查報告/); assert.match(m, /擋下 2 次/);
    assert.ok((await p.$$("#monthReport .dex li")).length === 1, "安心圖鑑應有 1 件：" + m);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "不可橫向捲動");
    await p.screenshot({ path: `/tmp/features-${w}.png` });
    // 清除紀錄後，每月報告與圖鑑也要一起清空
    await p.click("#clearHistory"); await p.waitForTimeout(200);
    assert.equal((await p.$$("#monthReport .dex li")).length, 0, "清除後圖鑑應清空");
    assert.equal((await p.textContent("#monthReport .month-stats b")).trim(), "0", "清除後本月次數應為 0");
    // 掃描兩個不同條碼，重看第一筆時不得用舊配方覆寫第二筆。
    await p.click('[data-tab="res"]');
    await p.click("#againBtn");
    await lookup();
    await p.click("#againBtn");
    recipe = "成分：食鹽、砂糖、米。";
    await p.click('.act[data-mode="barcode"]');
    await p.fill("#barcodeInput","1234567890128");
    await p.click("#lookupBtn");
    await p.waitForSelector("#resultBody .verdict");
    const book = () => p.evaluate(()=>localStorage.cl_formula_v1);
    const before = await book();
    assert.ok(JSON.parse(before)["1234567890128"]);
    await p.click('[data-tab="his"]');
    await p.click('[data-again="1"]');
    assert.equal(await book(),before,"舊商品不能改寫新商品的配方");
    assert.equal(await p.locator("#resultBody .formula").count(),0);
    await p.click("#againBtn");
    await p.click('[data-recent="1"]');
    assert.equal(await book(),before,"最近紀錄不得更動配方");
    // v14.7 分享避開清單：產生連結 → 另一支手機打開 → 確認後新增為家人
    await p.route(/qrcode-generator/, (r) => r.fulfill({ contentType: "application/javascript", body: "window.qrcode=()=>({addData(){},make(){},createSvgTag(){return '<svg data-qr></svg>'}})" }));
    await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await p.goto(URL + "#profile"); await p.waitForTimeout(400);
    await p.click("#sharePerson");
    await p.waitForSelector("#shareQr svg[data-qr]");
    assert.match(await p.textContent("#shareForm .share-items"), /牛奶/);
    await p.click("#shareCopy"); await p.waitForTimeout(200);
    const link = (await p.isVisible("#shareLink")) ? await p.inputValue("#shareLink") : await p.evaluate(() => navigator.clipboard.readText());
    assert.match(link, /#share=[A-Za-z0-9_-]+$/); assert.ok(!/milk|soy|%/.test(link), "清單要編碼，不直接出現在網址");
    await p.click("#shareDone");
    const p2 = await b.newPage({ viewport: { width: w, height: h }, reducedMotion: "reduce", serviceWorkers: "block" });
    const errs2 = []; p2.on("pageerror", (e) => errs2.push(e.message));
    await p2.addInitScript(() => { localStorage.setItem("cl_lang", '"zh"'); localStorage.setItem("cl_tour_done", "1"); });
    await p2.goto(link); await p2.waitForSelector("#importForm");
    assert.ok(!/share=/.test(await p2.evaluate(() => location.href)), "套用前就把清單從網址列拿掉");
    assert.match(await p2.textContent("#importForm .share-items"), /牛奶/);
    assert.equal(await p2.inputValue("#personName"), "", "預設不帶名字");
    await p2.fill("#personName", "媽媽"); await p2.click("#importAdd"); await p2.waitForTimeout(300);
    assert.equal(await p2.locator(".avatar[data-avatar]").count(), 2, "新增為第二位家人");
    assert.equal(await p2.getAttribute('.tag[data-cond="milk"]', "aria-pressed"), "true");
    await p2.click("#managePerson");await p2.click("#removePerson");await p2.click("#savePerson");
    assert.equal(await p2.locator(".avatar[data-avatar]").count(),1);
    await p2.reload();
    assert.equal(await p2.locator(".avatar[data-avatar]").count(),1);
    const custom="成分＆+🍋、".repeat(43)+"最後一項 #?%";
    const payload=await p2.evaluate(x=>ShareList.encode({conds:["peanut","invalid"],custom:x},"小安"),custom);
    assert.ok(payload);
    await p2.evaluate(hash=>location.hash=hash,"share="+payload);
    await p2.waitForSelector("#importForm");
    assert.ok(!p2.url().includes("share="));
    assert.match(await p2.textContent("#importForm .share-items"),/最後一項 #\?%/);
    assert.doesNotMatch(await p2.textContent("#importForm .share-items"),/invalid/);
    await p2.click("#importAdd");
    assert.equal(await p2.evaluate(()=>JSON.parse(localStorage.cl_household_v1).people.at(-1).profile.custom),custom);
    assert.equal(await p2.evaluate(()=>ShareList.encode({conds:[],custom:"很長".repeat(700)})),null);
    await p2.route(/qrcode-generator/,r=>r.abort());
    await p2.evaluate(()=>Object.defineProperty(navigator,"clipboard",{value:undefined,configurable:true}));
    await p2.click("#sharePerson");
    await p2.waitForFunction(()=>document.querySelector("#shareQr").textContent.includes("複製連結"));
    assert.match(await p2.textContent("#shareQr"),/複製連結/);
    await p2.click("#shareCopy");
    await p2.waitForSelector("#shareLink");
    const offline=await p2.inputValue("#shareLink");
    assert.match(offline,/#share=/);
    await p2.click("#shareDone");
    await p2.goto(URL.replace(/\/$/, "") + "/?x=1#share=%%%"); await p2.waitForTimeout(300);
    assert.equal(await p2.locator("#importForm").count(), 0, "壞掉的連結不開啟套用");
    assert.deepEqual(errs2, []); await p2.close();
    assert.deepEqual(errs, []);
    console.log(w, "配方變更、證據、標示健檢、每月報告測試通過");
    await p.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
