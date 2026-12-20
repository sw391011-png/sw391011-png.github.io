/* node rankingking/tools/test_growth.js */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const code = fs.readFileSync(path.join(__dirname, "../share.js"), "utf8");
async function test({native, cancel, copyOnly, foreign}) {
  const events = [], urls = [], messages = [];
  let click;
  const location = new URL("https://example.com/rankingking/newyear/?utm_source=old#private");
  const box = {querySelector: () => ({set textContent(t) { messages.push(t); }})};
  const btn = {closest: () => box, hasAttribute: () => !copyOnly};
  const document = {
    title: "새해 리셋 | 랭킹킹",
    querySelector: () => ({href: foreign ? "https://foreign.example/path?secret=xyz" : location.href}),
    addEventListener: (_, f) => { click = f; }
  };
  const navigator = {clipboard:{writeText:async url => urls.push(url)}};
  if (native) navigator.share = async ({url}) => {
    if (cancel) { const e = Error("canceled"); e.name = "AbortError"; throw e; }
    urls.push(url);
  };
  vm.runInNewContext(code, {URL, location, document, navigator,
    window: {isSecureContext:true, gtag:(...args)=>events.push(args)}});
  click({target:{closest:()=>btn}});
  await new Promise(resolve=>setImmediate(resolve));
  if (cancel) { assert.equal(urls.length,0); assert.equal(events.length,0); return; }
  assert.equal(urls.length,1);
  const u = new URL(urls[0]);
  assert.equal(u.origin, location.origin);
  assert.equal(u.pathname, location.pathname);
  assert.equal(u.hash,"");
  assert.equal(u.searchParams.get("utm_source"),"rankingking_share");
  assert.equal(u.searchParams.get("utm_medium"),"referral");
  assert.equal(u.searchParams.get("utm_campaign"),"organic_share");
  const method = native && !copyOnly ? "native_share" : "copy_link";
  assert.equal(u.searchParams.get("utm_content"),method);
  assert.equal(u.searchParams.has("secret"),false);
  assert.equal(events.length,1);
  assert.equal(events[0][1],"share");
  assert.equal(events[0][2].method,method);
}
(async () => {
  await test({native:true});
  await test({native:true,cancel:true});
  await test({native:false});
  await test({native:true,copyOnly:true,foreign:true});
  console.log("share UTM, native/copy, cancellation and origin checks PASS");
})().catch(e=>{console.error(e);process.exitCode=1;});
