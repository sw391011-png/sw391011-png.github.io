/* No live API, tokens or private task data. Run node ai-company/tests/preset-modules.cjs. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const storage=new Map(),events=[],downloads=[],session=new Map(),warnings=[];
const location={href:'https://example.test/ai-company/?secret=ignored&tab=orchestration#private-fragment'};
const document={readyState:'loading',addEventListener(){},getElementById(){return null}};
const ctx={console,TextEncoder,TextDecoder,URL,Date,JSON,Map,Set,Array,Object,Number,String,Math,Error,SyntaxError,RegExp,document,location,history:{state:null,replaceState(_,__,path){location.href=new URL(path,location.href).href}},sessionStorage:{setItem:(k,v)=>session.set(k,v),getItem:k=>session.get(k)||null,removeItem:k=>session.delete(k)},btoa:x=>Buffer.from(x,'binary').toString('base64'),atob:x=>Buffer.from(x,'base64').toString('binary')};
ctx.window=ctx;
ctx.AicoCore={namespace:'demo',get:(k,f)=>storage.has(k)?storage.get(k):f,set:(k,v)=>{storage.set(k,v);return true},remove:k=>storage.delete(k),uid:()=>crypto.randomUUID(),emit:(name,detail)=>events.push([name,detail]),download:(...args)=>downloads.push(args),getData:()=>({agents_meta:{}})};
ctx.RenderKanbanFilters={loadFilters:()=>ctx.AicoCore.get('filters',{}),saveFilters:f=>ctx.AicoCore.set('filters',f)};
ctx.Toast={show:r=>warnings.push(r)};
const root=path.resolve(__dirname,'../js');
vm.createContext(ctx);
for(const file of ['vendor/qrcode.js','preset-io.js','share-analytics.js','preset-share.js','preset-default.js','qr-share.js','render-filter-presets.js']){
 vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
}
let checks=0;function ok(v,msg){assert.ok(v,msg);checks++;}
function eq(a,b,msg){assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)),msg);checks++;}
function throws(fn,regex,msg){assert.throws(fn,regex,msg);checks++;}
const p=ctx.PresetIO.normalizePreset({id:'preset-1',name:'한글 테스트',assignees:['muse','muse'],priorities:['high'],search:'정리',excluded:['T-005'],excluded_reasons:{'T-005':'기다리는 중'},excluded_reason_categories:{'T-005':'schedule'}});
eq(p.assignees,['muse'],'agent duplicate removal');
ctx.PresetIO.savePresets([p]);ok(ctx.PresetIO.loadPresets().length===1,'persist preset');
ctx.PresetIO.exportPresets();const exported=ctx.PresetIO.parseImport(downloads[0][1]);eq(exported.presets,[p],'UTF8 preset export/import');
const skip=ctx.PresetIO.mergePresets(exported,'skip');ok(skip.skipped===1&&skip.presets.length===1,'skip');
const merged=ctx.PresetIO.mergePresets(exported,'merge');ok(merged.added===1&&merged.presets.length===2&&merged.presets[1].name==='한글 테스트 (2)','merge preserves both');
const overwritten=ctx.PresetIO.mergePresets({presets:[{...p,name:'다른 이름'}]},'overwrite');ok(overwritten.replaced===1&&overwritten.presets.length===2&&overwritten.presets[0].name==='다른 이름','overwrite same id');
throws(()=>ctx.PresetIO.parseImport('{"schema":"aico-presets","version":99,"presets":[]}'),/버전/,'wrong schema');
throws(()=>ctx.PresetIO.normalizePreset({...p,assignees:['unknown']}),/담당자/,'unknown agent');
throws(()=>ctx.PresetIO.normalizePreset({...p,search:'github_pat_abcdefghijklmnopqrstuvwxyz'}),/토큰/,'token rejection');
throws(()=>ctx.PresetIO.normalizeFilters({...p,excluded:['__proto__']}),/제외/,'prototype pollution blocked');
throws(()=>ctx.PresetIO.normalizePreset({...p,excluded_reasons:{'T-005':'Bearer abcdefghijklmnopqrstuv'}}),/토큰/,'secret reasons blocked');
ctx.BlacklistLinking={resolveExcluded:()=>['T-005','T-007']};
const encoded=ctx.PresetShare.encodePreset(p,7);
const decoded=ctx.PresetShare.decodePreset(encoded);
eq(decoded.excluded,['T-005','T-007'],'linked exclusions flattened');
eq(decoded.excluded_reasons,{'T-005':'기다리는 중'},'reason roundtrip');
eq(decoded.excluded_reason_categories,{'T-005':'schedule'},'category roundtrip');
ok(decoded.name==='한글 테스트'&&decoded.expiresAt>Math.floor(Date.now()/1000),'unicode and expiry');
throws(()=>ctx.PresetShare.decodePreset(encoded,decoded.expiresAt),/만료/,'expiration at exact second');
throws(()=>ctx.PresetShare.decodePreset('!bad'),/형식/,'invalid base64');
ok(ctx.PresetShare.decodePreset(ctx.PresetShare.encodePreset(p,0,{includeName:false})).name==='공유 프리셋','name omitted');
const share=ctx.PresetShare.buildShareURL(p,0);
ok(new URL(share).searchParams.get('tab')==='orchestration'&&!share.includes('secret=')&&!share.includes('#'),'query/hash privacy');
location.href=share;ok(ctx.PresetShare.applyFromURL(),'apply shared');
ok(!location.href.includes('preset=')&&session.has('aico_from_shared_url'),'URL cleanup and same-tab banner');
eq(ctx.RenderKanbanFilters.loadFilters().excluded,['T-005','T-007'],'shared persisted filters');
ok(JSON.parse(session.get('aico_from_shared_url')).scope==='demo','scope bound');
ctx.PresetDefault.toggleDefault(p.id);ok(ctx.PresetDefault.getDefaultId()===p.id,'default set');
ok(ctx.PresetDefault.applyOnInit(),'default apply');
ctx.PresetDefault.toggleDefault(p.id);ok(ctx.PresetDefault.getDefaultId()===null,'default unset');
const hash=ctx.ShareAnalytics.hashURL(share);ok(hash.length===8,'short hash');
for(let i=0;i<205;i++)ctx.ShareAnalytics.recordShare({presetId:p.id,presetName:p.name,expiresAt:1,urlHash:hash});
const history=ctx.ShareAnalytics.loadHistory(),summary=ctx.ShareAnalytics.summarize(history);
ok(history.length===200&&summary.total===200&&summary.expiredCount===200,'analytics cap and expiry');
ok(!JSON.stringify(history).includes('https://'),'history stores no raw URL');
const svg=ctx.QRShare.generateQRSVG(share);
ok(svg.startsWith('<svg')&&svg.includes('<path')&&svg.includes('viewBox'),'real QR matrix SVG');
ok(ctx.QRShare.buildFileName('테스트 / 링크',Math.floor(Date.now()/1000),'svg').match(/^aico-qr-테스트-링크-\d{8}-e\d{8}\.svg$/),'valid QR filename');
console.log('PASS preset modules:',checks,'assertions');
