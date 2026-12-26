// node rankingking/tools/growth/test_acquisition.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../..');
const visit = fs.readFileSync(path.join(root, 'visit.js'), 'utf8');
const share = fs.readFileSync(path.join(root, 'share.js'), 'utf8');

let passed = 0;
function test(name, fn) { return Promise.resolve().then(fn).then(() => { passed++; console.log('PASS', name); }); }
function store(initial = {}) { let data = {...initial}; return {getItem: k => data[k] ?? null, setItem: (k, v) => {data[k] = v;}}; }
function setup({ route = '/rankingking/', url = null, direct = false, bot = false, local = {}, session = {}, canonical = null, requestFails = false } = {}) {
  const origin = 'https://sw391011-png.github.io';
  const location = new URL(url || origin + route);
  const listeners = {};
  const payloads = [];
  const scripts = [];
  const tags = [];
  const copies = [];
  const status = {};
  const nav = {webdriver: bot, clipboard: {writeText: async text => {copies.push(text);}}};
  const doc = {
    currentScript: {hasAttribute: k => direct && k === 'data-rk-first-party-only'},
    readyState:'complete', title:'랭킹킹',
    referrer:'https://blog.naver.com/user/private?email=never@example.test',
    head:{appendChild:s=>scripts.push(s.src)},
    createElement: () => ({}),
    querySelector: sel => sel.includes('canonical') ? {href:canonical || location.href} : null,
    addEventListener: (k,f) => (listeners[k] ||= []).push(f),
  };
  const wnd = {isSecureContext:true, gtag:(...args)=>tags.push(args), addEventListener() {}};
  const ctx = vm.createContext({
    URL, window:wnd, document:doc, location, navigator:nav,
    localStorage:store({rk_vid:'fixture-anonymous-existing', ...local}), sessionStorage:store(session),
    fetch: (url, opts) => {payloads.push(JSON.parse(opts.body)); return Promise.resolve({ok: !requestFails});},
    setTimeout: f => {f(); return 1;}, clearTimeout(){}, console,
  });
  vm.runInContext(visit,ctx);
  vm.runInContext(share,ctx);
  function click(href) {
    const anchor = {href};
    const target = {closest: sel => sel === 'a[href]' ? anchor : null};
    (listeners.click || []).forEach(f => f({target}));
  }
  function copy() {
    const box = {querySelector:()=>status};
    const button = {hasAttribute:()=>false,closest:()=>box};
    const target = {closest:sel=>sel.includes('[data-copy]') ? button : null};
    (listeners.click || []).forEach(f => f({target}));
  }
  function events(){return tags.filter(t=>t[0]==='event').map(t=>[t[1],JSON.parse(JSON.stringify(t[2]))]);}
  return {location,payloads,scripts,copies,click,copy,events,wnd,ctx};
}
(async () => {
  await test('home direct quiz entry logs fixed event only',()=> {
    const b=setup({url:'https://sw391011-png.github.io/rankingking/?utm_source=youtube&utm_medium=social&utm_campaign=shopping_type_daily01'});
    b.click('https://sw391011-png.github.io/rankingking/test/?t=secret&email=private@example.test');
    assert.deepEqual(b.events(), [['quiz_entry_click',{entry:'home'}]]);
    assert.equal(b.payloads.length,1);
    assert.equal(b.payloads[0].p_page,'index');
    assert.equal(b.payloads[0].p_referrer,'blog.naver.com');
    assert.ok(!JSON.stringify(b.payloads).includes('private'));
  });
  await test('other entry fixed enum',()=> {
    const b=setup({route:'/rankingking/drops/'});
    b.click('https://sw391011-png.github.io/rankingking/test/index.html');
    assert.deepEqual(b.events(),[['quiz_entry_click',{entry:'other'}]]);
    assert.equal(b.payloads[0].p_page,'drops/index');
  });
  await test('same-origin boundary and excluded result direct links',()=> {
    const b=setup();
    b.click('https://evil.test/rankingking/test/');
    b.click('https://sw391011-png.github.io/rankingking/test/results/daiso/');
    assert.deepEqual(b.events(),[]);
  });
  await test('first-party-only test no GA or query payload',async()=> {
    const b=setup({route:'/rankingking/test/?utm_campaign=anything&t=secret',direct:true});
    b.click('https://sw391011-png.github.io/rankingking/test/');
    b.copy();await Promise.resolve();
    assert.deepEqual(b.events(),[]);
    assert.deepEqual(b.scripts,[]);
    assert.equal(b.payloads[0].p_page,'test/index');
    assert.ok(!JSON.stringify(b.payloads).includes('secret'));
    assert.equal(new URL(b.copies[0]).searchParams.get('utm_campaign'),'organic_share_test');
    assert.ok(!b.copies[0].includes('secret'));
  });
  await test('OPT OUT and bot: no GA, no first party, sharing still works',async()=> {
    for(const flags of [{bot:true},{local:{hub_track_off:'1'}},{session:{hub_notrack:'1'}},{route:'/rankingking/?notrack=1'},{route:'/rankingking/?nolog=1'}]){
      const b=setup(flags);b.click('https://sw391011-png.github.io/rankingking/test/');b.copy();await Promise.resolve();
      assert.deepEqual(b.payloads,[]);assert.deepEqual(b.events(),[]);assert.deepEqual(b.scripts,[]);assert.equal(b.copies.length,1);
    }
  });
  await test('source campaign fixed, inbound query and hash removed',async()=> {
    const b=setup({route:'/rankingking/drops/?utm_source=bad&name=query#private',canonical:'https://sw391011-png.github.io/rankingking/drops/?email=a@b#secret'});
    b.copy();await Promise.resolve();
    const u=new URL(b.copies[0]);assert.equal(u.pathname,'/rankingking/drops/');assert.deepEqual([...u.searchParams.entries()],[['utm_source','rankingking_share'],['utm_medium','referral'],['utm_campaign','organic_share_drops'],['utm_content','copy_link']]);assert.equal(u.hash,'');
    assert.deepEqual(b.events(),[['share',{method:'copy_link',content_type:'page'}]]);
  });
  await test('fixed campaign groups and unknown path',async()=> {
    for(const [route,campaign] of [['/rankingking/','home'],['/rankingking/index.html','home'],['/rankingking/item/abc.html','item'],['/rankingking/malls/daiso.html','malls'],['/rankingking/unknown-private/','other']]){
      const b=setup({route});b.copy();await Promise.resolve();
      assert.equal(new URL(b.copies[0]).searchParams.get('utm_campaign'),'organic_share_'+campaign);
    }
  });
  await test('RPC legacy fallback still sends unchanged page and visitor',async()=> {
    const b=setup({requestFails:true});await Promise.resolve();await Promise.resolve();
    assert.equal(b.payloads.length,2);
    assert.deepEqual(b.payloads[1],{p_site:'daiso',p_page:'index',p_visitor_id:'fixture-anonymous-existing'});
  });
  console.log(passed + ' test groups passed (no external network)');
})().catch(err=>{console.error(err);process.exitCode=1;});
