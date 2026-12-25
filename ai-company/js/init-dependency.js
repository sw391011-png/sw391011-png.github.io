(function(){function render(){const d=AicoCore.getData(),t=AicoCore.tasks();if(!d)return;const $=id=>document.getElementById(id);RenderDependency.renderGraph($('dep-graph'),t);RenderDependency.renderHeatmap($('dep-heatmap'),t,d.agents_meta);RenderDependency.renderOrgTree($('dep-orgtree'),d.agents_meta);}
  document.addEventListener('aico:data-changed',render);document.addEventListener('tasks:changed',render);window.InitDependency={render};
})();
