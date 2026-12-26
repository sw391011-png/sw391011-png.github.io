'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=path.join(__dirname,'..'), app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const cut=(a,b)=>{const i=app.indexOf(a),j=app.indexOf(b,i+1);assert.ok(i>=0&&j>i);return app.slice(i,j);};
let blob, clicks=0;
const els=new Map(), rendered=[];
function $(id){if(!els.has(id))els.set(id,{value:'',textContent:''});return els.get(id);}
const ctx=vm.createContext({$,Blob,URL:{createObjectURL(b){blob=b;return 'blob:test'},revokeObjectURL(){}},document:{createElement:()=>({click(){clicks++},remove(){}}),body:{append(){}}},setTimeout:()=>{},moveDate:()=> '2027-01-20',pics:[],picBoxes:new Map([['entry-0',{}],['living-0',{}]]),picUI:(id)=>rendered.push(id)});
vm.runInContext(cut('  const rooms =','  const key =')+cut('  const addDays =','  const ddayOf =')+cut('  function icsAfter()','  if ($(\'move-date\'))')+cut('  function photoNumbers()','  function itemLabelOf(')+cut('  let photoRefsChanged','  function picUI(')+';this.f={isoDate,normAfter,afterDue,addDays,AFTER,flat,blank,icsAfter,photoNumbers,refreshPhotoRefs,get changed(){return photoRefsChanged}};',ctx);
const f=ctx.f;let count=0;
for(const [raw,out] of [['2028-02-29','2028-02-29'],['2027-02-29',''],['2026-04-31',''],['2026-13-01',''],['2026-00-01',''],['2026-12-23','2026-12-23'],['0000-01-01',''],['',''],['2026-02-01x','']]){assert.equal(f.isoDate(raw),out);count++}
const lease=f.AFTER.find(i=>i.id==='lease-report'), move=f.AFTER.find(i=>i.id==='jeonip');
for(const [contract,md,out] of [['2026-11-01','2027-01-20','2026-12-01'],['2026-12-23','2027-01-20','2027-01-22'],['2028-01-31','2028-02-05','2028-03-01'],['2027-01-31','2027-02-15','2027-03-02'],['2027-02-30','2027-03-01',''],['','2027-01-20','']]){assert.equal(f.afterDue(lease,md,contract),out);count++;}
assert.equal(f.afterDue(move,'2027-01-20','2026-11-01'),'2027-02-03');count++;
assert.equal(f.normAfter({moveDate:'2027-01-20',done:{meter:true}}).contractDate,'');assert.equal(f.normAfter({moveDate:'2027-01-20',done:{meter:true}}).done.meter,true);count++;
(async()=>{
  ctx.data={after:{moveDate:'2027-01-20',contractDate:'',done:{}}};
  f.icsAfter();let txt=await blob.text();assert.equal((txt.match(/BEGIN:VEVENT/g)||[]).length,7);assert.ok(!txt.includes('lease-report'));assert.match($('after-status').textContent,/제외/);count++;
  ctx.data.after.contractDate='2026-11-01';f.icsAfter();txt=await blob.text();assert.equal((txt.match(/BEGIN:VEVENT/g)||[]).length,8);assert.match(txt,/UID:move-after-lease-report-20261201/);assert.match(txt,/DTSTART;VALUE=DATE:20261201\r\nDTEND;VALUE=DATE:20261202/);assert.ok(!txt.includes('move-after-lease-report-20270219'));count++;
  ctx.pics=[{id:'B',item:'living-0'}];assert.equal(f.photoNumbers().get('B'),1);ctx.pics.push({id:'A',item:'entry-0'});assert.equal(f.photoNumbers().get('B'),2);assert.equal(f.photoNumbers().get('A'),1);
  $('message').value='사진 #1';f.refreshPhotoRefs();assert.deepEqual(rendered,['entry-0','living-0']);assert.equal(f.changed,true);assert.match($('report-status').textContent,/사진 번호/);assert.equal($('message').value,'사진 #1');count++;
  ctx.pics=ctx.pics.filter(p=>p.id!=='A');assert.equal(f.photoNumbers().get('B'),1);f.refreshPhotoRefs();assert.deepEqual(rendered,['entry-0','living-0','entry-0','living-0']);count++;
  assert.match(app,/if \(photoRefsChanged && !window.confirm/g);assert.equal((app.match(/if \(photoRefsChanged && !window.confirm/g)||[]).length,2);count++;
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');assert.equal(f.flat.length,30);assert.match(html,/5개 공간 30개 항목/);assert.doesNotMatch(html,/5개 공간 13개 항목/);assert.match(html,/id="contract-date"/);assert.match(html,/app\.js\?v=3/);count++;
  console.log(count+' regression groups passed; ICS, dates, photo reference mapping and metadata.');
})().catch(e=>{console.error(e);process.exitCode=1});
