/* Run with node --test ai-company/tests/jarvis-browser.test.cjs.
   All non-local calls are intercepted. No live token or company data. */
const test=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const {spawn}=require('node:child_process');
const root=require('node:path').resolve(__dirname,'../..');
const URL='http://127.0.0.1:8766/ai-company/?jarvis=1';
const enc=(x)=>Buffer.from(JSON.stringify(x)).toString('base64');
test('mobile command center, local queries, exact receipt and explicit one-write confirmation', {timeout:45000},async()=>{
 const server=spawn('python',['-m','http.server','8766','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  const page=await ctx.newPage();
  const errors=[],writes=[],queue={muse:[{id:'BR-20261222-007',title:'검수용 예시',status:'in_progress',createdAt:'2026-12-22T09:10:00+09:00'}],results:[]};
  let modelCalls=0, taskFailed=false;
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    localStorage.setItem('aico40_token','mock-test-only');localStorage.setItem('aico63_tts','0');localStorage.setItem('aico40_theme','dark');
    window.__voiceStarts=0;
    class FakeRecognition{
      start(){window.__voiceStarts++;window.__voiceRec=this;setTimeout(()=>this.onstart&&this.onstart(),0);}
      stop(){if(this._ended)return;this._ended=true;setTimeout(()=>this.onend&&this.onend(),0);}
      say(s){this.onresult&&this.onresult({resultIndex:0,results:[Object.assign([{transcript:s}],{isFinal:true})]});this.stop();}
    }
    Object.defineProperty(window,'SpeechRecognition',{value:FakeRecognition,configurable:true});
    Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text;}},configurable:true});
    Object.defineProperty(window,'speechSynthesis',{value:{speaking:false,pending:false,getVoices:()=>[],cancel(){this.speaking=false;},speak(u){this.speaking=true;setTimeout(()=>u.onstart&&u.onstart(),0);setTimeout(()=>{this.speaking=false;u.onend&&u.onend();},35);}},configurable:true});
    Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>({getTracks:()=>[{stop(){}}]})},configurable:true});
  });
  await page.route('**/*',async route=>{
    const req=route.request(),u=new global.URL(req.url()); if(u.hostname==='127.0.0.1')return route.continue();
    if(u.hostname==='generativelanguage.googleapis.com'){
      modelCalls++;
      // deliberately misleading model route for a harmless question
      const body=req.postDataJSON();
      assert.doesNotMatch(JSON.stringify(body),/검수용 예시|mock-test-only/);
      return route.fulfill({json:{candidates:[{content:{parts:[{text:JSON.stringify({reply:'확인해 볼 수 있어요.',action:'bridge',target:'pickle',taskTitle:'예시',instructions:'공개 게시',priority:'normal',navTarget:''})}]}}]}});
    }
    if(u.hostname!=='api.github.com')return route.fulfill({status:200,body:''});
    const path=decodeURIComponent(u.pathname),m=path.match(/\/contents\/bridge\/(?:to-)?([\w-]+)\.json$/);
    if(req.method()!=='GET') {
      writes.push({path,method:req.method(),body:req.postDataJSON()});
      if(m){const v=JSON.parse(Buffer.from(req.postDataJSON().content,'base64').toString());queue[m[1]]=v.items;return route.fulfill({status:200,json:{content:{sha:'newsha'}}});}
      if(path.endsWith('/tasks.json')) { taskFailed=true;return route.fulfill({status:403,json:{message:'mock tasks denied'}});}
      return route.fulfill({status:201,json:{id:100}});
    }
    if(m)return route.fulfill({json:{sha:'mocksha',content:enc({schemaVersion:1,items:queue[m[1]]||[]})}});
    if(path.endsWith('/tasks.json'))return route.fulfill({json:{sha:'tasksha',content:enc({schemaVersion:1,tasks:[{id:'T-001',title:'랭킹킹 유입 점검',assignee:'muse',status:'in_progress',updatedAt:'2026-12-22T09:00:00+09:00'},{id:'T-002',title:'영상 검수 확인',assignee:'pickle',status:'in_review',updatedAt:'2026-12-22T09:05:00+09:00'},{id:'T-003',title:'예전 완료 업무',status:'done',updatedAt:'2026-12-21T09:00:00+09:00'}]})}});
    if(path.endsWith('/status.json'))return route.fulfill({json:{sha:'s',content:enc({members:{}})}});
    if(path.endsWith('/schedule.json'))return route.fulfill({json:{sha:'s',content:enc({schemaVersion:1,events:[]})}});
    if(path.endsWith('/schedule-state.json'))return route.fulfill({json:{sha:'s',content:enc({})}});
    if(path.endsWith('/artifacts/index.json'))return route.fulfill({json:{sha:'s',content:enc({items:[{id:'A-1',title:'랭킹킹 결과',path:'artifacts/today/test.md',by:'뮤즈',createdAt:'2026-12-22T09:00:00+09:00'},{id:'A-2',title:'동화 썸네일',path:'artifacts/old/image.png',by:'피클',createdAt:'2026-12-21T09:00:00+09:00'}]})}});
    return route.fulfill({json:[]});
  });
  await page.goto(URL);await page.locator('#jarvisModal').waitFor({state:'visible'});
  assert.equal(await page.locator('#verBadge').textContent(),'v69');
  assert.equal(await page.locator('#jarvisAutoSend').isChecked(),false);
  assert.equal(await page.locator('#jarvisContextShare').isChecked(),false);
  await page.waitForFunction(()=>document.querySelector('#jarvisLiveStats').textContent.includes('처리 1'));
  const send=async(text)=>{await page.locator('#jarvisInput').fill(text);await page.locator('#jarvisSend').click();};
  await send('BR-20261222-007 상태');
  await page.getByText('검수용 예시',{exact:true}).waitFor();
  assert.equal(writes.length,0);
  await page.locator('#jarvisDeliveryOptions summary').click();await page.locator('#jarvisMakeTask').uncheck();await page.locator('#jarvisPostRoom').uncheck();await page.locator('#jarvisDeliveryOptions summary').click();
  await send('피클한테 영상 올려줘');
  await page.locator('[data-jv-confirm]:enabled').waitFor();
  assert.equal(writes.length,0);
  assert.match(await page.locator('.jv-instruction').last().textContent(),/별도로 승인받기 전에는 실행하지 마세요/);
  await page.screenshot({path:'/tmp/jarvis-confirm-390.png'});
  await page.locator('[data-jv-cancel]:enabled').click();
  assert.equal(writes.length,0);
  await send('피클한테 랭킹킹 점검해줘');
  await page.locator('[data-jv-confirm]:enabled').waitFor();
  await page.locator('[data-jv-confirm]:enabled').click();
  await page.getByText(/요청 대기열에 등록했어요/).waitFor();
  assert.equal(writes.length,1);assert.match(writes[0].path,/to-pickle.json$/);
  assert.equal(queue.pickle[0].approvedScope,null);
  assert.equal(queue.pickle[0].status,'pending');
  await page.locator('[data-jv-track]').last().click();
  await page.getByText('전달 대기',{exact:true}).last().waitFor();
  await page.screenshot({path:'/tmp/jarvis-track-390.png'});
  await send('피클 작업 중이야?');
  assert.equal(writes.length,1);
  // The private-company context opt-in remains off; Gemini does not get task titles by default.
  await page.evaluate(()=>localStorage.setItem('aico67_gemini_key','fake-model-test'));
  await send('오늘 날씨는 어때?');
  await page.getByText('질문만으로는 업무를 전달하지 않아요.',{exact:false}).waitFor();
  assert.equal(modelCalls,1);assert.equal(writes.length,1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.screenshot({path:'/tmp/jarvis-preview-390.png'});
  await page.setViewportSize({width:360,height:640});
  const box=await page.locator('#jarvisInput').boundingBox();assert.ok(box.y>=0&&box.y+box.height<=640);
  await page.screenshot({path:'/tmp/jarvis-preview-360.png'});
  await page.locator('#jarvisVoiceStart').click();
  await page.waitForFunction(()=>window.__voiceStarts===1 && window.__aico.isJarvisListening());
  await page.evaluate(()=>window.__voiceRec.say('명령 추적'));
  await page.waitForFunction(()=>window.__voiceStarts===2 && window.__aico.isJarvisListening(),{},{timeout:12000});
  await page.locator('#jarvisVoiceStart').click();
  await page.waitForFunction(()=>!window.__aico.isJarvisListening());
  assert.equal(writes.length,1);
  await page.locator('#jarvisClose').click();
  assert.equal(await page.locator('#jarvisModal').isVisible(),false);
  await page.evaluate(()=>{window.__aico.goTab('work');window.__aico.setWorkSub('board');});
  await page.getByText('영상 검수 확인',{exact:true}).waitFor();
  assert.equal(await page.getByText('예전 완료 업무',{exact:true}).count(),0);
  await page.locator('#workSummary [data-task-filter="attention"]').click();
  assert.equal(await page.getByText('랭킹킹 유입 점검',{exact:true}).count(),0);
  assert.equal(await page.getByText('영상 검수 확인',{exact:true}).count(),1);
  await page.locator('#workSummary [data-task-filter="all"]').click();
  await page.locator('#taskSearch').fill('랭킹킹');
  assert.equal(await page.getByText('랭킹킹 유입 점검',{exact:true}).count(),1);
  assert.equal(await page.getByText('영상 검수 확인',{exact:true}).count(),0);
  await page.screenshot({path:'/tmp/jarvis-board-360.png'});
  await page.evaluate(()=>window.__aico.goTab('artifacts'));
  await page.getByText('랭킹킹 결과',{exact:true}).waitFor();
  await page.locator('#artOwnerFilter').selectOption('피클');
  assert.equal(await page.getByText('동화 썸네일',{exact:true}).count(),1);
  assert.equal(await page.getByText('랭킹킹 결과',{exact:true}).count(),0);
  await page.screenshot({path:'/tmp/jarvis-artifacts-360.png'});
  assert.deepEqual(errors,[]);
  await ctx.close();
 }finally{if(browser)await browser.close();server.kill();}
});
