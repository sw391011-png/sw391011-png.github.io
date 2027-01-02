'use strict';

/* ---------- 체크리스트 (13개) ---------- */
const items=[
 {id:'boot',group:'먼저 확인',critical:true,title:'전원이 켜지고 재부팅돼요',why:'화면이 켜져 있었던 것만으로 전원이 정상이라고 판단할 수 없어요.',
  steps:['판매자가 기기를 켜는 모습을 직접 봐요.','재시작 후 로그인 화면이 나오는지 확인해요. 판매자의 암호는 묻지 말고 본인이 입력하게 해요.']},
 {id:'lock',group:'먼저 확인',critical:true,title:'이전 계정·회사 잠금이 없어요',why:'로그인과 설정이 막히면 다른 기능이 멀쩡해도 내 기기로 쓰기 어려워요.',
  win:['설정 → 계정 → 회사 또는 학교 액세스를 열어 등록 여부를 판매자와 확인해요.','회사용이거나 설정 중 조직 로그인이 요구되면 조직 관리자나 판매자가 먼저 해제해야 해요. 이 화면만으로 확인이 끝나지 않으면 미확인으로 남겨요.'],
  mac:['지원하는 Mac이라면 판매자가 나의 찾기에서 기기를 제거하고 계정에서 로그아웃했는지 확인해요.','판매자가 미리 초기화한 기기는 Wi-Fi 연결 후 이전 소유자의 Apple 계정을 요구하지 않는지 확인해요. 초기화나 로그아웃은 판매자 본인에게 맡겨요.']},
 {id:'serial',group:'먼저 확인',title:'일련번호·제조년월이 본체와 설정에 일치해요',why:'박스·영수증의 일련번호와 기기 자체의 일련번호가 다르면 다른 기기이거나 교환·도난 이력이 있을 수 있어요.',
  win:['본체 하판 라벨의 일련번호(S/N)를 설정 → 시스템 → 정보의 일련번호·제조 정보와 비교해요.','박스나 영수증이 있으면 일련번호와 제조년월(또는 제조 주차)을 함께 대조해요.'],
  mac:['Apple 메뉴 → 이 Mac에 관하여 → 추가 정보 또는 시스템 정보에서 일련번호를 확인해요.','본체 하판·박스 라벨의 일련번호와 제조년월이 같은지 비교해요.']},
 {id:'body',group:'먼저 확인',critical:true,title:'본체가 불룩하지 않고 균열이 없어요',why:'들뜬 하판이나 밀려 올라온 터치패드는 배터리 팽창 징후일 수 있어요.',
  steps:['평평한 곳에서 테두리와 하판 틈, 힌지, 터치패드를 눈으로 봐요.','들뜸이나 변형이 보이면 뜯거나 눌러보지 말고 확인을 멈춰요.']},
 {id:'spec',group:'먼저 확인',critical:true,title:'모델·메모리·저장 용량이 글과 일치해요',why:'비슷한 이름이라도 메모리와 저장 용량이 다를 수 있어요.',
  win:['설정 → 시스템 → 정보에서 모델과 설치된 RAM을 확인해요.','설정 → 시스템 → 저장소에서 내부 저장 용량을 확인해요. 표기 단위와 시스템 사용 공간 때문에 숫자가 약간 달라 보일 수 있어요.'],
  mac:['Apple 메뉴 → 이 Mac에 관하여에서 칩과 메모리를 확인해요.','시스템 설정 → 일반 → 저장 공간에서 내부 저장 용량을 확인해요.']},
 {id:'charger',group:'먼저 확인',critical:true,title:'충전기 연결 시 충전 표시가 떠요',why:'케이블을 받는 것과 실제로 충전되는 것은 달라요.',
  steps:['함께 받을 충전기를 꽂아 화면에 충전 표시가 뜨는지 봐요.','완전히 충전된 상태나 충전 제한이 켜져 있으면 충전 여부를 확정하기 어려우니 미확인으로 남겨요.']},
 {id:'battery',group:'써 보면서 확인',title:'배터리 상태를 확인했어요',why:'남은 퍼센트만으로 배터리 노후 정도는 알 수 없어요.',
  win:['판매자가 허용하면 명령 프롬프트에서 powercfg /batteryreport를 실행하고 출력된 보고서를 열어 보세요.','설계 용량과 완전 충전 용량의 차이를 봐요. 실제 사용 시간은 화면 밝기와 작업에 따라 달라요.'],
  mac:['시스템 설정 → 배터리에서 배터리 성능 상태를 확인해요.','필요하면 Option 키를 누른 채 Apple 메뉴 → 시스템 정보 → 전원에서 사이클 수를 확인해요.']},
 {id:'display',group:'써 보면서 확인',title:'화면에 줄·깜박임·얼룩이 없어요',why:'배경이 어두우면 밝은 화면에서 생기는 얼룩이 안 보일 수 있어요.',
  steps:['밝기를 조절하고 흰 화면과 어두운 화면을 각각 띄워 봐요.','화면 각도를 조금 바꿔 보며 선이나 깜박임이 생기는지 봐요. 억지로 젖히지 않아요.']},
 {id:'keys',group:'써 보면서 확인',title:'키보드와 터치패드가 작동해요',why:'Space·Enter·충전 주변 자주 쓰는 키를 확인하세요.',
  steps:['판매자가 빈 메모 앱을 열면 숫자·문자·스페이스·엔터를 눌러요.','터치패드로 이동, 클릭, 두 손가락 스크롤을 확인해요.']},
 {id:'ports',group:'써 보면서 확인',title:'필요한 단자와 Wi-Fi가 작동해요',why:'자주 쓰는 단자는 위치만 확인하지 말고 실제로 연결해 보세요.',
  steps:['동의받은 기기나 케이블로 사용할 USB·영상 단자를 시험해요.','판매자 동의하에 휴대폰 핫스팟에 연결해 Wi-Fi 연결이 유지되는지 봐요.']},
 {id:'audio',group:'써 보면서 확인',title:'스피커·카메라를 확인했어요',why:'화상회의에 쓸 예정이라면 현장에서 보면 좋아요.',
  steps:['잠깐 소리를 작게 재생해 찢어지는 소리가 나지 않는지 들어요.','판매자 허락을 받고 카메라 미리보기에서 화면이 보이는지 확인해요. 사진을 저장할 필요는 없어요.']},
 {id:'findlock',group:'인수 직전',title:'내 계정으로 로그인해 분실 방지 잠금이 내 계정에 연결됐어요',why:'이전 소유자의 계정 잠금이 남으면 초기화 후에도 내 계정으로 쓰기 어려워요. 내 계정에서 나의 찾기·내 기기 찾기가 켜져 있는지도 확인하세요.',
  win:['판매자 계정에서 로그아웃된 것을 확인한 뒤 내 Microsoft 계정으로 로그인해요.','설정 → 계정 → 내 기기 찾기(또는 장치 보안)에서 이 기기가 내 계정에만 연결됐는지 봐요.'],
  mac:['판매자의 Apple 계정 로그아웃·나의 찾기 제거를 확인한 뒤 내 Apple 계정으로 로그인해요.','시스템 설정 → Apple 계정 → 나의 찾기에서 이 Mac이 내 계정에만 연결됐는지 확인해요.']},
 {id:'extras',group:'인수 직전',title:'받을 구성품과 거래 조건을 확인했어요',why:'충전기 포함 여부, 공개된 하자, 합의한 금액을 결제 전에 한 번 더 확인해요.',
  steps:['판매글과 실제 충전기·박스·기타 구성품이 일치하는지 확인해요.','금액과 확인한 하자를 서로 확인하고, 못 본 부분은 기록에 미확인으로 남겨요.']}
];
const LABELS={u:'미확인',p:'정상',f:'이상'};
const CRITICAL=items.filter(i=>i.critical).length;
const TOOL_ITEMS={pixel:'display',keys:'keys',speaker:'audio'};

