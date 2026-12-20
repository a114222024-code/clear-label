// v14 功能測試：配方變更（模擬條碼資料庫）、證據、標示健檢、每月報告與安心圖鑑
// 執行：python3 -m http.server 8765，然後 node tests/features.cjs
const { chromium } = require("playwright");
const assert = require("assert");
const URL = process.env.APP_URL || "http://localhost:8765/";
(async () => {
  const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
  for (const [w, h] of [[1366, 768], [390, 844]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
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
    assert.deepEqual(errs, []);
    console.log(w, "配方變更、證據、標示健檢、每月報告測試通過");
    await p.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
