const {chromium}=require("playwright"),assert=require("node:assert/strict"),path=require("path");
(async()=>{
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||"msedge"});
try {
for (const width of [390,1366]) {
const page=await browser.newPage({viewport:{width,height:width===390?844:768},serviceWorkers:"block",reducedMotion:"reduce"});
page.setDefaultTimeout(5500);
const errors=[];
page.on("pageerror",e=>{console.log(e.message);errors.push(e.message)});
await page.route("**/*",r=>{
const u=new URL(r.request().url());
if(u.pathname.endsWith("tesseract.min.js"))return r.fulfill({headers:{"Access-Control-Allow-Origin":"*"},contentType:"application/javascript",body:`window.Tesseract={createWorker:async(l,o,c)=>{
if(o!==0||!c.legacyCore||!c.legacyLang)throw Error("OEM");
return {detect:async()=>({data:{script:"Han"}}),setParameters:async()=>{},terminate:()=>{},recognize:async()=>({data:{text:window.label,confidence:window.score}})}
}}`});
if(u.host!=="test.local")return r.abort();
return r.fulfill({path:path.join(__dirname,"..",u.pathname.slice(1)||"index.html")});
});
await page.goto("http://test.local/");
const click=s=>page.locator(s).click();
const layout=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll('.active .step-body')].every(el=>el.scrollWidth<=el.clientWidth+1)));
await layout();
await click('#introActions [data-go="profile"]');
await click('.tag[data-cond="milk"]');
await click('.tag[data-cond="peanut"]');
await layout();
await click('#profile [data-go="scan"]');
await layout();
await click('#trySample');
await page.waitForSelector('.verdict[data-state="danger"]');
await layout();
await click('#againBtn');
const buffer=await page.screenshot();
for(const [label,score,expected] of [['可能含有花生\n成分：水、砂糖、食鹽',91,'caution'],['成分：水、砂糖、食鹽',34,'unknown'],['不含乳糖牛奶、砂糖、食鹽',92,'danger']]){
await page.evaluate(([label,score])=>Object.assign(window,{label,score}),[label,score]);
await page.setInputFiles("#galleryInput",{name:"test.png",mimeType:"image/png",buffer});
await page.waitForSelector('#reviewText');
assert.equal(await page.getAttribute('body','data-step'),'scan');
assert.equal(await page.inputValue('#ingredientText'),label.normalize('NFKC'));
await click('#checkBtn');
assert.equal(await page.getAttribute('.verdict','data-state'),expected);
if(expected==="unknown"){
  assert.equal(await page.locator('.recheck-line').count(),0,'剛拍的照片不應顯示紀錄重看');
  assert.equal(await page.locator('[data-fix="crop"]').count(),1,'剛拍的照片可回去框選');
  await click('#againBtn');
  await click('[data-recent="0"]');
  await page.waitForSelector('.verdict[data-state="unknown"]');
  // v14.3：紀錄重看要說明是哪一次、照片沒有保存，建議改成做得到的動作
  assert.match(await page.textContent('.recheck-line'),/(重看 .+ 的紀錄|Re-check of your .+ record)・(原照片沒有保存|original photo not saved)/);
  assert.equal(await page.locator('[data-fix="crop"]').count(),0,'沒有照片時不應建議框選');
  assert.equal(await page.locator('[data-fix="photo"]').count(),1,'沒有照片時提供重新拍照');
  assert.ok(!/再按重新辨識|Recognize again/.test(await page.textContent('#resultBody')),'沒有照片時不應叫人重新辨識');
  assert.match(await page.textContent('#resBubble'),/舊紀錄，照片沒存下來|old record and the photo wasn't saved/);
  await click('#fixTextBtn');
  await click('#checkBtn');
  assert.equal(await page.getAttribute('.verdict','data-state'),'unknown','舊照片再次檢查仍應保留低信心警告');
}
await click('#againBtn');
}
assert.deepEqual(errors,[]);
console.log(width,"首次使用、範例、模擬 OCR 核對通過");
await page.close();
}
}finally{await browser.close()}
})();


