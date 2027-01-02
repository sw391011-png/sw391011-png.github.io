const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const scripts=[...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].filter(m=>!m[1].includes('ld+json')&&!m[1].includes('src='));
for(const m of scripts)new vm.Script(m[2]);
const src=scripts.find(m=>m[2].includes('function topPct('))[2];
const ctx={};vm.createContext(ctx);vm.runInContext(src.slice(src.indexOf('const AGES'),src.indexOf('const state ='))+'\n globalThis.T={M,AGES,topPct,rankLabel,rankSummary,valueForTop};',ctx);
const T=ctx.T;let count=0;
for(const k of Object.keys(T.M))for(const age of T.AGES){
 const m=T.M[k].ages[age][0];assert.ok(Math.abs(T.topPct(k,age,m)-50)<1e-6);
 for(const v of [-100,0,1e-8,1e12])assert.equal(T.rankLabel(T.topPct(k,age,v)),'범위 밖');
 for(let p=10;p<=90;p+=5){const v=T.valueForTop(k,age,p);assert.ok(Math.abs(T.topPct(k,age,v)-p)<1e-5);assert.notEqual(T.rankLabel(T.topPct(k,age,v)),'범위 밖');count++;}
 for(let p=1;p<50;p++)assert.ok(T.valueForTop(k,age,p)>=T.valueForTop(k,age,p+1));
}
for(const [p,s] of [[9,'범위 밖'],[10,'10~20%'],[20,'20~30%'],[50,'50~60%'],[90,'80~90%'],[91,'범위 밖'],[NaN,'범위 밖']])assert.equal(T.rankLabel(p),s);
assert.ok(!/pctShort\(|pctText\(|bandLabel\(/.test(src));
console.log(count+' model round-trip cases + 15 sets of tail/monotonic checks + 7 label boundaries; inline scripts syntax passed');
