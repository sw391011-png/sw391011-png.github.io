const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {makeState,advance,statLabel} = require('../worldcup/worldcup.js');
const read = key => JSON.parse(readFileSync(require.resolve('../data/' + key + '.json'), 'utf8'));
const latest = read('worldcup/latest');

test('16 distinct priced products are exact matches to original ranking data', () => {
  assert.equal(latest.items.length,16);
  assert.equal(new Set(latest.items.map(x=>x.id)).size,16);
  assert.deepEqual(latest,read('worldcup/' + latest.date));
  for (const item of latest.items) {
    const [key,id] = item.id.split(':');
    assert(!['hyundai','kia','ott'].includes(key));
    const doc=read(key);
    assert.equal(doc.products[id].name,item.name);
    assert.equal(doc.products[id].price,item.price);
    assert.equal(doc.products[id].image,item.image);
    assert(Object.values(doc.tabs)[0].items.some(row=>row.id===id && row.rank===item.rank));
    assert(!/[?&](tag|aff|utm_|tracking)/i.test(item.url));
  }
});
test('15 selections produce one winner and four semifinalists; all entrants are reachable',()=>{
  const inputs=latest.items;
  inputs.forEach((want,i)=>{
    let s=makeState(inputs);
    for(let n=0;n<15;n++){
      const side= s.round[s.pair*2+1]===want ? 1:0;
      s=advance(s,side);
    }
    assert.equal(s.winner,want,'entrant ' + i);
    assert.equal(s.semi.length,4);
    assert(s.semi.includes(s.winner));
    assert.equal(s.picks,15);
    assert.equal(advance(s,0),s);
  });
});
test('counts are not shown below 30 or on malformed response',()=>{
  const id=latest.items[0].id, other=latest.items[1].id;
  assert.equal(statLabel([{item_id:id,wins:29}],id,true),'아직 집계 중');
  assert.equal(statLabel([],id,true),'아직 집계 중');
  assert.equal(statLabel([{item_id:id,wins:20},{item_id:other,wins:10}],id,true),'오늘 우승 투표 중 이 상품은 67%예요.');
  assert.equal(statLabel([{item_id:other,wins:30}],id,false),'이날 우승 투표 중 이 상품은 0%예요.');
  assert.equal(statLabel([{item_id:id,wins:-1}],id,true),'');
});
