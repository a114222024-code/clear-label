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
for(const [input,expected] of [["不含牛奶但含花生","danger"],["不含牛奶\n花生","danger"],["不含牛奶 可能含有花生","caution"],["可能含有洋蔥","caution"],["不含洋蔥、砂糖","safe"],["@@@","unknown"]]){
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
}finally{await browser.close()}
})();

