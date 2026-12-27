/* Optional personal-condition estimate. Amounts in won; no details leave device. */
(function () {
  "use strict";
  const KEY = "wedding_user_condition";
  const GROUPS = [
    { key:"maritalStatus", label:"결혼 여부", tone:"marital", values:[["unmarried","미혼",1],["married","기혼",1.3]] },
    { key:"ageGroup", label:"나이대", tone:"age", values:[["20s","20대",0.9],["30s","30대",1.1],["40s","40대",1.2],["50plus","50대 이상",1.2]] },
    { key:"residence", label:"거주 지역", tone:"residence", values:[["seoul","서울",1.1],["local","지방",1],["other","그 외",1]] }
  ];
  const defaults = () => ({version:1, maritalStatus:null, ageGroup:null, residence:null, updatedAt:null});
  function normalize(value) {
    const out=defaults();
    if(!value || typeof value!=="object") return out;
    GROUPS.forEach(g=>{if(g.values.some(v=>v[0]===value[g.key])) out[g.key]=value[g.key]});
    if(Number.isFinite(value.updatedAt)) out.updatedAt=value.updatedAt;
    return out;
  }
  function load() {
    try { return normalize(JSON.parse(localStorage.getItem(KEY)||"null")); } catch(_) { return defaults(); }
  }
  function save(config) {
    const value=normalize(config);
    value.updatedAt=Date.now();
    let ok=false;
    try{
      if(window.WeddingUI && typeof window.WeddingUI.write==="function") ok=window.WeddingUI.write(KEY,value)===true;
      else { localStorage.setItem(KEY,JSON.stringify(value)); ok=true; }
    } catch(_) {}
    if(!ok){ if(window.WeddingUI?.toast) window.WeddingUI.toast("조건을 저장할 수 없어요. 저장 공간을 확인해 주세요."); return false; }
    document.dispatchEvent(new CustomEvent("condition:changed"));
    document.dispatchEvent(new CustomEvent("judge:recalculate"));
    return true;
  }
  function calculate(baseAmount, config=load()) {
    const base=Number(baseAmount);
    if(!Number.isFinite(base)||base<0) return {baseAmount:0,amount:0,factor:1,badges:[],active:false};
    const c=normalize(config), badges=[];
    let factor=1;
    GROUPS.forEach(g=>{
      const v=g.values.find(item=>item[0]===c[g.key]);
      if(v){factor*=v[2];badges.push({label:v[1],factor:v[2],tone:g.tone});}
    });
    return {baseAmount:base,amount:badges.length?Math.round((base*factor)/10000)*10000:base,factor,active:badges.length>0,badges};
  }
  function getAdjustedResult(baseAmount,config){return calculate(baseAmount,config).amount;}
  function renderResultBadges(containerSelector,baseAmount,actualAmount,details) {
    const host=typeof containerSelector==="string"?document.querySelector(containerSelector):containerSelector;
    if(!host)return;
    let out=host.querySelector(".wc-result");
    if(!out){
      out=document.createElement("div");out.className="wc-result";
      const amount=host.querySelector(".jc-amount");
      if(amount)amount.after(out);else host.append(out);
    }
    const data=details||calculate(baseAmount);
    out.replaceChildren();out.hidden=!data.active;
    if(!data.active)return;
    const title=document.createElement("p");title.className="wc-result-label";
    const original=document.createElement("del");original.textContent=(data.baseAmount/10000).toLocaleString("ko-KR")+"만 원";
    const next=document.createElement("strong");next.textContent=(Number(actualAmount??data.amount)/10000).toLocaleString("ko-KR")+"만 원";
    title.append("기본 판정 ",original," → 조건 반영 ",next);
    out.append(title);
    const tags=document.createElement("div");tags.className="wc-badges";
    data.badges.forEach(b=>{const span=document.createElement("span");span.className="wc-badge wc-"+b.tone;span.textContent=b.label+" ×"+b.factor;tags.append(span);});
    out.append(tags);
    const note=document.createElement("p");note.className="wc-note";
    note.textContent="조건 보정은 예시 계수이지 실제 통계에서 산출한 적정 금액이 아니에요. 부담에 맞춰 선택하세요.";
    if(actualAmount!=null&&actualAmount!==data.amount)note.textContent+=" 과거 받은 금액의 최소 기준을 유지했어요.";
    out.append(note);
  }
  function init(){
    const host=document.getElementById("formArea");if(!host||document.getElementById("wedding-condition"))return;
    const root=document.createElement("div");root.id="wedding-condition";root.className="wc-card";
    root.innerHTML='<div class="wc-head"><h2>🎯 내 조건 <small>선택</small></h2><button type="button" class="wc-reset">초기화</button></div><p class="wc-note">선택하지 않으면 기존 판정을 그대로 유지해요. 선택한 조건의 보정 배율만 적용합니다. 이 배율은 서비스의 참고용 시뮬레이션이며 통계에 따른 의무 금액이 아니에요.</p>';
    const form=document.createElement("div");form.className="wc-groups";root.append(form);
    GROUPS.forEach(g=>{
      const fs=document.createElement("fieldset");const legend=document.createElement("legend");legend.textContent=g.label;fs.append(legend);
      const chips=document.createElement("div");chips.className="wc-chips";
      g.values.forEach(v=>{const b=document.createElement("button");b.type="button";b.dataset.group=g.key;b.dataset.value=v[0];b.textContent=v[1]+" ×"+v[2];b.setAttribute("aria-pressed","false");chips.append(b)});
      fs.append(chips);form.append(fs);
    });
    const src=document.createElement("p");src.className="wc-source";src.innerHTML='참고: <a href="https://www.newsis.com/view/NISX20260827_0003764439" target="_blank" rel="noopener noreferrer">가연 2026 조사 보도</a> (25~39세 1,008명, 친구 결혼식 직접 참석 시 적정 인식 평균 미혼 13만·기혼 29만), NH농협 2025 송금 분석. 두 자료에서 위 보정 계수를 산출한 것은 아닙니다. 개인 조건은 이 기기에만 저장되고 공유 링크에 담기지 않아요.';
    root.append(src);
    const tabs=host.querySelector(".ev-tabs"); if(tabs)tabs.after(root);else host.prepend(root);
    function sync(){
      const c=load();
      root.querySelectorAll("[data-group]").forEach(b=>{const active=c[b.dataset.group]===b.dataset.value;b.classList.toggle("active",active);b.setAttribute("aria-pressed",String(active));});
      root.querySelector(".wc-reset").disabled=!GROUPS.some(g=>c[g.key]);
    }
    root.addEventListener("click",e=>{
      const b=e.target.closest("button");if(!b)return;
      if(b.classList.contains("wc-reset"))save(defaults());
      else if(b.dataset.group){const c=load();c[b.dataset.group]=c[b.dataset.group]===b.dataset.value?null:b.dataset.value;save(c);}
      sync();
    });
    sync();
  }
  window.WeddingCondition={KEY, GROUPS, init, load, save, calculate, getAdjustedResult, renderResultBadges};
})();
