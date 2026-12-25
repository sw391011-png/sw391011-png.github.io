/* 추천 UI는 열었을 때만 원자료를 읽는다. 문자열은 DOM textContent로 넣는다. */
(function (root) {
  'use strict';
  const modes=[['rise','급상승'],['budget','1만원 이하'],['drop','가격 하락']];
  const empty={
    rise:'확인된 순위 상승 상품이 없어요.',
    budget:'대표 랭킹 1위 중 확인된 1만원 이하 상품이 없어요.',
    drop:'연속된 두 날의 실제 가격 관측으로 확인된 인하 상품이 없어요.'
  };
  const won=n=>n.toLocaleString('ko-KR')+'원';
  function el(tag,cls,txt) {
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(txt!==undefined)node.textContent=txt;
    return node;
  }
  function localTime(value) {
    try{return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value));}
    catch(_){return '';}
  }
  function detailHref(url) {
    try {
      const u=new URL(url);
      if(u.origin==='https://sw391011-png.github.io'&&u.pathname==='/rankingking/'&&u.hash.startsWith('#'))
        return u.pathname+u.hash;
    } catch(_) {}
    return '';
  }
  function mount(container){
    if(!container || container.dataset.rkPicksMounted==='1')return;
    container.dataset.rkPicksMounted='1';
    const desc=el('p','rk-growth-picks__intro','쇼핑몰 랭킹과 수집된 가격 기록에서 실제 확인된 상품만 모았어요.');
    const controls=el('div','rk-growth-picks__controls');
    controls.setAttribute('role','group');controls.setAttribute('aria-label','추천 기준');
    const status=el('p','rk-growth-picks__status');
    status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const list=el('ul','rk-growth-picks__list');
    const note=el('p','rk-growth-picks__note');
    const retry=el('button','rk-growth-picks__retry','다시 불러오기');
    retry.type='button';retry.hidden=true;
    container.replaceChildren(desc,controls,status,list,note,retry);
    let active='rise',seq=0;
    const buttons={};
    function rowNode(row,mode) {
      const item=el('li','rk-growth-picks__item');
      const body=el('div','rk-growth-picks__body');
      const href=detailHref(row.detailUrl);
      const name=el(href?'a':'span','rk-growth-picks__name',row.name);
      if(href) {name.href=href;name.setAttribute('aria-label',row.name+' 상세 보기');}
      const meta=el('p','rk-growth-picks__meta',row.label+' · '+row.tabLabel+' '+row.rank+'위'+
        (localTime(row.updatedAt)?' · '+localTime(row.updatedAt)+' KST 수집':''));
      body.append(name,meta);
      if(row.category)body.append(el('p','rk-growth-picks__category',row.category));
      const price=el('div','rk-growth-picks__facts');
      price.append(el('strong','rk-growth-picks__price',won(row.price)));
      if(mode==='rise')price.append(el('span','rk-growth-picks__change',row.prevRank+'위 → '+row.rank+'위 (+'+row.delta+')'));
      if(mode==='drop'){
        price.append(el('span','rk-growth-picks__old',row.previousDate.slice(5)+' '+won(row.previousPrice)));
        price.append(el('span','rk-growth-picks__change','−'+row.dropPercent.toFixed(1)+'%'));
      }
      item.append(body,price);
      return item;
    }
    async function load(mode){
      active=mode;const request=++seq;
      for(const k of Object.keys(buttons))buttons[k].setAttribute('aria-pressed',k===mode?'true':'false');
      status.textContent='데이터를 불러오는 중이에요…';
      list.replaceChildren();note.textContent='';retry.hidden=true;list.setAttribute('aria-busy','true');
      try{
        if(!root.RKGrowthData || typeof root.RKGrowthData.getPicks!=='function')throw Error('추천 데이터를 불러오지 못했습니다');
        const result=await root.RKGrowthData.getPicks(mode);
        if(request!==seq)return;
        list.setAttribute('aria-busy','false');
        const dataDate=result.date;
        const isToday=root.RKGrowthData.kstDay(new Date().toISOString())===dataDate;
        const dateLabel=(isToday?'오늘 집계':'최근 집계')+' · '+dataDate+' (한국시간)';
        status.textContent=result.rows.length?dateLabel+' · '+result.rows.length+'개 확인'+
          (result.partial?' (일부 자료만 확인)':''):dateLabel+' · '+empty[mode];
        if(result.partial&&!result.rows.length)status.textContent+=' 일부 자료를 확인하지 못했어요.';
        note.textContent=result.note+' 실제 결제가는 공식몰에서 확인하세요.';
        for(const row of result.rows)list.append(rowNode(row,mode));
      }catch(error){
        if(request!==seq)return;
        list.setAttribute('aria-busy','false');
        status.textContent='추천 데이터를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.';
        retry.hidden=false;
      }
    }
    for(const [key,label] of modes){
      const b=el('button','rk-growth-picks__tab',label);b.type='button';b.addEventListener('click',()=>load(key));
      controls.append(b);buttons[key]=b;
    }
    retry.addEventListener('click',()=>load(active));
    load(active);
  }
  root.RKGrowthPicks={mount};
})(window);
