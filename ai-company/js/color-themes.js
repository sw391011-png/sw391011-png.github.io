(function(){
'use strict';
const H=window.AicoStatsCommon,C=window.CategoryColors,KEY='aico_color_themes',ACTIVE='aico_active_theme',MAX=6;
const theme=(id,name,colors)=>({id:'theme-'+id,name,colors,builtin:true});
const BUILTIN_THEMES=[
 theme('default','기본',null),
 theme('pastel','파스텔',{permission:'#F6A6B2',schedule:'#E9C98A',priority:'#F9C3A0',data:'#A8D0EF',other:'#BFC4CF'}),
 theme('neon','네온',{permission:'#FF4F87',schedule:'#FCF34B',priority:'#FF963F',data:'#22E5FF',other:'#AC8BFF'}),
 theme('mono','모노',{permission:'#D9D9D9',schedule:'#BDBDBD',priority:'#9EA3A9',data:'#777F89',other:'#61707F'}),
 theme('warm','웜',{permission:'#F06449',schedule:'#C9A441',priority:'#F6B456',data:'#BA8F68',other:'#AF9990'})
];
function normalizeTheme(o){if(!o||!H.safeId(o.id)||o.id.startsWith('theme-')||!H.name(o.name)||!o.colors||typeof o.colors!=='object'||Array.isArray(o.colors))return null;const ids=Object.keys(window.ExcludedCategories.REASON_CATEGORIES);if(Object.keys(o.colors).some(id=>!ids.includes(id)||!C.validHex(o.colors[id])))return null;return {id:o.id,name:H.name(o.name),colors:Object.fromEntries(Object.entries(o.colors).map(([k,v])=>[k,v.toUpperCase()])),builtin:false};}
function loadCustomThemes(){return H.arr(H.get(KEY,[])).map(normalizeTheme).filter(Boolean).slice(0,MAX);}
function saveCustomThemes(list){return H.put(KEY,list.slice(0,MAX),'category-colors:changed');}
function allThemes(){return [...BUILTIN_THEMES,...loadCustomThemes()];}
function eq(a,b){return JSON.stringify(Object.entries(C.sanitize(a||{})).sort())===JSON.stringify(Object.entries(C.sanitize(b||{})).sort());}
function getActiveThemeId(){const current=C.loadOverrides(),active=H.get(ACTIVE,'theme-default');const t=allThemes().find(x=>x.id===active);if(t&&eq(current,t.colors))return active;if(eq(current,{}))return 'theme-default';return null;}
function applyTheme(id){const t=allThemes().find(x=>x.id===id);if(!t)return false;if(!H.put(C.COLORS_KEY,C.sanitize(t.colors||{})))return false;H.put(ACTIVE,id);H.core.emit('category-colors:changed',{themeId:id});return true;}
function saveCurrentAsTheme(name){name=H.name(name);const list=loadCustomThemes();if(!name||list.length>=MAX||allThemes().some(x=>x.name===name))return null;const t={id:'custom-'+H.core.uid(),name,colors:Object.fromEntries(C.listWithOverrides().map(x=>[x.id,x.color])),builtin:false};return saveCustomThemes([...list,t])?t:null;}
function deleteCustomTheme(id){const list=loadCustomThemes();if(!list.some(x=>x.id===id))return false;const active=getActiveThemeId()===id;if(!saveCustomThemes(list.filter(x=>x.id!==id)))return false;if(active)applyTheme('theme-default');return true;}
function openThemesModal(onApplied){const active=getActiveThemeId(),list=allThemes();
const el=H.el('<h2>카테고리 테마</h2><p>기본 '+BUILTIN_THEMES.length+'종 · 사용자 '+loadCustomThemes().length+'/'+MAX+'종</p><div class="aico-stat-actions"><button data-export>내보내기</button><button data-import>가져오기</button><button data-colors>색상 조정</button></div><div class="aico-theme-grid">'+list.map(t=>'<article class="'+(t.id===active?'is-active':'')+'"><strong>'+H.esc(t.name)+'</strong><small>'+(t.builtin?'내장':'사용자')+(t.id===active?' · ✓ 사용 중':'')+'</small><div class="aico-theme-swatches">'+Object.values(window.ExcludedCategories.REASON_CATEGORIES).map(b=>'<span title="'+H.esc(b.label)+'" style="background:'+((t.colors||{})[b.id]||b.color)+'"></span>').join('')+'</div><div class="aico-stat-actions"><button data-theme="'+H.esc(t.id)+'">적용</button>'+(!t.builtin?'<button data-delete="'+H.esc(t.id)+'">삭제</button>':'')+'</div></article>').join('')+'</div><label>현재 색상을 새 테마로 저장<input data-theme-name maxlength="80" placeholder="테마 이름"></label><div class="aico-stat-actions"><button data-save>저장</button><button data-close>닫기</button></div><p data-error role="alert"></p>');
H.bind(el,'[data-theme]',e=>{if(applyTheme(e.currentTarget.dataset.theme)){onApplied?.();openThemesModal(onApplied);}});
H.bind(el,'[data-delete]',async e=>{if(await H.confirm('사용자 테마를 삭제할까요?')){if(deleteCustomTheme(e.currentTarget.dataset.delete)){onApplied?.();openThemesModal(onApplied);}}});
H.bind(el,'[data-save]',()=>{const t=saveCurrentAsTheme(el.querySelector('[data-theme-name]').value);if(!t){el.querySelector('[data-error]').textContent='이름 또는 사용자 테마 한도를 확인하세요.';return;}applyTheme(t.id);onApplied?.();openThemesModal(onApplied);});
H.bind(el,'[data-export]',()=>window.ThemesIO?.exportJSON());H.bind(el,'[data-import]',()=>window.ThemesIO?.openImportFilePicker(()=>{onApplied?.();openThemesModal(onApplied);}));
H.bind(el,'[data-colors]',()=>C.openColorModal(onApplied));H.bind(el,'[data-close]',H.close);H.modal(el);}
window.ColorThemes={THEMES_KEY:KEY,BUILTIN_THEMES,MAX_CUSTOM:MAX,normalizeTheme,loadCustomThemes,saveCustomThemes,allThemes,applyTheme,getActiveThemeId,saveCurrentAsTheme,deleteCustomTheme,openThemesModal};
})();
