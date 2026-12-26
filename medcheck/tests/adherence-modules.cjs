'use strict';
const assert=require('node:assert/strict');const a=require('../js/medcheck-adherence.js');
const now=new Date(2026,11,25,12).getTime(); // Friday
let seq=0;function row(day,status,hour=8,extra={}){return {id:'dose'+(++seq),medId:'a',medName:'A',scheduledAt:new Date(2026,11,day,hour).getTime(),takenAt:null,status,doseSlot:'morning',...extra};}
const old=row(20,'taken'),lastMiss=row(18,'missed');
const input=[old,lastMiss,row(21,'taken'),row(22,'late'),row(23,'missed'),row(24,'skipped'),row(24,'pending'),row(25,'pending',15),row(25,'missed',15),row(25,'taken',18,{takenAt:now-1000}),row(25,'taken',19),row(25,'taken',19,{takenAt:new Date(2026,11,24,23).getTime()}), row(26,'taken',8,{takenAt:now-1000}),row(24,'taken',0,{medId:'',medName:'',legacyAggregate:true,timeUnknown:true})];
const copy=JSON.stringify(input),w=a.computeWeeklyAdherence(input,0,now),prev=a.computeWeeklyAdherence(input,1,now);
assert.equal(w.start,'2026-12-21');assert.equal(w.end,'2026-12-27');assert.equal(w.taken,3);assert.equal(w.late,1);assert.equal(w.completed,4);assert.equal(w.missed,1);assert.equal(w.skipped,1);assert.equal(w.total,5);assert.equal(w.days,5);assert.equal(w.rate,80);assert.equal(w.previousRate,50);assert.equal(w.delta,30);
assert.equal(prev.rate,50);assert.equal(prev.start,'2026-12-14');assert.equal(a.computeWeeklyAdherence([],0,now).rate,null);assert.equal(a.computeWeeklyAdherence([row(24,'pending'),row(24,'skipped')],0,now).rate,null);
assert.equal(JSON.stringify(input),copy);
assert.equal(a.computeByMed(input,7,now).length,1);assert.equal(a.computeByMed(input,7,now)[0].completed,4,'all but aggregate, includes last Sunday');
const complete=[row(22,'taken'),row(23,'late'),row(24,'taken')];assert.deepEqual(a.computeAdherenceStreak(complete,now),{current:3,best:3});assert.deepEqual(a.computeAdherenceStreak([...complete,row(25,'taken',1),row(25,'pending',16)],now),{current:3,best:3});assert.deepEqual(a.computeAdherenceStreak([...complete,row(25,'taken',18,{takenAt:now-1000})],now),{current:4,best:4});assert.deepEqual(a.computeAdherenceStreak([...complete,row(25,'missed',1)],now),{current:0,best:3});
assert.deepEqual(a.computeAdherenceStreak([row(20,'taken'),row(25,'skipped')],now),{current:0,best:1},'no missing-day inference; calendar gap breaks streak');
const series=[row(21,'missed'),row(22,'missed'),row(23,'taken'),row(24,'missed'),row(25,'taken',1)];assert.equal(a.generateInsights(series.slice(0,4),7,now).length,0,'require five recorded days');let insights=a.generateInsights(series,7,now);assert.ok(insights.length<=2);assert.ok(insights.some(i=>i.type==='slot'&&i.missedRate>=30));
const unknown=series.map(d=>({...d,legacyAggregate:true,timeUnknown:true,medId:'',medName:''}));assert.ok(!a.generateInsights(unknown,7,now).some(x=>x.type==='slot'||x.type==='med'));assert.equal(a.computeByMed(unknown,7,now).length,0);assert.equal(a.computeWeeklyAdherence(unknown,0,now).total,5);
console.log('adherence modules PASS: Mon–Sun week and prior pp, denominator/missed/skipped, early recorded dose, future/pending exclusion, streak, 5-day insights, unknown historical aggregate');
