(function(g){
  'use strict';
  const UI=g.RKUI, Data=g.RKData;
  const panels=['compare','history','wishlist','reviews','recommend','community'];
  const labels={compare:'다른 몰 가격',history:'가격 흐름',wishlist:'♡ 찜 · 목표가',reviews:'내 리뷰'};
  const links={compare:()=>g.RKCompare,history:()=>g.RKHistory,wishlist:()=>g.RKWishlist,reviews:()=>g.RKReviews};
  let selected=null, started=false, observer=null, pendingScan=0;
  function toolNav(){const nav=document.getElementById('rk-tools-nav');if(!nav)return;
    nav.addEventListener('click',e=>{const b=e.target.closest('[data-rk-panel]');if(!b)return;const id=b.dataset.rkPanel;if(!panels.includes(id))return;showPanel(selected===id?null:id)});
    document.addEventListener('click',e=>{if(e.target.closest('.mode-btn[data-mode],#wishBtn,#wishClose'))showPanel(null)});
  }
  function showPanel(id){selected=id;panels.forEach(name=>{const section=document.getElementById(name+'-section');if(section)section.hidden=id!==name});
    document.querySelectorAll('#rk-tools-nav [data-rk-panel]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.rkPanel===id)));
    if(!id)return;const target=document.getElementById(id+'-section');if(target){target.scrollIntoView({block:'nearest',behavior:'auto'});if(id==='history')g.RKHistory?.render?.();if(id==='wishlist')g.RKWishlist?.render?.();if(id==='recommend')g.RKRecommend?.render?.()}
  }
  function keyFor(el){if(el.dataset.mall&&el.dataset.id)return el.dataset.mall+':'+el.dataset.id;if(el.dataset.key)return el.dataset.key;
    const a=el.querySelector('a[href*="#m="]');if(!a)return null;try{const h=new URLSearchParams(new URL(a.href,location.href).hash.slice(1));return h.get('m')&&h.get('p')?h.get('m')+':'+h.get('p'):null}catch(_){return null}}
  const selector='.card[data-mall][data-id], .lb-row[data-key], .hr-row';
  function badgeHTML(key){return (g.RKCompare?.badge?.(key)||'')+(g.RKReviews?.badge?.(key)||'')}
  function scan(){pendingScan=0;if(!started)return;document.querySelectorAll(selector).forEach(card=>{const key=keyFor(card);if(!key||!Data.getProduct(key)||card.querySelector(':scope .rk-tool-actions'))return;
      const target=card.querySelector('.info,.lb-main')||card;
      const n=document.createElement('div');n.className='rk-tool-actions';n.dataset.rkKey=key;
      n.innerHTML='<span class="rk-tool-badges">'+badgeHTML(key)+'</span>'+Object.entries(labels).map(([id,label])=>'<button type="button" data-rk-action="'+id+'" data-rk-key="'+UI.escape(key)+'"'+(id==='history'?' hidden':'')+'>'+UI.escape(id==='wishlist'&&g.RKWishlist?.has?.(key)?'♥ 찜 수정':label)+'</button>').join('');
      target.append(n);
      if(observer)observer.observe(n);else verifyHistory(n);
    })}
  async function verifyHistory(el){if(!el.isConnected)return;try{const yes=await g.RKHistory?.has?.(el.dataset.rkKey);if(yes&&el.isConnected)el.querySelector('[data-rk-action="history"]').hidden=false}catch(_){}}
  function queueScan(){if(!pendingScan)pendingScan=setTimeout(scan,90)}
  function refreshBadges(){document.querySelectorAll('.rk-tool-actions').forEach(el=>{el.querySelector('.rk-tool-badges').innerHTML=badgeHTML(el.dataset.rkKey);const wish=el.querySelector('[data-rk-action=wishlist]');if(wish){const on=!!g.RKWishlist?.has?.(el.dataset.rkKey);wish.textContent=on?'♥ 찜 수정':labels.wishlist;wish.setAttribute('aria-pressed',String(on))}})}
  function onClick(e){const b=e.target.closest('[data-rk-action][data-rk-key]');if(b){const id=b.dataset.rkAction;if(!links[id])return;const key=b.dataset.rkKey;e.preventDefault();e.stopPropagation();const api=links[id]();if(!api?.open)return UI.toast('쇼핑 도구를 불러오는 중이에요.');Promise.resolve(api.open(key)).catch(()=>UI.toast('지금은 상품 정보를 불러올 수 없어요.'));return}
    const card=e.target.closest(selector);if(card&&e.target.closest('.card-hit,.lb-name,.lb-thumb,.hr-row a')){const key=keyFor(card);if(key)UI.emit('rk:product-view',{key})}
  }
  async function init(){if(started)return;started=true;toolNav();document.addEventListener('click',onClick,true);
    if('IntersectionObserver'in g)observer=new IntersectionObserver(items=>items.forEach(i=>{if(i.isIntersecting){observer.unobserve(i.target);verifyHistory(i.target)}}),{rootMargin:'100px'});
    new MutationObserver(records=>{if(records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1&&(n.matches?.(selector)||n.querySelector?.(selector)))))queueScan()}).observe(document.querySelector('main')||document.body,{childList:true,subtree:true});
    // Public data may load slowly. Registration and local tools remain useful without it.
    for(const api of [g.RKPWA,g.RKSEO]){try{api?.init?.()}catch(e){console.warn('RK module init',e)}}
    await Data.ready();
    for(const api of [g.RKCompare,g.RKHistory,g.RKWishlist,g.RKReviews,g.RKRecommend,g.RKCommunity]){try{await api?.init?.()}catch(e){console.warn('RK module init',e)}}
    document.addEventListener('rk:data-changed',queueScan);
    for(const event of ['rk:review-changed','rk:wishlist-changed','rk:compare-changed'])document.addEventListener(event,refreshBadges);
    scan();refreshBadges();
    const id=new URLSearchParams(location.search).get('tools');if(panels.includes(id))showPanel(id);
  }
  g.RKInit={init,showPanel,scan,refreshBadges};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(window);
