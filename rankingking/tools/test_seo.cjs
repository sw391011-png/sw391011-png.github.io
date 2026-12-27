/* node rankingking/tools/test_seo.cjs — local-only analytics privacy and event dedupe */
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
function storage() {
  const m = new Map();
  return {
    get length(){return m.size}, key(i){return [...m.keys()][i] ?? null},
    getItem(k){return m.get(k) ?? null},setItem(k,v){m.set(k,String(v))},removeItem(k){m.delete(k)}
  };
}
const doc = new EventTarget();
doc.readyState = 'complete';
doc.getElementById = () => null;
doc.querySelector = () => null;
class Input { constructor(value) { this.value=value; this.id='q'; this.type='search'; } }
const win = {location:{href:'https://sw391011-png.github.io/rankingking/',search:''},
  localStorage:storage(),sessionStorage:storage(),HTMLInputElement:Input};
const ctx = {window:win,document:doc,Date,URL,console,clearTimeout:()=>{},setTimeout:()=>0};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/rk-seo.js'),'utf8'),ctx);
const seo = win.RKSEO;
const emit = (type,fields) => {
  const e = new Event(type);
  for (const [k,v] of Object.entries(fields)) Object.defineProperty(e,k,{value:v});
  doc.dispatchEvent(e);
};
assert.equal(seo.EVENTS.length,6);
assert.equal(seo.record('unauthorized_event'),false);
for(const event of seo.EVENTS) assert.equal(seo.record(event),true);
assert.equal(seo.totals().search,1);
const anchor={href:'https://www.daisomall.co.kr/pd/test',dataset:{}};
assert.equal(seo.isOfficial(anchor),true);
assert.equal(seo.isOfficial({href:'https://not-daisomall.co.kr.test.invalid/foo'}),false);
emit('click',{target:{closest:()=>anchor}});
emit('rk:analytics',{detail:{event:'outbound_click',text:'NEVER_STORE_THIS'}});
assert.equal(seo.totals().outbound_click,2,'one click and nested explicit custom event count once');
const input=new Input('개인 검색어 010-1234-5678');
emit('keydown',{target:input,key:'Enter'});
emit('submit',{target:{querySelector:()=>input}});
assert.equal(seo.totals().search,2,'keydown + submit do not double-count');
assert.equal(win.localStorage.getItem(seo.KEY).includes('010-1234'),false);
assert.equal(win.localStorage.getItem(seo.KEY).includes('NEVER_STORE_THIS'),false);
win.localStorage.setItem('rk_local_analytics_off','1');
assert.equal(seo.record('compare_open'),false);
win.localStorage.removeItem('rk_local_analytics_off');
const now = Date.UTC(2026,11,27,10);
const old=new Date(now - 90*86400000+9*3600000).toISOString().slice(0,10);
const current='2026-12-27';
win.localStorage.setItem(seo.KEY,JSON.stringify({version:1,days:{
  [old]:{search:100},[current]:{search:3,unknown:500,review_submit:'8'},'2027-01-01':{search:99}
}}));
assert.equal(seo.totals(90,now).search,3);
assert.equal(seo.totals(90,now).review_submit,0);
assert.equal(seo.record('poll_vote',now),true);
assert.deepEqual(Object.keys(JSON.parse(win.localStorage.getItem(seo.KEY)).days),[current]);
win.localStorage.setItem('large_other_key','x'.repeat(2400000));
const previous=win.localStorage.getItem(seo.KEY);
assert.equal(seo.record('review_submit',now),false);
assert.equal(win.localStorage.getItem(seo.KEY),previous);
console.log('SEO local analytics: 18 privacy, counter, official-host, duplicate, quota and retention assertions passed');
