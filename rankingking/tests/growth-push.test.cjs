/* No actual subscription, server RPC or send. Browser/Supabase are mocks. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const script = fs.readFileSync(path.join(__dirname,'../features.js'),'utf8');
const flush = () => new Promise(r => setImmediate(r));
function harness(opts = {}) {
  const calls = [], slots = new Map(), states = [];
  const storage = new Map(Object.entries(opts.oldStorage || {}));
  const notif = {
    permission: opts.permission || 'granted',
    requestPermission: async () => { notif.permission = opts.requestResult || 'granted'; return notif.permission; }
  };
  const sub = {
    endpoint: 'https://example.invalid/mock-endpoint',
    getKey: () => opts.badKeys ? null : Uint8Array.of(1,2,3).buffer,
    unsubscribe: async () => { if (opts.failUnsubscribe) return false; existing = null; return true; }
  };
  let existing = opts.existing ? sub : null;
  let rpcHandler = opts.rpc || (() => ({ error: null }));
  let readFails = !!opts.readFails;
  let reg = {
    pushManager: {
      getSubscription: async () => existing,
      subscribe: async () => { calls.push(['subscribe']); existing = sub; return sub; }
    }
  };
  let session = {
    sb: { rpc: async (name, args) => { calls.push([name, args]); return rpcHandler(name,args); } },
    session: () => null, onChange: () => {}
  };
  let box = {
    document: {
      readyState: 'loading', hidden: false,
      addEventListener: (name, fn) => slots.set(name, fn)
    },
    navigator: {
      userAgent: 'Mock browser',
      serviceWorker: {
        register: async () => reg,
        getRegistration: async () => { if (readFails) throw Error('mock read failure'); return reg; }
      }
    },
    PushManager: function(){}, Notification: notif,
    isSecureContext: true,
    RKAuth: opts.noClient ? undefined : session,
    localStorage: {
      getItem: k => storage.get(k) ?? null,
      setItem: (k,v) => storage.set(k,v),
      removeItem: k => storage.delete(k)
    },
    setTimeout: (f, delay) => { slots.set('timer',f); return 1; },
    clearTimeout: () => slots.delete('timer'),
    CustomEvent: function(name, obj){ this.name=name; this.detail=obj.detail; },
    dispatchEvent: ev => { if(ev.name === 'rkpushchange') states.push(ev.detail); },
    atob: s => Buffer.from(s,'base64').toString('binary'),
    btoa: s => Buffer.from(s,'binary').toString('base64'),
    Date, Uint8Array, Promise, Map, console
  };
  box.window = box;
  vm.createContext(box); vm.runInContext(script,box);
  return { box, states, calls, storage, sub, notif, P:box.RKPush,
    start: () => slots.get('DOMContentLoaded')(), runTimer: () => slots.get('timer')?.(),
    fixRpc: fn => rpcHandler = fn, fixRead: () => readFails = false
  };
}
(async () => {
  let h = harness({ existing:true, oldStorage:{'rk.pushSyncAt':String(Date.now())}, rpc:()=>({error:{message:'save failed'}}) });
  h.start(); await flush(); await h.P.refresh();
  assert.equal(h.P.state(),'sync-error');
  assert.equal(h.P.current(),h.sub);
  assert.equal(h.P.detail().serverSaved,false);
  assert.equal(h.storage.has('rk.pushSyncAt'),false);
  assert.ok(h.calls.some(([name])=>name==='push_upsert'));
  h.fixRpc(()=>({error:null}));
  assert.equal(await h.P.sync(),true);
  assert.equal(h.P.state(),'on');
  assert.ok(h.P.detail().serverSavedAt);
  assert.equal(h.P.detail().serverSaved,true);
  const count = h.calls.length;
  await h.P.refresh();
  assert.equal(h.calls.length,count,'fresh verified subscription must not unnecessarily write');
  console.log('PASS existing subscription + stale stamp is revalidated; failure and retry truthful');

  h = harness({ permission:'default', rpc:()=>({error:{message:'offline'}}) });
  const enabled = await h.P.enable();
  assert.equal(enabled.ok,false);
  assert.equal(enabled.reason,'save');
  assert.equal(h.P.state(),'sync-error');
  assert.equal(h.P.detail().subscribed,true);
  assert.equal(h.notif.permission,'granted');
  console.log('PASS granted permission alone never claims registration');

  h = harness({ existing:true, noClient:true });
  h.start(); await flush();
  assert.equal(h.P.state(),'sync-error');
  assert.equal(h.P.detail().subscribed,true);
  assert.equal((await h.P.enable()).reason,'backend');
  assert.equal(h.calls.length,0);
  console.log('PASS missing database client gracefully reports sync error');

  h = harness({ existing:true, readFails:true });
  await h.P.refresh();
  assert.equal(h.P.state(),'check-error');
  h.fixRead();
  await h.P.refresh();
  assert.equal(h.P.state(),'on');
  console.log('PASS subscription read failure does not pretend off');

  h = harness({ existing:true, badKeys:true });
  await h.P.refresh();
  assert.equal(h.P.state(),'sync-error');
  assert.equal(h.calls.length,0);
  console.log('PASS invalid key never calls server');

  h = harness({ existing:true, failUnsubscribe:true });
  await h.P.refresh();
  assert.equal(await h.P.disable(),false);
  assert.equal(h.P.current(),h.sub);
  assert.equal(h.P.state(),'on');
  assert.equal(h.calls.some(([name])=>name==='push_delete'),false);
  console.log('PASS browser unsubscribe failure never claims success');

  h = harness({existing:true, rpc: name => name==='push_delete' ? {error:{message:'blocked'}} : {error:null}});
  await h.P.refresh();
  assert.equal(await h.P.disable(),true);
  assert.equal(h.P.state(),'off');
  assert.equal(h.P.detail().cleanupVerified,false);
  assert.equal(h.P.detail().subscribed,false);
  console.log('PASS unsubscribe verified locally, remote delete failure disclosed');

  h = harness({existing:true});
  await h.P.refresh();
  assert.equal(await h.P.disable(),true);
  assert.equal(h.P.detail().cleanupVerified,true);
  assert.equal(h.P.state(),'off');
  console.log('PASS verified unsubscribe and server cleanup');

  h = harness({ permission:'denied',existing:true });
  assert.equal((await h.P.enable()).reason,'denied');
  assert.equal(h.P.state(),'denied');
  assert.equal(h.calls.length,0);
  console.log('PASS denied permission remains denied');

  // Coalescing changes while a write is pending: only new payload can mark saved.
  let resolve;
  let first = true;
  h = harness({existing:true, rpc:(name,args)=>{
    if (name==='push_upsert' && first) {
      first = false; return new Promise(r=>resolve=r);
    }
    return {error:null};
  }});
  h.start(); await flush();
  assert.equal(h.P.state(),'syncing');
  assert.equal(h.box.RKWatch.addKeyword('정리함'),true);
  h.runTimer(); resolve({error:null}); await flush(); await flush();
  assert.equal(h.calls.filter(([n])=>n==='push_upsert').length,2);
  assert.equal(h.calls.filter(([n])=>n==='push_upsert').at(-1)[1].p_keywords[0],'정리함');
  assert.equal(h.P.state(),'on');
  console.log('PASS in-flight edit persists updated payload before claiming saved');

  // Disable while in-flight wait must prevent stale upsert after deletion.
  first=true;
  h = harness({existing:true,rpc:(name,args)=>{
    if (name==='push_upsert' && first) { first=false; return new Promise(r=>resolve=r); }
    return {error:null};
  }});
  h.start(); await flush();
  const disabling = h.P.disable();
  resolve({error:null});
  assert.equal(await disabling,true);
  assert.equal(h.P.state(),'off');
  assert.equal(h.calls.at(-1)[0],'push_delete');
  console.log('PASS concurrent sync/disable cleanup order');

  h = harness({ permission:'default',requestResult:'denied' });
  const rejected = await h.P.enable();
  assert.equal(rejected.ok,false);
  assert.equal(rejected.reason,'permission');
  assert.equal(h.P.state(),'denied');
  assert.equal(h.calls.length,0);
  console.log('PASS denied permission prompt does not subscribe');
})().catch(e => { console.error(e); process.exitCode=1; });
