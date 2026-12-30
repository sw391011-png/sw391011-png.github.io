const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
require('./engine.js');const engine=new BurnoutEngine();
let combinations=0;
for(let a=0;a<4;a++)for(let b=0;b<4;b++)for(let c=0;c<4;c++)for(let d=0;d<4;d++)for(let e=0;e<4;e++){
 const r=engine.compute({q1:a,q2:b,q3:c,q4:d,q5:e});const total=a+b+c+d+3-e;
 assert.equal(r.total,total);assert.equal(r.burnoutRaw,a+b+3-e);assert.equal(r.sleepRaw,c+d);
 assert.equal(r.tier.level,total<=4?1:total<=7?2:total<=11?3:4);
 assert.ok(!('percentileKR' in r)&&!('percentileGlobal' in r));combinations++;
}
for(const bad of [null,undefined,'0','',true,false,-1,4,1.5,NaN,Infinity]) assert.throws(()=>engine.compute({q1:bad,q2:0,q3:0,q4:0,q5:0}));
const ctx={window:{},BurnoutEngine,URLSearchParams,location:{search:'',hash:'',origin:'https://example.test',pathname:'/burnout/'},document:{addEventListener:()=>{},getElementById:(id)=>els[id]??(els[id]={style:{},querySelector:()=>null})},Date};const els={};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(__dirname+'/i18n.js','utf8'),ctx);
const app=fs.readFileSync(__dirname+'/app.js','utf8').replace('document.addEventListener("DOMContentLoaded", init);','globalThis.T={state,readRival,shareUrl,renderResult,drawCard,t};');vm.runInContext(app,ctx);
const T=ctx.T;let localeCases=0;
for(const [lang,p] of Object.entries(ctx.window.BC_I18N)){
 T.state.lang=lang;for(const r of [engine.compute({q1:0,q2:0,q3:0,q4:0,q5:3}),engine.compute({q1:3,q2:3,q3:3,q4:3,q5:0})]){
  T.state.result=r;T.renderResult();assert.equal(els.scoreNum.textContent,String(r.total));assert.equal(els.tierTop.textContent,'');assert.equal(els.disclaimer.textContent,p.disclaimer);
  assert.equal(T.shareUrl(),'https://example.test/burnout/?lang='+lang+'#score='+r.total);
  const drawn=[];const gradient={addColorStop(){}};const canvasCtx=new Proxy({fillText(t){drawn.push(t);},measureText(t){return {width:t.length*15}},createLinearGradient(){return gradient},createRadialGradient(){return gradient}},{get(o,k){return k in o?o[k]:()=>{};}});
  els.cardCanvas={getContext:()=>canvasCtx};T.drawCard();assert.ok(drawn.includes(r.total+' / 15'));assert.ok(drawn.every(x=>!/(?:TOP |BOTTOM |\d+%)/i.test(x)));
  assert.ok(!('resTop' in p)&&!('resBottom' in p));localeCases++;
 }
}
for(const raw of ['','-1','16','1.5','1e1','NaN','00']){ctx.location.hash='#score='+raw;assert.equal(T.readRival(),null);}
ctx.location.hash='#score=0';ctx.location.search='?score=15&tier=4';assert.equal(T.readRival().score,0);
ctx.location.hash='';ctx.location.search='?score=5&tier=4&b=99&s=99';assert.equal(T.readRival().tier.level,2);
assert.ok(!app.includes('percentileKR')&&!app.includes('getPercentile'));
console.log(combinations+' score cases, 11 invalid responses, '+localeCases+' localized screen/card/share render cases, 9 shared URL boundaries: passed');
