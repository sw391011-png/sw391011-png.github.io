const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
require(path.join(root,'js/brain-radar.js'));
require(path.join(root,'js/brain-heatmap.js'));
const radar=globalThis.BrainRadar,heatmap=globalThis.BrainHeatmap,dates=globalThis.BrainChartDates;
const dictionaryPath=path.join(root,'charts-i18n.json');
const dict=fs.existsSync(dictionaryPath)?JSON.parse(fs.readFileSync(dictionaryPath,'utf8')):null;
const t=(key,vars)=>dict?.en[key]||key;
const ts=(s,h=12)=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,h).getTime();};
const input=[
  {ts:ts('2026-12-17'),score:50,metrics:{reaction:1,pattern:1}},
  {ts:ts('2026-12-18'),score:70,metrics:{reaction:20,memory:10,focus:30}},
  {ts:ts('2026-12-19',9),score:80,r:40,w:60,s:50,t:0,p:80},
  {ts:ts('2026-12-19',18),score:90,r:100,w:100,s:100,t:100,p:100},
  {ts:ts('2026-12-21'),score:70,metrics:{reaction:60,memory:90,focus:null,pattern:25}},
  {ts:ts('2026-12-25'),score:90,metrics:{reaction:100,pattern:100}}
];
const med=radar.computeMedian(input,ts('2026-12-24'));
assert.deepEqual(med,{reaction:40,memory:60,focus:40,time:0,pattern:52.5});
assert.deepEqual(radar.computeMedian([],ts('2026-12-24')),{});
assert.deepEqual(radar.computeMedian({version:1,records:{'2026-12-23':{score:77,metrics:{reaction:0,memory:91}}}},ts('2026-12-24')),{reaction:0,memory:91});
const quick=radar.render({current:{r:82,w:91,s:76,t:null,p:undefined},median:med,t});
assert.match(quick,/role="img"/);
assert.equal((quick.match(/class="brain-radar__marker"/g)||[]).length,3);
assert.equal((quick.match(/class="brain-radar__current brain-radar__partial"/g)||[]).length,2);
assert.equal((quick.match(/class="brain-radar__value is-missing"/g)||[]).length,2);
assert.doesNotMatch(quick,/<polygon class="brain-radar__current"/);
assert.match(radar.render({current:{reaction:0,memory:50,focus:70,time:75,pattern:80}}),/<polygon class="brain-radar__current"/);
const escaped=radar.render({current:{r:82},t:()=>'<script>alert("x")</script>'});
assert.doesNotMatch(escaped,/<script>/);
const cells=heatmap.buildGridData({records:input},ts('2026-12-25'));
assert.equal(cells.length,91);
assert.equal(cells[0].date.getDay(),1);
assert.equal(cells.at(-1).date.getDay(),0);
assert.equal(cells.filter(c=>c.isToday).length,1);
assert.equal(cells.filter(c=>c.isFuture).length,2);
assert.equal(cells.find(c=>c.key==='2026-12-19').record.score,80);
const tomorrow=heatmap.buildGridData({records:[...input,{ts:ts('2026-12-26'),score:90}]},ts('2026-12-25'));
assert.equal(tomorrow.find(c=>c.key==='2026-12-26').record,null);
const monthLabels=heatmap.buildMonthLabels(cells);
assert.ok(monthLabels.length>=3&&monthLabels.length<=5);
assert.equal(new Set(monthLabels.map(l=>l.weekIndex)).size,monthLabels.length);
const h=heatmap.render({records:input,todayTs:ts('2026-12-25'),colorblind:true,t});
assert.equal((h.match(/class="ht-cell /g)||[]).length,91);
assert.equal((h.match(/<pattern /g)||[]).length,4);
assert.equal((h.match(/role="button"/g)||[]).length,89);
assert.equal((h.match(/tabindex="0"/g)||[]).length,1);
assert.match(h,/data-key="2026-12-25"/);
assert.match(h,/ht-cell__symbol/);
assert.match(h,/data-ht-select/);
assert.doesNotMatch(heatmap.render({records:[],todayTs:ts('2026-12-25')}),/<pattern /);
assert.doesNotMatch(heatmap.render({records:input,todayTs:ts('2026-12-25'),t:()=>'<svg onload="evil()">' }),/<svg onload/);
// DST-sensitive local calendar day arithmetic should preserve day sequence.
process.env.TZ='America/New_York';
const dst=heatmap.buildGridData([],new Date(2026,2,10,9));
const unique=new Set(dst.map(c=>c.key));
assert.equal(unique.size,91);
for(let i=0;i<dst.length;i++) assert.equal(dst[i].date.getDay(),(i+1)%7);
assert.equal(dates.localKey(dates.shiftDate('2026-03-08',1)),'2026-03-09');
console.log('Chart unit checks: fixed 5 axes, partial gaps/zero/7-day medians, duplicate-day first run, 91 cells, future guard, patterns, escaping, timezone/DST passed.');
