(function(){
  'use strict';
  const ids=['judge','budget','ledger','guests','return','calendar'];
  function init(){
    const main=document.getElementById('main'),nav=document.getElementById('wedding-main-nav');
    if(!main||!nav)return;
    for (const [name,tab] of [['WeddingBudget','budget'],['WeddingLedger','ledger'],['WeddingCondition','judge'],['WeddingGuests','guests'],['WeddingReturn','return'],['WeddingCalendar','calendar']]){
      if(!window[name]?.init){if(tab!=='judge')nav.querySelector('[data-tab="'+tab+'"]')?.setAttribute('disabled','');continue;}
      try {window[name].init();}catch(e){console.error('[wedding] '+name,e);if(tab!=='judge')nav.querySelector('[data-tab="'+tab+'"]')?.setAttribute('disabled','');}
    }
    // Old markup and data remain a no-JS / module-failure fallback only.
    const legacy=document.getElementById('giftLedger');
    if(legacy&&window.WeddingLedger?.init&&window.WeddingLedger.isMigrationReady?.()!==false&&!nav.querySelector('[data-tab="ledger"]').disabled)legacy.hidden=true;
    nav.hidden=false;
    function show(tab,scroll=true){
      const b=nav.querySelector('[data-tab="'+tab+'"]');
      if(!ids.includes(tab)||!b||b.disabled)return false;
      for(const id of ids){const sec=document.getElementById(id+'-section');if(sec)sec.hidden=id!==tab;}
      nav.querySelectorAll('.main-tab').forEach(btn=>{const active=btn.dataset.tab===tab;btn.classList.toggle('active',active);btn.setAttribute('aria-pressed',String(active));});
      if(scroll)window.scrollTo({top:Math.max(0,nav.offsetTop-12),behavior:'auto'});
      return true;
    }
    window.WeddingNav={show};
    nav.addEventListener('click',e=>{const b=e.target.closest('.main-tab');if(b)show(b.dataset.tab);});
    document.addEventListener('wedding:navigate',e=>{if(e.detail?.tab)show(e.detail.tab);});
    const hash=location.hash.slice(1);
    if(hash==='giftLedger'){if(!show('ledger',false))show('judge',false);}
    else if(ids.includes(hash)){show(hash,false);}
    else if(hash.endsWith('-section')&&ids.includes(hash.slice(0,-8))){show(hash.slice(0,-8),false);}
    else show('judge',false);
    ['sbSame','sbMine'].forEach(id=>document.getElementById(id)?.addEventListener('click',()=>show('judge',false),true));
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
