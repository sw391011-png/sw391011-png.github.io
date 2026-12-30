(function(){
  'use strict';
  const LOGO_PATH='assets/logo.png', QUIET=4, core=()=>window.AicoCore;
  let logoData='',logoImage=null,logoPromise=null;
  function preloadLogo(){
    if(logoPromise)return logoPromise;
    if(typeof Image==='undefined')return Promise.resolve(false);
    logoPromise=new Promise(resolve=>{
      const img=new Image();
      let attemptedFallback=false, finished=false;
      const finish=v=>{if(!finished){finished=true;resolve(v);}};
      img.onload=()=>{
        try{
          if(!img.naturalWidth||!img.naturalHeight)throw Error('empty logo');
          const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
          const ctx=canvas.getContext('2d');
          ctx.fillStyle='#fff';ctx.fillRect(0,0,128,128);
          const k=Math.min(128/img.naturalWidth,128/img.naturalHeight),w=img.naturalWidth*k,h=img.naturalHeight*k;
          ctx.drawImage(img,(128-w)/2,(128-h)/2,w,h);
          logoData=canvas.toDataURL('image/png'); logoImage=img;finish(true);
        }catch(_){finish(false);}
      };
      img.onerror=()=>{if(!attemptedFallback){attemptedFallback=true;img.src='icon-180.png';}else finish(false);};
      img.src=LOGO_PATH;
      setTimeout(()=>finish(false),4000);
    });
    return logoPromise;
  }
  function makeCode(url, withLogo){
    if(typeof url!=='string'||!url.length||url.length>30000)throw Error('QR 코드에 넣을 주소가 올바르지 않거나 너무 깁니다.');
    if(typeof window.qrcode!=='function')throw Error('QR 라이브러리를 불러오지 못했습니다. 대신 공유 URL을 복사하세요.');
    let qr;
    try{qr=window.qrcode(0,withLogo?'H':'M');qr.addData(url,'Byte');qr.make();}
    catch(_){throw Error('QR 코드 용량을 넘었습니다. 검색어·제외 사유를 줄이거나 URL로 공유하세요.');}
    return qr;
  }
  function logoSize(n){
    /* Deliberately leave a generous error-correction margin (H). */
    return Math.min(15,Math.floor(n*.15));
  }
  function generateQRSVG(url,{withLogo=false}={}){
    const qr=makeCode(url,withLogo),n=qr.getModuleCount(),size=n+2*QUIET;
    let d='';
    for(let row=0;row<n;row++)for(let col=0;col<n;col++)if(qr.isDark(row,col))d+='M'+(col+QUIET)+' '+(row+QUIET)+'h1v1h-1z';
    let svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 '+size+' '+size+'" width="720" height="720" role="img" aria-label="프리셋 공유 QR 코드"><rect width="'+size+'" height="'+size+'" fill="#fff"/><path fill="#0d1117" d="'+d+'"/>';
    if(withLogo&&logoData){
      const side=logoSize(n),x=(size-side)/2;
      svg+='<rect x="'+(x-1)+'" y="'+(x-1)+'" width="'+(side+2)+'" height="'+(side+2)+'" rx="1" fill="#fff"/><image x="'+x+'" y="'+x+'" width="'+side+'" height="'+side+'" href="'+logoData+'" xlink:href="'+logoData+'" preserveAspectRatio="xMidYMid meet"/>';
    }
    return svg+'</svg>';
  }
  async function generateQRDataURL(url,{withLogo=false}={}){
    if(withLogo)await preloadLogo();
    const qr=makeCode(url,withLogo),n=qr.getModuleCount(),scale=Math.max(4,Math.ceil(720/(n+2*QUIET))),size=(n+2*QUIET)*scale;
    const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('이미지 저장을 사용할 수 없습니다.');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);
    ctx.fillStyle='#0d1117';
    for(let row=0;row<n;row++)for(let col=0;col<n;col++)if(qr.isDark(row,col))ctx.fillRect((col+QUIET)*scale,(row+QUIET)*scale,scale,scale);
    if(withLogo&&logoImage&&logoData){
      const side=logoSize(n)*scale, x=(size-side)/2,pad=scale;
      ctx.fillStyle='#fff';
      if(typeof ctx.roundRect==='function'){ctx.beginPath();ctx.roundRect(x-pad,x-pad,side+2*pad,side+2*pad,scale);ctx.fill();}
      else ctx.fillRect(x-pad,x-pad,side+2*pad,side+2*pad);
      const k=Math.min(side/logoImage.naturalWidth,side/logoImage.naturalHeight), w=logoImage.naturalWidth*k,h=logoImage.naturalHeight*k;
      ctx.drawImage(logoImage,(size-w)/2,(size-h)/2,w,h);
    }
    return canvas.toDataURL('image/png');
  }
  function dateStamp(date){
    const d=new Date(date);
    if(!Number.isFinite(d.getTime()))return '';
    return String(d.getFullYear())+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');
  }
  function buildFileName(presetName,expiresAt,ext='png'){
    const name=String(presetName||'공유 프리셋').trim().replace(/[^\p{L}\p{N}._-]+/gu,'-').replace(/^[-.]+|[-.]+$/g,'').slice(0,55)||'preset';
    const expiry=expiresAt?dateStamp(Number(expiresAt)*1000):'';
    const extension=ext==='svg'?'svg':'png';
    return 'aico-qr-'+name+'-'+dateStamp(Date.now())+(expiry?'-e'+expiry:'')+'.'+extension;
  }
  async function downloadPNG(url,presetName,{withLogo=false,expiresAt=null}={}){
    const dataURL=await generateQRDataURL(url,{withLogo});
    const a=document.createElement('a');a.href=dataURL;a.download=buildFileName(presetName,expiresAt,'png');document.body.append(a);a.click();a.remove();
  }
  async function downloadSVG(url,presetName,{withLogo=false,expiresAt=null}={}){
    if(withLogo)await preloadLogo();
    core().download(buildFileName(presetName,expiresAt,'svg'),generateQRSVG(url,{withLogo}),'image/svg+xml;charset=utf-8');
  }
  function openQRModal(url,presetName,{expiresAt=null}={}){
    const wrap=document.createElement('section');wrap.className='aico-qr-share';
    wrap.innerHTML='<h2>공유 QR 코드</h2><p>스캔하면 공유 프리셋을 열 수 있습니다.</p><label class="aico-share-check"><input type="checkbox" data-logo> 로고 포함</label><div class="aico-qr-preview" aria-live="polite"></div><div class="aico-qr-filename"></div><div role="status" class="aico-qr-warning"></div><div class="aico-inline-actions"><button type="button" data-png>PNG 저장</button><button type="button" data-svg>SVG 저장</button><button type="button" data-close>닫기</button></div>';
    const toggle=wrap.querySelector('[data-logo]'),preview=wrap.querySelector('.aico-qr-preview'),name=wrap.querySelector('.aico-qr-filename'),warning=wrap.querySelector('.aico-qr-warning'),png=wrap.querySelector('[data-png]'),svg=wrap.querySelector('[data-svg]');
    let version=0;
    async function refresh(){
      const rev=++version,withLogo=toggle.checked;
      png.disabled=svg.disabled=true;preview.textContent='QR 코드 생성 중…';
      try{
        if(withLogo)await preloadLogo();
        if(rev!==version)return;
        preview.innerHTML=generateQRSVG(url,{withLogo});
        name.textContent=buildFileName(presetName,expiresAt,'png')+' / SVG';
        warning.textContent=(url.length>1200?'주소가 1,200자를 초과하여 QR 인식이 어려울 수 있습니다. ':'')+(withLogo&&!logoData?'로고 파일을 사용할 수 없어 로고 없이 표시합니다.':'');
        png.disabled=svg.disabled=false;
      }catch(e){if(rev===version){preview.textContent='QR을 표시할 수 없습니다.';warning.textContent=e.message;}}
    }
    toggle.addEventListener('change',refresh);
    png.addEventListener('click',()=>downloadPNG(url,presetName,{withLogo:toggle.checked,expiresAt}).catch(e=>{warning.textContent=e.message;}));
    svg.addEventListener('click',()=>downloadSVG(url,presetName,{withLogo:toggle.checked,expiresAt}).catch(e=>{warning.textContent=e.message;}));
    wrap.querySelector('[data-close]').addEventListener('click',()=>window.RenderModals.closeModal());
    window.RenderModals.openModal(wrap);refresh();
  }
  window.QRShare={LOGO_PATH,preloadLogo,generateQRSVG,generateQRDataURL,buildFileName,downloadPNG,downloadSVG,openQRModal};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',preloadLogo,{once:true});else preloadLogo();
}());