// 실측 이상은 수동 정상/미확인보다 우선. 정상 실측만으로 복합 항목 전체를 통과시키지 않음.
function effectiveValues(values,tools){
  const next=Object.fromEntries(items.map(i=>[i.id,Object.hasOwn(LABELS,values?.[i.id])?values[i.id]:'u']));
  for(const [tool,id] of Object.entries(TOOL_ITEMS))if(tools?.[tool]==='f')next[id]='f';
  return next;
}

function verdict(entries,data){
  const state=x=>data[x.id]||'u';
  const fail=entries.filter(x=>state(x)==='f');
  const pending=entries.filter(x=>state(x)==='u');
  const good=entries.length-fail.length-pending.length;
  if(fail.some(x=>x.critical))return {title:'결제 보류를 권해요',note:'필수 항목에서 이상이 있어요. 원인을 해소하고 현장에서 다시 확인하기 전에는 결제하지 않는 게 좋아요.',level:'hold',good,fail,pending,critFail:fail.filter(x=>x.critical).length};
  if(fail.length)return {title:'이상 항목을 다시 확인하세요',note:'이상이 기록된 항목을 판매자와 확인하세요. 확인된 하자와 미확인 항목을 따로 보세요.',level:'hold',good,fail,pending,critFail:0};
  if(pending.some(x=>x.critical))return {title:good+fail.length?'필수 항목을 먼저 확인하세요':'아직 확인하지 않았어요',note:'전원·계정 잠금·본체·사양·충전부터 확인하세요. 미확인은 정상이 아니에요.',level:'check',good,fail,pending};
  if(pending.length)return {title:'필수 확인 완료, 미확인 남음',note:'필수 항목에서 이상은 없지만 확인하지 않은 부분이 남았어요.',level:'check',good,fail,pending,critFail:0};
  return {title:'확인한 항목에서 이상 없음',note:'보이지 않는 하자나 수명까지 보증하는 결과는 아니에요.',level:'ok',good,fail,pending,critFail:0};
}

