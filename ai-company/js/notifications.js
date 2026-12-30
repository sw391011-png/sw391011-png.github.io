(function(w){
  'use strict';
  function show({type='info',title='',message='',actions=[],duration=5000,sound=null}={}){
    const allowed=['info','success','warning','error']; type=allowed.includes(type)?type:'info';
    let container=document.getElementById('aico-toasts');
    if(!container){container=document.createElement('section');container.id='aico-toasts';container.setAttribute('aria-label','알림');container.setAttribute('aria-live','polite');document.body.append(container);}
    const item=document.createElement('div');item.className='aico-toast aico-toast-'+type;item.setAttribute('role',type==='error'?'alert':'status');
    const ttl=document.createElement('strong');ttl.textContent=String(title);const desc=document.createElement('p');desc.textContent=String(message);
    const close=document.createElement('button');close.textContent='×';close.className='aico-toast-close';close.setAttribute('aria-label','알림 닫기');
    let timer;const remove=()=>{clearTimeout(timer);item.remove();};close.onclick=remove;
    item.append(close,ttl,desc);
    if(Array.isArray(actions)&&actions.length){const bar=document.createElement('div');bar.className='aico-toast-actions';actions.slice(0,4).forEach(x=>{const btn=document.createElement('button');btn.textContent=x.label||x.text||'확인';btn.onclick=()=>{try{(x.onClick||x.action)?.();}finally{remove();}};bar.append(btn);});item.append(bar);}
    container.append(item);while(container.children.length>5)container.firstElementChild.remove();
    if(sound===true||(sound==null&&type!=='info'))w.Sound?.play(type);
    if(Number(duration)>0)timer=setTimeout(remove,Math.min(60000,Math.max(1000,duration)));
    return {close:remove,element:item};
  }
  w.Toast={show};
})(window);
