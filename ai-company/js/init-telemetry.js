(function(){
  function render(){const d=AicoCore.getData();if(!d)return;const $=id=>document.getElementById(id);
    RenderTelemetry.renderKPI($('telemetry-kpi'),d.telemetry);
    RenderTelemetry.renderAgentCards($('agent-grid'),d.telemetry,d.quality);
    RenderTelemetry.renderCostTrend($('telemetry-trend'),d.telemetry);
    RenderQuality.renderKPI($('quality-kpi'),d.quality);
    RenderQuality.renderTable($('quality-table'),d.quality);
    RenderQuality.renderGovernance($('governance-list'),d.quality);
  }
  document.addEventListener('aico:data-changed',render);
  window.InitTelemetry={render};
})();
