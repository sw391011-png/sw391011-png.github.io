/* Shared dictionary UI. Existing alarm DOM, DB and storage are left intact. */
(() => {
 'use strict';
 const THEME_KEY='siemens_theme', FONTSIZE_KEY='siemens_fontsize', RECENT_KEY='siemens_recent_searches';
 const themes=['dark','light','high-contrast'], sizes=['normal','large','xlarge'];
 const $=(id)=>document.getElementById(id);
 const esc=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const read=(k,f)=>{try{return localStorage.getItem(k)??f}catch{return f}};
 const write=(k,v)=>{try{localStorage.setItem(k,v);return true}catch{return false}};
 const loadTheme=()=>themes.includes(read(THEME_KEY,''))?read(THEME_KEY,'dark'):(document.documentElement.dataset.theme==='light'?'light':'dark');
 const loadFontsize=()=>sizes.includes(read(FONTSIZE_KEY,''))?read(FONTSIZE_KEY,'normal'):'normal';
 function applyTheme(v){if(!themes.includes(v))v='dark';document.documentElement.dataset.theme=v;document.documentElement.style.colorScheme=v==='light'?'light':'dark';if($('btn-theme')){$('btn-theme').textContent=({dark:'🌙 다크',light:'☀ 라이트','high-contrast':'◐ 고대비'})[v]}}
 function setTheme(v){if(!themes.includes(v))return;write(THEME_KEY,v);write('siemens.theme.v1',JSON.stringify(v==='light'?'light':'dark'));applyTheme(v)}
 function applyFontsize(v){document.documentElement.dataset.fontsize=v;document.querySelectorAll('.fontsize-bar__btn').forEach(b=>{const on=b.dataset.fontsize===v;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))})}
 function setFontsize(v){if(sizes.includes(v)){write(FONTSIZE_KEY,v);applyFontsize(v)}}
 function loadRecentSearches(){try{const a=JSON.parse(read(RECENT_KEY,'[]'));return Array.isArray(a)?a.filter(x=>typeof x==='string').slice(0,10):[]}catch{return[]}}
 function renderRecentSearches(){const el=$('search-recent');if(!el)return;const a=loadRecentSearches();el.hidden=!a.length;el.replaceChildren();if(!a.length)return;const label=document.createElement('span');label.textContent='최근 검색';el.append(label);for(const q of a){const b=document.createElement('button');b.type='button';b.textContent=q;b.addEventListener('click',()=>{$('global-search-input').value=q;window.SiemensSearch.runSearch()});el.append(b)}const b=document.createElement('button');b.type='button';b.textContent='전체 지우기';b.addEventListener('click',clearRecentSearches);el.append(b)}
 function saveRecentSearch(q){q=String(q||'').trim().slice(0,100);if(q)write(RECENT_KEY,JSON.stringify([q,...loadRecentSearches().filter(x=>x.toLowerCase()!==q.toLowerCase())].slice(0,10)));renderRecentSearches()}
 function clearRecentSearches(){write(RECENT_KEY,'[]');renderRecentSearches()}
 let toastTimer;window.Toast={show({type='info',title='',message='',duration=4000}={}){const el=$('dict-toast');if(!el)return;el.className='dict-toast '+(['info','success','warning','error'].includes(type)?type:'info');el.textContent=[title,message].filter(Boolean).join(' · ');el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,Math.min(Math.max(duration,500),10000))},dismiss(){if($('dict-toast'))$('dict-toast').hidden=true}};
 const labelMap={family:'제품군',series:'시리즈',tagline:'요약',overview:'개요',pros:'장점',cons:'제약·단점',languages:'지원 언어',communication:'지원 통신',models:'개별 모델',specs:'사양',migration:'마이그레이션',workMemory:'작업 메모리',loadMemory:'로드 메모리',mlfb:'주문번호',io:'I/O',ports:'포트',features:'특징',useCase:'활용',fullName:'정식 이름',korean:'한글명',description:'설명',whenToUse:'언제 사용하는가',supportedCPU:'지원 CPU (판본 확인)',syntax:'문법',examples:'예시',parameters:'파라미터',ladSymbol:'LAD 기호',ladExample:'LAD 예시',sclExample:'SCL 예시',notes:'실무 팁·주의',size:'크기',sizeBytes:'바이트',context:'적용 블록·CPU',verified:'공식 문서 확인',sourceUrl:'출처',slot:'슬롯',step:'단계',offset:'오프셋',access:'접근',functionCode:'기능 코드',dataType:'데이터 타입',function:'기능',data:'데이터',size:'크기',range:'범위',example:'예시',speed:'속도',distance:'거리',topology:'토폴로지',cable:'케이블',configuration:'구성·확인 절차',useCases:'활용 사례',addressMap:'주소 체계',positions:'상태',trigger:'발생 조건',priority:'우선순위',behavior:'동작',symptom:'증상',causes:'원인 후보',solutions:'확인 방법',relatedOB:'관련 OB',steps:'단계',bestFor:'적용 대상',duration:'예상 소요',tips:'팁',whenToUse:'사용 시점',keyFacts:'핵심 특징',memoryBehavior:'메모리',invocation:'호출',commonOBs:'주요 OB',interface:'인터페이스',types:'종류',fix:'확인 및 해결',cause:'원인',meaning:'의미',action:'확인 사항',state:'상태',runStop:'RUN/STOP',error:'ERROR',maint:'MAINT',score:'점수',source:'공식 문서',sources:'공식 문서',color:'색상',isNormal:'정상 상태',desc:'설명',type:'유형',code:'코드',hex:'16진수',title:'제목',id:'ID',name:'이름',label:'라벨',recommend:'추천',reason:'이유',key:'단축키',supported:'지원',status:'상태',note:'주의',value:'값'};
 const codeFields=new Set(['code','syntax','example','sclExample','ladExample','diagram']);
 const omit=new Set(['id','name','title','icon','color','category','tone','source','sources','sourceUrl','sourceRefs','references','sourceIds','isNormal','sizeBytes']);
 const supported=v=>v===true?'지원':v===false?'미지원':v===null?'모델별 확인':String(v??'—');
 function link(v){if(typeof v!=='string')return '';try{const u=new URL(v);if(u.protocol!=='https:')return '';return '<a href="'+esc(u.href)+'" target="_blank" rel="noopener noreferrer">공식 문서 ↗</a>'}catch{return ''}}
 function code(v){return '<div class="dict-code-block"><button type="button" data-copy-code>복사</button><pre><code>'+esc(v)+'</code></pre></div>'}
 function value(v,key=''){
  if(v==null)return '<span class="dict-muted">모델·판본 확인</span>';
  if(codeFields.has(key)&&typeof v==='string'&&v.length>0&&(v.includes('\n')||key!=='code'))return code(v);
  if(typeof v==='boolean')return esc(supported(v));
  if(typeof v==='number'||typeof v==='string')return esc(v);
  if(Array.isArray(v)){if(!v.length)return '—';if(v.every(x=>typeof x!=='object'||x===null))return '<ul>'+v.map(x=>'<li>'+value(x)+'</li>').join('')+'</ul>';return '<div class="dict-subgrid">'+v.map(x=>typeof x==='object'&&x?'<article class="dict-subcard">'+(x.name||x.title||x.id?'<h4>'+esc(x.name||x.title||x.id)+'</h4>':'')+fields(x):value(x)).join('')+'</div>'}
  if(Object.keys(v).length&&Object.values(v).every(x=>typeof x!=='object'||x===null))return table(['항목','내용'],Object.entries(v).map(([k,x])=>[labelMap[k]||k,supported(x)]));
  return fields(v)
 }
 function sources(obj){const urls=new Set();function collect(v){if(typeof v==='string'){if(/^https:\/\//i.test(v))urls.add(v)}else if(Array.isArray(v))v.forEach(collect);else if(v&&typeof v==='object')Object.values(v).forEach(collect)};for(const k of ['source','sources','sourceUrl','sourceRefs','references','sourceIds'])collect(obj?.[k]);return [...urls].map(link).filter(Boolean).join(' · ')}
 function fields(o){return Object.entries(o||{}).filter(([k,v])=>!omit.has(k)&&v!==''&&v!==undefined).map(([k,v])=>'<div class="dict-field"><h4>'+esc(labelMap[k]||k)+'</h4><div>'+value(v,k)+'</div></div>').join('')+(sources(o)?'<p class="dict-sources">'+sources(o)+'</p>':'')}
 function table(cols,rows){return '<div class="dict-table-wrap" tabindex="0" role="region" aria-label="비교 표"><table class="dict-spec-table"><thead><tr>'+cols.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((x,i)=>i===0?'<th scope="row">'+esc(supported(x))+'</th>':'<td>'+esc(supported(x))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}
 function comparison(c){return c?.rows?.length?'<h3>'+esc(c.title||'비교 표')+'</h3>'+table(c.columns||[],c.rows):''}
 function items(a){return Array.isArray(a)?a:Object.entries(a||{}).map(([id,x])=>({...x,id:x.id??id}))}
 function sectionHead(title,desc){return '<h2 class="dict-title">'+esc(title)+'</h2><p class="dict-muted">'+esc(desc)+'</p>'}
 function card(item,action){const title=item.name||item.title||item.id||'항목';const desc=item.tagline||item.korean||item.description||item.overview||item.symptom||item.desc||'';const tone=['success','warning','error','info'].includes(item.tone)?' is-'+item.tone:'';return '<button type="button" class="dict-card'+tone+'" data-open="'+esc(action)+'"><span class="dict-icon">'+esc(item.icon||'▤')+'</span><strong>'+esc(title)+'</strong><span>'+esc(String(desc).slice(0,180))+'</span><span class="dict-muted">상세 보기 →</span></button>'}
 function cards(list,action){return '<div class="dict-grid">'+list.map((x,i)=>card(x,action(x,i))).join('')+'</div>'}
 function detailList(list){return '<div class="dict-grid">'+list.map(x=>'<article class="dict-subcard"><h3>'+esc(x.icon||'')+' '+esc(x.title||x.name||x.id||'')+'</h3>'+fields(x)+'</article>').join('')+'</div>'}
 let returnFocus=null;
 function openModal(title,body){const d=$('dict-modal');if(!d)return;returnFocus=document.activeElement;d.querySelector('h2').textContent=title;d.querySelector('.dict-modal-body').innerHTML=body;if(!d.open)d.showModal();d.querySelector('[data-close]').focus()}
 function closeModal(){const d=$('dict-modal');if(d?.open)d.close()}
 function modalItem(item,extra=''){if(!item)return;openModal(item.name||item.title||item.id||'상세',fields(item)+extra+'<p class="dict-disclaimer">교육·참고 자료입니다. 실제 설비의 변경·다운로드·진단은 해당 모델의 공식 문서와 현장 안전 절차를 따르세요.</p>')}
 function init(){
  applyTheme(loadTheme());applyFontsize(loadFontsize());renderRecentSearches();
  document.querySelectorAll('.fontsize-bar__btn').forEach(b=>b.addEventListener('click',()=>setFontsize(b.dataset.fontsize)));
  $('btn-theme')?.addEventListener('click',()=>setTheme(themes[(themes.indexOf(loadTheme())+1)%themes.length]));
  $('themeBtn')?.addEventListener('click',e=>{e.stopImmediatePropagation();setTheme(themes[(themes.indexOf(loadTheme())+1)%themes.length])},{capture:true});
  $('dict-chips')?.addEventListener('click',e=>{const b=e.target.closest('.search-chip');if(!b)return;document.querySelectorAll('#dict-chips .search-chip').forEach(x=>{const on=x===b;x.classList.toggle('active',on);x.setAttribute('aria-pressed',String(on))});document.dispatchEvent(new CustomEvent('search:category-change',{detail:{category:b.dataset.cat}}))});
  $('global-search-input')?.addEventListener('input',e=>{$('global-search-clear').hidden=!e.target.value});
  $('global-search-clear')?.addEventListener('click',()=>{$('global-search-input').value='';$('global-search-clear').hidden=true;window.SiemensNav.showHome();$('global-search-input').focus()});
  const d=$('dict-modal');d?.addEventListener('click',async e=>{if(e.target===d||e.target.closest('[data-close]'))closeModal();const b=e.target.closest('[data-copy-code]');if(b){const txt=b.parentElement.querySelector('code').textContent;try{await navigator.clipboard.writeText(txt);Toast.show({type:'success',message:'코드를 복사했어요'})}catch{const r=document.createRange();r.selectNodeContents(b.parentElement.querySelector('code'));const s=getSelection();s.removeAllRanges();s.addRange(r);Toast.show({type:'warning',message:'선택한 코드를 직접 복사해 주세요'})}}});
  d?.addEventListener('close',()=>{if(returnFocus?.isConnected)returnFocus.focus()});
 }
 window.SiemensInit={init,loadTheme,setTheme,applyTheme,loadFontsize,setFontsize,applyFontsize,loadRecentSearches,saveRecentSearch,clearRecentSearches,renderRecentSearches,THEME_KEY,FONTSIZE_KEY,RECENT_KEY};
 window.SiemensUI={$,esc,items,fields,table,comparison,sectionHead,card,cards,detailList,openModal,closeModal,modalItem,sources,value};
})();
