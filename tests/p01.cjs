const {chromium}=require("playwright");
const assert=require("node:assert/strict"), path=require("node:path");
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||"msedge"});
 try {
 const p=await browser.newPage({reducedMotion:"reduce",serviceWorkers:"block"});
 p.setDefaultTimeout(5000);
 await p.route("**/*",r=>new URL(r.request().url()).protocol==="file:"?r.continue():r.abort());
 await p.addInitScript(()=>{
   localStorage.cl_tour_done="1";
   localStorage.cl_profile=JSON.stringify({conds:["gluten","barley","benzoate","hyperglycemia"],custom:""});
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
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
