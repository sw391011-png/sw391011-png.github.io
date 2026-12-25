/* Lotto 6/45 pattern exploration only; past observations are not predictions. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LottoPattern = api;
})(typeof globalThis !== 'undefined' ? globalThis : self, function (root) {
  'use strict';
  const RATIOS = ['3:3','4:2','2:4','5:1','1:5','6:0','0:6'];
  const GRADES = {'흔함':'common','보통':'normal','희귀':'rare'};
  const DISCLAIMER = '패턴 분석은 과거 통계 기반이며 당첨 확률을 높이지 않습니다. 희귀 패턴이라고 해서 더 잘 나오는 것은 아닙니다.';
  let latest = null, historyRows = [], historicalPatterns = [], historyInfo = null, historyReady = false;
  let modal = null, ui = null, worker = null, requestToken = 0;
  const scriptURL = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : null;

  function validNumbers(nums) {
    if (!Array.isArray(nums) || nums.length !== 6 || new Set(nums).size !== 6 ||
      nums.some(n => !Number.isInteger(n) || n < 1 || n > 45)) {
      throw new TypeError('1~45의 서로 다른 정수 6개가 필요합니다.');
    }
    return nums.slice().sort((a,b) => a-b);
  }
  function analyzePattern(nums, prev = latest) {
    const n = validNumbers(nums);
    const sum = n.reduce((a,b) => a+b,0);
    const odd = n.filter(x => x % 2 === 1).length;
    const low = n.filter(x => x <= 22).length;
    const gaps = n.slice(1).map((x,i) => x-n[i]);
    const avg = gaps.reduce((a,b) => a+b,0) / gaps.length;
    const gapStd = Math.sqrt(gaps.reduce((a,b) => a+(b-avg)**2,0)/gaps.length);
    let consecutive=1, run=1;
    for (const gap of gaps) {
      run = gap === 1 ? run+1 : 1;
      consecutive = Math.max(run, consecutive);
    }
    const tails = Array(10).fill(0);
    for (const v of n) tails[v%10]++;
    const result = {
      sum, sum_grade: sum < 100 ? 'low' : sum <= 180 ? 'mid' : 'high',
      odd_even: {odd, even:6-odd, ratio:odd+':'+(6-odd)},
      low_high: {low, high:6-low},
      consecutive, last_digit_repeat:Math.max(...tails),
      gap_std: gapStd,
      row_spread:new Set(n.map(x=>Math.floor((x-1)/5)+1)).size,
      prev_overlap:Array.isArray(prev) && prev.length===6 ? n.filter(x=>prev.includes(x)).length : null
    };
    result.grade = gradePattern(result);
    result.avoidance_score = avoidanceScore(n,result);
    return result;
  }
  function gradePattern(p) {
    const odd = p.odd_even.odd;
    if (odd <= 1 || odd >= 5 || p.sum_grade !== 'mid' || p.consecutive>=3 || p.last_digit_repeat>=3) return '희귀';
    return (odd===3 || odd===4) && p.sum_grade==='mid' && p.consecutive<=2 ? '흔함' : '보통';
  }
  // Heuristic, not a measurement of purchasing behavior. The five penalties mirror the existing site's
  // birthday/dense-number/overlap avoidance concept. No winner or prize prediction is possible.
  function avoidanceScore(nums,p=analyzePattern(nums)) {
    let score = 100;
    if (nums.filter(n=>n<=31).length>3) score -= 30;
    if (p.consecutive>=3) score -= 20;
    if (p.last_digit_repeat>=3) score -= 15;
    const bins = Array(5).fill(0);
    for (const n of nums) bins[Math.min(4,Math.floor(n/10))]++;
    if (Math.max(...bins)>=4) score -= 15;
    if (p.odd_even.odd===0 || p.odd_even.odd===6) score -= 10;
    if (p.prev_overlap!==null && p.prev_overlap>1) score -= 10;
    return score;
  }
  function historical(draws) {
    const sorted = draws.slice().sort((a,b)=>a.round-b.round);
    return sorted.map((d,i)=>({round:d.round, numbers:d.numbers.slice(), pattern:analyzePattern(d.numbers,
      i && sorted[i-1].round===d.round-1 ? sorted[i-1].numbers : null)}));
  }
  function preset(name) {
    const defaults={min:100,max:180,ratios:['3:3','4:2'],maxRun:2,maxTail:2,maxPrev:null,minRows:3,popular:false,fixed:[],excluded:[]};
    if (name==='rare') return {...defaults,min:120,ratios:['3:3'],maxRun:1,maxTail:1};
    if (name==='avoid') return {...defaults,min:21,max:255,ratios:[...RATIOS],maxRun:null,maxTail:null,maxPrev:1,popular:true};
    return defaults;
  }
  function passes(p, f, nums) {
    if (p.sum<f.min || p.sum>f.max || !f.ratios.includes(p.odd_even.ratio) ||
        (f.maxRun!==null && p.consecutive>Math.max(1,f.maxRun)) ||
        (f.maxTail!==null && p.last_digit_repeat>f.maxTail) ||
        (f.maxPrev!==null && (p.prev_overlap===null || p.prev_overlap>f.maxPrev)) ||
        p.row_spread<f.minRows ||
        (f.popular && (p.grade!=='희귀' || p.avoidance_score<85 || p.prev_overlap===null))) return false;
    if (nums) {
      if ((f.fixed||[]).some(n=>!nums.includes(n)) || (f.excluded||[]).some(n=>nums.includes(n))) return false;
    }
    return true;
  }
  function passage(rows,f) {
    const usable = rows.filter(r => f.maxPrev===null && !f.popular || r.pattern.prev_overlap!==null);
    const matched = usable.filter(r=>passes(r.pattern,f,r.numbers)).length;
    return {matched,total:usable.length,unknown:rows.length-usable.length,percent:usable.length?matched*100/usable.length:null};
  }
  function uintSampler() {
    if (!root.crypto || typeof root.crypto.getRandomValues !== 'function') throw new Error('보안 난수 생성기를 사용할 수 없습니다.');
    const buffer=new Uint32Array(512);let i=buffer.length;
    function value(){if(i===buffer.length){root.crypto.getRandomValues(buffer);i=0;}return buffer[i++];}
    return n=>{
      const limit=Math.floor(0x100000000/n)*n;
      let v;do{v=value();}while(v>=limit);
      return v%n;
    };
  }
  function normalizeConstraints(f) {
    const fixed=[...new Set(f.fixed||[])],excluded=[...new Set(f.excluded||[])];
    if(fixed.some(n=>!Number.isInteger(n)||n<1||n>45) || excluded.some(n=>!Number.isInteger(n)||n<1||n>45) ||
       fixed.length>6 || fixed.some(n=>excluded.includes(n))) throw new Error('고정수와 제외수 설정을 확인해 주세요.');
    const pool=Array.from({length:45},(_,i)=>i+1).filter(n=>!fixed.includes(n)&&!excluded.includes(n));
    if(pool.length<6-fixed.length) throw new Error('선택 가능한 번호가 6개 미만입니다.');
    return {fixed,pool};
  }
  function drawFiltered(f,prev,maxAttempts=10000) {
    if (!Number.isInteger(maxAttempts) || maxAttempts<1 || maxAttempts>10000) throw new Error('최대 10,000회까지 추첨합니다.');
    if(!f.ratios.length || f.min>f.max) throw new Error('합계 범위와 홀짝 비율을 확인해 주세요.');
    if((f.maxPrev!==null || f.popular) && (!Array.isArray(prev)||prev.length!==6)) throw new Error('직전 회차 기록을 확인할 수 없습니다.');
    const {fixed,pool}=normalizeConstraints(f);
    const rand=uintSampler();
    const start=root.performance.now();
    const need=6-fixed.length;
    for (let attempt=1;attempt<=maxAttempts;attempt++){
      const a=pool.slice();
      for(let j=0;j<need;j++){
        const k=j+rand(a.length-j);
        [a[j],a[k]]=[a[k],a[j]];
      }
      const nums=fixed.concat(a.slice(0,need)).sort((a,b)=>a-b);
      const pattern=analyzePattern(nums,prev);
      if(passes(pattern,f))return{nums,pattern,attempts:attempt,elapsed:root.performance.now()-start};
    }
    return {nums:null,pattern:null,attempts:maxAttempts,elapsed:root.performance.now()-start};
  }
  function detailStats(p,rows=historicalPatterns) {
    const metrics=[
      ['sum','합계',p.sum,x=>x.sum,true],
      ['odd_even','홀짝',p.odd_even.ratio,x=>x.odd_even.ratio,false],
      ['low_high','저·고',p.low_high.low+':'+p.low_high.high,x=>x.low_high.low+':'+x.low_high.high,false],
      ['consecutive','최대 연속',p.consecutive,x=>x.consecutive,true],
      ['last_digit_repeat','최대 같은 끝수',p.last_digit_repeat,x=>x.last_digit_repeat,true],
      ['gap_std','간격 표준편차',Number(p.gap_std.toFixed(2)),x=>Number(x.gap_std.toFixed(2)),true],
      ['row_spread','용지 행 분산',p.row_spread,x=>x.row_spread,true],
      ['prev_overlap','직전 회차 중복',p.prev_overlap,x=>x.prev_overlap,true]
    ];
    const details=metrics.map(([key,name,value,get,numeric])=>{
      const available=rows.map(x=>get(x.pattern)).filter(x=>x!==null);
      const n=available.length;
      const matches=value===null?null:available.filter(x=>x===value).length;
      const upper=value===null||!numeric||!n?null:available.filter(x=>x>=value).length*100/n;
      return {key,name,value,matched:matches,total:n,percent:matches===null||!n?null:matches*100/n,upper};
    });
    const signature=x=>JSON.stringify([
      x.sum,x.odd_even.ratio,x.low_high.low,x.consecutive,x.last_digit_repeat,
      Number(x.gap_std.toFixed(2)),x.row_spread,x.prev_overlap
    ]);
    const eligible=rows.filter(x=>p.prev_overlap===null?true:x.pattern.prev_overlap!==null);
    let exact=null;
    if (p.prev_overlap!==null) exact=eligible.filter(x=>signature(x.pattern)===signature(p)).length;
    const sameGrade=rows.filter(x=>x.pattern.grade===p.grade).length;
    return {details,exact,total:eligible.length,sameGrade,gradeTotal:rows.length};
  }
  const html=(el,s)=>{el.innerHTML=s;return el;};
  function node(tag,cls,txt) {
    const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;
  }
  function pct(x){return x===null?'—':x.toFixed(1)+'%';}
  function gradeBadge(p){return '<span class="lp-grade lp-'+GRADES[p.grade]+'">'+p.grade+'</span>';}
  function labelRun(v){return v===1?'1개 (연속 없음)':v+'개';}
  function showDetails(nums) {
    const p=analyzePattern(nums);
    if(!modal){
      modal=node('dialog','lotto-pattern-modal');
      modal.setAttribute('aria-label','패턴 상세 통계');
      modal.addEventListener('click',e=>{if(e.target===modal)modal.close();});
      document.body.appendChild(modal);
    }
    const st=detailStats(p);
    const title=node('h3','',nums.join(' · ')+' 패턴 상세');
    const close=node('button','lp-close','닫기');close.type='button';close.addEventListener('click',()=>modal.close());
    const summary=node('p','lp-note','과거 동일 등급: '+st.sameGrade+'/'+st.gradeTotal+'회'+(st.gradeTotal?' ('+pct(st.sameGrade*100/st.gradeTotal)+')':''));
    const exact=node('p','lp-note',st.exact===null?'직전 회차 정보 부족으로 8개 항목 모두 일치한 이력을 계산할 수 없습니다.':
      '이 8개 항목 패턴은 과거 '+st.total+'회 중 '+st.exact+'번 나왔습니다. (간격 표준편차 소수점 둘째 자리 기준)');
    const table=node('table','lp-table');
    html(table,'<thead><tr><th scope="col">항목</th><th scope="col">현재 값</th><th scope="col">동일값 관측률</th><th scope="col">상위 비율</th></tr></thead><tbody></tbody>');
    for(const m of st.details){
      const tr=node('tr');
      for(const value of [m.name,m.value===null?'확인 불가':m.value,m.percent===null?'—':pct(m.percent)+' ('+m.matched+'/'+m.total+')',pct(m.upper)])tr.appendChild(node('td','',String(value)));
      table.tBodies[0].appendChild(tr);
    }
    const source=node('p','lp-note',historyLabel()+' · 상위 비율은 현재 값 이상인 회차 비율(동률 포함), 홀짝/저고는 해당 범주 관측률입니다.');
    modal.replaceChildren(close,title,summary,exact,table,source,node('p','lp-note',DISCLAIMER));
    if(!modal.open) modal.showModal();
  }
  function renderTicket(rowElement,nums) {
    if(!rowElement || typeof document==='undefined') return;
    let el=rowElement.querySelector('.lotto-pattern-ticket');
    if(!Array.isArray(nums)||nums.length!==6||nums.some(n=>!Number.isInteger(n)) || new Set(nums).size!==6){
      if(el)el.remove();return;
    }
    const p=analyzePattern(nums);
    if (!el) {el=node('div','lotto-pattern-ticket');rowElement.appendChild(el);}
    html(el,gradeBadge(p)+' <span>합계 '+p.sum+' · 홀짝 '+p.odd_even.ratio+' · 연속 '+p.consecutive+' · 끝수 '+p.last_digit_repeat+'</span>');
    const b=node('button','lp-detail','상세');b.type='button';b.addEventListener('click',()=>showDetails(nums.slice()));
    el.appendChild(b);
  }
  function historyLabel() {
    if(!historyReady)return '과거 회차 불러오는 중';
    if(!historyRows.length) return '과거 회차 정보 없음';
    const first=historyRows[0],last=historyRows[historyRows.length-1];
    return (historyInfo&&historyInfo.fallback?'내장 폴백 · ':'')+'공식 회차 기록 '+first.round+'~'+last.round+'회 ('+historyRows.length+'회, '+last.date+' 기준)';
  }
  function selector(label,id,choices) {
    const opts=choices.map(([val,word])=>'<option value="'+val+'">'+word+'</option>').join('');
    return '<label class="lp-field"><span>'+label+'</span><select id="'+id+'">'+opts+'</select></label>';
  }
  function readNullable(el){return el.value==='any'?null:Number(el.value);}
  function getConstraints() {
    try {
      const c=typeof root.LottoPatternConstraints==='function'?root.LottoPatternConstraints():null;
      return {fixed:Array.isArray(c&&c.fixed)?c.fixed.slice():[],excluded:Array.isArray(c&&c.excluded)?c.excluded.slice():[]};
    }catch(e){return{fixed:[],excluded:[]};}
  }
  function currentFilter() {
    return {min:Number(ui.min.value),max:Number(ui.max.value),ratios:Array.from(ui.root.querySelectorAll('.lp-ratios input:checked')).map(x=>x.value),
      maxRun:readNullable(ui.run),maxTail:readNullable(ui.tail),maxPrev:readNullable(ui.prev),minRows:Number(ui.rows.value),
      popular:ui.root.querySelector('#lp-popular').checked,...getConstraints()};
  }
  function applyPreset(name) {
    const f=preset(name);
    ui.min.value=f.min;ui.max.value=f.max;
    ui.root.querySelectorAll('.lp-ratios input').forEach(c=>c.checked=f.ratios.includes(c.value));
    ui.run.value=f.maxRun===null?'any':f.maxRun;ui.tail.value=f.maxTail===null?'any':f.maxTail;ui.prev.value=f.maxPrev===null?'any':f.maxPrev;
    ui.rows.value=f.minRows;ui.root.querySelector('#lp-popular').checked=f.popular;
    invalidate();
  }
  function updatePassage() {
    const f=currentFilter();
    ui.minOut.textContent=f.min;ui.maxOut.textContent=f.max;ui.rowsOut.textContent=f.minRows;
    ui.min.setAttribute('aria-valuetext',String(f.min));ui.max.setAttribute('aria-valuetext',String(f.max));ui.rows.setAttribute('aria-valuetext',String(f.minRows));
    const source=historyLabel();
    ui.source.textContent=source;
    const rate=passage(historicalPatterns,f);
    ui.rate.textContent=rate.percent===null?'과거 데이터 통과율: 계산할 수 없어요.':
      '전체 과거 회차 중 이 조건 통과: '+pct(rate.percent)+' ('+rate.matched+'/'+rate.total+'회)'+(rate.unknown?' · 직전 기록 없는 '+rate.unknown+'회 제외':'');
    ui.constraints.textContent='기존 고정수 '+(f.fixed.length?f.fixed.join('·'):'없음')+' / 제외수 '+(f.excluded.length?f.excluded.join('·'):'없음')+'도 반영됩니다.';
    ui.draw.disabled=!historyReady||f.min>f.max||!f.ratios.length||((f.maxPrev!==null||f.popular)&&!latest);
  }
  function cancelWorker() {
    requestToken++;
    if(worker){worker.terminate();worker=null;}
  }
  function invalidate() {
    cancelWorker();
    ui.result.replaceChildren();
    updatePassage();
  }
  function handleResult(result) {
    if(!result.nums){
      ui.result.textContent='조건이 너무 엄격합니다. 최대 '+result.attempts.toLocaleString('ko-KR')+'번 검사했지만 결과가 없어요. 범위를 넓혀 보세요.';
      return;
    }
    const nums=result.nums,p=result.pattern;
    const balls=node('div','lp-balls');
    for(const n of nums)balls.appendChild(node('span','lp-ball',String(n)));
    const badges=node('div','lp-summary');
    html(badges,gradeBadge(p)+' <span>합계 '+p.sum+' · 홀짝 '+p.odd_even.ratio+' · 최대 연속 '+p.consecutive+' · 같은 끝수 '+p.last_digit_repeat+'</span>');
    const detail=node('button','lp-detail','패턴 상세 보기');detail.type='button';detail.addEventListener('click',()=>showDetails(nums));
    const info=node('p','lp-note',result.attempts.toLocaleString('ko-KR')+'회 검사 · '+result.elapsed.toFixed(2)+'ms. 이 결과는 일반 추첨 용지와 별도입니다.');
    ui.result.replaceChildren(balls,badges,detail,info);
  }
  function startDraw() {
    cancelWorker();
    const token=requestToken;
    const f=currentFilter();
    if(!root.Worker){ui.result.textContent='이 브라우저는 Web Worker를 지원하지 않아 필터 추첨을 실행할 수 없어요.';return;}
    try{
      normalizeConstraints(f);
      if(!f.ratios.length||f.min>f.max)throw new Error('합계 범위와 홀짝 비율을 확인해 주세요.');
      ui.draw.disabled=true;
      ui.result.textContent='조건을 만족하는 조합 탐색 중… (최대 10,000회)';
      worker=new root.Worker(new URL('pattern_worker.js',scriptURL||document.baseURI));
      worker.onmessage=e=>{
        if(token!==requestToken)return;
        const data=e.data;worker.terminate();worker=null;updatePassage();
        if(data.error)ui.result.textContent=data.error;
        else handleResult(data);
      };
      worker.onerror=()=>{
        if(token!==requestToken)return;
        cancelWorker();updatePassage();ui.result.textContent='필터 계산을 시작하지 못했습니다. 새로고침 후 다시 시도해 주세요.';
      };
      worker.postMessage({filter:f,prev:latest,maxAttempts:10000});
    }catch(e){cancelWorker();updatePassage();ui.result.textContent=e.message;}
  }
  function mount(el) {
    if(!el||ui)return;
    el.classList.add('lotto-pattern-panel');
    html(el,'<header class="lp-head"><h2>패턴 필터</h2><span class="lp-sub">과거 회차 분포 실험</span></header>'+
      '<p class="lp-note">'+DISCLAIMER+'</p>'+
      '<div class="lp-presets" aria-label="필터 프리셋"><button type="button" data-preset="balanced">균형형</button><button type="button" data-preset="rare">희귀형</button><button type="button" data-preset="avoid">인기 회피형</button></div>'+
      '<p class="lp-note">희귀형은 좁은 조건의 탐색 프리셋이며 등급 분류와 다릅니다. 인기 회피형은 생일 숫자·연속·끝수·직전 겹침을 덜 쓰는 대리 지표(85점 이상)일 뿐입니다. 실제 구매자 선택 빈도나 당첨금은 추정하지 못합니다.</p>'+
      '<div class="lp-fields"><fieldset class="lp-sums"><legend>합계 범위</legend><label>최소 <output id="lp-min-out"></output><input type="range" id="lp-min" min="21" max="255" step="1"></label><label>최대 <output id="lp-max-out"></output><input type="range" id="lp-max" min="21" max="255" step="1"></label></fieldset>'+
      '<fieldset class="lp-ratios"><legend>홀짝 비율 (복수 선택)</legend>'+RATIOS.map(x=>'<label><input type="checkbox" value="'+x+'">'+x+'</label>').join('')+'</fieldset>'+
      selector('연속 번호 최대','lp-run',[['0','0 (연속쌍 없음)'],['1','1 (연속쌍 없음)'],['2','2개'],['3','3개'],['any','무제한']])+
      selector('같은 끝수 최대','lp-tail',[['1','1개'],['2','2개'],['3','3개'],['any','무제한']])+
      selector('직전 회차 중복','lp-prev',[['0','0개'],['1','1개'],['2','2개'],['any','무제한']])+
      '<label class="lp-field lp-slider">용지 행 최소 분산 <output id="lp-rows-out"></output><input type="range" id="lp-rows" min="1" max="6" step="1"></label>'+
      '<label class="lp-field lp-check"><input type="checkbox" id="lp-popular">인기 회피 대리점수 85점 이상 + 희귀 등급</label></div>'+
      '<p id="lp-constraints" class="lp-note"></p><p class="lp-rate" id="lp-rate" aria-live="polite"></p><p class="lp-note" id="lp-source"></p>'+
      '<p class="lp-note">관측률은 과거 당첨 조합 중 해당 조건을 충족한 비율이며 가능한 모든 조합의 이론적 비율이 아닙니다.</p>'+
      '<button type="button" class="lp-draw" id="lp-draw">필터 적용 추첨</button><div id="lp-result" class="lp-result" aria-live="polite"></div>');
    const q=id=>el.querySelector('#lp-'+id);
    ui={root:el,min:q('min'),max:q('max'),rows:q('rows'),run:q('run'),tail:q('tail'),prev:q('prev'),minOut:q('min-out'),maxOut:q('max-out'),rowsOut:q('rows-out'),draw:q('draw'),result:q('result'),rate:q('rate'),source:q('source'),constraints:q('constraints')};
    ui.draw.addEventListener('click',startDraw);
    el.querySelectorAll('[data-preset]').forEach(b=>b.addEventListener('click',()=>applyPreset(b.dataset.preset)));
    el.addEventListener('input',e=>{
      if(e.target===ui.min && Number(ui.min.value)>Number(ui.max.value))ui.max.value=ui.min.value;
      if(e.target===ui.max && Number(ui.max.value)<Number(ui.min.value))ui.min.value=ui.max.value;
      invalidate();
    });
    el.addEventListener('change',e=>{if(e.target.tagName==='SELECT')invalidate();});
    // Re-evaluate the current fixed and excluded number controls without altering their behavior.
    document.addEventListener('click',e=>{
      if(e.target.closest&&e.target.closest('#filters'))setTimeout(invalidate,0);
    });
    applyPreset('balanced');
    const p=root.LottoHistory&&typeof root.LottoHistory.load==='function'?root.LottoHistory.load():Promise.resolve({draws:[],fallback:false});
    p.then(data=>{
      historyInfo=data;historyRows=data.draws.slice().sort((a,b)=>a.round-b.round);
      historicalPatterns=historical(historyRows);
      latest=historyRows.length?historyRows[historyRows.length-1].numbers:null;
    }).catch(()=>{historyRows=[];historicalPatterns=[];latest=null;}).finally(()=>{historyReady=true;updatePassage();});
  }
  if(typeof document!=='undefined'){
    const boot=()=>mount(document.getElementById('lottoPatternMount'));
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
    else boot();
  }
  return {analyzePattern,gradePattern,avoidanceScore,historical,preset,passes,passage,detailStats,drawFiltered,renderTicket,mount,refreshConstraints:()=>{if(ui)invalidate();}};
});
