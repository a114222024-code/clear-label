const {chromium}=require("playwright");
const assert=require("node:assert/strict"), path=require("node:path");
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||"msedge"});
 try {
 const p=await browser.newPage({locale:"zh-TW",reducedMotion:"reduce",serviceWorkers:"block"});
 p.setDefaultTimeout(5000);
 await p.route("**/*",r=>new URL(r.request().url()).protocol==="file:"?r.continue():r.abort());
 await p.addInitScript(()=>{
   localStorage.cl_tour_done="1";
   localStorage.cl_profile=JSON.stringify({conds:["gluten","barley","benzoate","hyperglycemia","hyperlipidemia"],custom:""});
 });
 await p.goto(require("url").pathToFileURL(path.resolve(__dirname,"../index.html")).href+"#scan");
 await p.click('[data-mode="text"]');
 const uv="パラジメチルアミノ安息香酸オクチル",salt="安息香酸ナトリウム";
 for(const [input,expected] of [
   ["麥芽糊精",["hyperglycemia"]],["maltodextrin",["hyperglycemia"]],
   ["麥芽糊精、大麥",["barley","gluten","hyperglycemia"]],
   ["大麥麥芽、麥芽糊精",["barley","gluten","hyperglycemia"]],
   [uv,[]],[salt,["benzoate"]],[uv+"、"+salt,["benzoate"]],[salt+"、"+uv,["benzoate"]]
 ]){
   await p.fill("#ingredientText","成分：水、食鹽、"+input);
   await p.click("#checkBtn");
   await p.waitForSelector("#result.active, body[data-step=result] #result");
   const keys=await p.locator("#resultBody .hit[data-key]").evaluateAll(rows=>rows.map(x=>x.dataset.key).sort());
   console.log(input,keys);
   assert.deepEqual(keys,expected);
   if(input.includes(salt))assert.deepEqual(await p.locator(".hit[data-key=benzoate] .ev-snip mark").allTextContents(),[salt]);
   await p.click("#fixTextBtn");
 }
 const base="成分：水、食用烤酥油、食鹽。\n營養標示\n反式脂肪 ";
 for(const [input,level,note] of [
   [base+"0 g","caution",true],
   [base+"0.0公克","caution",true],
   [base+"0克","caution",true],
   [base+"0公克 0公克","caution",true],
   [base+"0 g\n反式脂肪 0.3 g","danger",false],
   [base+"0 g 0.2 g","danger",false],
   [base+"0.1 g","danger",false],
   ["成分：水、食用烤酥油、食鹽","danger",false],
   [base.replace("烤酥油","部分氫化油")+"0 g","danger",false],
   [base.replace("烤酥油","烤酥油、部分氫化油")+"0 g","danger",true],
   ["成分：燕麥、水、食鹽","caution",false]
 ]){
   await p.fill("#ingredientText",input);
   await p.click("#checkBtn");
   await p.evaluate(()=>{const f=document.querySelector(".hit-fold");if(f)f.open=true;});
   const hit=p.locator(input.includes("燕麥")?".hit[data-key=gluten]":".hit[data-key=hyperlipidemia]");
   assert.equal(await p.getAttribute(".verdict","data-state"),level,input);
   assert.equal((await hit.innerText()).includes("仍可能含少量反式脂肪"),note,input);
   if(note){
     const kw=hit.locator(".kw").filter({hasText:"烤酥油"});
     assert.equal(await hit.locator(".ev-snip mark").filter({hasText:"烤酥油"}).count(),1);
     await kw.click();
     assert.match(await p.innerText("#explain"),/仍可能含少量反式脂肪/);
     assert.equal(await p.locator("#explain .sev.caution").count(),1);
     await p.click("[data-close-explain]");
     if(input===base+"0 g"){
       await p.click("#langBtn");
 await p.evaluate(()=>{const f=document.querySelector(".hit-fold");if(f)f.open=true;});
       assert.match(await hit.innerText(),/shortening may still contain/);
       await p.click("#langBtn");
     }
     if(input.includes("部分氫化油"))assert.equal(await p.locator(".ingredient-text mark.danger").filter({hasText:"部分氫化油"}).count(),1);
   }
   await p.click("#fixTextBtn");
 }
 const product=await browser.newPage({locale:"zh-TW",serviceWorkers:"block",reducedMotion:"reduce"});
 product.setDefaultTimeout(5000);
 await product.route("**/*",r=>new URL(r.request().url()).protocol==="file:"?r.continue():r.abort());
 await product.addInitScript(()=>{
   localStorage.cl_tour_done="1";
   localStorage.cl_profile=JSON.stringify({conds:["milk","hypertension"],custom:"香精"});
 });
 await product.goto(require("url").pathToFileURL(path.resolve(__dirname,"../index.html")).href+"#scan");
 await product.click('[data-mode="text"]');
 for(const [input,state,keys] of [
   ["Ingredients: Cocoa\nButter, Peanut\nButter, sugar.","safe",[]],
   ["Ingredients: sugar, milkfat.","danger",["milk"]],
   ["Ingredients: Water. May contain parfum.","caution",["custom"]],
   ["Fragrance-free. Water, sugar.","safe",[]],
   ["不含香精。成分：水、Parfum","danger",["custom"]],
   ["SHAMPOO: Sodium\nLaureth Sulfate, Fragrance, Sodium Benzoate","danger",["custom"]],
   ["洗髮精 成分：水、Dimethicone、Sodium Chloride","unknown",[]],
   ["成分：水、食鹽","danger",["hypertension"]]
 ]){
   await product.fill("#ingredientText",input);
   await product.click("#checkBtn");
   assert.equal(await product.getAttribute(".verdict","data-state"),state,input);
   assert.deepEqual(await product.locator("#resultBody .hit[data-key]").evaluateAll(rows=>rows.map(x=>x.dataset.key).sort()),keys,input);
   await product.click("#fixTextBtn");
 }
 await product.close();
 console.log("烤酥油、其他油脂、證據、燕麥與公開標示回歸通過");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