/* 판매자에게 보낼 확인 문구 */
function askMessage(entries,data,osName,model){
  const state=x=>data[x.id]||'u';
  const pending=entries.filter(x=>state(x)==='u');
  const fail=entries.filter(x=>state(x)==='f');
  const head=`안녕하세요, ${osName}${model?' '+model:''} 현장 점검 기록을 정리했어요.`;
  if(!pending.length&&!fail.length)return head+'\n확인한 '+entries.length+'개 항목에서 이상이 없었어요. 이 기록을 바탕으로 거래 조건을 최종 확인하겠습니다. 감사합니다.';
  const lines=[head,'아래 항목은 아직 확인하지 못했거나 다시 봐야 해서, 결제 전에 확인을 부탁드려요.',''];
  if(pending.length){lines.push('[아직 확인하지 못한 항목]');pending.forEach(x=>lines.push('- '+x.title));lines.push('');}
  if(fail.length){lines.push('[이상이 있었던 항목]');fail.forEach(x=>lines.push('- '+x.title));lines.push('');}
  lines.push('현장에서 다시 확인할 수 있게 시간을 조금 주시면 바로 진행하겠습니다. 감사합니다.');
  return lines.join('\n');
}

if(typeof module==='object')module.exports={items,verdict,askMessage,effectiveValues,LABELS,CRITICAL};

