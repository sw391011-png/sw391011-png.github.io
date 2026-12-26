'use strict';
const assert = require('node:assert/strict');
const analysis = require('../js/brain-analysis.js');
const TODAY = '2026-12-25';
const at = (date, hour) => new Date(...date.split('-').map((n,i)=>Number(n)-(i===1?1:0)), hour).getTime();
const row = (date, score, tags, hour=8, extra={})=>({ date, ts:at(date,hour),score,tags,mode:'full',...extra });
const valid = [
  row('2026-12-21',90,['COFFEE',' coffee ','sleep'],5),
  row('2026-12-22',70,['coffee','sleep'],12),
  row('2026-12-23',80,['coffee','exercise'],18),
  row('2026-12-24',60,['exercise','sleep'],22),
  row('2026-12-25',0,['sleep','日本語','한국어'],0,{timeUnknown:true,timeSlot:null})
];
const attempts = [...valid, row('2026-12-21',100,['exercise'],23), row('2026-12-26',100,['sleep']), row('2026-08-01',100,['coffee']), row('2026-02-30',100,['sleep'],8,{ts:NaN}), row('2026-12-20',101,['coffee'])];
const before=JSON.stringify(attempts);
assert.equal(analysis.computeBaseline(attempts,TODAY),60,'same-day retests, future, old/invalid and out-of-range ignored; zero kept');
assert.deepEqual(analysis.aggregateByTag(attempts,TODAY),[
  {tag:'coffee',days:3,avg:80,best:90,delta:20},{tag:'sleep',days:4,avg:55,best:90,delta:-5}
]);
assert.deepEqual(analysis.aggregateByTimeSlot(attempts,TODAY),[
  {slot:'morning',days:1,avg:90},{slot:'afternoon',days:1,avg:70},{slot:'evening',days:1,avg:80},{slot:'night',days:1,avg:60}
],'date-only record must not appear in night slot');
assert.deepEqual(analysis.aggregateByTagPair(attempts,TODAY),[{pair:['coffee','sleep'],days:2,avg:80}]);
assert.equal(JSON.stringify(attempts),before,'helpers do not mutate input');
let recordMap=Object.fromEntries(valid.map(r=>[r.date,{...r,attempts:[row(r.date,100,['exercise'],23)]}]));
assert.equal(analysis.computeBaseline({version:1,records:recordMap},TODAY),60,'canonical map first representative only');
assert.equal(analysis.computeBaseline({},TODAY),null);
assert.deepEqual(analysis.aggregateByTag({},TODAY),[]);
assert.deepEqual(analysis.aggregateByTimeSlot({},TODAY),analysis.TIME_SLOTS.map(slot=>({slot,days:0,avg:null})));
const shift = n=>new Date(Date.parse(TODAY+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
assert.equal(analysis.computeBaseline([row(shift(-89),18,[]),row(shift(-90),100,[]),row(TODAY,42,[])],TODAY),30,'inclusive 90 days');
assert.equal(analysis.computeBaseline([row(TODAY,90,[],16),row(TODAY,1,[],8)],TODAY),1,'earliest result even if unordered');
assert.deepEqual(analysis.aggregateByTag([row('2026-12-23',60,['수면 부족','日本語']),row('2026-12-24',70,['수면부족','日本語']),row(TODAY,80,['수면 부족','日本語'])],TODAY).map(x=>x.tag).sort(),['日本語','수면부족'].sort());
const boundary=[4,5,11,12,17,18,21,22].map((hour,i)=>row(shift(-i),50,[],hour));
assert.deepEqual(analysis.aggregateByTimeSlot(boundary,TODAY).map(x=>x.days),[2,2,2,2]);
assert.equal(analysis.aggregateByTagPair([row(shift(-1),90,['a','b','c','d']),row(TODAY,100,['a','b','c','d'])],TODAY).length,3,'top 3 cap');
assert.equal(analysis.MIN_DAYS_ANALYSIS,5); assert.equal(analysis.MIN_DAYS_TAG,3); assert.equal(analysis.MIN_DAYS_PAIR,2);
console.log('analysis modules PASS: representative day, 90-day window, Unicode/dedup tags, slots, pairs, null/zero, immutable input, date-only time');
