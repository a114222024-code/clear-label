const {chromium}=require("playwright"),assert=require("node:assert/strict"),path=require("path");
(async()=>{
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||"msedge"});
try{
for(const width of [390,1366]){
 const p=await browser.newPage({viewport:{width,height:width===390?844:768},reducedMotion:"reduce",serviceWorkers:"block"});
 p.setDefaultTimeout(5000);
 const errors=[];
 p.on("pageerror",e=>{console.error(e.message);errors.push(e.message)});
 await p.route("**/*",r=>{
   const u=new URL(r.request().url());
   if(u.pathname.includes("@zxing/library"))return r.fulfill({
     headers:{"Access-Control-Allow-Origin":"*"},contentType:"application/javascript",
     body:`window.ZXing={BarcodeFormat:{},DecodeHintType:{},BrowserMultiFormatReader:class {
       reset(){}
       decodeFromImageUrl(){return new Promise(done=>window.finishPhoto=()=>done({getText:()=>"4710000000011"}))}
     }}`
   });
   if(u.host==="world.openfoodfacts.org"){
     assert(u.searchParams.get("fields").includes("last_modified_t"));
     return r.fulfill({json:{status:1,product:{ingredients_text:"花生、砂糖",product_name:"測試",last_modified_t:1704067200}}});
   }
   if(u.protocol==="file:")return r.continue();
   if(u.host!=="test.local")return r.abort();
   return r.fulfill({path:path.join(__dirname,"..",u.pathname.slice(1)||"index.html")});
 });
 const click=s=>p.locator(s).click(),text=s=>p.locator(s).innerText();
 const layout=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll(".active .step-body")].every(el=>el.scrollWidth<=el.clientWidth+1)));
 const data=()=>p.evaluate(()=>JSON.parse(localStorage.cl_household_v1));
 const shot=async name=>{if(process.env.PREVIEW)await p.screenshot({path:path.join(process.env.PREVIEW,name+width+".png")})};
 await p.addInitScript(()=>{if(!localStorage.cl_household_v1){
   localStorage.cl_lang=JSON.stringify("zh");
   localStorage.cl_profile=JSON.stringify({conds:["peanut","mango"],custom:"洋蔥"});
   localStorage.cl_history=JSON.stringify([{title:"舊紀錄",text:"芒果",ts:1704067200000,src:"text",verdict:"danger"}]);
 }});
 await p.goto((process.env.SINGLE?require("url").pathToFileURL(path.resolve(process.env.SINGLE)).href:"http://test.local/")+"#profile");
 assert.equal(await p.getAttribute('[data-cond="peanut"]',"aria-pressed"),"true");
 // 只有家人頭像在滑鼠移入時放大。按下時不縮小。
 const activeIcon=p.locator('.avatar[aria-pressed="true"] i');
 const scale=el=>el.evaluate(node=>new DOMMatrix(getComputedStyle(node).transform).a);
 // 等這個元素的動畫真的跑完再量，忙碌的測試機上固定等幾百毫秒不夠
 const settled=async el=>{await p.waitForTimeout(60);await el.evaluate(node=>Promise.all(node.getAnimations().map(a=>a.finished.catch(()=>{}))));return scale(el);};
 await activeIcon.hover();
 await p.waitForTimeout(200);
 assert.equal(await scale(activeIcon),1);
 await p.emulateMedia({reducedMotion:"no-preference"});
 for(const target of [activeIcon,p.locator("#addPerson i"),p.locator('[data-cond="peanut"]')]){
   await target.hover();
   const hovered=await settled(target);
   const avatar=await target.evaluate(node=>!!node.closest(".avatar"));
   assert.equal(hovered,avatar?1.05:1);
   await p.mouse.down();
   assert.ok(await settled(target)>hovered);
   await p.mouse.move(1,1);
   await p.mouse.up();
   assert.equal(await settled(target),1);
 }
 await p.emulateMedia({reducedMotion:"reduce"});
 await click("#addPerson");await p.fill("#personName","小安");await click("#savePerson");
 assert.equal(await p.getAttribute('[data-cond="peanut"]',"aria-pressed"),"false");
 await click('[data-cond="milk"]');
 await click("#addPerson");await p.fill("#personName","小安");await click("#savePerson");assert(await p.isVisible("#personError"));await click("#cancelPerson");
 await p.locator("#personPick").scrollIntoViewIfNeeded();await layout();await shot("family");
 await click('#profile [data-go="scan"]');await click('[data-mode="text"]');
 await p.fill('#ingredientText','成分：牛奶、洋蔥、砂糖。可能含有花生。');await click("#checkBtn");
 assert.match(await text('[data-person="1"] .possible'),/花生/);
 assert.match(await text('[data-person="1"] .direct'),/洋蔥/);
 assert.match(await text('[data-person="1"] .absent'),/芒果/);
 assert.match(await text('[data-person="2"] .direct'),/牛奶/);
 await layout();await shot("compare");
 await click(".tools summary");await click("#reportIssue");
 assert.equal((await data()).people[1].reports.length,1);
 await click('[data-person="1"]');assert.equal(await text('#plate .stamp'),'避免');await click('[data-tab="his"]');
 assert.match(await text("#historyList"),/舊紀錄/);assert.match(await text("#reports"),/\(0\)/);
 await click('[data-tab="res"]');await click('[data-person="2"]');await click('[data-tab="his"]');await click('#reports summary');
 assert.match(await text("#reportList"),/洋蔥/);assert.doesNotMatch(await text("#historyList"),/舊紀錄/);
 await click('[data-tab="res"]');await click('#result [data-go="profile"]');
 await click('#managePerson');await p.fill('#personName','晴晴');await click('#savePerson');
 await p.reload();assert.equal(await text('#personPick option:checked'),'晴晴');
 await click('#profile [data-go="scan"]');await click('[data-mode="barcode"]');
 // 人為控制回應順序，避免依賴網路速度。
 const raced=await p.evaluate(async()=>{
   const original=window.fetch, pending=[];
   const input=(id,value)=>{
     const el=document.getElementById(id);
     el.value=value; el.dispatchEvent(new Event("input",{bubbles:true}));
   };
   const click=id=>document.getElementById(id).click();
   const tick=()=>new Promise(done=>setTimeout(done,0));
   const product={product_name:"最新商品",ingredients_text:"水、食鹽"};
   window.fetch=()=>new Promise(resolve=>pending.push(resolve));
   try{
     input("nameInput","舊"); click("nameBtn");
     input("nameInput","新"); click("nameBtn");
     pending[1]({ok:true,json:async()=>({products:[product]})}); await tick();
     pending[0]({ok:false,status:503}); await tick();
     const latest=document.querySelector("#nameResults [data-pick] b")?.textContent;
     input("nameInput","其他");
     const stale=document.querySelectorAll("#nameResults [data-pick]").length;
     input("barcodeInput","4710000000017"); click("lookupBtn");
     input("barcodeInput","1234567890128");
     pending[2]({ok:true,json:async()=>({status:1,product})}); await tick();
     return [latest,stale,document.body.dataset.step,localStorage.getItem("cl_formula_v1")];
   }finally{window.fetch=original;}
 });
 assert.deepEqual(raced,["最新商品",0,"scan",null],"過期回應不能更動查詢結果或配方");
 await p.setInputFiles("#barcodePhotoInput",{name:"code.png",mimeType:"image/png",buffer:await p.screenshot()});
 await p.waitForFunction(()=>typeof window.finishPhoto==="function");
 await p.fill("#barcodeInput","12345678");
 await p.evaluate(async()=>{window.finishPhoto();await new Promise(done=>setTimeout(done,0));});
 assert.equal(await p.inputValue("#barcodeInput"),"12345678","延遲的條碼照片不得覆蓋手動輸入");
 await p.fill("#barcodeInput","1234567890128");await click("#lookupBtn");
 assert.match(await text(".data-origin"),/Open Food Facts.*2024/);
 assert.equal(await text('#plate .stamp'),'沒找到');
 await click('[data-person="1"]');assert.equal(await text('#plate .stamp'),'避免');
 await click('[data-person="2"]');assert.equal(await text('#plate .stamp'),'沒找到');
 const originalBook=await p.evaluate(()=>localStorage.cl_formula_v1);
 assert.ok(originalBook);
 await click("#fixTextBtn");await p.fill("#ingredientText","成分：砂糖。不含花生。");await click("#checkBtn");
 assert.equal(await p.evaluate(()=>localStorage.cl_formula_v1),originalBook,"手改文字不應覆寫條碼配方");
 assert.match(await text('[data-person="1"] .negated'),/花生/);
 assert.match(await text('[data-person="1"] .absent'),/芒果/);
 await click("#fixTextBtn");await p.fill("#ingredientText","@@@");await click("#checkBtn");
 assert.equal(await p.locator('.member-result .unknown').count(),2);
 await click("#langBtn");assert.match(await text(".match-list"),/Insufficient data/);await layout();
 await click('#result [data-go="profile"]');await click('#managePerson');await click('#removePerson');await click('#cancelPerson');
 assert.equal((await data()).people.length,2);
 await click('#managePerson');await click('#removePerson');await click('#savePerson');
 assert.equal((await data()).people.length,1);
 await p.reload();assert.equal(await p.getAttribute('[data-cond="peanut"]',"aria-pressed"),"true");
 assert.deepEqual(errors,[]);console.log(width,"家庭清單、回報、來源及語言測試通過");
 await p.close();
}
}finally{await browser.close()}
})();
