const assert=require('node:assert/strict');global.window={};require('./calc.js');const C=window.CarCalc;
let count=0;const base={price:3000,down:500,loan:true,months:60,rate:6,age:0,cc:2000,fuel:'gas',type:'new',vat:true,regYear:2026,km:15000,eff:12,fp:1700,ins:100,maint:50,park:10,fee:30,resadj:100};
for(const rate of [0,.1,3,6,12,30])for(const months of [12,24,36,48,60,72,84])for(const down of [0,500,3000])for(const years of [3,5]){
 const car={...base,rate,months,down},l=C.loan(car),r=C.compute(car,years),schedule=l.schedule||[],part=schedule.slice(0,years*12);
 assert.equal(l.total-l.totalInterest,l.principal);assert.equal(schedule.at(-1)?.balance||0,0);
 let bal=l.principal;for(const row of schedule){assert.ok(Math.abs(row.interest-Math.round(bal*rate/1200))<=1);bal-=row.payment-row.interest;assert.equal(row.balance,bal);}
 assert.equal(r.interestPeriod,part.reduce((a,v)=>a+v.interest,0));assert.equal(r.remainingLoan,part.at(-1)?.balance||0);
 assert.ok(Math.abs(r.tco-(r.price+r.acqTotal+r.runYear*years+r.interestPeriod-r.resale))<1e-6);
 assert.ok(Math.abs(r.monthlyCash-r.runYear/12-r.paymentPeriod/(years*12))<1e-6);
 assert.equal(r.taxTotal,Array.from({length:years},(_,y)=>C.annualTax({...car,age:y}).total).reduce((a,b)=>a+b,0));count++;
}
assert.equal(C.annualTax({...base,fuel:'ev'}).total,130000);
assert.equal(C.compare(base,base).diff5,0);
const r=C.compute(base,3),l=C.loan(base);assert.ok(r.interestPeriod>l.totalInterest*36/60);
console.log(count+' loan/period combinations + 3 boundary cases passed; example 3-year interest '+r.interestPeriod+' vs prorated '+Math.round(l.totalInterest*36/60));
