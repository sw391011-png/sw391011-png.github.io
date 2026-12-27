(function(){
  "use strict";
  const KEY="wedding_return_config", GIFT_PRESETS={small:3000,medium:5000,large:8000,premium:10000}, CASH_RATIO_PRESETS={"50":.5,"70":.7,"100":1};
  const ui=()=>window.WeddingUI, $=id=>document.getElementById(id);
  const defaults=()=>({version:1,method:"gift",giftUnitPrice:5000,giftPresetId:"medium",cashRatio:.5,cashPresetId:"50",giftCountOverride:null,cashCountOverride:null,includeCompanions:true,note:"",updatedAt:Date.now()});
  function number(x,max,fallback=0,integer=true){if(x===null||x===""||typeof x==="boolean")return fallback;const n=Number(x);return Number.isFinite(n)&&n>=0&&n<=max?(integer?Math.round(n):n):fallback;}
  const optional=x=>x===null||x===""||x===undefined?null:number(x,10000,null);
  function normalize(raw){
    const d=defaults();if(!raw||raw.version!==1)return d;
    const giftUnitPrice=number(raw.giftUnitPrice,10000000,d.giftUnitPrice), cashRatio=number(raw.cashRatio,1,d.cashRatio,false);
    return {...d,method:["gift","cash","mixed"].includes(raw.method)?raw.method:d.method,giftUnitPrice,cashRatio,giftPresetId:Object.keys(GIFT_PRESETS).find(k=>GIFT_PRESETS[k]===giftUnitPrice)||"custom",cashPresetId:Object.keys(CASH_RATIO_PRESETS).find(k=>CASH_RATIO_PRESETS[k]===cashRatio)||"custom",giftCountOverride:optional(raw.giftCountOverride),cashCountOverride:optional(raw.cashCountOverride),includeCompanions:raw.includeCompanions!==false,note:typeof raw.note==="string"?raw.note.slice(0,500):"",updatedAt:number(raw.updatedAt,8640000000000000,Date.now())};
  }
  function load(){return normalize(ui().read(KEY,null));}
  function save(c){return ui().write(KEY,{...normalize(c),updatedAt:Date.now()});}
  function items(key){const raw=ui().read(key,{items:[]});return Array.isArray(raw?.items)?raw.items:[];}
  function getReceivedEntries(){return items("wedding_ledger_received").filter(x=>x&&Number.isFinite(Number(x.amount))&&Number(x.amount)>=0);}
  function getReceivedTotal(){return typeof window.WeddingLedger?.getReceivedTotal==="function"?window.WeddingLedger.getReceivedTotal():getReceivedEntries().reduce((sum,x)=>sum+number(x.amount,1e10),0);}
  function getReceivedCount(){return typeof window.WeddingLedger?.getReceivedCount==="function"?window.WeddingLedger.getReceivedCount():getReceivedEntries().length;}
  function getAttendingCount(includeCompanions=true){return items("wedding_guests").filter(x=>x&&x.rsvp==="attending").reduce((n,x)=>n+1+(includeCompanions?number(x.companions,10000):0),0);}
  function calculate(config,inputs){
    const c=normalize({...config,version:1});
    const receivedTotal=number(inputs?.receivedTotal??getReceivedTotal(),1e15),receivedCount=number(inputs?.receivedCount??getReceivedCount(),1000000),totalGuests=number(inputs?.totalGuests??getAttendingCount(c.includeCompanions),1000000);
    const giftCount=c.giftCountOverride??totalGuests,cashCount=c.cashCountOverride??totalGuests,avgReceived=receivedCount?receivedTotal/receivedCount:0,
      cashPerPerson=Math.round(avgReceived*c.cashRatio),giftBudget=c.method==="cash"?0:giftCount*c.giftUnitPrice,cashBudget=c.method==="gift"?0:cashCount*cashPerPerson,totalBudget=giftBudget+cashBudget,
      budgetRatio=receivedTotal?totalBudget*100/receivedTotal:null,remaining=receivedTotal-totalBudget;
    const [tone,label]=budgetRatio===null?["none","❓ 받은 축의금 없음"]:budgetRatio<=40?["good","✨ 여유 있음"]:budgetRatio<=70?["ok","👍 적정"]:budgetRatio<=100?["warn","⚠️ 부담 있음"]:["danger","🚨 초과"];
    return {giftCount,cashCount,avgReceived,cashPerPerson,giftBudget,cashBudget,totalBudget,budgetRatio,remaining,receivedTotal,receivedCount,totalGuests,tone,label};
  }
  let section,current;
  const m=n=>ui().money(Math.round(n));
  function rowsFor(r){return [["총 답례 예산",m(r.totalBudget)],["답례품",current.method==="cash"?"미사용":r.giftCount+"명 × "+m(current.giftUnitPrice)+" = "+m(r.giftBudget)],["답례금",current.method==="gift"?"미사용":r.cashCount+"명 × "+m(r.cashPerPerson)+" = "+m(r.cashBudget)],["받은 경조사비 합계",m(r.receivedTotal)],["답례 비율",r.budgetRatio===null?"—":r.budgetRatio.toFixed(1)+"%"],["남는 금액",m(r.remaining)]];}
  function updateResults(){
    if(!section)return;const r=calculate(current), rows=rowsFor(r);
    $("wrInputs").textContent="장부 전체 "+r.receivedCount+"건 · 받은 경조사비 "+m(r.receivedTotal)+" · 참석 확정 "+r.totalGuests+"명";
    $("wrAverage").textContent=r.receivedCount?"받은 금액 건당 평균 "+m(r.avgReceived)+" × "+Math.round(current.cashRatio*100)+"% = "+m(r.cashPerPerson):"받은 기록이 없으므로 자동 산정 답례금이 0원입니다.";
    $("wrGiftAuto").textContent="자동: "+r.totalGuests+"명";$("wrCashAuto").textContent="자동: "+r.totalGuests+"명";
    $("wrResults").innerHTML=rows.map(([l,v],i)=>'<div class="wr-result-row'+(i===0?" wr-total":"")+'"><dt>'+l+'</dt><dd>'+ui().esc(v)+'</dd></div>').join("");
    $("wrBadge").className="wr-badge wr-"+r.tone;$("wrBadge").textContent=r.label;
    $("wrGiftFields").hidden=current.method==="cash";$("wrCashFields").hidden=current.method==="gift";
    $("wrGiftCount").disabled=current.giftCountOverride===null;$("wrCashCount").disabled=current.cashCountOverride===null;
  }
  function render(){
    section.innerHTML='<div class="wr-heading"><h2>🎁 답례품·답례금 예산 계산기</h2><p>낸/받은 장부와 참석 인원을 연결해 예산을 계산해요. 아래 판단은 단순 예산 비율이며 의무적인 답례 비율이나 사회적 기준이 아닙니다.</p></div><div class="wr-grid"><div class="wr-card"><h3>답례 방식</h3><div class="wr-chips" role="group" aria-label="답례 방식">'+[["gift","답례품"],["cash","답례금"],["mixed","혼합"]].map(([key,label])=>'<button type="button" data-method="'+key+'" aria-pressed="'+(current.method===key)+'">'+label+'</button>').join("")+'</div><fieldset id="wrGiftFields"><legend>답례품</legend><label>1개당 가격 (원)<input type="number" id="wrGiftPrice" data-key="giftUnitPrice" min="0" max="10000000" step="1" value="'+current.giftUnitPrice+'"></label><div class="wr-chips" role="group" aria-label="답례품 단가 예시">'+Object.entries(GIFT_PRESETS).map(([id,v])=>'<button type="button" data-gift="'+id+'" aria-pressed="'+(current.giftPresetId===id)+'">'+m(v)+'</button>').join("")+'</div><label class="wr-checkbox"><input type="checkbox" id="wrGiftOverride" '+(current.giftCountOverride!==null?"checked":"")+'> 인원 직접 입력</label><p id="wrGiftAuto"></p><label>답례품 대상 (명)<input type="number" id="wrGiftCount" data-key="giftCountOverride" min="0" max="10000" step="1" value="'+(current.giftCountOverride??getAttendingCount(current.includeCompanions))+'"></label></fieldset><fieldset id="wrCashFields"><legend>답례금</legend><div class="wr-chips" role="group" aria-label="답례금 비율">'+Object.entries(CASH_RATIO_PRESETS).map(([id,v])=>'<button type="button" data-ratio="'+id+'" aria-pressed="'+(current.cashPresetId===id)+'">'+Math.round(v*100)+'%</button>').join("")+'</div><p id="wrAverage"></p><label class="wr-checkbox"><input type="checkbox" id="wrCashOverride" '+(current.cashCountOverride!==null?"checked":"")+'> 인원 직접 입력</label><p id="wrCashAuto"></p><label>답례금 대상 (명)<input type="number" id="wrCashCount" data-key="cashCountOverride" min="0" max="10000" step="1" value="'+(current.cashCountOverride??getAttendingCount(current.includeCompanions))+'"></label></fieldset><label class="wr-checkbox"><input type="checkbox" id="wrCompanions" '+(current.includeCompanions?"checked":"")+'> 참석자 동반 인원 포함</label><p id="wrInputs" class="wr-note"></p><small>받은 장부에는 결혼 외 다른 행사도 포함되어 있습니다. 특정 예식만의 예산을 산정할 때는 장부 범위를 확인하고 대상 인원을 직접 조정하세요.</small><label>개인 메모 (선택)<textarea id="wrNote" maxlength="500">'+ui().esc(current.note)+'</textarea></label></div><aside class="wr-card wr-sticky"><h3>예상 답례 예산</h3><div id="wrBadge" role="status"></div><dl id="wrResults" aria-live="polite"></dl><div class="wr-chips"><button type="button" class="btn btn-primary" id="wrCopy">📋 계산 요약 복사</button><button type="button" class="btn btn-soft" id="wrPNG">📷 PNG 카드 저장</button></div><small>메모와 개인 식별 정보는 요약·카드에 포함하지 않아요. 이 도구는 참고용이며 실제 축의금·경조사비는 관계와 상황에 따라 달라질 수 있습니다.</small></aside></div>';
    updateResults();
  }
  function persist(){if(save(current)){updateResults();return true;}ui().toast("저장하지 못했어요. 저장 공간을 확인해 주세요.");current=load();render();return false;}
  async function copy(text){
    try{await navigator.clipboard.writeText(text);return true;}catch(_){
      const a=document.createElement("textarea");a.value=text;Object.assign(a.style,{position:"fixed",opacity:"0",left:"0"});document.body.appendChild(a);a.select();let ok=false;try{ok=document.execCommand("copy");}catch(_){}a.remove();return ok;
    }
  }
  function init(){
    section=$("return-section");if(!section||section.dataset.wrBound)return;section.dataset.wrBound="1";current=load();render();
    section.addEventListener("click",async e=>{
      const b=e.target.closest("button");if(!b)return;
      if(b.dataset.method){current.method=b.dataset.method;if(persist())render();}
      else if(b.dataset.gift){current.giftPresetId=b.dataset.gift;current.giftUnitPrice=GIFT_PRESETS[b.dataset.gift];if(persist())render();}
      else if(b.dataset.ratio){current.cashPresetId=b.dataset.ratio;current.cashRatio=CASH_RATIO_PRESETS[b.dataset.ratio];if(persist())render();}
      else if(b.id==="wrPNG")ui().png("답례 예산 계산 결과",rowsFor(calculate(current)),"장부 전체 기반 추정. 실제 경조사비는 상황에 따라 달라집니다.");
      else if(b.id==="wrCopy"){
        const text="답례 예산 계산 결과\n"+rowsFor(calculate(current)).map(a=>a.join(": ")).join("\n")+"\n장부 전체 기반 예상치입니다.";
        ui().toast(await copy(text)?"계산 요약을 복사했어요.":"복사하지 못했어요.");
      }
    });
    section.addEventListener("input",e=>{const el=e.target;if(el.dataset.key&&el.validity.valid&&el.value!==""){current[el.dataset.key]=Number(el.value);if(el.dataset.key==="giftUnitPrice"){current.giftPresetId="custom";section.querySelectorAll("[data-gift]").forEach(b=>b.setAttribute("aria-pressed",String(GIFT_PRESETS[b.dataset.gift]===current.giftUnitPrice)));}persist();}else if(el.id==="wrNote"){current.note=el.value;persist();}});
    section.addEventListener("change",e=>{
      const el=e.target;if(el.id==="wrCompanions"){current.includeCompanions=el.checked;if(persist())render();}
      else if(el.id==="wrGiftOverride"||el.id==="wrCashOverride"){const key=el.id==="wrGiftOverride"?"giftCountOverride":"cashCountOverride";current[key]=el.checked?getAttendingCount(current.includeCompanions):null;if(persist())render();}
      else if(el.dataset.key&&(!el.validity.valid||el.value==="")){ui().toast("입력 범위를 확인해 주세요.");render();}
    });
    ["ledger:changed","guests:changed"].forEach(name=>document.addEventListener(name,()=>{if(section){if(current.giftCountOverride===null)$("wrGiftCount").value=getAttendingCount(current.includeCompanions);if(current.cashCountOverride===null)$("wrCashCount").value=getAttendingCount(current.includeCompanions);updateResults();}}));
  }
  window.WeddingReturn={init,load,save,calculate,getReceivedTotal,getReceivedCount,getAttendingCount,defaults,KEY,GIFT_PRESETS,CASH_RATIO_PRESETS};
})();
