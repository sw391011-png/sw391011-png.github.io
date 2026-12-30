(function(){
  function start(){const root=document.getElementById('aico-orchestration');if(!root)return;
    const buttons=[...root.querySelectorAll('[data-orch-panel]')];function select(id){buttons.forEach(b=>{const active=b.dataset.orchPanel===id;b.setAttribute('aria-selected',String(active));document.getElementById('orch-panel-'+b.dataset.orchPanel).hidden=!active;});}
    buttons.forEach(b=>b.addEventListener('click',()=>select(b.dataset.orchPanel)));
    document.getElementById('orch-refresh').addEventListener('click',()=>AicoCore.refresh(true));
    document.addEventListener('aico:data-changed',()=>{if(window.InitSettings?.render)window.InitSettings.render();});
    if(location.search.includes('preset='))select('kanban');else select('telemetry');
    // The old app owns navigation. Query links select the new tab without interfering with Jarvis.
    if(new URLSearchParams(location.search).has('preset'))document.querySelector('[data-tab="orchestration"]')?.click();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
