const assert=require('node:assert/strict');
global.window={};require('./data.js');require('./i18n.js');require('./engine.js');
const E=window.ScamEngine;let n=0;
const urls=['','https://example.invalid','https://kisa.or.kr','https://www.kisa.or.kr','http://localhost','https://','https://[::1]','https://example.org',' https://naver.com ',' https://example.net. ','https://example.ac.kr','https://example.or.kr'];
const phrases=['','안녕하세요','인증번호','원격제어','송금','신분증','긴급','무료','배송','계좌 정지','verification code','remote support','password','send money','택배','보안 앱 설치','금일 납부'];
for(const u of urls)for(const t of phrases)for(const p of ['','\n',' (참고) ']){
 const r=E.analyze(u+p+t);
 assert(Number.isInteger(r.score)&&r.score>=0&&r.score<=100);
 assert.equal(r.level,r.score>=80?'danger':r.score>=50?'suspicious':r.score>=20?'caution':'safe');
 if(u.includes('localhost')||u.includes('example.')||u==='https://')assert(r.score>=20);
 if(['인증번호','원격제어','송금','신분증','verification code','remote support','password','send money'].includes(t.trim()))assert(r.score>=25);
 n++;
}
for(const s of ['https://kisa.or.kr','https://www.kisa.or.kr','https://naver.com']){
 const clean=E.analyze(s);assert.equal(clean.score,0);
 assert(clean.signals.some(x=>x.id==='official'&&x.weight===0));
 for(const t of ['인증번호','원격제어','송금'])assert(E.analyze(s+' '+t).score>=E.analyze(t).score);
 n++;
}
for(const s of ['http://localhost','https://example.invalid','https://example.or.kr','https://example.ac.kr']){
 const r=E.analyze(s);assert(r.signals.some(x=>x.id==='unverifiedUrl'));assert(!r.signals.some(x=>x.id==='official'));n++;
}
for(const [lang,dict] of Object.entries(window.SCAM_I18N)) {
 for(const k of window.SCAM_I18N_KEYS)assert(dict[k],lang+': '+k);
 assert(dict['sg.unverifiedUrl.t']&&dict['sg.unverifiedUrl.d']);n++;
}
console.log(n+' cases passed');
