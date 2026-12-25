(function(){function render(){const d=AicoCore.getData();if(!d)return;const $=id=>document.getElementById(id);RenderCharts.renderCostDonut($('chart-cost-donut'),d.telemetry);RenderCharts.renderStatusDistribution($('chart-status-dist'),AicoCore.tasks());RenderCharts.renderQualityTrend($('chart-quality-trend'),d.quality);}
  document.addEventListener('aico:data-changed',render);document.addEventListener('tasks:changed',render);window.InitCharts={render};
})();
