const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const file=process.argv[2]||__dirname+'/app.js';
const raw=fs.readFileSync(file,'utf8');
const result=raw.replace(/  if \(document\.readyState === 'loading'\)[\s\S]*?\n\}\)\(\);\s*$/, '  globalThis.calc={netCostOf,goalOf,perUse,isDone,groupLog,chartHTML,sanitizeItems};\n})();');
assert.notEqual(raw,result);
const context={window:{addEventListener:()=>{}},document:{querySelector:()=>null},console,crypto:require('node:crypto').webcrypto};
vm.createContext(context);vm.runInContext(result,context);
const {netCostOf,goalOf,perUse,isDone,groupLog,chartHTML,sanitizeItems}=context.calc;
let n=0;
for(const price of [1,1000,100000,999999999])for(const care of [0,1000,999999999])
for(const resale of [0,10,100000,999999999])for(const amount of [1,10,1000,99999999])
for(const count of [0,1,2,6]){
 const uses=Array.from({length:count},(_,i)=>new Date(Date.UTC(2026,11,20+i,3)).toISOString());
 const item={price,care,resale,targetAmount:amount,target:10,uses};
 const expected=Math.max(0,price+care-resale),g=Math.max(1,Math.ceil(expected/amount));
 assert.equal(netCostOf(item),expected);assert.equal(goalOf(item),g);
 assert.equal(isDone(item),count>=g);assert.equal(perUse(item),count?expected/count:expected);
 const log=groupLog(item);if(count)assert.equal(log[0].cost,perUse(item));
 assert(!/NaN|Infinity/.test(chartHTML(item)));n++;
}
for(const target of [1,10,99999]){
 const x={price:200000,care:30000,resale:80000,target,targetAmount:0,uses:[]};
 assert.equal(goalOf(x),target);n++;
}
const sample={id:'id',name:'test',price:999999999,care:999999999,resale:0,target:1999999998,targetAmount:1,uses:[]};
const restored=sanitizeItems([sample])[0];assert.equal(goalOf(restored),goalOf(sample));n++;
const zero=chartHTML({price:50,care:0,resale:50,target:10,targetAmount:0,uses:[]});
const path=zero.match(/<path d="([^"]+)" fill="none"/)[1];assert.equal(new Set([...path.matchAll(/,([\d.]+)/g)].map(x=>x[1])).size,1);n++;
console.log(n+' cases passed');
