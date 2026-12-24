(function(w){
  'use strict';
  const SOUND_KEY='aico_sound_enabled',SOUND_VOLUME_KEY='aico_sound_volume';
  let audio=null;
  const C=()=>w.AicoCore;
  function enabled(){return C().get(SOUND_KEY,true)!==false;}
  function volume(){const n=Number(C().get(SOUND_VOLUME_KEY,0.5));return Number.isFinite(n)?Math.max(0,Math.min(1,n)):0.5;}
  async function unlock(){
    try{
      if(!enabled())return false;
      const Cls=w.AudioContext||w.webkitAudioContext;
      if(!Cls)return false;
      if(!audio)audio=new Cls();
      if(audio.state==='suspended')await audio.resume();
      return audio.state==='running';
    }catch(_){return false;}
  }
  // Short functional interface signals only, with a single frequency per event. No music.
  function play(type='info'){
    if(!enabled()||!volume()||!audio||audio.state!=='running')return false;
    const setup={success:[740,[0]],warning:[460,[0,.12]],error:[220,[0,.12,.24]],info:[520,[0]]};
    const [freq,offsets]=setup[type]||setup.info;
    try{offsets.forEach(offset=>{
      const t=audio.currentTime+offset, osc=audio.createOscillator(), gain=audio.createGain();
      osc.type='sine';osc.frequency.value=freq;
      gain.gain.setValueAtTime(0.001,t);gain.gain.exponentialRampToValueAtTime(Math.max(.001,volume()*.11),t+.015);gain.gain.exponentialRampToValueAtTime(.001,t+.075);
      osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+.08);
      osc.onended=()=>{osc.disconnect();gain.disconnect();};
    });return true;}catch(_){return false;}
  }
  function renderSettings(container){
    if(!container)return;
    container.innerHTML='<h3>알림 소리</h3><label class="aico-sound-row"><input type="checkbox" data-enabled '+(enabled()?'checked':'')+'>알림 소리 사용</label>'+
      '<label class="aico-sound-row">음량 <input type="range" min="0" max="1" step="0.05" value="'+volume()+'"><output>'+Math.round(volume()*100)+'%</output></label>'+
      '<button type="button" data-test>소리 테스트</button><p class="aico-local-note">처음 화면을 누른 뒤 소리를 재생합니다. 브라우저가 차단하면 무음으로 동작해요.</p>';
    container.querySelector('[data-enabled]').onchange=async e=>{if(C().set(SOUND_KEY,e.target.checked)===false)e.target.checked=enabled();else if(e.target.checked)await unlock();};
    container.querySelector('input[type=range]').oninput=e=>{C().set(SOUND_VOLUME_KEY,Number(e.target.value));container.querySelector('output').textContent=Math.round(volume()*100)+'%';};
    container.querySelector('[data-test]').onclick=async()=>{if(await unlock())play('success');else w.Toast?.show({type:'info',title:'소리 설정 확인',message:'음소거 또는 브라우저 소리 권한을 확인해 주세요.',sound:false});};
  }
  ['pointerdown','keydown'].forEach(name=>document.addEventListener(name,()=>{if(!audio||audio.state!=='running')unlock();},{passive:true}));
  w.Sound={SOUND_KEY,SOUND_VOLUME_KEY,enabled,volume,unlock,play,renderSettings};
})(window);
