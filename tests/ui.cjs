const {chromium}=require("playwright"),assert=require("node:assert/strict"),path=require("path");
(async()=>{
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||"msedge"});
try{
for(const width of [390,1366]){
const page=await browser.newPage({viewport:{width,height:width===390?844:768},reducedMotion:"reduce",serviceWorkers:"block"});
page.setDefaultTimeout(3500);
const errors=[];
page.on("pageerror",e=>errors.push(e.message));
await page.route("**/*",r=>{
const u=new URL(r.request().url());
if(u.host!=="test.local")return r.abort();
return r.fulfill({path:path.join(__dirname,"..",u.pathname.slice(1)||"index.html")});
});
await page.addInitScript(()=>localStorage.setItem("cl_profile",JSON.stringify({conds:["peanut"],custom:"洋蔥"})));
await page.goto("http://test.local/#scan");
const click=s=>page.locator(s).click();
const layout=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await layout();
await click('[data-mode="text"]');
await click('#checkBtn');
assert.equal(await page.getAttribute("body","data-step"),"scan");
for(const [input,expected] of [["成分:食鹽、花\n生醬","danger"],["不含牛奶\n花\n生","danger"],["可能含有花\n生","caution"],["不含牛奶但含花生","danger"],["不含牛奶\n花生","danger"],["不含牛奶 可能含有花生","caution"],["可能含有洋蔥","caution"],["不含洋蔥、砂糖","safe"],["@@@","unknown"]]){
await page.fill("#ingredientText",input);
assert.equal(await page.locator(".verdict").count(),0);
await click("#checkBtn");
const actual=await page.getAttribute(".verdict","data-state");
console.log(width,input,actual,errors);
assert.equal(actual,expected);
await layout();
await click("#fixTextBtn");
}
await page.fill("#ingredientText","花生");
await click("#checkBtn");await click("#againBtn");
assert.equal(await page.inputValue("#ingredientText"),"");
await click('[data-mode="barcode"]');
await page.route("https://world.openfoodfacts.org/**",r=>r.fulfill({json:{status:1,product:{product_name:"測試",ingredients_text:"花生、砂糖"}}}));
await page.fill("#barcodeInput","1234567890128");
await click("#lookupBtn");
await page.waitForSelector('.verdict[data-state="danger"]');
await click("#againBtn");
await click('[data-mode="barcode"]');
await page.route("https://world.openfoodfacts.org/**",r=>r.fulfill({json:{status:1,product:{product_name:"無成分測試"}}}));
await page.fill("#barcodeInput","1234567890128");
await click("#lookupBtn");
await page.waitForSelector("#barcodeFallback");
assert.equal(await page.inputValue("#ingredientText"),"");
assert.deepEqual(errors,[]);
await page.close();
}
// v14.4 手機版面（U1）：小手機也要一進來就看得到常用過敏原、掃描按鈕
for(const [width,height] of [[375,667],[360,780]]){
const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:"reduce",serviceWorkers:"block"});
page.setDefaultTimeout(3500);
const errors=[];
page.on("pageerror",e=>errors.push(e.message));
await page.route("**/*",r=>{const u=new URL(r.request().url());if(u.host!=="test.local")return r.abort();return r.fulfill({path:path.join(__dirname,"..",u.pathname.slice(1)||"index.html")});});
await page.addInitScript(()=>{localStorage.setItem("cl_lang",'"zh"');localStorage.setItem("cl_tour_done","1");localStorage.setItem("cl_profile",JSON.stringify({conds:["peanut","milk","g6pd","hypertension"],custom:""}));});
await page.goto("http://test.local/#profile");
await page.waitForSelector("#profile.active .t-allergen .tag");
await page.waitForTimeout(400);
const m=await page.evaluate(()=>{
  const foot=document.querySelector("#profile .step-foot").getBoundingClientRect(),panel=document.querySelector("#profile").getBoundingClientRect();
  const tags=[...document.querySelectorAll("#profile .t-allergen .tag")].map(e=>e.getBoundingClientRect());
  const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=="hidden"&&parseFloat(getComputedStyle(e).fontSize)>0};
  const texts=[...document.querySelectorAll("#profile *,.tabbar *,.buddy .bubble")].filter(e=>vis(e)&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()));
  const ctrls=[...document.querySelectorAll("#profile button,#profile summary,.tabbar button")].filter(vis);
  return {area:(foot.top-panel.top)/innerHeight,title:document.querySelector("#profile .g-allergen").getBoundingClientRect().bottom<=foot.top,
    rows:new Set(tags.filter(t=>t.bottom<=foot.top).map(t=>Math.round(t.top))).size,
    small:texts.filter(e=>parseFloat(getComputedStyle(e).fontSize)<12).map(e=>e.textContent.trim().slice(0,8)),
    tiny:ctrls.filter(e=>e.getBoundingClientRect().height<44&&!e.closest(".plate")).map(e=>(e.innerText||e.getAttribute("aria-label")||"").trim().slice(0,8)),
    inner:getComputedStyle(document.querySelector("#profile .step-body")).overflowY,hscroll:document.documentElement.scrollWidth>innerWidth};
});
await page.waitForTimeout(1500);
const pit=await page.evaluate(()=>{const foot=document.querySelector("#profile .step-foot").getBoundingClientRect().top,o=document.querySelector(".bin").getBoundingClientRect(),mid=o.top+o.height*.54;const b=[...document.querySelectorAll(".bin .ball")].map(e=>{const r=e.getBoundingClientRect(),y=r.top+r.height/2;return{seen:y<foot,ok:e.classList.contains("in")===(y>mid)}});return{all:b.length,seen:b.filter(x=>x.seen).length,ok:b.every(x=>x.ok)}});
assert.equal(pit.seen,pit.all,`${width}x${height} 不捲動就要看到全部項目的球（${pit.seen}/${pit.all}）`);
assert.ok(pit.ok,"選了的在籃子裡，沒選的在上面");
assert.ok(m.area>=0.55,`${width}x${height} 選單區至少佔螢幕 55%（實際 ${Math.round(m.area*100)}%）`);
assert.notEqual(m.inner,"auto","不應再有夾在中間的小捲動框");
assert.deepEqual(m.small,[],"可見文字至少 12px");
assert.deepEqual(m.tiny,[],"按鈕至少 44px 高");
assert.ok(!m.hscroll,"不能有橫向捲動");
await page.tap("#clearProfile");
await page.tap("#toast button");
await page.waitForSelector("#clearProfile");
assert.equal(await page.locator("#profile .tag[aria-pressed=true]").count(),4,"復原可點擊並恢復四項設定");
await page.goto("http://test.local/#scan");
await page.waitForTimeout(500);
const act=await page.evaluate(()=>{const tab=document.querySelector(".tabbar").getBoundingClientRect();return [...document.querySelectorAll("#input .acts .act")].slice(0,2).every(e=>e.getBoundingClientRect().bottom<=tab.top)});
assert.ok(act,`${width}x${height} 掃描頁不捲動就要看到「拍成分表」與「從相簿」`);
assert.deepEqual(errors,[]);
console.log(width,"手機版面驗收通過");
await page.close();
}
}finally{await browser.close()}
})();
