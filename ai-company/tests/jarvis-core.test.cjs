const test=require('node:test'),assert=require('node:assert/strict'),j=require('../jarvis-core.js');
const r=(id,status,title='sample')=>({id,status,title,createdAt:'2026-12-22T09:00:00+09:00'});
const bridge=(items,results=[])=>({muse:{items},results:{items:results}});
const fresh={muse:{ok:true},results:{ok:true}};
test('tracks actual queue, reports result without equating it to approval',()=>{
 const rows=j.mergeRows(bridge([r('BR-20261222-001','done')],[{requestId:'BR-20261222-001',summary:'미리보기 작성'}]),fresh);
 assert.equal(rows[0].label,'처리 결과 도착'); assert.equal(rows[0].summary,'미리보기 작성');
 assert.equal(j.counts(rows).done,1);
});
test('stale records are unknown, not running or completed',()=>{
 const rows=j.mergeRows(bridge([r('BR-20261222-001','done')]),{muse:{ok:false}});
 assert.equal(rows[0].displayStatus,'unknown');assert.equal(j.counts(rows).done,0);
});
test('ambiguous duplicate request IDs have no linked result',()=>{
 const b=bridge([r('BR-20261222-001','done')],[{requestId:'BR-20261222-001',summary:'should not appear'}]);
 b.pickle={items:[r('BR-20261222-001','pending')]};
 const rows=j.mergeRows(b,{...fresh,pickle:{ok:true}});
 assert.equal(rows.length,2);assert.equal(rows.every(x=>x.duplicate&&x.summary===''&&x.displayStatus==='unknown'),true);
});
test('malformed and unknown status records do not become success',()=>{
 assert.equal(j.mergeRows(bridge([r('wrong','done'),r('BR-20261222-001','maybe')]),fresh)[0].displayStatus,'unknown');
});
test('recognition and external actions remain owner-reviewed',()=>{
 assert.equal(j.explicitWork('피클한테 영상 올려줘'),true);
 assert.equal(j.explicitWork('피클 작업 중이야?'),false);
 assert.equal(j.readQuery('오늘 일정 확인해줘'),true);
 assert.equal(j.readQuery('오늘 일정 추가해줘'),false);
 assert.equal(j.requiresReview('유튜브 공개 업로드'),true);
 assert.match(j.reviewInstruction('영상 업로드'),/별도로 승인받기 전에는 실행하지 마세요/);
 assert.equal(j.reviewInstruction('대본 검토해줘'),'대본 검토해줘');
 assert.equal(j.exactId('br-20261222-123 상태'), 'BR-20261222-123');
});

test('result links are explicit and limited to safe artifacts or Drive links',()=>{const files=j.resultFiles({files:['artifacts/2026-12-22/sample.md','../token.txt','javascript:alert(1)','https://evil.example/a','https://drive.google.com/file/d/123/view']});assert.equal(files.length,2);assert.equal(files[0].path,'artifacts/2026-12-22/sample.md');assert.match(files[1].url,/^https:\/\/drive\.google\.com\//);});