if(typeof document!=='undefined'){
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const STORE='used-laptop-field-check-v2', OLD='used-laptop-field-check-v1';
  const blankTools=()=>({pixel:'',keys:'',speaker:''});
  const blank=()=>({model:'',values:{},deal:{date:'',price:'',place:''},tools:blankTools(),battery:{design:'',full:'',unit:'Wh'}});
  let app={os:'windows',windows:blank(),mac:blank()};
  const norm=v=>Object.hasOwn(LABELS,v)?v:'u';

  /* 저장된 기록 복원 (v2 → v1 순서) */
  (function restore(){
    let x=null;
    try{x=JSON.parse(localStorage.getItem(STORE)||'null');}catch{}
    if(!x){try{const o=JSON.parse(localStorage.getItem(OLD)||'null');if(o?.windows&&o?.mac)x=o;}catch{}}
    if(!x||!x.windows||!x.mac)return;
    for(const k of ['windows','mac']){
      app[k].model=typeof x[k].model==='string'?x[k].model.slice(0,70):'';
      for(const i of items){const v=x[k].values?.[i.id];if(Object.hasOwn(LABELS,v))app[k].values[i.id]=v;}
      const d=x[k].deal||{};
      app[k].deal={date:typeof d.date==='string'?d.date.slice(0,10):'',price:typeof d.price==='string'?d.price.slice(0,12):'',place:typeof d.place==='string'?d.place.slice(0,40):''};
    }
    app.os=x.os==='mac'?'mac':'windows';
    for(const k of ['windows','mac']){
      const t=x[k].tools||{};
      app[k].tools={pixel:['p','f'].includes(t.pixel)?t.pixel:'',keys:['p','f'].includes(t.keys)?t.keys:'',speaker:['p','f'].includes(t.speaker)?t.speaker:''};
      const b=x[k].battery||{};
      app[k].battery={design:typeof b.design==='string'?b.design.slice(0,10):'',full:typeof b.full==='string'?b.full.slice(0,10):'',unit:b.unit==='mAh'?'mAh':'Wh'};
    }
  })();

  const status=s=>{$('#toast').textContent=s;};
  function save(){try{localStorage.setItem(STORE,JSON.stringify(app));}catch{status('이 브라우저에서는 나갔다가 돌아오면 기록이 남지 않아요.');}}
  const current=()=>app[app.os];
  const osName=()=>app.os==='mac'?'MacBook':'Windows';
  const val=i=>current().values[i.id]||'u';
  const resultValues=()=>effectiveValues(current().values,current().tools);
  const create=(tag,content,cls)=>{const e=document.createElement(tag);if(content)e.textContent=content;if(cls)e.className=cls;return e;};

  function renderResult(){
    const f=verdict(items,resultValues());
    $('.result').dataset.level=f.level;
    $('#result-heading').textContent=f.title;
    $('#result-note').textContent=f.note;
    $('#good').textContent=f.good;
    $('#bad').textContent=f.fail.length;
    $('#open').textContent=f.pending.length;
    if($('#crit'))$('#crit').textContent=f.critFail||0;
    $('#progress').max=items.length;
    $('#progress').value=items.length-f.pending.length;
    const checkedCritical=CRITICAL-f.pending.filter(x=>x.critical).length;
    $('#progress-text').textContent=`전체 ${items.length}개 중 ${items.length-f.pending.length}개 확인 · 필수 ${CRITICAL}개 중 ${checkedCritical}개 확인`;
  }

  function renderRows(focusId){
    const rows=$('#rows'), only=$('#remaining').checked, effective=resultValues();
    rows.replaceChildren();
    let group='';
    for(const i of items){
      const existing=val(i);
      if(only&&effective[i.id]!=='u')continue;
      if(group!==i.group){group=i.group;rows.append(create('h3',group,'stage'));}
      const art=create('article',null,'item');
      const head=create('h3',i.title);
      if(i.critical)head.append(create('span','필수','essential'));
      art.append(head,create('p',i.why));
      if(effective[i.id]==='f' && Object.entries(TOOL_ITEMS).some(([tool,id])=>id===i.id && current().tools[tool]==='f')){
        art.append(create('p','실측 테스트에 이상이 기록되어 최종 결과는 이상으로 집계돼요. 재검사 후 실측 결과를 변경하세요.','tips'));
      }
      const details=create('details'),sum=create('summary','확인 방법'),steps=create('ol',null,'steps');
      for(const s of (app.os==='mac'?i.mac:i.win)||i.steps)steps.append(create('li',s));
      details.append(sum,steps);
      art.append(details);
      const opts=create('div',null,'opts');
      opts.setAttribute('role','group');opts.setAttribute('aria-label',i.title);
      for(const [v,title] of Object.entries({p:'정상',f:'이상',u:'미확인'})){
        const b=create('button',title);b.type='button';b.dataset.val=v;b.dataset.item=i.id;
        b.setAttribute('aria-pressed',String(existing===v));
        b.onclick=()=>{
          current().values[i.id]=v;save();renderResult();
          if($('#remaining').checked&&resultValues()[i.id]!=='u'){renderRows(i.id);}
          else{for(const x of opts.querySelectorAll('button'))x.setAttribute('aria-pressed',String(x===b));}
        };
        opts.append(b);
      }
      art.append(opts);
      rows.append(art);
    }
    if(focusId){
      const target=rows.querySelector(`button[data-item="${focusId}"]`)||rows.querySelector('button')||$('#remaining');
      target.focus();
    }
    $('#clear-state').hidden=!!rows.childElementCount;
  }

  function renderAll(){
    $('[data-os="windows"]').setAttribute('aria-pressed',String(app.os==='windows'));
    $('[data-os="mac"]').setAttribute('aria-pressed',String(app.os==='mac'));
    $('#model').value=current().model;
    $('#deal-date').value=current().deal.date;
    $('#deal-price').value=current().deal.price;
    $('#deal-place').value=current().deal.place;
    renderRows();renderResult();
    if(typeof renderTools==='function')renderTools();
  }

  function summary(){
    const f=verdict(items,resultValues()), d=current().deal;
    const date=d.date||new Date().toLocaleDateString('ko-KR');
    const lines=['중고 노트북 현장 점검 기록',`기종: ${osName()}${current().model?' · '+current().model:''}`,`점검일: ${date}`];
    if(d.price||d.place)lines.push(`거래 정보: ${[d.price?'판매가 '+d.price+'원':'',d.place].filter(Boolean).join(' · ')}`);
    lines.push(`판정: ${f.title}`,`정상 ${f.good} · 이상 ${f.fail.length} · 미확인 ${f.pending.length} · 필수 이상 ${f.critFail||0}`,'');
    for(const i of items)lines.push(`[${LABELS[resultValues()[i.id]]}] ${i.title}${i.critical?' (필수)':''}`);
    const t=current().tools||{}, b=current().battery||{};
    const tLbl={p:'정상',f:'이상','':'미확인'};
    lines.push('',`실측 테스트: 불량화소 ${tLbl[t.pixel||'']} · 키보드 ${tLbl[t.keys||'']} · 스피커 ${tLbl[t.speaker||'']}`);
    const bh=batteryHealth(b);
    if(bh)lines.push(`배터리 건강도: ${bh.pct}% (설계 ${b.design}${b.unit} · 완충 ${b.full}${b.unit}) — ${bh.grade}`);
    lines.push('','직접 확인한 항목만 기록한 것이며 기기 상태를 보증하지 않습니다.');
    return lines.join('\n');
  }

  async function copyText(text,msg){
    try{await navigator.clipboard.writeText(text);status(msg);return;}
    catch{
      const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';
      document.body.append(ta);ta.select();
      let ok=false;try{ok=document.execCommand('copy');}catch{}
      ta.remove();status(ok?msg:'복사가 막혀 있어요. 기록 저장을 사용하세요.');
    }
  }

  $$('[data-os]').forEach(b=>b.onclick=()=>{
    app.os=b.dataset.os;$('#remaining').checked=false;status('');save();renderAll();
  });
  $('#remaining').onchange=()=>renderRows();
  $('#model').oninput=()=>{current().model=$('#model').value;save();};
  $('#deal-date').onchange=()=>{current().deal.date=$('#deal-date').value;save();};
  $('#deal-price').oninput=()=>{current().deal.price=$('#deal-price').value.replace(/[^\d]/g,'').slice(0,12);if($('#deal-price').value!==current().deal.price)$('#deal-price').value=current().deal.price;save();};
  $('#deal-place').oninput=()=>{current().deal.place=$('#deal-place').value;save();};
  $('#copy').onclick=()=>copyText(summary(),'점검 기록을 복사했어요.');
  $('#ask').onclick=()=>copyText(askMessage(items,resultValues(),osName(),current().model),'판매자에게 보낼 문구를 복사했어요. 문자·카톡에 붙여넣으세요.');
  $('#download').onclick=()=>{
    const url=URL.createObjectURL(new Blob(['\ufeff',summary()],{type:'text/plain;charset=utf-8'}));
    const a=create('a');a.href=url;a.download='중고노트북-현장점검.txt';
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    status('점검 기록을 내려받았어요.');
  };
  $('#print').onclick=()=>window.print();
  $('#reset').onclick=()=>{
    if(!confirm(osName()+'의 점검 기록을 모두 지울까요?'))return;
    app[app.os]=blank();$('#remaining').checked=false;save();renderAll();status('현재 기종의 기록을 지웠어요.');
  };

  /* ================= 실측 테스트 · 배터리 건강도 ================= */
  function batteryHealth(b){
    const d=parseFloat(String(b?.design||'').replace(/,/g,'')), f=parseFloat(String(b?.full||'').replace(/,/g,''));
    if(!(d>0)||!(f>0)||f>d*1.5)return null;
    const pct=Math.round(f/d*1000)/10;
    const grade=pct>=90?'좋음':pct>=80?'보통':pct>=70?'주의(교체 고려)':'교체 권장';
    const cls=pct>=90?'g-good':pct>=80?'g-mid':'g-low';
    return {pct,grade,cls};
  }
  function renderTools(){
    const c=current(), t=c.tools||{}, L={p:'정상',f:'이상','':'아직 기록 전'};
    for(const k of ['pixel','keys','speaker']){
      const el=$('#'+({pixel:'pixelState',keys:'kbState',speaker:'spkState'})[k]);
      if(el)el.textContent='결과: '+L[t[k]||''];
      $$(`[data-tool="${k}"]`).forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.status||'')===(t[k]||''))));
    }
    const b=c.battery||{design:'',full:'',unit:'Wh'};
    if($('#batDesign')&&document.activeElement!==$('#batDesign'))$('#batDesign').value=b.design||'';
    if($('#batFull')&&document.activeElement!==$('#batFull'))$('#batFull').value=b.full||'';
    if($('#batUnit'))$('#batUnit').value=b.unit||'Wh';
    const out=$('#batOut');
    if(out){
      const h=batteryHealth(b);
      out.innerHTML=h?`<b class="pct ${h.cls}">${h.pct}%</b> — <b>${h.grade}</b><br><span>완전 충전 용량 ÷ 설계 용량 = ${b.full} ÷ ${b.design} (${b.unit})</span><br><span>참고: 80% 이상이면 쓸 만하고, 70%대는 교체를 고려해요. 사이클 수·실사용 시간도 함께 보세요.</span>`:'';
    }
    renderKbStats();
  }
  /* 불량화소 전체 화면 */
  const PIXEL=[['#ffffff','흰색'],['#000000','검정'],['#ff0000','빨강'],['#00b140','초록'],['#0047ff','파랑']];
  let pxIx=0, pxPrevFocus=null;
  function showPixel(ix){
    pxIx=(ix+PIXEL.length)%PIXEL.length;
    const ov=$('#pixelOverlay'); ov.style.background=PIXEL[pxIx][0];
    ov.style.color=PIXEL[pxIx][0]==='#ffffff'?'#111':'#fff';
    $('#pixelName').textContent=PIXEL[pxIx][1]+' ('+(pxIx+1)+'/'+PIXEL.length+')';
    $('#pixelHint').textContent='화면을 누르거나 Space·Enter로 색을 바꿔요 · Esc로 끝내기';
  }
  function startPixel(){
    pxPrevFocus=document.activeElement; pxIx=0;
    const ov=$('#pixelOverlay'); ov.hidden=false; showPixel(0); ov.focus();
    $('#pixelClose').focus();
  }
  function stopPixel(){
    const ov=$('#pixelOverlay'); ov.hidden=true;
    if(pxPrevFocus&&pxPrevFocus.focus)pxPrevFocus.focus();
  }
  /* 키보드 테스트 */
  const KB_ROWS=[
    [['Esc','Escape',1],['1','Digit1'],['2','Digit2'],['3','Digit3'],['4','Digit4'],['5','Digit5'],['6','Digit6'],['7','Digit7'],['8','Digit8'],['9','Digit9'],['0','Digit0'],['-','Minus'],['=','Equal'],['⌫','Backspace',1]],
    [['Tab','Tab',1],['Q','KeyQ'],['W','KeyW'],['E','KeyE'],['R','KeyR'],['T','KeyT'],['Y','KeyY'],['U','KeyU'],['I','KeyI'],['O','KeyO'],['P','KeyP'],['[','BracketLeft'],[']','BracketRight']],
    [['Caps','CapsLock'],['A','KeyA'],['S','KeyS'],['D','KeyD'],['F','KeyF'],['G','KeyG'],['H','KeyH'],['J','KeyJ'],['K','KeyK'],['L','KeyL'],[';','Semicolon'],["'",'Quote'],['Enter','Enter',1]],
    [['⇧','ShiftLeft',1],['Z','KeyZ'],['X','KeyX'],['C','KeyC'],['V','KeyV'],['B','KeyB'],['N','KeyN'],['M','KeyM'],[',','Comma'],['.','Period'],['/','Slash'],['⇧','ShiftRight',1]],
    [['Ctrl','ControlLeft'],['Alt','AltLeft'],['Space','Space',2],['Alt','AltRight'],['Ctrl','ControlRight']]
  ];
  const kbTested=new Set();
  function buildKb(){
    const host=$('#kbBoard'); if(!host)return;
    host.innerHTML=KB_ROWS.map(r=>'<div class="kb-row">'+r.map(k=>`<span class="kb-key${k[2]===2?' wide':''}" data-code="${k[1]}">${k[0]}</span>`).join('')+'</div>').join('');
  }
  function renderKbStats(){
    const all=$$('#kbBoard .kb-key').length;
    if($('#kbStats'))$('#kbStats').textContent=`확인한 키 ${kbTested.size} / ${all}`+(all&&kbTested.size>=all?' — 모든 키를 확인했어요!':'');
  }
  function markKey(code){
    const el=$(`#kbBoard .kb-key[data-code="${code}"]`);
    if(el&&!kbTested.has(code)){kbTested.add(code);el.classList.add('on');renderKbStats();}
  }
  /* 스피커 테스트 */
  let audioCtx=null, osc=null, gain=null, panner=null;
  function audio(){
    if(audioCtx)return audioCtx;
    const AC=window.AudioContext||window.webkitAudioContext; if(!AC)return null;
    audioCtx=new AC(); return audioCtx;
  }
  function spkStop(){
    if(osc){try{osc.stop();}catch{} try{osc.disconnect();}catch{} osc=null;}
    if($('#spkState')&&!$('#spkState').dataset.keep)$('#spkState').textContent='';
  }
  function spkPlay(pan){
    const ac=audio(); if(!ac){if($('#spkState'))$('#spkState').textContent='이 브라우저는 소리 합성을 지원하지 않아요.';return;}
    if(ac.state==='suspended')ac.resume();
    spkStop();
    osc=ac.createOscillator(); gain=ac.createGain(); gain.gain.value=0.12;
    osc.type='sine'; osc.frequency.value=parseFloat($('#spkTone').value)||440;
    if(ac.createStereoPanner){panner=ac.createStereoPanner(); panner.pan.value=pan; osc.connect(gain); gain.connect(panner); panner.connect(ac.destination);}
    else{osc.connect(gain); gain.connect(ac.destination);}
    osc.start();
    const label=pan<0?'왼쪽 스피커':pan>0?'오른쪽 스피커':'양쪽 스피커';
    if($('#spkState'))$('#spkState').textContent=label+'에서 '+(osc.frequency.value)+'Hz 소리를 내는 중이에요. 안 들리면 「소리 끄기」를 누르세요.';
  }
  function bindTools(){
    buildKb(); renderTools();
    $('#pixelStart').onclick=startPixel;
    const ov=$('#pixelOverlay');
    ov.onclick=(e)=>{ if(e.target.id!=='pixelClose') showPixel(pxIx+1); };
    ov.onkeydown=(e)=>{
      if(e.key==='Escape'){e.preventDefault();stopPixel();}
      else if(e.key===' '||e.key==='Enter'){e.preventDefault();showPixel(pxIx+1);}
    };
    $('#pixelClose').onclick=(e)=>{e.stopPropagation();stopPixel();};
    document.addEventListener('keydown',(e)=>{ if(!ov.hidden&&e.key==='Escape'){stopPixel();} });

    let kbActive=false;
    $('#kbCapture').addEventListener('focus',()=>{kbActive=true;});
    $('#kbCapture').addEventListener('blur',()=>{kbActive=false;});
    document.addEventListener('keydown',(e)=>{
      if(!kbActive)return;
      if(e.key==='Tab'||e.metaKey||e.ctrlKey||e.altKey&&!e.code.startsWith('Alt'))return;
      if(e.code){markKey(e.code); if(e.code!=='Tab')e.preventDefault();}
    });
    $('#kbReset').onclick=()=>{kbTested.clear();$$('#kbBoard .kb-key').forEach(k=>k.classList.remove('on'));renderKbStats();};

    $('#spkLeft').onclick=()=>spkPlay(-1);
    $('#spkRight').onclick=()=>spkPlay(1);
    $('#spkBoth').onclick=()=>spkPlay(0);
    $('#spkStop').onclick=()=>{spkStop(); if($('#spkState'))$('#spkState').textContent='소리를 껐어요.';};
    $('#spkTone').oninput=()=>{
      $('#spkFreq').textContent=$('#spkTone').value+'Hz';
      if(osc)osc.frequency.value=parseFloat($('#spkTone').value)||440;
    };
    $$('[data-tool]').forEach(b=>b.onclick=()=>{
      const k=b.dataset.tool, v=b.dataset.status;
      current().tools[k]=(current().tools[k]===v)?'':v; save(); renderTools(); renderRows(); renderResult();
      status('실측 테스트 결과를 저장했어요.');
    });
    const updBat=()=>{
      const b=current().battery;
      b.design=$('#batDesign').value.replace(/[^\d.]/g,'').slice(0,10);
      b.full=$('#batFull').value.replace(/[^\d.]/g,'').slice(0,10);
      b.unit=$('#batUnit').value;
      save(); renderTools();
    };
    $('#batDesign').oninput=updBat; $('#batFull').oninput=updBat; $('#batUnit').onchange=updBat;
  }

  renderAll();
  bindTools();
}
