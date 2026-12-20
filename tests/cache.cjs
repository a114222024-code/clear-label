const fs = require("node:fs"), vm = require("node:vm"), assert = require("node:assert/strict");
const source = fs.readFileSync(require("path").join(__dirname,"../sw.js"),"utf8");
const current = source.match(/const VERSION = "(cl-v\d+)"/)[1];
const listeners = {}, deleted = [];
const scope = "https://example.org/clear-label/";
const self = { location:new URL(scope), registration:{scope}, clients:{claim(){}},
  addEventListener(name, fn){listeners[name]=fn;} };
const caches = {
  keys: async()=>["cl-v15","cl-v16",current,"cl-runtime","other-site-v3"],
  delete: async k=>deleted.push(k),
  open: async()=>({match: async req=>req==="index.html"?"首頁":undefined})
};
vm.runInNewContext(source,
  {self,caches,URL,fetch:async()=>{throw Error("offline")}});
(async()=>{
  let pending;
  listeners.activate({waitUntil(p){pending=p;}});
  await pending;
  assert.deepEqual(deleted,["cl-v15","cl-v16"],"不得刪除其他網站或共用資源快取");
  function read(path){
    let result;
    listeners.fetch({request:{method:"GET",url:new URL(path,scope).href,mode:"navigate"},respondWith(p){result=p;}});
    return result;
  }
  assert.equal(read("/another-site/"),undefined);
  assert.equal(await read("./?source=home"),"首頁");
  console.log("快取隔離與離線首頁通過");
})().catch(e=>{console.error(e);process.exitCode=1});
