// Run from any directory: node lotto/tools/check_pattern_dashboard.cjs
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const P = require('../scripts/pattern_filter.js');
const D = require('../scripts/stats_dashboard.js');
const script = n=>fs.readFileSync(path.join(__dirname,'../scripts',n),'utf8');
const ctx={window:{},Set,Number,Array,Promise,fetch:()=>Promise.reject(new Error('offline'))};vm.createContext(ctx);
vm.runInContext(script('history_fallback.js'),ctx);
vm.runInContext(script('history_layer.js'),ctx);
const raw=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/history.json'),'utf8'));
const rows=ctx.window.LottoHistory.normalize(raw);
assert.ok(rows.length>=100);
const history=P.historical(rows);
const latest=rows.at(-1).numbers;
assert.equal(P.analyzePattern([1,2,3,10,20,30],latest).consecutive,3);
assert.equal(P.analyzePattern([3,7,13,17,23,27],latest).last_digit_repeat,3);
assert.equal(P.analyzePattern(latest,latest).prev_overlap,6);
assert.throws(()=>P.analyzePattern([1,1,2,3,4,5]),TypeError);
for(const name of ['balanced','rare','avoid']){
 const f=P.preset(name),rate=P.passage(history,f);assert.ok(rate.percent>0&&rate.percent<=100);
 const result=P.drawFiltered(f,latest);assert.ok(result.nums);assert.ok(P.passes(result.pattern,f,result.nums));assert.equal(new Set(result.nums).size,6);
 const f2={...f,fixed:[result.nums[0]],excluded:[...Array(45)].map((_,i)=>i+1).filter(n=>!result.nums.includes(n))};
 // With a one-combination pool, it must still pass and respect fixed/excluded numbers.
 assert.deepEqual(P.drawFiltered(f2,latest).nums,result.nums);
 console.log(name,rate.matched+'/'+rate.total,rate.percent.toFixed(2)+'%');
}
const impossible={...P.preset('balanced'),min:21,max:21};const failure=P.drawFiltered(impossible,latest);assert.equal(failure.nums,null);assert.equal(failure.attempts,10000);
const recent=rows.slice(-100);
assert.equal(D.number_frequency(recent).reduce((a,b)=>a+b.count,0),600);
assert.equal(D.number_gap(recent).length,45);assert.equal(D.pair_frequency(recent).length,10);
assert.equal(D.section_distribution(recent).reduce((a,b)=>a+b.count,0),600);
assert.equal(D.sum_trend(recent).length,30);assert.equal(D.odd_even_trend(recent).length,100);
const period=D.periodFromQuery('?from=1200&to=1220');assert.equal(D.selectPeriod(rows,period).length,21);
for(const n of [10,30,50,100])assert.equal(D.selectPeriod(rows,{range:String(n)}).length,n);
assert.equal(D.selectPeriod(rows,{range:'all'}).length,rows.length);
assert.match(D.periodQuery('?notrack=1&range=10',{range:'custom',from:1200,to:1220}),/notrack=1&from=1200&to=1220/);
ctx.window.LottoHistory.load().then(d=>{assert.equal(d.fallback,true);assert.equal(d.draws.length,100);assert.ok(d.draws.at(-1).round<=rows.at(-1).round);console.log('PASS history normalization, 100-draw fallback, pattern filter and dashboard')}).catch(e=>{console.error(e);process.exitCode=1});
