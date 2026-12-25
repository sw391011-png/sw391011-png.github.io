(function(){
  'use strict';
  const KEY='aico_default_preset_id',core=()=>window.AicoCore;
  function getDefaultId(){
    const id=core().get(KEY,null);
    return typeof id==='string'?id:null;
  }
  function applyOnInit(){
    const id=getDefaultId();
    if(!id)return false;
    const preset=window.PresetIO.loadPresets().find(p=>p.id===id);
    if(!preset){core().remove(KEY);return false;}
    window.RenderFilterPresets.applyPreset(preset);
    return true;
  }
  function toggleDefault(id,onChanged){
    if(!window.PresetIO.loadPresets().some(p=>p.id===id))return false;
    if(getDefaultId()===id)core().remove(KEY);
    else if(core().set(KEY,id)===false)return false;
    const current=getDefaultId();
    core().emit('presets:changed',{defaultId:current});onChanged?.(current);
    return true;
  }
  window.PresetDefault={DEFAULT_ID_KEY:KEY,getDefaultId,applyOnInit,toggleDefault};
}());
