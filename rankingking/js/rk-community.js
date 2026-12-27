/* 랭킹킹 PHASE 6 — 내 기기의 딜·팁·투표 보드; 공개 커뮤니티/계정과는 별개. */
(function () {
  "use strict";
  const KEY="rk_community", VOTED="rk_community_voted";
  const TYPE={deal:"🏷️ 딜 공유",tip:"💡 꿀팁",poll:"🗳️ 투표"};
  const MAX_POSTS=80,MAX_COMMENTS=20;
  const ui=()=>window.RKUI,esc=s=>ui().escape(s),clean=(v,n)=>String(v??"").trim().slice(0,n);
  const uid=(p)=>p+"_"+Date.now()+"_"+Math.random().toString(36).slice(2,11);
  const fmtDate=ts=>new Date(ts).toLocaleDateString("ko-KR");
  const norm=s=>clean(s,300).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
  const money=n=>Number.isFinite(Number(n)) && n!=="" && n!==null && n!==undefined && Number(n)>=0 && Number(n)<=999999999 ? Math.round(Number(n)) : null;
  function load(){
    const o=ui().read(KEY,null);
    return o&&o.version===1&&Array.isArray(o.posts)?o:{version:1,posts:[]};
  }
  const list=()=>load().posts;
  function voteIndex(){
    const value=ui().read(VOTED,{});
    return value&&typeof value==="object"&&!Array.isArray(value)?value:{};
  }
  const find=id=>list().find(p=>p.id===id);
  function saveData(d){
    if(ui().write(KEY,d)===false){ui().toast("저장하지 못했어요. 저장 공간을 확인해 주세요.");return false;}
    ui().emit("rk:community-changed");return true;
  }
  function create(values){
    const d=load();
    if(d.posts.length>=MAX_POSTS){ui().toast("내 게시물 저장 한도에 도달했어요.");return null;}
    const type=Object.hasOwn(TYPE,values.type)?values.type:"tip";
    const title=clean(values.title,80),body=clean(values.body,500);
    const options=type==="poll"?(Array.isArray(values.pollOptions)?values.pollOptions:[]).map(x=>clean(x,60)).filter(Boolean):[];
    if(!title||!body||type==="poll"&&(options.length<2||options.length>4||new Set(options).size!==options.length))return null;
    const p={id:uid("p"),type,title,body,productName:clean(values.productName,200),mall:clean(values.mall,40),price:money(values.price),
      pollOptions:options,pollVotes:options.map(()=>0),myVote:null,likes:0,liked:false,comments:[],createdAt:Date.now(),author:clean(values.author,30)||"익명"};
    d.posts.push(p);return saveData(d)?p:null;
  }
  function update(id,action){
    const d=load(),p=d.posts.find(x=>x.id===id);
    if(!p||action(p)===false)return false;
    return saveData(d);
  }
  function vote(id,i){
    const voted=voteIndex();
    if(Object.hasOwn(voted,id))return false;
    const ok=update(id,p=>{
      if(p.type!=="poll"||!Number.isInteger(i)||i<0||i>=p.pollOptions.length||p.myVote!==null&&p.myVote!==undefined)return false;
      // Stored in same post atomically; separate dedupe index is an auxiliary mirror.
      p.myVote=i;p.pollVotes=p.pollOptions.map((_,n)=>Number(p.pollVotes?.[n]||0)+(n===i?1:0));return true;
    });
    if(ok){const d=voteIndex();d[id]=i;ui().write(VOTED,d);ui().emit("rk:analytics",{event:"poll_vote"});}
    return ok;
  }
  function like(id){return update(id,p=>{p.liked=!p.liked;p.likes=Math.max(0,Number(p.likes||0)+(p.liked?1:-1));});}
  function comment(id,text,author){
    text=clean(text,200);if(!text)return false;
    return update(id,p=>{
      p.comments=Array.isArray(p.comments)?p.comments:[];
      if(p.comments.length>=MAX_COMMENTS){ui().toast("댓글은 글당 20개까지 저장할 수 있어요.");return false;}
      p.comments.push({id:uid("c"),text,author:clean(author,30)||"익명",createdAt:Date.now()});
    });
  }
  function deleteComment(id,cid){return update(id,p=>{p.comments=(p.comments||[]).filter(c=>c.id!==cid);});}
  function remove(id){
    const d=load();if(!d.posts.some(p=>p.id===id))return false;
    d.posts=d.posts.filter(p=>p.id!==id);
    if(!saveData(d))return false;
    const v=voteIndex();delete v[id];ui().write(VOTED,v);return true;
  }
  function mallOptions(){
    const map=new Map((RKData.getProducts()||[]).map(p=>[p.mall,p.mallName||p.mall]));
    return [...map].sort((a,b)=>String(a[1]).localeCompare(String(b[1]),"ko"));
  }
  function shopLabel(key){return (mallOptions().find(x=>x[0]===key)||[])[1]||key||"미입력";}
  function close(host){const d=host.closest("dialog");if(d&&d.open)d.close();}
  function openForm(){
    const host=ui().modal("내 보드 글쓰기", '<div class="rkc"><p class="rkc-note">이 글은 이 기기에만 저장되며 인터넷에 게시되지 않습니다. 가격·혜택은 직접 확인한 경우에만 기록하고 개인정보는 넣지 마세요.</p>'+
      '<form class="rkc-form"><label>유형<select name="type"><option value="deal">딜 공유</option><option value="tip">꿀팁</option><option value="poll">투표</option></select></label>'+
      '<label>제목 (필수)<input name="title" maxlength="80" required></label><label>본문 (필수)<textarea name="body" rows="5" maxlength="500" required></textarea></label>'+
      '<label>상품명 (선택)<input name="productName" maxlength="200"></label><label>쇼핑몰 (선택)<select name="mall"><option value="">선택 안 함</option>'+mallOptions().map(([id,name])=>'<option value="'+esc(id)+'">'+esc(name)+'</option>').join("")+'</select></label>'+
      '<label>직접 입력 가격 (원, 선택)<input name="price" type="number" min="0" max="999999999" step="1" inputmode="numeric"></label>'+
      '<fieldset class="rkc-poll-fields" hidden><legend>투표 선택지 (2~4개, 중복 없이)</legend>'+[1,2,3,4].map(n=>'<label>선택지 '+n+'<input name="option" maxlength="60"></label>').join("")+'</fieldset>'+
      '<label>닉네임 (선택)<input name="author" maxlength="30" placeholder="익명"></label><p class="rkc-error" role="alert"></p><button class="rkc-primary" type="submit">내 기기에 저장</button></form></div>');
    const form=host.querySelector("form");
    const toggle=()=>{form.querySelector(".rkc-poll-fields").hidden=form.elements.type.value!=="poll";};
    form.elements.type.addEventListener("change",toggle);toggle();
    form.addEventListener("submit",e=>{
      e.preventDefault();
      const f=form.elements, values={type:f.type.value,title:f.title.value,body:f.body.value,productName:f.productName.value,mall:f.mall.value,price:f.price.value,
        pollOptions:[...form.querySelectorAll('input[name="option"]')].map(x=>x.value),author:f.author.value};
      const p=create(values);
      if(!p){form.querySelector(".rkc-error").textContent="제목·본문 및 투표 선택지(2~4개, 중복 금지)를 확인하세요. 저장 공간이 부족할 수도 있어요.";return;}
      ui().toast("내 보드에 저장했어요.");open(p.id);
    });
  }
  function open(id){
    const p=find(id);if(!p)return;
    const poll=p.type==="poll";
    const options=Array.isArray(p.pollOptions)?p.pollOptions:[];
    const votes=Array.isArray(p.pollVotes)?p.pollVotes:[];
    const total=votes.reduce((s,v)=>s+(Number(v)||0),0),voted=p.myVote!==null&&p.myVote!==undefined||Object.hasOwn(voteIndex(),id);
    const comments=Array.isArray(p.comments)?p.comments:[];
    const host=ui().modal("내 보드 · "+(TYPE[p.type]||"기록"),'<div class="rkc"><p class="rkc-note">이 기기의 기록만 표시합니다. 숫자는 다른 이용자 참여나 공개 인기 지표가 아니에요.</p>'+
      '<h3>'+esc(p.title)+'</h3><p class="rkc-note">'+esc(p.author)+' · '+esc(fmtDate(p.createdAt))+'</p><p class="rkc-body">'+esc(p.body)+'</p>'+
      (p.productName||p.mall||p.price!==null?'<div class="rkc-product"><strong>'+esc(p.productName||"상품명 미입력")+'</strong><p>'+esc(shopLabel(p.mall))+' · '+(p.price===null?"가격 미입력":esc(ui().won(p.price)))+' (직접 입력)</p><p class="rkc-note">실제 가격·재고·혜택은 공식몰에서 확인하세요.</p><p data-official></p></div>':"")+
      '<div class="rkc-actions"><button type="button" data-like aria-pressed="'+!!p.liked+'">'+(p.liked?"♥":"♡")+' 좋아요 '+Math.max(0,Number(p.likes)||0)+'</button><button type="button" data-remove>내 글 삭제</button></div>'+
      (poll?'<div class="rkc-poll"><h4>투표 '+total+'표 (이 기기)</h4><p class="rkc-note">'+(voted?"이미 투표했어요. 선택은 바꿀 수 없어요.":"한 번만 선택할 수 있어요.")+'</p>'+ options.map((o,i)=>{
        const count=Number(votes[i]||0),percent=total?Math.round(count/total*100):0;
        return '<button type="button" data-vote="'+i+'" '+(voted?"disabled":"")+'><span>'+esc(o)+(p.myVote===i?" · 내 선택":"")+'</span><span>'+count+'표 · '+percent+'%</span><span class="rkc-track"><b style="width:'+percent+'%"></b></span></button>';
      }).join("")+'</div>':"")+
      '<h4>댓글 '+comments.length+'개 (이 기기)</h4><div class="rkc-comments">'+(comments.length?comments.map(c=>'<article><b>'+esc(c.author)+'</b> · '+esc(fmtDate(c.createdAt))+'<p class="rkc-body">'+esc(c.text)+'</p><button type="button" data-remove-comment="'+esc(c.id)+'">삭제</button></article>').join(""):'<p class="rkc-note">아직 댓글이 없어요.</p>')+'</div>'+
      '<form class="rkc-form"><label>댓글<input name="text" required maxlength="200"></label><label>닉네임 (선택)<input name="author" maxlength="30" placeholder="익명"></label><button type="submit" class="rkc-primary">댓글 저장</button></form></div>');
    host.querySelector("[data-like]").addEventListener("click",()=>{if(like(id))open(id);});
    host.querySelector("[data-remove]").addEventListener("click",()=>{
      if(confirm("내 글과 댓글·투표를 삭제할까요?")&&remove(id)){close(host);renderSection();ui().toast("삭제했어요.");}
    });
    host.querySelectorAll("[data-vote]").forEach(b=>b.addEventListener("click",()=>{if(vote(id,Number(b.dataset.vote)))open(id);}));
    host.querySelectorAll("[data-remove-comment]").forEach(b=>b.addEventListener("click",()=>{if(confirm("이 댓글을 삭제할까요?")&&deleteComment(id,b.dataset.removeComment))open(id);}));
    const form=host.querySelector("form");
    form.addEventListener("submit",e=>{e.preventDefault();if(comment(id,form.elements.text.value,form.elements.author.value))open(id);});
    const spot=host.querySelector("[data-official]");
    // Only link a unique real product from the selected official mall. Never invent URLs.
    if(spot&&p.mall&&p.productName){
      const candidates=(RKData.getProducts()||[]).filter(x=>x.mall===p.mall&&norm(x.name)===norm(p.productName));
      if(candidates.length===1)Promise.resolve(RKData.getDetails(candidates[0].key)).then(full=>{
        const url=ui().safeUrl(full&&(full.url||full.productUrl));
        if(!spot.isConnected)return;
        if(url){ const a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.textContent="공식몰 상품 보기";a.addEventListener("click",()=>ui().emit("rk:analytics",{event:"outbound_click"}));spot.appendChild(a); }
        else spot.textContent="공식 상품 링크를 확인하지 못했어요.";
      }).catch(()=>{spot.textContent="공식 상품 링크를 불러오지 못했어요.";});
      else spot.textContent="일치하는 랭킹 상품을 확인하지 못했어요. 공식몰에서 직접 검색하세요.";
    }
  }
  let sort="new";
  function sortPosts(posts,mode){
    return posts.slice().sort((a,b)=>{
      const votes=p=>(p.pollVotes||[]).reduce((s,v)=>s+(Number(v)||0),0);
      const score=mode==="likes"?Number(b.likes||0)-Number(a.likes||0):mode==="votes"?votes(b)-votes(a):0;
      return score||b.createdAt-a.createdAt;
    });
  }
  function renderSection(){
    const el=document.getElementById("community-section");if(!el)return;
    const rows=sortPosts(list(),sort);
    el.innerHTML='<div class="rkc"><h2>💬 내 쇼핑 커뮤니티</h2><p class="rkc-note">서버 없이 내 기기에만 저장하는 딜·팁·투표 모음이에요. 다른 이용자와 동기화되지 않으며 공개 글·댓글 기능과 별개입니다. 개인정보는 입력하지 마세요.</p>'+
      '<div class="rkc-actions"><button type="button" class="rkc-primary" data-new>+ 글쓰기</button><label>정렬 <select data-sort><option value="new">최신순</option><option value="likes">좋아요순</option><option value="votes">투표 많은 순</option></select></label></div>'+
      '<div class="rkc-list">'+(rows.length?rows.map(p=>'<button type="button" class="rkc-card" data-post="'+esc(p.id)+'"><span class="rkc-type">'+esc(TYPE[p.type]||"기록")+'</span><strong>'+esc(p.title)+'</strong><span class="rkc-note">♡ '+Math.max(0,Number(p.likes)||0)+' · 댓글 '+(p.comments||[]).length+(p.type==="poll"?' · 투표 '+(p.pollVotes||[]).reduce((s,v)=>s+(Number(v)||0),0):"")+' · '+esc(fmtDate(p.createdAt))+'</span></button>').join(""):'<p class="rkc-empty">아직 작성한 글이 없어요. 나만의 쇼핑 팁이나 구매 고민을 기록해보세요.</p>')+'</div></div>';
    el.querySelector("[data-sort]").value=sort;
    el.querySelector("[data-sort]").addEventListener("change",e=>{sort=e.target.value;renderSection();});
    el.querySelector("[data-new]").addEventListener("click",openForm);
    el.querySelectorAll("[data-post]").forEach(b=>b.addEventListener("click",()=>open(b.dataset.post)));
  }
  let initialized=false;
  function init(){if(initialized)return;initialized=true;renderSection();document.addEventListener("rk:community-changed",renderSection);window.addEventListener("storage",e=>{if(e.key===KEY)renderSection();});}
  // Existing features.js provides hot(), consumed by app.js. Never replace it.
  window.RKCommunity=Object.assign(window.RKCommunity||{},{init,open,openForm,create,list,find,vote,like,comment,deleteComment,remove,sortPosts,KEY,VOTED});
})();
