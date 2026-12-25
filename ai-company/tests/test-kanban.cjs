/* Local browser integration test for the isolated orchestration kanban. No private repository writes. */
const {chromium}=require('playwright'), assert=require('node:assert/strict'),path=require('node:path');
const DIR=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try {
  const p=await browser.newPage({viewport:{width:390,height:844}}),errs=[];
  p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  // HTTP-origin is required for real localStorage.
  await p.route('https://local-aico.invalid/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="aico-orchestration"><div id="kanban-presets"></div><div id="kanban-filters"></div><div id="kanban-board"></div><div id="kanban-excluded-panel"></div><div id="sound-settings"></div><button id="orch-refresh"></button><p id="orch-source"></p><p id="orch-storage-note"></p><p id="orch-measure-note"></p></div>'}));
  await p.goto('https://local-aico.invalid/');
  for(const f of ['aico-core','demo-data','render-task-form','task-notifications','sound-manager','notifications','render-kanban-filters','filter-diff','render-kanban','kanban-excluded-panel','render-modals','init-kanban','init-settings'])
    await p.addScriptTag({path:path.join(DIR,'js',f+'.js')});
  for(const f of ['kanban','kanban-filters','task-form','notifications','sound-settings','excluded-panel','modal'])
    await p.addStyleTag({path:path.join(DIR,'css',f+'.css')});
  await p.evaluate(()=>{window.InitKanban.init();window.InitSettings.init();});
  const fixture=await p.evaluate(()=>({list:RenderTaskForm.getAllTasks(),ns:AicoCore.namespace}));
  assert.equal(fixture.list.length,10);assert.equal(fixture.ns,'demo');
  const first=fixture.list[0], target=first.status==='done'?'todo':'done';
  // Actual native HTML select changes, same data path as drag/drop.
  await p.locator('[data-move="'+first.id+'"]').selectOption(target);
  assert.equal(await p.evaluate(id=>RenderTaskForm.getAllTasks().find(t=>t.id===id).status,first.id),target);
  // Integration test DnD via real browser DataTransfer sequence.
  const moving=fixture.list.find(x=>x.id!==first.id && x.status!=='blocked');
  await p.locator('[data-task-id="'+moving.id+'"]').dragTo(p.locator('[data-column=blocked]'));
  assert.equal(await p.evaluate(id=>RenderTaskForm.getAllTasks().find(t=>t.id===id).status,moving.id),'blocked');
  // Create, edit and locally delete.
  await p.locator('[data-new]').click();
  await p.locator('.aico-task-form [name=title]').fill('모바일 검증 <script>테스트</script>');
  const newId=await p.evaluate(()=>RenderTaskForm.nextTaskId());
  await p.locator('.aico-task-form button[type=submit]').click();
  assert.equal(await p.locator('[data-task-id="'+newId+'"] strong').textContent(),'모바일 검증 <script>테스트</script>');
  await p.evaluate(id=>RenderTaskForm.openTaskForm(id),newId);
  await p.locator('.aico-task-form [name=title]').fill('수정된 작업');
  await p.locator('.aico-task-form button[type=submit]').click();
  assert.equal(await p.locator('[data-task-id="'+newId+'"] strong').textContent(),'수정된 작업');
  // Exclude/edit reason/category/restore.
  await p.locator('[data-exclude="'+newId+'"]').click();
  assert.equal(await p.locator('[data-task-id="'+newId+'"]').count(),0);
  await p.locator('[data-excluded-id="'+newId+'"] [data-reason]').fill('권한 확인');
  await p.locator('[data-excluded-id="'+newId+'"] [data-reason]').press('Tab');
  await p.locator('[data-excluded-id="'+newId+'"] [data-cat]').selectOption('permission');
  assert.equal(await p.evaluate(id=>RenderKanbanFilters.loadFilters().excluded_reasons[id],newId),'권한 확인');
  assert.equal(await p.evaluate(id=>RenderKanbanFilters.loadFilters().excluded_reason_categories[id],newId),'permission');
  await p.locator('[data-excluded-id="'+newId+'"] [data-restore]').click();
  assert.equal(await p.locator('[data-task-id="'+newId+'"]').count(),1);
  // Search and reset; ensure input remains focused through rerender.
  await p.locator('#kanban-filters input[type=search]').fill('수정된 작업');
  await p.waitForTimeout(220);
  assert.equal(await p.locator('.aico-kanban-card').count(),1);
  assert.ok(await p.locator('#kanban-filters input').evaluate(el=>document.activeElement===el));
  await p.locator('#kanban-filters [data-reset]').click();
  assert.equal(await p.locator('.aico-kanban-card').count(),11);
  await p.evaluate(id=>RenderTaskForm.openTaskForm(id),newId);
  await p.locator('.aico-task-form [data-delete]').click();
  assert.equal(await p.locator('[data-task-id="'+newId+'"]').count(),0);
  // Invalid dependencies and protected IDs.
  const security=await p.evaluate(()=>{
    let all=RenderTaskForm.getAllTasks(), id=all[0].id, blocked=false;
    try{RenderTaskForm.saveTask(id,{title:'x',status:'todo',priority:'mid',assignee:'',due:'2026-02-30',depends_on:[id]});}catch(e){blocked=true;}
    const f=RenderKanbanFilters.normalizeFilters(JSON.parse('{"excluded":["__proto__","T-001"],"excluded_reasons":{"__proto__":{"polluted":true},"T-001":"x"}}'));
    return {blocked,safe:!Object.prototype.polluted&&!f.excluded.includes('__proto__'),dependency:!RenderTaskForm.canDependOn('x',['x'],all)};
  });
  assert.ok(security.blocked&&security.safe&&security.dependency);
  assert.deepEqual(await p.evaluate(()=>FilterDiff.diffFilters({assignees:['muse']},{priorities:['high']})),{added:{priorities:['high']},removed:{assignees:['muse']},changed:{}});
  // Connected mode uses separate keys and real/no sample mix. Nothing writes network.
  await p.evaluate(async()=>{window.AicoOfficeRead={isConnected:()=>true,read:async()=>({tasks:[{id:'T-900',title:'실제 원본',assignee:'claude',status:'in_review',priority:'normal',dependsOn:[]} ]})};await AicoCore.refresh(true);});
  assert.deepEqual(await p.evaluate(()=>RenderTaskForm.getAllTasks().map(x=>[x.id,x.assignee,x.status])),[['T-900','claude_code','in_progress']]);
  await p.locator('[data-move=T-900]').selectOption('done');
  assert.equal(await p.evaluate(()=>AicoCore.getData().tasks[0].status),'in_progress');
  assert.equal(await p.evaluate(()=>RenderTaskForm.getAllTasks()[0].status),'done');
  assert.equal(await p.evaluate(()=>localStorage.getItem('aico_orch_demo__aico_kanban_overrides')!==null&&localStorage.getItem('aico_orch_connected__aico_kanban_overrides')!==null),true);
  await p.evaluate(()=>{window.AicoOfficeRead={isConnected:()=>false};return AicoCore.refresh(true);});
  assert.equal(await p.evaluate(()=>RenderTaskForm.getAllTasks().length),10);
  await p.locator('#kanban-board [data-reset]').click();
  assert.equal(await p.evaluate(()=>AicoCore.get('aico_kanban_overrides',null)),null);
  assert.equal(await p.evaluate(()=>AicoCore.get('aico_custom_tasks',null)),null);
  assert.equal(await p.evaluate(()=>AicoCore.get('aico_task_edits',null)),null);
  assert.equal(await p.evaluate(()=>AicoCore.get('aico_task_deletes',null)),null);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errs,[]);
  console.log('PASS: 10 demo tasks, 390px no overflow, DnD and select status, CRUD/XSS escaping, exclusion reasons and restore, search focus/reset, dependency/security, namespace and local-only overlay, four-key reset, no page errors.');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
