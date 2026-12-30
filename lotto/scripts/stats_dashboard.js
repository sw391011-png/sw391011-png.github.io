/* Lotto 6/45 historical statistics. No external chart library or API. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') {
    root.LottoDashboard = api;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', api.mount, { once: true });
    else api.mount();
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const nums = Array.from({ length: 45 }, (_, i) => i + 1);
  const sections = [[1,10],[11,20],[21,30],[31,40],[41,45]];
  const mean = arr => arr.length ? arr.reduce((a,b) => a+b, 0) / arr.length : null;
  const pct = v => Number.isFinite(v) ? v.toFixed(1) + '%' : '—';
  const f1 = v => Number.isFinite(v) ? v.toFixed(1) : '—';
  const RANGE = ['10','30','50','100','all'];
  const DISCLAIMER = '모든 통계는 과거 데이터 기반 참고 자료입니다. 특정 번호의 과거 출현 빈도가 미래 당첨 확률에 영향을 주지 않습니다. 로또는 매 회차 독립적인 추첨입니다.';

  // Input is a validated, ascending selection of rounds, not the full source.
  function number_frequency(draws) {
    const counts = Array(46).fill(0);
    draws.forEach(d => d.numbers.forEach(n => counts[n]++));
    return nums.map(number => ({ number, count: counts[number] }));
  }
  function number_gap(draws) {
    const visits = Array.from({ length: 46 }, () => []);
    draws.forEach(d => d.numbers.forEach(n => visits[n].push(d.round)));
    const end = draws.length ? draws[draws.length - 1].round : null;
    return nums.map(number => {
      const rounds = visits[number], last = rounds.length ? rounds[rounds.length - 1] : null;
      const gaps = rounds.slice(1).map((r,i) => r - rounds[i]);
      return { number, count: rounds.length, lastRound: last, gap: end === null ? null : last === null ? draws.length : end-last,
        censored: last === null && end !== null, averageGap: mean(gaps) };
    });
  }
  function pair_frequency(draws, sort = 'count') {
    const pairs = new Map();
    draws.forEach(d => {
      const arr = [...d.numbers].sort((a,b) => a-b);
      for (let i=0;i<5;i++) for (let j=i+1;j<6;j++) {
        const a=arr[i], b=arr[j], key=a*46+b;
        let p=pairs.get(key);
        if (!p) { p={ a,b,count:0,lastRound:0 }; pairs.set(key,p); }
        p.count++; p.lastRound=d.round;
      }
    });
    const result=[...pairs.values()].map(p=>({...p, rate: p.count/draws.length*100}));
    const tie = (a,b) => a.a-b.a || a.b-b.b;
    result.sort(sort === 'recent' ? (a,b)=>b.lastRound-a.lastRound || b.count-a.count || tie(a,b) : (a,b)=>b.count-a.count || b.lastRound-a.lastRound || tie(a,b));
    return result.slice(0,10);
  }
  function section_distribution(draws) {
    const counts=[0,0,0,0,0];
    draws.forEach(d=>d.numbers.forEach(n=>counts[Math.floor((n-1)/10)]++));
    return sections.map(([from,to],i)=>{
      const expected=(to-from+1)/45*100;
      const actual=draws.length ? counts[i]/(draws.length*6)*100 : null;
      return { from,to,count:counts[i], actual, expected, difference:actual===null?null:actual-expected };
    });
  }
  function sum_trend(draws) {
    return draws.slice(-30).map(d=>({round:d.round, sum:d.numbers.reduce((a,b)=>a+b,0)}));
  }
  function odd_even_trend(draws) {
    return draws.map(d=>{const odd=d.numbers.filter(n=>n%2===1).length; return {round:d.round, odd, even:6-odd};});
  }
  function periodFromQuery(search) {
    const query = new URLSearchParams(search || '');
    const a=query.get('from'),b=query.get('to');
    if (/^\d+$/.test(a || '') && /^\d+$/.test(b || '') && Number(a)>0 && Number(b)>=Number(a) && Number.isSafeInteger(Number(a)) && Number.isSafeInteger(Number(b))) return {range:'custom',from:Number(a),to:Number(b)};
    const r=query.get('range'); return {range:RANGE.includes(r)?r:'50'};
  }
  function selectPeriod(draws, period) {
    if (period.range==='custom') return draws.filter(d=>d.round>=period.from && d.round<=period.to);
    if (period.range==='all') return draws.slice();
    return draws.slice(-Number(period.range));
  }
  function periodQuery(base,period) {
    const q=new URLSearchParams(base || '');
    q.delete('range');q.delete('from');q.delete('to');
    if(period.range==='custom'){q.set('from',period.from);q.set('to',period.to);} else q.set('range',period.range);
    return q.toString();
  }
  function colorHeat(t) {
    const a=t<=.5?[57,66,69]:[242,169,59],b=t<=.5?[242,169,59]:[248,113,113];
    const v=t<=.5?t*2:(t-.5)*2;
    const rgb=a.map((n,i)=>Math.round(n+(b[i]-n)*v));
    const linear=rgb.map(n=>{n/=255;return n<=.04045?n/12.92:Math.pow((n+.055)/1.055,2.4);});
    const lum=linear[0]*.2126+linear[1]*.7152+linear[2]*.0722;
    return { background:'rgb('+rgb.join(',')+')', ink:lum>.179?'#000':'#fff' };
  }
  const topText = list => list.map(x=>`${x.number}번 ${x.count}회`).join(' · ');
  const heatCells = frequency => {
    const max=Math.max(1,...frequency.map(x=>x.count));
    return frequency.map(x=>{
      const t=x.count/max, color=colorHeat(t);
      const row=Math.floor((x.number-1)/5)+1,col=(x.number-1)%5+1;
      return `<button type="button" data-ld-number="${x.number}" aria-label="번호 ${x.number}, 출현 ${x.count}회" class="ld-heatcell" style="--ld-cell:${color.background};--ld-ink:${color.ink}" data-row="${row}" data-column="${col}"><strong>${x.number}</strong><small>${x.count}회</small></button>`;
    }).join('');
  };
  const help = '<p class="ld-muted">번호별 출현 횟수이며 보너스 번호는 포함하지 않아요.</p>';
  const roundLabel = d => d.length ? `최근 ${d.length}회차 (${d[0].round}~${d[d.length-1].round}회)` : '선택 범위에 데이터 없음';
  function svgChart(data, kind) {
    if(!data.length) return '<p class="ld-muted">표시할 회차가 없습니다.</p>';
    const s=kind==='sum', values=data.map(d=>s?d.sum:d.odd), avg=mean(values), width=360, height=240;
    const left=40,right=12, top=10,bottom=32, w=width-left-right,h=height-top-bottom;
    // Fixed, honest y-domain: all six-number sums range 21..255; use 0..270 for tick labels.
    const yMax=s?270:6, y=v=>top+h-(v/yMax)*h;
    const step=w/data.length, x=i=>left+step*(i+.5);
    const ticks=s?[0,60,120,180,240]:[0,1,2,3,4,5,6];
    const labels = ticks.map(v=>`<line x1="${left}" y1="${y(v)}" x2="${width-right}" y2="${y(v)}" class="ld-gridline"/><text x="${left-6}" y="${y(v)+4}" text-anchor="end">${v}</text>`).join('');
    const marks = data.map((d,i)=> i===0 || i===data.length-1 || (i%Math.ceil(data.length/5)===0 && i<data.length-2) ? `<text x="${x(i)}" y="${height-10}" text-anchor="${i===0?'start':i===data.length-1?'end':'middle'}">${d.round}</text>`:'').join('');
    const draw=s?`<polyline points="${values.map((v,i)=>`${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="#F2A93B" stroke-width="2.5"/>${values.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="3.3" fill="#F2A93B"><title>${data[i].round}회 합계 ${v}</title></circle>`).join('')}`:data.map((d,i)=>{
      const bw=Math.max(1,step*.7), px=x(i)-bw/2;
      return `<g><title>${d.round}회 홀수 ${d.odd}, 짝수 ${d.even}</title><rect x="${px}" y="${y(d.odd)}" width="${bw}" height="${h*d.odd/6}" fill="#F2A93B"/><rect x="${px}" y="${y(6)}" width="${bw}" height="${h*d.even/6}" fill="#4ADE80"/></g>`;
    }).join('');
    const label=s?`합계 추이 ${data[0].round}~${data[data.length-1].round}회, 평균 ${f1(avg)}, 최솟값 ${Math.min(...values)}, 최댓값 ${Math.max(...values)}`:`홀짝 추이 ${data[0].round}~${data[data.length-1].round}회, 평균 홀수 ${f1(avg)}개 짝수 ${f1(6-avg)}개`;
    return `<svg class="ld-trend-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="${label}"><title>${label}</title>${labels}${draw}<line x1="${left}" x2="${width-right}" y1="${y(avg)}" y2="${y(avg)}" stroke="#F0F4F5" stroke-width="1.5" stroke-dasharray="6 4"/>${marks}</svg><p class="ld-muted">${label.slice(label.indexOf(',')+1).trim()}. 점선: 평균${s?' 합계':' 홀수 개수'}.${s?'':' <span class="ld-key-odd">■</span> 홀수 <span class="ld-key-even">■</span> 짝수'}</p>`;
  }
  function createCard(title, id) {
    return `<section class="ld-card" aria-labelledby="ld-title-${id}"><h3 id="ld-title-${id}">${title}</h3><p class="ld-basis" data-ld-basis></p><div id="ld-body-${id}"></div></section>`;
  }
  function renderDashboard(host, draws, sort, opts) {
    const start=performance.now(), frequency=number_frequency(draws), gaps=number_gap(draws), dist=section_distribution(draws), sum=sum_trend(draws), odd=odd_even_trend(draws).slice(-30);
    const top=[...frequency].sort((a,b)=>b.count-a.count||a.number-b.number).slice(0,5);
    const bottom=[...frequency].sort((a,b)=>a.count-b.count||a.number-b.number).slice(0,5);
    host.querySelectorAll('[data-ld-basis]').forEach(e=>{e.textContent='기준: '+(opts.range==='custom'&&draws.length?`${draws.length}회 (${draws[0].round}~${draws[draws.length-1].round}회)`:roundLabel(draws));});
    const body=id=>host.querySelector('#ld-body-'+id);
    if (!draws.length) {
      ['frequency','gap','pair','section','trend'].forEach(id=>{body(id).innerHTML='<p class="ld-muted">선택 범위에 데이터가 없습니다. 다른 회차를 선택해 주세요.</p>';});
      return { elapsed:performance.now()-start, gaps, frequency };
    }
    body('frequency').innerHTML=`<p class="ld-rank"><strong>최다 TOP 5</strong> ${topText(top)}</p><p class="ld-rank"><strong>최소 TOP 5</strong> ${topText(bottom)}</p><div class="ld-heat" role="group" aria-label="45개 번호별 출현 빈도">${heatCells(frequency)}</div><div class="ld-heatlegend"><span>적게</span><i></i><span>많이</span></div>${help}`;
    const cold=[...gaps].sort((a,b)=>b.gap-a.gap||Number(b.censored)-Number(a.censored)||a.number-b.number);
    const max=Math.max(1,...cold.map(x=>x.gap));
    body('gap').innerHTML=`<p class="ld-muted">오래 안 나온 번호가 다음에 나올 가능성이 높지는 않습니다.</p><div class="ld-coldlist" role="group" aria-label="선택 기간 기준 번호별 마지막 출현 이후 경과 회차">${cold.slice(0,10).map(x=>gapRow(x,max,true)).join('')}</div><details class="ld-details"><summary>나머지 35개 번호 보기</summary><div class="ld-coldlist">${cold.slice(10).map(x=>gapRow(x,max,false)).join('')}</div></details><p class="ld-muted">≥ 표시는 선택 기간에서 한 번도 관측되지 않아 정확한 미출현 회차를 알 수 없음을 뜻해요.</p>`;
    renderPairs(host,draws,sort);
    body('section').innerHTML=`<div class="ld-dist" role="img" aria-label="구간별 출현 비율: ${dist.map(d=>`${d.from}~${d.to}번 ${pct(d.actual)}, 이론 ${pct(d.expected)}`).join('; ')}">${dist.map(d=>`<div class="ld-dist-row"><div class="ld-dist-meta"><strong>${d.from}~${d.to}번</strong> 실측 ${pct(d.actual)} · 이론 ${pct(d.expected)} <b class="${d.difference>=0?'ld-plus':'ld-minus'}">${d.difference>0?'+':''}${f1(d.difference)}%p</b></div><div class="ld-track"><i style="width:${Math.min(100,d.actual)}%"></i><span class="ld-baseline" style="left:${d.expected}%"></span></div></div>`).join('')}</div><p class="ld-muted">이론적 기준: 구간 내 번호 수 ÷ 45 (마지막 구간은 5개 번호). 흰 표식은 이론값입니다.</p>`;
    body('trend').innerHTML=`<h4>합계 추이 · 최근 최대 30회</h4>${svgChart(sum,'sum')}<h4>홀짝 비율 추이 · 최근 최대 30회</h4>${svgChart(odd,'odd')}`;
    return {elapsed:performance.now()-start,gaps,frequency};
  }
  function gapRow(x,max,highlight) {
    const value=(x.censored?'≥ ':'')+x.gap+'회';
    return `<div class="ld-gaprow${highlight?' ld-highlight':''}" aria-label="${x.number}번, ${x.censored?'최소 ':''}${x.gap}회 미출현"><strong>${x.number}번</strong><span class="ld-gaptrack"><i style="width:${x.gap/max*100}%"></i></span><span>${value}</span></div>`;
  }
  function renderPairs(host,draws,sort) {
    const pairs=pair_frequency(draws,sort),body=host.querySelector('#ld-body-pair');
    body.innerHTML=`<label class="ld-sort">정렬 <select id="ld-pair-sort" aria-label="번호 쌍 정렬"><option value="count"${sort==='count'?' selected':''}>동반 횟수</option><option value="recent"${sort==='recent'?' selected':''}>최근순</option></select></label><div class="ld-tablewrap"><table><caption class="ld-sr">번호 쌍 동반 출현 상위 10개</caption><thead><tr><th scope="col">번호 쌍</th><th scope="col">동반</th><th scope="col">최근 회차</th><th scope="col">동반률</th></tr></thead><tbody>${pairs.map(p=>`<tr><th scope="row">${p.a} · ${p.b}</th><td>${p.count}회</td><td>${p.lastRound}회</td><td>${pct(p.rate)}</td></tr>`).join('')}</tbody></table></div><p class="ld-muted">동반률 = 두 번호가 함께 나온 회차 ÷ 선택한 전체 회차.</p>`;
  }
  function mount() {
    const host=document.getElementById('lottoDashboardMount');
    if (!host||host.dataset.ldMounted==='1') return;
    host.dataset.ldMounted='1';host.classList.add('lotto-dashboard');
    host.innerHTML=`<div class="ld-sticky"><h2>통계 대시보드</h2><p class="ld-notice">${DISCLAIMER}</p><div class="ld-filter" role="group" aria-label="회차 기간"><div class="ld-preset">${RANGE.map(r=>`<button type="button" data-ld-range="${r}" aria-pressed="false">${r==='all'?'전체':r+'회'}</button>`).join('')}</div><form class="ld-custom"><label for="ld-from">시작 회차</label><input id="ld-from" type="number" min="1" step="1" inputmode="numeric" required><label for="ld-to">끝 회차</label><input id="ld-to" type="number" min="1" step="1" inputmode="numeric" required><button type="submit">조회</button></form><p id="ld-filter-msg" class="ld-muted" role="status" aria-live="polite"></p><p id="ld-loading" class="ld-loading" role="status" hidden><span aria-hidden="true"></span>통계를 계산하는 중…</p></div></div><div class="ld-cards">${createCard('1. 번호별 출현 빈도','frequency')}${createCard('2. 미출현 현황','gap')}${createCard('3. 번호 쌍 동반 출현 TOP 10','pair')}${createCard('4. 구간 분포','section')}${createCard('5. 합계·홀짝 추이','trend')}</div><dialog class="ld-dialog" id="ld-number-dialog" aria-labelledby="ld-number-title"><div class="ld-dialog-inner"><h3 id="ld-number-title"></h3><p id="ld-number-body"></p><form method="dialog"><button type="submit">닫기</button></form></div></dialog>`;
    const filter=host.querySelector('.ld-filter'), loading=host.querySelector('#ld-loading'), message=host.querySelector('#ld-filter-msg'), from=host.querySelector('#ld-from'),to=host.querySelector('#ld-to'), dialog=host.querySelector('#ld-number-dialog');
    let state, period=periodFromQuery(window.location.search), sort='count', current=null, serial=0, lastFocus=null;
    const raf=fn=>window.requestAnimationFrame(fn);
    const updateURL=()=>{
      const query=periodQuery(window.location.search,period);
      window.history.replaceState(window.history.state,'',window.location.pathname+(query?'?'+query:'')+window.location.hash);
    };
    function refresh(saveURL) {
      if(!state) return;
      const version=++serial;
      const draws=selectPeriod(state.draws,period);
      if(saveURL) updateURL();
      filter.querySelectorAll('[data-ld-range]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.ldRange===period.range)));
      if(period.range==='custom'){from.value=period.from;to.value=period.to;}else if(draws.length){from.value=draws[0].round;to.value=draws[draws.length-1].round;}
      const source=state.fallback?'내장 스냅샷 (최신 정보 아닐 수 있음)':'과거 회차 JSON';
      message.textContent=source+' · '+(draws.length?`${draws.length}개 회차 (${draws[0].round}~${draws[draws.length-1].round}회)`:'해당 범위에 데이터 없음');
      loading.hidden=draws.length<100;
      host.querySelector('.ld-cards').setAttribute('aria-busy','true');
      const run=()=>{
        if(version!==serial) return;
        try { current=renderDashboard(host,draws,sort,period);current.draws=draws;host.dataset.ldRenderMs=current.elapsed.toFixed(3); }
        finally { loading.hidden=true;host.querySelector('.ld-cards').setAttribute('aria-busy','false'); }
      };
      // Two frames allow the loading indicator to paint before large render.
      if(draws.length>=100) raf(()=>raf(run)); else raf(run);
    }
    host.addEventListener('click',e=>{
      const btn=e.target.closest('[data-ld-range]');
      if(btn){period={range:btn.dataset.ldRange};refresh(true);return;}
      const cell=e.target.closest('[data-ld-number]');
      if(!cell||!current||!current.draws.length) return;
      const row=current.gaps.find(x=>x.number===Number(cell.dataset.ldNumber));
      if(!row)return;
      lastFocus=cell;
      host.querySelector('#ld-number-title').textContent=`${row.number}번 상세 기록`;
      host.querySelector('#ld-number-body').textContent=`선택 기간 출현 ${row.count}회 · 마지막 출현 ${row.lastRound===null?'기간 내 없음':row.lastRound+'회'} · 경과 ${row.censored?'최소 ':''}${row.gap}회 · 실제 출현 사이 평균 간격 ${row.averageGap===null?'두 번 이상 출현 시 계산':f1(row.averageGap)+'회차'}`;
      if(typeof dialog.showModal==='function') dialog.showModal(); else dialog.setAttribute('open','');
    });
    dialog.addEventListener('close',()=>{if(lastFocus)lastFocus.focus();});
    host.querySelector('.ld-custom').addEventListener('submit',e=>{
      e.preventDefault();if(!state)return;
      const a=Number(from.value),b=Number(to.value);
      if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<1||b<a){message.textContent='시작·끝 회차를 올바른 순서로 입력해 주세요.';return;}
      period={range:'custom',from:a,to:b};refresh(true);
    });
    host.addEventListener('change',e=>{if(e.target.id==='ld-pair-sort'&&current){sort=e.target.value==='recent'?'recent':'count';renderPairs(host,current.draws,sort);host.querySelector('#ld-pair-sort')?.focus();}});
    window.addEventListener('popstate',()=>{period=periodFromQuery(window.location.search);refresh(false);});
    loading.hidden=false;
    if(!window.LottoHistory||typeof window.LottoHistory.load!=='function'){loading.hidden=true;message.textContent='통계 데이터 모듈을 불러오지 못했습니다.';return;}
    window.LottoHistory.load().then(result=>{
      if(!result||!Array.isArray(result.draws)||!result.draws.length)throw Error('empty');
      state=result;refresh(false);
    }).catch(()=>{loading.hidden=true;message.textContent='과거 회차 데이터를 불러오지 못했습니다. 다시 시도해 주세요.';});
  }
  return { number_frequency,number_gap,pair_frequency,section_distribution,sum_trend,odd_even_trend,periodFromQuery,selectPeriod,periodQuery,mount,renderDashboard };
});
