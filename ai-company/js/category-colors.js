(function(){
'use strict';
const H=window.AicoStatsCommon,KEY='aico_category_colors';
const validHex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
const base=window.ExcludedCategories.REASON_CATEGORIES;
function sanitize(colors){const out={};Object.keys(base).forEach(id=>{if(validHex(colors?.[id])&&colors[id].toUpperCase()!==base[id].color.toUpperCase())out[id]=colors[id].toUpperCase();});return out;}
function loadOverrides(){return sanitize(H.obj(H.get(KEY,{})));}
function getColor(id,fallback){return loadOverrides()[id]||fallback||base[id]?.color||base.other.color;}
function listWithOverrides(){const c=loadOverrides();return Object.values(base).map(b=>({...b,color:c[b.id]||b.color,custom:Boolean(c[b.id])}));}
function getWithOverride(id){return listWithOverrides().find(x=>x.id===id)||listWithOverrides().find(x=>x.id==='other');}
function saveColors(colors,manual=true){if(!H.put(KEY,sanitize(colors)))return false;if(manual)H.core.remove('aico_active_theme');H.core.emit('category-colors:changed');return true;}
function setColor(id,hex){if(!Object.hasOwn(base,id)||!validHex(hex))return false;const c=loadOverrides();c[id]=hex;return saveColors(c);}
function resetColor(id){if(!Object.hasOwn(base,id))return false;const c=loadOverrides();delete c[id];return saveColors(c);}
function resetAllColors(){return saveColors({});}
function openColorModal(onChanged){const el=H.el('<h2>카테고리 색상</h2><p>제외 사유의 색상을 직접 설정할 수 있어요.</p><div class="aico-stat-actions"><button data-themes>테마 선택</button><button data-resetall>전체 초기화</button></div><div class="aico-colors-list">'+listWithOverrides().map(x=>'<label><span class="aico-color-chip" style="--chip:'+x.color+'">'+H.esc(x.icon)+' '+H.esc(x.label)+'</span><input type="color" data-color="'+x.id+'" value="'+x.color+'" aria-label="'+H.esc(x.label)+' 색상"><output data-hex="'+x.id+'">'+x.color+'</output><button type="button" data-reset="'+x.id+'">초기화</button></label>').join('')+'</div><button data-close>닫기</button>');
el.querySelectorAll('[data-color]').forEach(input=>input.addEventListener('change',()=>{if(setColor(input.dataset.color,input.value)){onChanged?.();openColorModal(onChanged);}}));
H.bind(el,'[data-reset]',e=>{if(resetColor(e.currentTarget.dataset.reset)){onChanged?.();openColorModal(onChanged);}});
H.bind(el,'[data-resetall]',()=>{resetAllColors();onChanged?.();openColorModal(onChanged);});
H.bind(el,'[data-themes]',()=>window.ColorThemes?.openThemesModal(onChanged));
H.bind(el,'[data-close]',H.close);H.modal(el);}
window.CategoryColors={COLORS_KEY:KEY,validHex,sanitize,loadOverrides,getColor,listWithOverrides,getWithOverride,saveColors,setColor,resetColor,resetAllColors,openColorModal};
})();
