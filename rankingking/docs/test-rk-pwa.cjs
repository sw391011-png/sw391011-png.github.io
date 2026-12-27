const assert=require("node:assert/strict"), fs=require("fs"), vm=require("node:vm");
const code=fs.readFileSync(require("node:path").join(__dirname,"../sw.js"),"utf8");
const memory=new Map(), events={}, sent=[], notified=[], focused=[], windows=[];
const key=x=>typeof x==="string"?x:x.url;
const origin="https://sw391011-png.github.io";
let fail=false, status=200, networkCalls=[];
const caches={
  async open(name) { if(!memory.has(name)) memory.set(name,new Map()); const cache=memory.get(name); return {
      async match(k){const r=cache.get(key(k));return r&&r.clone()},
      async put(k,r){cache.set(key(k),r.clone())},
      async delete(k){return cache.delete(key(k))},
      async keys(){return [...cache.keys()].map(k=>new Request(k))}
    } },
  async keys(){return [...memory.keys()]}, async delete(k){return memory.delete(k)}
};
const context={
  self:{
    location:{origin}, addEventListener(name,cb){events[name]=cb},
    skipWaiting(){return Promise.resolve()}, registration:{showNotification(t,o){notified.push([t,o]);return Promise.resolve()}},
    clients:{claim(){return Promise.resolve()}, async get(id){assert.notEqual(id,"reserved-nav");return {postMessage(m){sent.push(m)}}}, async matchAll(){return windows},async openWindow(url){focused.push(url)}}
  },
  caches, URL, Headers, Request, Response,
  fetch:async (r)=>{networkCalls.push(key(r)); if(fail) throw Error("network error"); return new Response(status===200?(key(r).includes("utm_source=abc")?"<html><body>live home</body></html>":"live "+key(r)):"failure", {status})},
};
vm.createContext(context); vm.runInContext(code,context);
let n=0;
function ok(a,b){assert.ok(a,b);n++}
async function lifecycle(name,event={}) { let p; events[name]({...event,waitUntil(x){p=x}}); await p }
async function request(path, mode="cors", extra={}) {
  let p;
  events.fetch({request:{url:origin+path,method:"GET",mode,headers:new Headers(),...extra},
    clientId:"abc",resultingClientId:mode==="navigate"?"reserved-nav":"",respondWith(x){p=x}});
  return p===undefined?undefined:await p;
}
(async()=>{
  await lifecycle("install");
  const shell = memory.get("rankingking-v1-shell");
  ok(shell.has(origin+"/rankingking/index.html"));
  ok(shell.has(origin+"/rankingking/js/rk-init.js"));
  ok(memory.get("rankingking-v1-data").has(origin+"/rankingking/data/index.json"));
  memory.set("rankingking-v0-shell",new Map());
  memory.set("notice-check-v1",new Map());
  await lifecycle("activate");
  ok(!memory.has("rankingking-v0-shell"));
  ok(memory.has("notice-check-v1"));
  let a=await request("/rankingking/?utm_source=abc","navigate");
  ok(a.ok && !a.headers.has("X-RK-Offline"));
  ok(memory.get("rankingking-v1-html").has(origin+"/rankingking/index.html"));
  a=await request("/rankingking/data/index.json?v=1");
  ok(!a.headers.has("X-RK-Offline"));
  a=await request("/rankingking/data/index.json?v=2");
  ok(!a.headers.has("X-RK-Offline"));
  fail=true;
  a=await request("/rankingking/data/index.json?v=3");
  ok(a.ok&&a.headers.get("X-RK-Offline")==="1");
  ok((await a.text()).includes("?v=2"));
  ok(sent.some(x=>x.type==="rk:pwa-cache-fallback"&&x.kind==="data"));
  a=await request("/rankingking/?search=not-sent","navigate");
  ok(a.ok&&a.headers.get("X-RK-Offline")==="1");
  ok((await a.text()).includes('data-cached-html="1"'));
  a=await request("/rankingking/not-cached/","navigate");
  ok(a.status===503&&(await a.text()).includes("저장된 랭킹킹 홈"));
  a=await request("/rankingking/data/no-cache.json");
  ok(a.status===503);
  a=await request("/rankingking/app.js?v=old");
  ok(a.ok&&a.headers.get("X-RK-Offline")==="1");
  ok(await request("/notice-check/","navigate")===undefined);
  ok(await request("/rankingking/data/index.json?token=abc")===undefined);
  ok(await request("/rankingking/data/index.json","cors",{method:"POST"})===undefined);
  ok(await request("/rankingking/data/index.json","cors",{headers:new Headers({Authorization:"test"})})===undefined);
  fail=false;
  status=404;
  a=await request("/rankingking/data/index.json?v=4");
  ok(a.status===404&&!a.headers.has("X-RK-Offline"));
  status=503;
  a=await request("/rankingking/data/index.json?v=4");
  ok(a.ok&&a.headers.get("X-RK-Offline")==="1");
  status=200;
  for(let i=0;i<60;i++) await request("/rankingking/data/test-"+i+".json");
  ok(memory.get("rankingking-v1-data").size<=40);
  await lifecycle("push",{data:{json(){return {title:"기존 푸시",body:"test data",url:"/rankingking/?noti=1",items:["x"]}}}});
  ok(notified[0][0]==="기존 푸시"&&notified[0][1].data.items[0]==="x");
  await lifecycle("notificationclick",{notification:{close(){},data:{url:"https://external.example/abc"}}});
  ok(focused[0]===origin+"/rankingking/?noti=1");
  console.log("PWA SW tests passed:",n);
})().catch(e=>{console.error(e);process.exitCode=1});
