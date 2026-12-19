/* node rankingking/tools/build_quiz_shares.cjs — static OG previews for result links. */
const fs=require('node:fs'),path=require('node:path');
const {types}=require('../test/quiz-data.js');
const root=path.join(__dirname,'..','test'), base='https://sw391011-png.github.io/rankingking/test/';
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const variants=[{dir:root,rel:'./',slug:'',title:'나는 어떤 쇼핑러일까? 쇼핑 성향 테스트 | 랭킹킹',desc:'10문항으로 내 쇼핑 성향을 찾고, 어울리는 몰의 최신 인기 상품 3개를 확인해 보세요.'},...Object.entries(types).map(([k,t])=>({dir:path.join(root,'results',k),rel:'../../',slug:k,title:`나는 '${t.name}' 쇼핑러 | 랭킹킹`,desc:t.desc}))];
for(const v of variants){
 const self=v.slug?base+'results/'+v.slug+'/?t='+v.slug:base, up=v.rel+'../';
 const out=`<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#f8f7f3">
${v.slug?'<meta name="robots" content="noindex,follow">':''}
<title>${esc(v.title)}</title>
<meta name="description" content="${esc(v.desc)}">
<link rel="canonical" href="${esc(self)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="ko_KR">
<meta property="og:site_name" content="랭킹킹">
<meta property="og:title" content="${esc(v.title)}">
<meta property="og:description" content="${esc(v.desc)}">
<meta property="og:url" content="${esc(self)}">
<meta property="og:image" content="https://sw391011-png.github.io/rankingking/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${up}icon-192.png">
<link rel="stylesheet" href="${v.rel}quiz.css?v=1">
<script src="${v.rel}quiz-data.js?v=1" defer></script>
<script src="${v.rel}quiz.js?v=1" defer></script>
<script src="${up}share.js" defer></script>
</head>
<body data-quiz-root="${v.rel}" data-result="${v.slug}">
<a class="skip" href="#quiz">테스트로 바로가기</a>
<header class="q-bar"><a class="q-brand" href="${up}">랭킹킹<span>.</span></a><a class="q-link" href="${up}">랭킹 홈 ⟶</a></header>
<main id="quiz" class="q-shell">
<section class="q-panel q-start" id="qStart" ${v.slug?'hidden':''} aria-labelledby="qTitle">
 <p class="q-tag">SHOPPING QUIZ</p><h1 id="qTitle">나는 어떤<br>쇼핑러일까?</h1>
 <p>평소 쇼핑하듯 골라보세요.<br>어울리는 쇼핑몰의 인기 상품도 같이 보여드려요.</p>
 <p class="q-meta">10문항 · 약 1분 · 8가지 유형</p>
 <button class="q-primary" id="qBegin" type="button">테스트 시작</button>
 <a class="q-link q-legacy" href="${v.rel}pick.html">기존 상품 3개 고르기 테스트</a>
</section>
<section class="q-panel" id="qPlay" aria-labelledby="qQuestion" hidden>
 <div class="q-progress-top"><button id="qBack" class="q-back" type="button">← 이전</button><span id="qStep"></span></div>
 <progress id="qProgress" value="0" max="10" aria-label="테스트 진행 상황"></progress>
 <h2 id="qQuestion" tabindex="-1"></h2><div id="qOptions" class="q-options"></div>
</section>
<section class="q-panel q-result" id="qResult" aria-labelledby="qType" hidden>
 <p class="q-tag">내 쇼핑 성향</p><h1 id="qType" tabindex="-1"></h1><p id="qDesc"></p>
 <dl class="q-pair"><div><dt>나와 잘 맞는 유형</dt><dd id="qMatch"></dd></div><div><dt>장바구니가 다른 유형</dt><dd id="qDifferent"></dd></div></dl>
 <h2 id="qProductTitle">이 유형이 볼 만한 최신 몰 랭킹</h2>
 <p id="qProductsStatus" class="q-muted" role="status"></p><ul id="qProducts" class="q-products"></ul>
 <a id="qMall" class="q-link" href="${up}">이 유형의 몰 랭킹 보기 ⟶</a>
 <div class="q-actions" data-rk-share>
  <button class="q-primary" type="button" data-share>친구에게 결과 공유</button>
  <button class="q-secondary" type="button" data-copy>링크 복사</button>
  <p class="rk-share-msg q-muted" role="status"></p>
 </div>
 <a class="q-secondary q-block" href="${v.rel}">나도 해보기</a>
 <a id="qGift" class="q-link q-block" href="${up}gift/" hidden>예산별 선물 고르기 ⟶</a>
</section>
<noscript><p>테스트를 이용하려면 자바스크립트를 켜 주세요.</p></noscript>
</main>
<footer class="q-footer">응답은 저장하거나 전송하지 않아요. 표시되는 상품과 가격은 랭킹 데이터 수집 시점 기준이에요.</footer>
</body>
</html>
`;
 fs.mkdirSync(v.dir,{recursive:true});fs.writeFileSync(path.join(v.dir,'index.html'),out);
}
