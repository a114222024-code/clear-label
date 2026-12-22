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
return {detect:async()=>({data:{script:"Han"}}),setParameters:async()=>{},terminate:()=>{},recognize:async()=>({data:{text:window.label,confidence:window.score,blocks:window.testBlocks}})}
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
const flags=await page.evaluate(()=>{
 const c=document.createElement("canvas");c.width=480;c.height=360;
 const ctx=c.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,480,360);
 const paper=LabelData.inspect(c);
 ctx.fillStyle="#523821";ctx.fillRect(0,0,480,360);
 ctx.fillStyle="white";ctx.fillRect(180,144,36,24);
 return [paper,LabelData.inspect(c)];
});
assert.equal(flags[0].glare,false);assert.equal(flags[1].glare,true);
assert.ok(flags[1].glareBox.x>0.3 && flags[1].glareBox.x<0.5);
const buffer=await page.screenshot();
for(const [label,score,expected] of [['成分：水、砂糖、食鹽。生產製程其設備有處理花生、芝麻、牛 ˍˍ\n奶、大豆。',91,'caution'],['可能含有花生\n成分：水、砂糖、食鹽',91,'caution'],['成分：水、砂糖、食鹽',34,'unknown'],['不含乳糖牛奶、砂糖、食鹽',92,'danger']]){
await page.evaluate(([label,score])=>Object.assign(window,{label,score}),[label,score]);
await page.setInputFiles("#galleryInput",{name:"test.png",mimeType:"image/png",buffer});
await page.waitForSelector('#reviewText');
assert.equal(await page.getAttribute('body','data-step'),'scan');
assert.equal(await page.inputValue('#ingredientText'),label.normalize('NFKC').replace(' ˍˍ',''));
if(label.includes("生產製程"))assert.match(await page.inputValue("#ingredientText"),/牛\n奶/);
if(score===34){
  await click("#retake");
  assert.equal(await page.isVisible("#lineMap"),false);
  await click("#assistClose");
}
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
// 補拍稿先核對，不能自動覆蓋原文或消除低信心。
const original="成分:水、食鹽\n香料、??\n可能含有花生";
await page.evaluate(label=>{
 window.label=label;window.score=85;
 window.testBlocks=[{paragraphs:[{lines:label.split("\n").map((text,i)=>({text,confidence:i===1?25:96,bbox:{x0:20,x1:210,y0:30+i*50,y1:70+i*50}}))}]}];
},original);
const file={name:"label.png",mimeType:"image/png",buffer};
await page.setInputFiles("#galleryInput",file);
await click("#retake");
assert.equal(await page.inputValue("#linePick"),"1");
assert.ok(await page.isVisible("#lineMap"));
await page.evaluate(()=>window.label="香料、砂糖");
await page.setInputFiles("#lineFile",file);
await page.waitForFunction(()=>document.querySelector("#lineNew").value==="香料、砂糖");
assert.equal(await page.inputValue("#ingredientText"),original);
assert.ok(await page.evaluate(()=>document.querySelector("#assistDialog").scrollWidth<=document.querySelector("#assistDialog").clientWidth));
if(process.env.PREVIEW)await page.screenshot({path:"../line"+width+".png"});
await click("#applyLine");
assert.equal(await page.inputValue("#ingredientText"),original.replace("??","砂糖"));
await click("#undoLine");
assert.equal(await page.inputValue("#ingredientText"),original);
await click("#retake");
assert.equal(await page.isVisible("#lineNew"),false,"第一屏不顯示套用欄位");
assert.ok(await page.isVisible("#takeLine"),"第一屏看得到拍這一行");
await click("#typeLine");
if(width===390){
  await page.setViewportSize({width,height:330});
  await page.waitForTimeout(350);
  const both=()=>page.evaluate(()=>["lineNew","applyLine"].every(id=>{
    const r=document.getElementById(id).getBoundingClientRect(),v=visualViewport;
    return r.top>=v.offsetTop && r.bottom<=v.offsetTop+v.height;
  }));
  assert.ok(await both(),"縮小視窗後文字框與套用按鈕應可見");
  await page.setViewportSize({width,height:844});
  await page.evaluate(()=>{
    const vv=visualViewport;
    Object.defineProperties(vv,{height:{value:310,configurable:true},offsetTop:{value:65,configurable:true}});
    vv.dispatchEvent(new Event("resize"));vv.dispatchEvent(new Event("scroll"));
  });
  await page.waitForTimeout(200);
  assert.ok(await both(),"可視區域上移後文字框與套用按鈕應可見");
  await page.evaluate(()=>{delete visualViewport.height;delete visualViewport.offsetTop;visualViewport.dispatchEvent(new Event("resize"));});
}
await page.selectOption("#lineMode","after");
await page.fill("#lineNew","乳粉");
await click("#applyLine");
assert.equal(await page.inputValue("#ingredientText"),original.replace("??","??\n乳粉"));
await click("#undoLine");
await click("#retake");
await click("#typeLine");
await page.fill("#lineNew","第一行\n第二行");
assert.ok(await page.isDisabled("#applyLine"));
await page.fill("#lineNew","測試取消");
await click("#assistClose");
assert.equal(await page.inputValue("#ingredientText"),original);
await click("#retake");
await click("#typeLine");
await page.fill("#lineNew","香料、牛奶");
await click("#applyLine");
await page.evaluate(()=>{
  const original = window.createImageBitmap;
  window.createImageBitmap = (...args)=>new Promise((resolve,reject)=> {
    window.releaseDecode=()=>{window.createImageBitmap=original;original(...args).then(resolve,reject)};
  });
});
await page.setInputFiles("#galleryInput",{name:"bad.jpg",mimeType:"image/jpeg",buffer:Buffer.from("invalid")});
assert.ok(await page.isDisabled("#checkBtn"),"換圖解碼期間不應送出上一張照片的成分");
await page.evaluate(()=>window.releaseDecode());
await page.waitForFunction(()=>document.querySelector("#toast").textContent.includes("JPG"));
assert.ok(await page.isEnabled("#checkBtn"));
assert.equal(await page.locator("#toast span").evaluate(el=>getComputedStyle(el).pointerEvents),"none","提示文字不可攔截檢查按鈕");
assert.match(await page.inputValue("#ingredientText"),/香料、牛奶/,"讀檔失敗保留原稿並提示");
await page.fill("#ingredientText","");
await page.fill("#ingredientText","成分：水、食鹽、砂糖");
await click("#checkBtn");
assert.equal(await page.getAttribute(".verdict","data-state"),"unknown","低信心照片補拍後改字仍須核對");
await click("#fixTextBtn");
await page.fill("#ingredientText",original);
await click("#checkBtn");
await click("#askStaff");
assert.equal(await page.inputValue("#askWord"),"香料");
assert.doesNotMatch(await page.innerText("#staffText"),/花生|牛奶|peanut|milk/i);
await page.selectOption("#askItem",{index:1});
await click("#staffShow");
assert.equal(await page.isVisible("#askOptions"),false);
assert.match(await page.innerText("#staffText"),/花生|牛奶|peanut|milk/i);
assert.equal(await page.isVisible("#assistClose"),false,"出示畫面不顯示自己的標題列");
assert.equal(await page.isVisible("#staffCopy"),false);
if(process.env.PREVIEW)await page.screenshot({path:"../staff"+width+".png"});
await click("#staffShow");
await click("#assistClose");
await click("#langBtn");
await click("#askStaff");
assert.equal(await page.isVisible("#askOptions"),true);
assert.match(await page.innerText("#staffText"),/which ingredients|包含哪些成分/);
await click("#assistClose");
await click("#langBtn");
await click("#againBtn");
await click('[data-mode="text"]');
await page.fill("#ingredientText","無添加香料、食鹽、水");
await click("#checkBtn");
assert.equal(await page.locator("#askStaff").count(),0);
await click("#againBtn");
assert.deepEqual(errors,[]);
console.log(width,"首次使用、範例、模擬 OCR 核對通過");
await page.close();
}
// v14.13 自動重讀：橫拍轉正、日文改用日文語言檔、重讀沒比較好就保留原本
for (const c of [
  { name:"橫拍", deg:90, script:"Han", first:"霎斠酵岫蠡", again:"成分:小麥粉、砂糖、花生、奶粉、食鹽", lang:"chi_tra", expect:"花生" },
  { name:"日文", deg:0, script:"Japanese", first:"名ˍ禾夕打", again:"原材料名 小麦粉ヽショ一卜二ングヽバタ一ヽ卵ヽ食塩", lang:"jpn", expect:"バター" },
  { name:"沒有更好", deg:180, script:"Han", first:"小麥粉、砂糖", again:"霎斠", lang:"chi_tra", expect:"小麥粉" },
]) {
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:"block",reducedMotion:"reduce"});
  page.setDefaultTimeout(8000);
  await page.route("**/*",r=>{
    const u=new URL(r.request().url());
    if(u.pathname.endsWith("tesseract.min.js"))return r.fulfill({headers:{"Access-Control-Allow-Origin":"*"},contentType:"application/javascript",body:`window.reads=[];window.Tesseract={createWorker:async(l)=>({
      setParameters:async()=>{},terminate:()=>{},
      detect:async()=>({data:{script:${JSON.stringify(c.script)},script_confidence:.5,orientation_degrees:${c.deg},orientation_confidence:2}}),
      recognize:async()=>{reads.push([].concat(l).join("+"));return {data:{text:reads.length===1?${JSON.stringify(c.first)}:${JSON.stringify(c.again)},confidence:60,blocks:[]}}}})}`});
    if(u.host!=="test.local")return r.abort();
    return r.fulfill({path:path.join(__dirname,"..",u.pathname.slice(1)||"index.html")});
  });
  await page.goto("http://test.local/#scan");
  await page.setInputFiles("#galleryInput",{name:"a.png",mimeType:"image/png",buffer:await page.screenshot()});
  await page.waitForSelector("#reviewText:not([hidden])");
  assert.match(await page.inputValue("#ingredientText"),new RegExp(c.expect),c.name);
  assert.deepEqual(await page.evaluate(()=>reads),["chi_tra",c.lang],c.name+"：讀取順序");
  await page.close();
}
console.log("自動重讀（橫拍、日文、保留原文）通過");
// 導覽要跟著頁面走：點回首頁、按返回、直接換頁都不能留著上一頁的說明
{
  const page=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:"block",reducedMotion:"reduce"});
  page.setDefaultTimeout(8000);
  await page.route("**/*",r=>{const u=new URL(r.request().url());if(u.host!=="test.local")return r.abort();return r.fulfill({path:path.join(__dirname,"..",u.pathname.slice(1)||"index.html")})});
  await page.addInitScript(()=>{localStorage.cl_lang='"zh"'});
  await page.goto("http://test.local/");
  const at=async n=>{await page.waitForTimeout(150);assert.equal(await page.locator(".tour-card:visible").count(),n?1:0,"導覽顯示 "+n);if(n)assert.ok((await page.textContent(".tour-n")).startsWith(n+" /"),"應在第 "+n+" 步，實際 "+await page.textContent(".tour-n"))};
  await page.click("[data-tour-start]");await at(1);
  await page.click('[data-tour="next"]');await at(2);
  await page.click(".brand");await at(0);                       // 截圖回報的情況：點回首頁
  assert.equal(await page.locator(".tour-ring:visible").count(),0,"聚光燈也要收起來");
  await page.goBack();await at(2);                              // 回來接著看
  await page.click('[data-tour="next"]');await at(3);
  await page.click('#profile [data-go="scan"]');await at(4);
  await page.goBack();await at(1);
  await page.goForward();await at(4);
  await page.evaluate(()=>document.querySelector("#langBtn").click());assert.match(await page.textContent(".tour-t"),/[a-z]{3}/i);
  await page.click("#trySample");await at(5);
  await page.click('[data-tour="next"]');await at(0);
  await page.close();console.log("導覽跟著頁面通過");
}
}finally{await browser.close()}
})();
