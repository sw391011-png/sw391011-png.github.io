'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root,'assets/app.js'),'utf8');
const cut = (a,b) => { const i=app.indexOf(a), j=app.indexOf(b,i+1); assert.ok(i>=0&&j>i); return app.slice(i,j); };
const els = new Map();
function $(sel) {
  if(!els.has(sel)) els.set(sel,{value:'',textContent:'',innerHTML:'',attrs:{},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]}});
  return els.get(sel);
}
const ctx = vm.createContext({window:{}, $, $$:()=>[], state:{zswBase:'hex'}, DB:{zsw1:[],stw1:[]}, esc:s=>String(s)});
vm.runInContext(fs.readFileSync(path.join(root,'assets/drivecodes.js'),'utf8'),ctx);
ctx.META=ctx.window.DRIVE_META;
vm.runInContext(cut('  function parseWord(', "  $('#zswIn').addEventListener") + cut('  function modelQuote(', '  var detail ='),ctx);
let passed=0;
for(let i=0;i<=65535;i++){
  for(const [base,str] of [['hex',i.toString(16)],['dec',String(i)],['bin',i.toString(2)]]){
    assert.equal(ctx.parseWord(str,base),i); passed++;
  }
}
for(const [base,raw] of [['hex','-1'],['hex','1Z'],['hex','0x1x'],['hex','00000'],['hex','16#'],['hex','F F'],['hex','10000'],['dec','1.2'],['dec','-1'],['dec','1,000'],['dec','65536'],['dec','1e3'],['bin','102'],['bin','-1'],['bin','10000000000000000'],['bin','0b'],['bin','10 01'],['other','10'],['hex',''],['dec','１２']]){
  assert.ok(Number.isNaN(ctx.parseWord(raw,base)),base+':'+raw);passed++;
}
for(const [base,raw,v] of [['hex','W#16#FFFF',65535],['hex','16#0637',1591],['hex','0x0a',10],['bin','W#2#1000',8],['bin','0b1000',8],['bin','2#1000',8],['dec',' 8 ',8]]){
  assert.equal(ctx.parseWord(raw,base),v);passed++;
}
for(const [base,good,bad] of [['hex','0008','00G8'],['dec','8','8x'],['bin','1000','1002']]){
  ctx.state.zswBase=base; $('#zswIn').value=good;ctx.renderZsw();assert.match($('#zswBits').innerHTML,/b3/);assert.ok(!$('#zswIn').attrs['aria-invalid']);
  $('#zswIn').value=bad;ctx.renderZsw();assert.equal($('#zswTable').innerHTML,'');assert.equal($('#zswLegend').innerHTML,'');assert.equal($('#zswIn').attrs['aria-invalid'],'true');assert.match($('#zswFmt').textContent,/보류/); passed++;
}
for(const card of ctx.window.DRIVE_CODES)for(const [model,p] of Object.entries(card.per||{})){
  const q=ctx.modelQuote(card,model), doc=ctx.META.docs[p.d]; assert.ok(doc,model+':'+p.d);
  assert.ok(q.includes(doc[0])&&q.includes(doc[1])&&q.includes('p.'+p.pg));passed++;
}
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
assert.match(html,/app\.js\?v=3\.3\.2/);assert.match(sw,/app\.js\?v=3\.3\.2/);assert.match(sw,/k\.indexOf\('plc-doctor-'\)/);passed++;
console.log(passed+' assertions groups passed: all 16-bit values x 3, malformed inputs, DOM output, model PDF references, cache version.');
