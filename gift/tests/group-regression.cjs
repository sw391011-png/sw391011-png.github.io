const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const root = process.argv[2] || path.join(__dirname,'..');
const D = require(path.resolve(root,'data.js'));
const elements = {};
const doc = {readyState:'loading',addEventListener(){},getElementById(id){return elements[id]??=(element());},createElement(){return element();}};
function element(){return {textContent:'',innerHTML:'',hidden:false,style:{},appendChild(){},setAttribute(){},addEventListener(){},classList:{add(){},remove(){},toggle(){}},scrollIntoView(){}}}
const context={navigator:{},window:{GIFT_DATA:D},document:doc,URLSearchParams,location:{origin:'https://example.test',pathname:'/gift/',search:''},setTimeout(){},console};
const source=fs.readFileSync(path.join(root,'app.js'),'utf8').replace('  if (document.readyState === "loading")','  window.testAPI = {compute, render, buildText, decodeScenario, setLast(r){last=r}};\n  if (document.readyState === "loading")');
vm.runInNewContext(source,context);
const A=context.window.testAPI;
let checks=0, scenarios=0;
function check(x,msg){checks++;assert.ok(x,msg)}
function eq(x,y,msg){checks++;assert.equal(x,y,msg)}
const base={sit:'birthday',rel:'official',intimacy:'often',taste:'unknown',method:'group',group:'few',budget:'normal',past:0,legal:false,direct:false};
D.kstToday=()=> '2027-01-02';
let r=A.compute(base,5);
eq(r.totalAmt,20,'4 x 5 = 20');eq(r.grade.name,'가액 초과');eq(r.sense,null);
r=A.compute({...base,group:'two'},2.5001);eq(r.assessedTotal,5.0002);eq(r.grade.name,'특례 확인 필요');
r=A.compute({...base,group:'two'},2.5);eq(r.grade.name,'확인 필요');
r=A.compute({...base,group:'many',past:30},0);check(r.max*6<=5);eq(r.totalAmt,Math.round(r.amount*6*10000)/10000);
D.kstToday=()=> '2027-02-06';
r=A.compute(base,5);eq(r.grade.name,'특례 확인 필요');
D.kstToday=()=> '2027-01-02';
for(const sit of Object.keys(D.SIT))for(const rel of Object.keys(D.REL))for(const method of Object.keys(D.METH))for(const group of Object.keys(D.GROUP))for(const legal of [false,true])for(const past of [0,30])for(const planned of [0,1,2.5,5,30]){
 let s={...base,sit,rel,method,group,legal,past};let v=A.compute(s,planned);scenarios++;
 if(v.block){eq(v.amount,0);continue;}
 check(Number.isFinite(v.amount)&&v.min<=v.typ&&v.typ<=v.max);
 if(method==='group'){eq(v.totalAmt,Math.round(v.amount*D.GROUP[group].n*10000)/10000);}
 if(v.legal){eq(v.sense,null);eq(v.grade.tone,'warn');check(v.max*(v.perNote||1)<=5+1e-9);check(v.gifts.every(g=>g.price==='0원'||g.price==='확인 필요'));}
 else check(v.sense>=5&&v.sense<=100);
}
r=A.compute(base,5);A.render(r,false);eq(elements.gauge.hidden,true);eq(elements.rkGiftCard.hidden,true);check(elements.amountRange.textContent.includes('20만 원'));eq(elements.amountUnit.textContent,'만 원/인');check(A.buildText('kakao').includes('예상 총 20만 원'));
r=A.compute({...base,rel:'friend',group:'few'},3); A.setLast(r);check(A.buildText('group').includes('예상 총 12만 원'));
console.log(scenarios+' scenarios / '+checks+' assertions passed');
