(function () {
  "use strict";
  const KEY = "wedding_budget";
  const regionData = window.WeddingDataDist?.REGION_PRESETS;
  const REGIONS = regionData ? Object.fromEntries(Object.entries(regionData).map(([k,v])=>[k,[v.label,v.mealCostPerPerson]])) : {seoul: ["서울",80000], gyeongin:["경인",62000],metro:["광역시",54000],local:["그 외 지방",50000]};
  const PRESETS = [["스드메",3500000],["예물",2000000],["답례품",600000],["홀 임대료",1500000],["신혼여행",3000000],["청첩장·인쇄",300000],["사회자·축가",500000]];
  const ui = () => window.WeddingUI;
  const $ = id => document.getElementById(id);
  const num = (x, max, fallback=0, integer=true) => {
    if(x===null || x==="" || typeof x==="boolean") return fallback;
    const n = Number(x);
    return Number.isFinite(n) && n>=0 && n<=max ? (integer ? Math.round(n) : Math.round(n*100)/100) : fallback;
  };
  const defaults = () => ({version:1,guests:200,mealCostPerPerson:80000,region:"seoul",avgGiftPerGuest:100000,otherCosts:PRESETS.slice(0,4).map(([label,amount],i)=>({id:"c"+(i+1),label,amount})),updatedAt:Date.now()});
  function normalize(raw){
    const d=defaults(); if(!raw || raw.version!==1)return d;
    return {...d,guests:num(raw.guests,10000,d.guests),mealCostPerPerson:num(raw.mealCostPerPerson,10000000,d.mealCostPerPerson),region:Object.hasOwn(REGIONS,raw.region)?raw.region:"custom",avgGiftPerGuest:num(raw.avgGiftPerGuest,10000000,d.avgGiftPerGuest,false),otherCosts:Array.isArray(raw.otherCosts)?raw.otherCosts.filter(x=>x&&typeof x.label==="string").slice(0,200).map((x,i)=>({id:String(x.id||"cost"+i).slice(0,100),label:x.label.slice(0,80),amount:num(x.amount,10000000000)})):d.otherCosts,updatedAt:num(raw.updatedAt,8640000000000000,Date.now())};
  }
  function load(){return normalize(ui().read(KEY,null));}
  function save(config){return ui().write(KEY,{...normalize(config),updatedAt:Date.now()});}
  function calculate(config){
    const c=normalize({...config,version:1}), mealTotal=c.guests*c.mealCostPerPerson,
      otherTotal=c.otherCosts.reduce((sum,x)=>sum+x.amount,0),totalExpense=mealTotal+otherTotal,
      giftTotal=Math.round(c.guests*c.avgGiftPerGuest),netBurden=totalExpense-giftTotal,
      netPerGuest=c.avgGiftPerGuest-c.mealCostPerPerson;
    return {mealTotal,otherTotal,totalExpense,giftTotal,netBurden,netPerGuest,breakEvenGuests:netPerGuest<=0?null:Math.ceil(otherTotal/netPerGuest),perGuestBurden:c.guests?netBurden/c.guests:null,isProfitable:netBurden<0};
  }
  let current, section;
  const m=n=>ui().money(Math.round(n));
  function row(label,value,cl=""){return '<div class="wb-result-row '+cl+'"><dt>'+label+'</dt><dd>'+value+'</dd></div>';}
  function updateResults(){
    const r=calculate(current);
    const note=r.breakEvenGuests===null?"1인당 평균 축의금이 식대 이하라 하객이 늘어도 고정 비용을 회수할 수 없어요. 식대·비용을 낮추는 시나리오를 비교해 보세요.":current.guests>=r.breakEvenGuests?"현재 가정에서는 손익분기 인원을 충족해요. 실제 수입은 달라질 수 있어요.":"손익분기까지 "+(r.breakEvenGuests-current.guests).toLocaleString("ko-KR")+"명이 부족해요.";
    $("wbResults").innerHTML=row("식대 합계",m(r.mealTotal))+row("기타 비용",m(r.otherTotal))+row("총 지출",m(r.totalExpense))+row("예상 수입",m(r.giftTotal))+row("순 부담액",m(r.netBurden),r.netBurden>0?"wb-bad":"wb-ok")+row("1인당 부담",r.perGuestBurden===null?"—":m(r.perGuestBurden))+row("손익분기 하객",r.breakEvenGuests===null?"구조적 적자":r.breakEvenGuests.toLocaleString("ko-KR")+"명");
    $("wbNote").textContent=note;
  }
  function updateSaved(){
    if(!save(current)){ui().toast("저장 공간이 부족해 저장하지 못했어요.");current=load();render();return false;}
    updateResults();return true;
  }
  function renderCosts(){
    $("wbCosts").innerHTML=current.otherCosts.map((x,i)=>'<div class="wb-cost"><label><span>비용 항목 '+(i+1)+'</span><input data-cost="'+i+'" data-field="label" value="'+ui().esc(x.label)+'" maxlength="80" required></label><label><span>원</span><input data-cost="'+i+'" data-field="amount" type="number" min="0" max="10000000000" step="1" value="'+x.amount+'"></label><button type="button" data-remove="'+i+'" aria-label="비용 항목 '+(i+1)+' 삭제">삭제</button></div>').join("")||"<p>기타 비용을 추가해 보세요.</p>";
  }
  function render(){
    const esc=ui().esc;
    section.innerHTML='<div class="wb-heading"><h2>💍 예식 수지 계산기</h2><p>입력한 하객이 모두 같은 식대를 부담한다고 가정한 예상치예요. 예식장 견적과 실제 축의금은 다를 수 있습니다.</p></div><div class="wb-grid"><div class="wb-card"><h3>예식 조건</h3><fieldset class="wb-fields"><legend class="sr-only">예식 조건</legend><label>하객 수 (명)<input id="wbGuests" type="number" data-key="guests" min="0" max="10000" step="1" value="'+current.guests+'"></label><label>1인당 식대 (원)<input id="wbMeal" type="number" data-key="mealCostPerPerson" min="0" max="10000000" step="1" value="'+current.mealCostPerPerson+'"></label></fieldset><div class="wb-chips" role="group" aria-label="지역 식대 예시">'+Object.entries(REGIONS).map(([k,[l,v]])=>'<button type="button" data-region="'+k+'" aria-pressed="'+(current.region===k)+'">'+l+' '+m(v)+'</button>').join("")+'</div><label>1인당 평균 축의금 (원)<input id="wbGift" data-key="avgGiftPerGuest" type="number" min="0" max="10000000" step="0.01" value="'+current.avgGiftPerGuest+'"></label><div class="wb-chips" role="group" aria-label="평균 축의금 예시">'+[50000,100000,150000,200000].map(v=>'<button type="button" data-gift="'+v+'">'+m(v)+'</button>').join("")+'</div><h3>기타 비용 <small>아래 금액은 수정 가능한 예시입니다</small></h3><div id="wbCosts"></div><div class="wb-actions"><button class="btn btn-soft" type="button" id="wbAdd">+ 직접 추가</button><button class="btn btn-soft" type="button" id="wbPreset">+ 비용 프리셋</button></div><p>식대는 위에 입력했으니 기타 비용에 중복 포함하지 마세요.</p></div><aside class="wb-card wb-sticky"><h3>예상 수입과 지출</h3><dl id="wbResults" aria-live="polite"></dl><p id="wbNote" class="wb-note"></p><div class="wb-actions"><button type="button" class="btn btn-primary" id="wbPNG">📷 PNG 저장</button><button type="button" class="btn btn-ghost" id="wbReset">초기화</button></div><small>개인정보는 기입하지 마세요. 이 도구는 참고용이며 실제 경조사비는 상황에 따라 달라질 수 있습니다.</small></aside></div><dialog class="wb-dialog" id="wbDialog" aria-labelledby="wbDialogTitle"><form id="wbPresetForm"><h3 id="wbDialogTitle">기타 비용 프리셋</h3>'+PRESETS.map(([l,v],i)=>'<label><input type="checkbox" name="preset" value="'+i+'"> '+esc(l)+' · '+m(v)+'</label>').join("")+'<div class="wb-actions"><button type="button" id="wbClose">취소</button><button class="btn btn-primary" type="submit">선택 항목 추가</button></div></form></dialog>';
    renderCosts();updateResults();
  }
  function bind(){
    section.addEventListener("input",e=>{
      const el=e.target;
      if(el.dataset.key && el.value!=="" && el.validity.valid){
        current[el.dataset.key]=Number(el.value);
        if(el.dataset.key==="mealCostPerPerson"){current.region="custom";section.querySelectorAll("[data-region]").forEach(x=>x.setAttribute("aria-pressed","false"));}
        updateSaved();
      }else if(el.dataset.cost!==undefined){
        const item=current.otherCosts[Number(el.dataset.cost)];if(!item||!el.validity.valid||el.value==="")return;
        item[el.dataset.field]=el.dataset.field==="amount"?Number(el.value):el.value;updateSaved();
      }
    });
    section.addEventListener("change",e=>{if((e.target.dataset.key||e.target.dataset.cost!==undefined)&&(!e.target.validity.valid||e.target.value==="")){ui().toast("입력 범위를 확인해 주세요.");render();}});
    section.addEventListener("click",e=>{
      const b=e.target.closest("button");if(!b)return;
      if(b.dataset.region){current.region=b.dataset.region;current.mealCostPerPerson=REGIONS[b.dataset.region][1];if(updateSaved())render();}
      else if(b.dataset.gift){current.avgGiftPerGuest=Number(b.dataset.gift);if(updateSaved())render();}
      else if(b.dataset.remove!==undefined){current.otherCosts.splice(Number(b.dataset.remove),1);if(updateSaved())renderCosts();}
      else if(b.id==="wbAdd"){if(current.otherCosts.length>=200)return ui().toast("비용 항목은 최대 200개입니다.");current.otherCosts.push({id:ui().uid("c"),label:"새 비용",amount:0});if(updateSaved())renderCosts();}
      else if(b.id==="wbPreset")$("wbDialog").showModal();
      else if(b.id==="wbClose")$("wbDialog").close();
      else if(b.id==="wbReset"&&confirm("예식 수지 입력을 예시값으로 초기화할까요?")){current=defaults();if(updateSaved())render();}
      else if(b.id==="wbPNG"){
        const r=calculate(current);
        ui().png("예식 수지 계산 결과",[["하객 수",current.guests+"명"],["총 지출",m(r.totalExpense)],["예상 수입",m(r.giftTotal)],["순 부담액",m(r.netBurden)],["손익분기 하객",r.breakEvenGuests===null?"구조적 적자":r.breakEvenGuests+"명"]],"입력 조건에 따른 예상치이며 실제 수입·비용과 다를 수 있습니다.");
      }
    });
    section.addEventListener("submit",e=>{if(e.target.id!=="wbPresetForm")return;e.preventDefault();const ids=[...e.target.querySelectorAll("input:checked")].map(x=>Number(x.value));for(const i of ids){if(current.otherCosts.length>=200)break;current.otherCosts.push({id:ui().uid("c"),label:PRESETS[i][0],amount:PRESETS[i][1]});} $("wbDialog").close();if(updateSaved())renderCosts();});
  }
  function init(){section=$("budget-section");if(!section||section.dataset.wbBound)return;section.dataset.wbBound="1";current=load();render();bind();}
  function applyGuests(guests,avgGiftPerGuest){
    const updated={...load(),guests:num(guests,10000),avgGiftPerGuest:num(avgGiftPerGuest,10000000,0,false)};
    const ok=save(updated);if(ok&&section){current=load();render();} if(ok)ui().emit("budget:changed"); return ok;
  }
  window.WeddingBudget={init,load,save,calculate,applyGuests,defaults,REGIONS,PRESETS,KEY};
})();
