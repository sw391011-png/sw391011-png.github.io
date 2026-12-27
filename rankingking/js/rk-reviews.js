/* 랭킹킹 PHASE 4 — 이 기기에만 저장되는 내 리뷰. 공식/공유 후기는 기존 기능 유지. */
(function () {
  "use strict";
  const KEY = "rk_reviews", LEGACY = "rk.reviews", MAX = 150;
  const TAGS = ["가성비", "품질", "배송", "재구매", "비추천", "보습", "사용감", "내구성"];
  const ui = () => window.RKUI;
  const esc = s => ui().escape(s);
  const clean = (x, n) => String(x == null ? "" : x).trim().slice(0, n);
  const normalize = s => clean(s, 300).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const product = key => window.RKData && RKData.getProduct(key);
  function keyParts(key) {
    const m = String(key || "").match(/^([a-z0-9_-]{1,40}):([^:\s]{1,150})$/i);
    return m ? {mall:m[1], productId:m[2]} : null;
  }
  function rowFromLegacy(key, value) {
    if (!keyParts(key) || !value || typeof value !== "object") return null;
    const {mall, productId} = keyParts(key), p = product(key);
    const rating = Number.isInteger(Number(value.rate)) && Number(value.rate) >= 1 && Number(value.rate) <= 5 ? Number(value.rate) : 0;
    const text = clean(value.text, 200);
    if (!rating && !text) return null;
    const name = clean(p && p.name || key, 300);
    return {id:"legacy_" + key, key, productId, productName:name, normalizedName:normalize(name), mall,
      rating, text, tags:[], createdAt:Number(value.ts) || Date.now(), author:"익명"};
  }
  function load() {
    const existing = ui().read(KEY, null);
    if (existing && existing.version === 1 && Array.isArray(existing.reviews)) return existing;
    const old = ui().read(LEGACY, {});
    const rows = old && typeof old === "object" ? Object.entries(old).map(([k,v]) => rowFromLegacy(k,v)).filter(Boolean) : [];
    // Import the original notes once; retain the old key for old entrypoints and rollback.
    const data = {version:1, reviews:rows};
    if (rows.length) ui().write(KEY, data);
    return data;
  }
  const list = () => load().reviews;
  function forProduct(key) { return list().filter(r => r && r.key === key).sort((a,b) => b.createdAt - a.createdAt); }
  function summarize(rows) {
    const rated = rows.filter(r => Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5);
    const counts = [0,0,0,0,0];
    rated.forEach(r => counts[r.rating - 1]++);
    return {count: rated.length, average:rated.length ? rated.reduce((s,r)=>s+r.rating,0)/rated.length : null, counts};
  }
  function mirror(key, entry) {
    // Do not remove other original entries; older pages still read this shape.
    const raw = ui().read(LEGACY,{});
    const old = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    if (entry) old[key] = {rate:entry.rating, text:entry.text, ts:entry.createdAt};
    else delete old[key];
    ui().write(LEGACY,old);
  }
  function changed(detail) {
    ui().emit("rk:review-changed", detail);
    renderSection();
  }
  function save(key, values, allowUnrated) {
    const parts = keyParts(key);
    if (!parts) return false;
    const data = load(), old = forProduct(key)[0], p = product(key);
    const rating = Number(values.rating), text = clean(values.text,200);
    if (!(Number.isInteger(rating) && rating >= (allowUnrated ? 0 : 1) && rating <= 5) || (!rating && !text)) return false;
    if (!old && data.reviews.length >= MAX) { ui().toast("내 리뷰 저장 한도에 도달했어요. 오래된 리뷰를 삭제해 주세요."); return false; }
    const name = clean(p && p.name || old && old.productName || key,300);
    const entry = {id:old ? old.id : "r_" + Date.now() + "_" + Math.random().toString(36).slice(2,10), key, ...parts,
      productName:name, normalizedName:normalize(name), rating, text,
      tags:[...new Set((Array.isArray(values.tags) ? values.tags : []).filter(t=>TAGS.includes(t)))],
      createdAt:Date.now(), author:clean(values.author,30) || "익명"};
    data.reviews = data.reviews.filter(r => r.key !== key);
    data.reviews.push(entry);
    if (ui().write(KEY,data) === false) return false;
    mirror(key,entry);
    ui().emit("rk:analytics",{event:"review_submit"});
    changed({key, action:"save"}); return true;
  }
  function remove(key, id) {
    const data = load(), target = data.reviews.find(r=>r.key===key && (!id || r.id===id));
    if (!target) return false;
    data.reviews = data.reviews.filter(r=>r.id!==target.id);
    if (ui().write(KEY,data) === false) return false;
    const next = data.reviews.filter(r=>r.key===key).sort((a,b)=>b.createdAt-a.createdAt)[0];
    mirror(key,next || null);
    changed({key, action:"delete"}); return true;
  }
  function legacyGet(mall,id) {
    const r = forProduct(mall+":"+id)[0];
    return r ? {rate:r.rating,text:r.text,ts:r.createdAt} : null;
  }
  function legacySave(mall,id,rate,text) {
    const key = mall+":"+id, old = forProduct(key)[0];
    return save(key,{rating:rate || (old && old.rating) || 0,text,tags:old && old.tags,author:old && old.author},true);
  }
  function legacyDelete(mall,id) { return remove(mall+":"+id); }
  function badge(key) {
    const s = summarize(forProduct(key));
    if (!s.count) return "";
    const tone = s.average >= 4.5 ? "good" : s.average >= 3.5 ? "warn" : "bad";
    return '<span class="rkr-badge rkr-'+tone+'" title="이 기기의 내 평점">⭐ 내 평점 '+s.average.toFixed(1)+' ('+s.count+')</span>';
  }
  const prettyDate = ts => Number.isFinite(Number(ts)) && Number(ts) > 0 ? new Date(Number(ts)).toLocaleDateString("ko-KR") : "";
  function showForm(key) {
    const p = product(key), r = forProduct(key)[0] || {};
    const host = ui().modal("내 리뷰 작성",'<div class="rkr"><p class="rkr-note">이 기기에서만 보이는 내 리뷰예요. 공식몰 리뷰나 다른 이용자 평가에 반영되지 않습니다.</p><h3>'+esc(p && p.name || r.productName || key)+'</h3>'+
      '<form class="rkr-form"><fieldset><legend>별점 (필수)</legend><div class="rkr-stars">'+[1,2,3,4,5].map(n=>'<button type="button" data-rate="'+n+'" aria-pressed="'+(Number(r.rating)===n)+'" aria-label="'+n+'점">'+n+' ★</button>').join("")+'</div></fieldset>'+
      '<label>내 후기 (200자 이내)<textarea name="text" maxlength="200" rows="4" placeholder="실제 사용한 느낌을 기록하세요">'+esc(r.text||"")+'</textarea></label>'+
      '<fieldset><legend>태그 (선택)</legend><div class="rkr-chips">'+TAGS.map(t=>'<label><input type="checkbox" name="tag" value="'+esc(t)+'" '+((r.tags||[]).includes(t)?"checked":"")+'>'+esc(t)+'</label>').join("")+'</div></fieldset>'+
      '<label>닉네임 (선택)<input name="author" maxlength="30" value="'+esc(r.author||"")+'" placeholder="익명"></label><p class="rkr-note">전화번호·주소 등 개인정보는 입력하지 마세요. 브라우저 저장 공간을 지우면 기록도 삭제됩니다.</p>'+
      '<p class="rkr-error" role="alert"></p><div class="rkr-actions"><button type="button" data-back>돌아가기</button><button type="submit" class="rkr-primary">저장</button></div></form></div>');
    const form = host.querySelector("form"); let rating = Number(r.rating || 0);
    form.querySelectorAll("[data-rate]").forEach(b=>b.addEventListener("click",()=>{
      rating=Number(b.dataset.rate);
      form.querySelectorAll("[data-rate]").forEach(x=>x.setAttribute("aria-pressed",String(Number(x.dataset.rate)===rating)));
    }));
    host.querySelector("[data-back]").addEventListener("click",()=>open(key));
    form.addEventListener("submit",e=>{
      e.preventDefault();
      if (!rating) { form.querySelector(".rkr-error").textContent="별점을 선택해 주세요."; form.querySelector("[data-rate]").focus(); return; }
      const tags = [...form.querySelectorAll('input[name="tag"]:checked')].map(e=>e.value);
      if (save(key,{rating,text:form.elements.text.value,author:form.elements.author.value,tags},false)) {
        ui().toast("내 리뷰가 저장됐어요"); open(key);
      } else form.querySelector(".rkr-error").textContent="저장하지 못했어요. 저장 공간을 확인해 주세요.";
    });
  }
  function open(key) {
    if (!keyParts(key)) return;
    const p = product(key), rows = forProduct(key), stat = summarize(rows);
    if (!p && !rows.length) { ui().toast("상품 데이터를 찾지 못했어요."); return; }
    const name = p && p.name || rows[0].productName;
    const host = ui().modal("⭐ 내 리뷰",'<div class="rkr"><h3>'+esc(name)+'</h3><p class="rkr-note">내 기기의 리뷰만 집계해요. 공식몰 평점과 다른 이용자의 공유 후기는 기존 상세 화면에서 확인하세요.</p>'+
      '<div class="rkr-summary"><strong>'+ (stat.average===null ? "평점 없음" : "★ "+stat.average.toFixed(1)+" / 5") +'</strong><span>별점 '+stat.count+'건 · 내 리뷰 '+rows.length+'건</span></div>'+
      '<div class="rkr-distribution">'+[5,4,3,2,1].map(n=>'<div><span>'+n+'점</span><span class="rkr-track"><b style="width:'+(stat.count?stat.counts[n-1]/stat.count*100:0)+'%"></b></span><span>'+stat.counts[n-1]+'건</span></div>').join("")+'</div>'+
      '<div class="rkr-chips"><button type="button" data-filter="" aria-pressed="true">전체 ('+rows.length+')</button>'+TAGS.map(t=>'<button type="button" data-filter="'+esc(t)+'" aria-pressed="false">'+esc(t)+' ('+rows.filter(r=>(r.tags||[]).includes(t)).length+')</button>').join("")+'</div>'+
      '<div class="rkr-list"></div><button type="button" data-write class="rkr-primary">'+(rows.length ? "내 리뷰 수정" : "+ 리뷰 작성")+'</button></div>');
    const body = host.querySelector(".rkr-list");
    function show(tag) {
      const filtered = tag ? rows.filter(r=>(r.tags||[]).includes(tag)) : rows;
      body.innerHTML = filtered.length ? filtered.map(r=>'<article class="rkr-review"><b>'+ (r.rating ? "★ "+r.rating+"점" : "별점 미입력")+'</b> · '+esc(r.author)+' <span class="rkr-note">'+esc(prettyDate(r.createdAt))+'</span><p>'+esc(r.text||"후기 문구 없음")+'</p><p class="rkr-note">'+esc((r.tags||[]).join(" · "))+'</p><button data-delete="'+esc(r.id)+'" type="button">삭제</button></article>').join("") : '<p class="rkr-empty">이 조건에 맞는 내 리뷰가 없어요.</p>';
      body.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>{
        if (confirm("이 기기의 내 리뷰를 삭제할까요?") && remove(key,b.dataset.delete)) { ui().toast("삭제했어요."); open(key); }
      }));
    }
    host.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{
      host.querySelectorAll("[data-filter]").forEach(x=>x.setAttribute("aria-pressed",String(x===b))); show(b.dataset.filter);
    }));
    host.querySelector("[data-write]").addEventListener("click",()=>showForm(key)); show("");
  }
  function renderSection() {
    const el = document.getElementById("reviews-section");
    if (!el) return;
    const rows=list().slice().sort((a,b)=>b.createdAt-a.createdAt);
    el.innerHTML='<div class="rkr"><h2>⭐ 내 리뷰·평점</h2><p class="rkr-note">내 리뷰는 서버에 전송하지 않으며 이 브라우저에만 저장됩니다. 공식몰 평점과 공개 후기는 기존 상품 상세에서 확인하세요.</p><label class="rkr-search-label">상품 찾아 리뷰 작성<input type="search" placeholder="상품명·쇼핑몰 검색" data-search maxlength="100"></label><div data-results></div><h3>내 리뷰 '+rows.length+'건</h3><div class="rkr-list">'+(rows.length ? rows.map(r=>'<article class="rkr-review"><strong>'+esc(product(r.key)?.name||r.productName)+'</strong><p>'+esc(r.mall)+' · '+(r.rating ? "⭐ "+r.rating+"점" : "별점 없음")+' · '+esc(prettyDate(r.createdAt))+'</p><button type="button" data-open="'+esc(r.key)+'">내 리뷰 보기</button></article>').join("") : '<p class="rkr-empty">아직 내 리뷰가 없어요. 상품을 검색하거나 랭킹 카드에서 작성할 수 있어요.</p>')+'</div></div>';
    const input=el.querySelector("[data-search]"), result=el.querySelector("[data-results]");
    input.addEventListener("input",()=>{
      const q=clean(input.value,100).toLowerCase();
      const hits=q ? (RKData.getProducts()||[]).filter(p=>[p.name,p.mallName].join(" ").toLowerCase().includes(q)).slice(0,15) : [];
      result.innerHTML=q ? hits.map(p=>'<button type="button" class="rkr-product" data-open="'+esc(p.key)+'">'+esc(p.name)+' · '+esc(p.mallName)+'</button>').join("") || '<p class="rkr-empty">검색 결과가 없어요.</p>' : "";
    });
    el.addEventListener("click",sectionClick,{once:false});
  }
  function sectionClick(event) {
    const b=event.target.closest("[data-open]");
    if (b && event.currentTarget.contains(b)) open(b.dataset.open);
  }
  let initialized=false;
  function init() {
    if(initialized)return; initialized=true;
    load(); renderSection();
    Promise.resolve(RKData.ready()).then(renderSection).catch(()=>{});
    window.addEventListener("storage",e=>{ if(e.key===KEY) changed(); });
  }
  window.RKReviews={init,open,badge,list,forProduct,summarize,save,remove,legacyGet,legacySave,legacyDelete,KEY,TAGS};
})();
