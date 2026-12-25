/* Jarvis v71 — pure, deterministic decision/receipt helpers. No network or side effects. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.AicoJarvis = api;
})(typeof window === 'object' ? window : null, function () {
  'use strict';
  var IDS = ['muse','pickle','hark','bird','grok','dot','claude','duet','antigravity'];
  var VALID = ['pending','in_progress','done','failed','blocked','waiting_human','in_review','cancelled'];
  var LABEL = {pending:'전달 대기',in_progress:'처리 중',done:'처리 결과 도착',failed:'처리 실패',blocked:'막힘',waiting_human:'사람 확인 필요',in_review:'검수 대기',cancelled:'취소',unknown:'상태 미확인'};
  function clean(s,n) { return String(s == null ? '' : s).trim().slice(0,n || 500); }
  function status(s) { s = clean(s,40); return VALID.indexOf(s) >= 0 ? s : 'unknown'; }
  function requestId(s) { return /^BR-\d{8}-\d{3,}$/.test(clean(s,80)); }
  function exactId(s) { var m = String(s || '').match(/\bBR-\d{8}-\d{3,}\b/i); return m ? m[0].toUpperCase() : ''; }
  function requiresReview(text) { return /공개|게시|발행|업로드|올려|공유|해지|환불|비활성화|외부\s*발송|대외\s*발송|초대|구독\s*취소|운영\s*중단|내려줘|결제|구매|송금|예약|삭제|권한|비밀번호|토큰|메일|이메일|문자|전화|배포|머지|merge|publish|upload|purchase|send\s+(?:mail|email)|delete|payment|refund|unsubscribe|deactivate|revoke|share|invite/i.test(String(text||'')); }
  function explicitWork(text) { return /(?:해\s*줘|해봐|올려\s*줘|올려|봐줘|내려줘|해주세요|해\s*주라|해\s*줄래|부탁|시켜|만들어|고쳐|수정해|실행해|작성해|찾아봐|조사해|분석해|점검해|검토해|넘겨|전달해|추가해|준비해|정리해|계획해|진행해|시작해|확인해|보내|\b(?:create|build|draft|fix|research|send)\b)/i.test(String(text||'')); }
  function mutatingWork(text) { return /추가|변경|삭제|수정|발행|업로드|만들|전달|등록|재요청|승인|취소|완료\s*처리|실행|중지|재개|연기|미뤄|고쳐|개선|점검|검토|분석|작성|조사|정리|준비|해지|환불|비활성화|공유|발송|결제|구매|배포|초대|\b(?:create|build|draft|fix|research|send|delete|cancel|update)\b/i.test(String(text||'')); }
  function readQuery(text){var s=String(text||'').replace(/\s+/g,'');return !mutatingWork(text)&&/^(?:오늘일정|스케줄|업무현황|작업현황|최근결과물|막힌일|누가일)(?:을|를|은|는|이|가|좀|지금|오늘|어떻게|어떤)*(?:알려(?:줘|주세요)?|확인(?:해줘|해주세요)?|보여(?:줘|주세요)?|뭐(?:야|있어|해)?|어때|있어|몇개야|\?)?\??$/.test(s);}
  function freshEnough(f,now) { var age=(now==null?Date.now():now)-Number(f&&f.at);return !!(f&&f.ok&&Number.isFinite(age)&&age>=0&&age<120000); }
  function safePath(p) {
    var s=String(p==null?'':p).trim().replace(/^~\/aico-office\//,'').replace(/^\.?\//,'');
    if (!s || /[\\?#%\x00-\x1f\x7f]/.test(s) || s.indexOf('..')>=0 || s.charAt(0)==='/' || /(?:^|\/)\.[^/]+/.test(s)) return '';
    if (s==='company.md') return s;
    if (!/^(?:artifacts|attachments|muse|pickle|hark|claude|bird|dot|duet|grok|antigravity|work|routines)\/.+/.test(s)) return '';
    if (/(^|\/)(?:.*\.(?:pem|key|p12|pfx)(?:\/|$)|id_rsa[^/]*|[^/]*(?:credential|secret|token|password)[^/]*)(?:\/|$)/i.test(s)) return '';
    return s;
  }
  function reviewInstruction(text) {
    var t=clean(text,6000);
    return requiresReview(t) ? '사장님의 원문 요청을 아래에 전달합니다. 공개 게시·외부 발송·결제·구매·예약·삭제·배포·권한 변경 등은 준비와 검토만 진행하고, 정확한 대상과 변경 내용을 사장님에게 별도로 승인받기 전에는 실행하지 마세요.\n\n'+t:t;
  }
  function resultFiles(x) {
    var raw=[]; if(!x||typeof x!=='object')return raw;
    ['files','artifacts','outputs'].forEach(function(k){if(Array.isArray(x[k]))raw=raw.concat(x[k]);});
    if(x.driveUrl)raw.push({driveUrl:x.driveUrl});
    var out=[];
    raw.slice(0,20).forEach(function(v){
      var path=clean(typeof v==='string'?v:v&&v.path,400);
      var url=clean(typeof v==='string'&&/^https:\/\//.test(v)?v:v&&(v.driveUrl||v.url),900);
      if(path&&/^https:\/\//.test(path))path='';
      if(url&&!/^https:\/\/(?:drive\.google\.com|docs\.google\.com)\//i.test(url))url='';
      if(path)path=safePath(path);
      if(!path&&!url)return;
      var name=clean(v&&v.title||v&&v.name||path.split('/').pop()||'Drive 결과물',100);
      if(!out.some(function(a){return a.path===path&&a.url===url;}))out.push({path:path,url:url,name:name});
    });return out.slice(0,8);
  }
  function mergeRows(bridge, fresh) {
    var rows=[], ids=Object.create(null), resultMap=Object.create(null);
    function has(o,k){return Object.prototype.hasOwnProperty.call(o,k);}
    function list(id){var d=bridge && bridge[id];return d&&Array.isArray(d.items)?d.items:[];}
    function good(k){return freshEnough(fresh && fresh[k]);}
    list('results').forEach(function(r){if(!r||!requestId(r.requestId))return;var key=r.requestId;if(!has(resultMap,key))resultMap[key]=[];resultMap[key].push(r);});
    IDS.forEach(function(target) {
      list(target).forEach(function(it) {
        if(!it||!requestId(it.id))return;
        var row={id:it.id,target:target,title:clean(it.title || it.instructions,160),status:status(it.status),
          createdAt:clean(it.createdAt,60),updatedAt:clean(it.updatedAt || it.createdAt,60),
          summary:'',files:[],fresh:good(target),duplicate:false,resultFresh:good('results')};
        if(!has(ids,it.id))ids[it.id]=[];
        ids[it.id].push(row);rows.push(row);
      });
    });
    rows.forEach(function(r) {
      r.duplicate=ids[r.id].length!==1;
      var matches=(resultMap[r.id] || []).filter(function(x){
        var to=clean(x.from||x.agent||x.member||x.to,40).toLowerCase();
        return to===r.target;
      });
      if(!r.duplicate && r.fresh && r.resultFresh && matches.length) {
        matches.sort(function(a,b){return String(b.finishedAt||b.updatedAt||b.createdAt||'').localeCompare(String(a.finishedAt||a.updatedAt||a.createdAt||''));});
        var x=matches[0];
        r.summary=clean(x.summary || x.message || x.error || (typeof x.result==='string'?x.result:''),450);
        if(r.fresh&&r.resultFresh)r.files=resultFiles(x);
      }
      if(!r.fresh || r.duplicate) r.displayStatus='unknown'; else r.displayStatus=r.status;
      r.label=LABEL[r.displayStatus];
    });
    return rows.sort(function(a,b){return (b.updatedAt||'').localeCompare(a.updatedAt||'') || b.id.localeCompare(a.id);});
  }
  function counts(rows){var c={pending:0,in_progress:0,done:0,attention:0,unknown:0};rows.forEach(function(r){var s=r.displayStatus;if(s==='pending'||s==='in_progress'||s==='done'||s==='unknown')c[s]++;else if(s!=='cancelled')c.attention++;});return c;}
  return {IDS:IDS.slice(),LABEL:LABEL,status:status,requestId:requestId,exactId:exactId,explicitWork:explicitWork,mutatingWork:mutatingWork,readQuery:readQuery,freshEnough:freshEnough,safePath:safePath,requiresReview:requiresReview,reviewInstruction:reviewInstruction,resultFiles:resultFiles,mergeRows:mergeRows,counts:counts};
});
