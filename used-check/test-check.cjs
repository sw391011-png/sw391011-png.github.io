const assert=require('node:assert/strict');
const {items,effectiveValues,verdict,askMessage,CRITICAL}=require('./check.js');
const targets=['display','keys','audio'], tools=['pixel','keys','speaker'];
const allP=Object.fromEntries(items.map(i=>[i.id,'p']));let n=0;
for(const m1 of ['p','f','u']) for(const m2 of ['p','f','u']) for(const m3 of ['p','f','u'])
for(const t1 of ['p','f','']) for(const t2 of ['p','f','']) for(const t3 of ['p','f','']) {
  const manual={...allP,display:m1,keys:m2,audio:m3};
  const tool={pixel:t1,keys:t2,speaker:t3};
  const before=JSON.stringify([manual,tool]), eff=effectiveValues(manual,tool);
  targets.forEach((id,i)=>assert.equal(eff[id],tool[tools[i]]==='f'?'f':manual[id]));
  assert.equal(JSON.stringify([manual,tool]),before);
  const f=verdict(items,eff);
  const expected=Object.values(eff).includes('f')?'hold':Object.values(eff).includes('u')?'check':'ok';
  assert.equal(f.level,expected);
  assert.equal(f.good+f.fail.length+f.pending.length,13);
  assert.equal(f.fail.length,Object.values(eff).filter(x=>x==='f').length);
  const msg=askMessage(items,eff,'Windows','test');
  assert.equal(msg.includes('[이상이 있었던 항목]'),f.fail.length>0);
  assert.equal(msg.includes('[아직 확인하지 못한 항목]'),f.pending.length>0);
  assert(!msg.includes('오늘 거래 진행하겠습니다'));
  n++;
}
for(const item of items)for(const value of ['f','u','p']){
 const eff=effectiveValues({...allP,[item.id]:value},{});
 const f=verdict(items,eff);
 assert.equal(f.level,value==='f'?'hold':value==='u'?'check':'ok');
 if(item.critical && value==='f')assert.equal(f.critFail,1);
 n++;
}
for(const tool of tools) {
 const v=effectiveValues({}, {[tool]:'p'});
 assert.equal(verdict(items,v).pending.length,13);n++;
 const w=effectiveValues({}, {[tool]:'f'});
 assert.equal(verdict(items,w).level,'hold');n++;
}
assert.equal(verdict(items,effectiveValues({display:'invalid'},null)).pending.length,13);n++;
assert.equal(CRITICAL,5);
console.log(n+' cases passed');
