#!/usr/bin/env node
/* 선물 금액 판정소 — 상황별 정적 페이지 + 기준표 생성기
   사용: node gift/tools/build-pages.js   (저장소 루트나 gift/ 어디서든)
   · gift/s/<slug>/index.html 을 상황마다 하나씩 만듭니다.
   · gift/index.html 의 <!-- RATES:START --> ~ <!-- RATES:END --> 사이 기준표를 다시 씁니다.
   · sitemap.xml 의 <!-- GIFT-PAGES:START --> ~ END 사이를 다시 씁니다.
   data.js 를 고친 뒤나 해가 바뀐 뒤 한 번 돌리세요. */
"use strict";
var fs = require("fs"), path = require("path");
var GIFT_DIR = path.resolve(__dirname, "..");
var ROOT = path.resolve(GIFT_DIR, "..");
var D = require(path.join(GIFT_DIR, "data.js"));
var ORIGIN = "https://sw391011-png.github.io";
var TODAY = D.kstToday(), YEAR = TODAY.slice(0, 4);
var REL_COLS = ["work", "friend", "lover", "family", "neighbor", "client", "teacher", "official"];

function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function cell(sit, rel) {
  if (rel === "teacher" && sit === "daycare") {
    var bt = D.BASE[sit].teacher;
    return bt[0] + "~" + bt[2] + "만<br><small>유치원 담임 불가</small>";
  }
  if (rel === "teacher") return "선물 불가<br><small>손편지만</small>";
  var b = D.BASE[sit][rel];
  if (rel === "official") return Math.min(b[0], 5) + "~5만<br><small>법정 한도</small>";
  return b[0] + "~" + b[2] + "만";
}
function ratesTable(sits, linkRows) {
  var head = "<tr><th scope=\"col\">상황</th>" + REL_COLS.map(function (r) { return "<th scope=\"col\">" + esc(D.REL[r].label) + "</th>"; }).join("") + "</tr>";
  var body = sits.map(function (k) {
    var S = D.SIT[k];
    var th = linkRows ? "<a href=\"/gift/s/" + S.slug + "/\">" + esc(S.label) + "</a>" : esc(S.label);
    return "<tr><th scope=\"row\">" + th + "</th>" + REL_COLS.map(function (r) { return "<td>" + cell(k, r) + "</td>"; }).join("") + "</tr>";
  }).join("\n          ");
  return "<table class=\"rates\">\n        <caption class=\"sr-only\">상황·관계별 선물 금액 기준</caption>\n        <thead>" + head + "</thead>\n        <tbody>\n          " + body + "\n        </tbody>\n      </table>";
}

var LEGAL_P = "상대가 <b>직무 관련 공직자·교직원·언론인</b>이면 청탁금지법이 적용돼요. 일반 선물은 <b>5만 원</b>, 농수산물·농수산가공품(원료의 50% 넘게 농수산물)은 <b>15만 원</b>, 설·추석 전 24일부터 후 5일까지는 <b>30만 원</b>이에요. <b>현금과 백화점·온누리상품권 같은 금액상품권은 안 되고</b>, 물품·용역 교환권만 5만 원까지 돼요. 인허가 민원인·입찰 참여자·평가 대상자처럼 <b>직접 이해관계</b>가 있으면 5만 원 이하라도 안 되고, <b>현재 담임·교과 선생님</b>과 <b>국공립·사립 유치원 담임·담당 교원</b>께는 가액과 상관없이(5만 원 이하도 허용되지 않아요) 손편지·카드만 돼요.";
var SRC = "<a href=\"" + D.LEGAL.links.acrc.href + "\" target=\"_blank\" rel=\"noopener\">" + D.LEGAL.links.acrc.label + "</a> · <a href=\"" + esc(D.LEGAL.links.easylaw.href) + "\" target=\"_blank\" rel=\"noopener\">" + D.LEGAL.links.easylaw.label + "</a>";

/* 상황별 소개·FAQ (정적 페이지 본문) */
var INTRO = {
  birthday: "생일 선물은 평소 얼마나 자주 보는지가 금액을 가장 크게 가릅니다. 직장 동료는 1~3만 원, 친한 친구는 3~5만 원, 연인·가족은 5~10만 원대가 흔해요.",
  house: "집들이 선물은 새집에서 바로 쓰는 소모품이 실패가 없습니다. 동료·지인은 2~3만 원, 친한 친구는 3~5만 원, 가족·절친은 5~10만 원대가 흔해요.",
  reply: "결혼·출산 답례품은 받은 마음의 절반 정도가 기준입니다. 하객 답례품은 1인당 5,000~10,000원, 개인 답례는 2~5만 원이 흔해요.",
  thanks: "감사·명절 선물은 상대가 공직자·교직원인지부터 확인하세요. 일반 관계라면 2~5만 원, 부모님·어른은 5~30만 원으로 폭이 넓습니다.",
  career: "승진·퇴사 선물은 개인보다 팀 단위로 모으는 편이 안전합니다. 1인 1~3만 원씩 모아 한 가지를 준비하는 게 흔해요.",
  hospital: "병문안 선물은 환자와 보호자가 바로 쓰는 것이 좋습니다. 꽃다발은 병원 반입 제한이 많아 피하고, 2~5만 원대 실용품이나 위로 봉투가 흔해요.",
  xmas: "크리스마스·연말 선물은 동료·지인끼리는 1~3만 원 마니토 수준, 연인은 5~20만 원, 가족은 3~10만 원이 흔합니다. 공직자·선생님께는 연말이라고 예외가 없어요.",
  seollal: "설 선물은 부모님·어른께 5~30만 원, 동료·지인에겐 2~5만 원이 흔합니다. 상대가 공직자라면 설 전 24일부터 후 5일까지 농수산물만 30만 원까지 돼요.",
  birth: "출산 축하 선물은 신생아용보다 한 치수 큰 옷이나 육아 소모품이 실패가 없습니다. 동료·지인은 2~5만 원, 친한 친구는 5~10만 원이 흔해요.",
  grad: "졸업·입학 선물은 새 학교·새 출발에서 바로 쓰는 물건이 좋습니다. 지인은 1~3만 원, 가족은 5~30만 원으로 나이와 학교급에 따라 폭이 넓어요.",
  dol: "돌 선물은 돌잔치 참석 여부와 가까운 정도에 따라 3~10만 원이 흔하고, 가족은 돌 반지 등 10~30만 원까지 갑니다.",
  daycare: "어린이집·유치원·학원 선생님 선물은 먼저 국공립·사립 유치원 담임·담당 교원인지 확인하세요. 국공립·사립 유치원 담임·담당 교원은 평가·지도 관계라 5만 원 이하의 선물도 허용되지 않아요(0원 · 선물 불가). 아이가 직접 쓴 손편지·카드만 가능해요. 민간 어린이집 보육교사와 학원 강사는 청탁금지법 대상은 아니지만 관행 금액은 3~5만 원대예요.",
  parents: "어버이날 부모님 감사 선물은 함께 시간을 보내는 것과 건강·생활 선물이 중심이에요. 부모님·친척 10~30만 원, 지인·이웃 2~5만 원대가 흔하고, 매년 반복해도 부담 없는 소모품·외식이 실패가 적어요.",
  opening: "개업·이사·첫 출근 선물은 지인 2~5만 원, 친한 친구 3~10만 원, 가족·거래처 5~20만 원대가 흔해요. 금전 봉투보다 화분·다과·사무용품처럼 새 공간에서 바로 쓰는 선물이 기억에 남아요."
};
var EXTRA_FAQ = {
  xmas: [["선생님께 크리스마스 선물해도 되나요?", "현재 담임·교과 선생님께는 크리스마스든 연말이든 금액과 상관없이 선물이 안 됩니다. 학생이 직접 쓴 카드나 손편지만 괜찮아요."]],
  seollal: [["설 명절에 공무원에게 30만 원 선물해도 되나요?", "설 전 24일부터 후 5일까지, 농수산물이나 농수산가공품(원료의 50% 넘게 농수산물)일 때만 30만 원까지 됩니다. 다른 물품은 5만 원, 현금과 금액상품권은 안 되고, 직접 이해관계가 있으면 아예 안 돼요."]],
  thanks: [["추석에 공무원에게 선물해도 되나요?", "직무 관련 공무원에게 사교·의례 목적이라면 일반 선물 5만 원, 농수산물 15만 원(추석 전 24일~후 5일 30만 원)까지입니다. 인허가·입찰·평가처럼 직접 이해관계가 있으면 금액과 상관없이 안 돼요."]],
  grad: [["졸업식 날 담임 선생님께 선물해도 되나요?", "졸업식 전까지는 아직 평가·지도 관계라 손편지만 됩니다. 졸업해서 관계가 끝난 뒤에는 5만 원 이하 선물이 가능해요(현금·금액상품권 제외)."]],
  daycare: [["어린이집·유치원·학원 선생님께 선물해도 되나요?", "국공립·사립 유치원 담임·담당 교원은 자녀를 평가·지도하는 관계라 청탁금지법상 5만 원 이하의 선물도 허용되지 않아요(0원 · 선물 불가). 아이가 직접 쓴 손편지·카드만 가능해요. 민간 어린이집 보육교사와 학원 강사는 청탁금지법 대상은 아니지만 원·학원 자체 규정을 확인하고 3~5만 원대 선물이 흔해요."], ["어린이집 선생님 선물 얼마가 적당한가요?", "민간 어린이집·학원 강사는 3~5만 원대가 흔해요. 국공립·사립 유치원 담임·담당 교원은 평가·지도 관계라 5만 원 이하도 선물이 허용되지 않아요(0원 · 선물 불가). 손편지·카드만 가능해요."]],
  parents: [["어버이날 부모님 선물 얼마가 적당한가요?", "부모님·친척은 10~30만 원, 지인·이웃은 2~5만 원대가 흔해요. 매년 반복되는 날이라 홍삼·외식권·생활용품처럼 부담 없이 소모되는 선물이 실패가 적어요."], ["부모님께 현금·용돈은 얼마가 적당한가요?", "금액보다 함께 식사하거나 평소 필요한 걸 사 드리는 편이 좋아요. 봉투에 담을 때는 10~30만 원 안팎이 흔하고 '용돈'이라고 가볍게 드리면 부담이 줄어요."]],
  opening: [["개업 선물로 화환이 좋나요?", "화환은 가게 앞에서 가장 눈에 띄지만 관리·정리가 필요해 요즘은 화분·동양란·다과 세트를 더 선호하는 곳도 많아요. 장사를 많이 아는 사이라면 현수막·화분·대접용 간식이 무난합니다."], ["첫 출근 선물은 뭐가 좋나요?", "동료·후배 첫 출근에는 텀블러·다과·손편지 정도가 부담이 없어요. 사내 규정과 팀 분위기를 먼저 확인하세요."]]
};
/* 상황별 추가 안내 (기준표 아래) */
var EXTRA_NOTE = {
  daycare: "<b>어린이집·유치원·학원 선생님</b>은 신분을 먼저 구분하세요. <b>국공립·사립 유치원 담임·담당 교원</b>(국공립은 교육공무원, 사립은 사립학교 교직원)은 평가·지도 관계라 <b>청탁금지법상 5만 원 이하의 선물도 허용되지 않아요</b>(<b>0원 · 선물 불가</b>). 아이가 직접 쓴 <b>손편지·카드만 가능</b>해요. <b>민간 어린이집 보육교사와 학원 강사</b>는 청탁금지법 대상은 아니지만 원·학원 자체 규정이 더 엄격할 수 있고, 관행 금액은 3~5만 원대예요."
};
/* 상황별 FAQ (기본 템플릿 대신 쓸 질문·답변) */
var FAQ_CUSTOM = {
  daycare: function (S, k) { return [
    ["어린이집 선생님 선물은 얼마가 적당한가요?", INTRO[k]],
    ["국공립·유치원 선생님께 선물해도 되나요?", "국공립·사립 유치원 담임·담당 교원은 자녀를 평가·지도하는 관계라 청탁금지법상 5만 원 이하의 선물도 허용되지 않아요(0원 · 선물 불가). 아이가 직접 쓴 손편지·카드만 가능해요. 졸업·진급으로 평가·지도 관계가 끝난 뒤에는 5만 원 이하 선물이 가능해요(현금·금액상품권 제외)."],
    ["민간 어린이집·학원 강사에게는 얼마가 적당한가요?", "청탁금지법 대상은 아니지만 원·학원 내부 규정에서 선물을 제한하는 경우가 많아요. 관행 금액은 3~5만 원대이며, 학부모 여럿이 모아 반 아이들 이름의 간식·교구 기증으로 전하면 부담이 덜해요."]
  ].concat(EXTRA_FAQ[k] || []); },
  parents: function (S, k) { return [
    ["어버이날 선물은 얼마가 적당한가요?", INTRO[k]],
    ["부모님께 현금·용돈은 얼마가 적당한가요?", "봉투에 담을 때는 10~30만 원 안팎이 흔하고 '용돈'이라고 가볍게 드리면 부담이 줄어요. 금액보다 함께 식사하거나 평소 필요한 걸 사 드리는 편이 더 고마워요."],
    ["매년 반복해도 부담 없는 어버이날 선물은?", "홍삼·건강 간식, 외식·여행 같은 시간 선물, 실내화·담요 같은 매일 쓰는 생활 선물이 실패가 적어요. 용돈 봉투만 드리기보다 한 줄 손편지를 함께 넣어 주세요."]
  ].concat(EXTRA_FAQ[k] || []); },
  opening: function (S, k) { return [
    ["개업 선물은 얼마가 적당한가요?", INTRO[k]],
    ["개업 선물로 화환이 좋나요?", "화환은 가게 앞에서 가장 눈에 띄지만 관리·정리가 필요해 요즘은 화분·동양란·다과 세트를 더 선호하는 곳도 많아요. 장사를 많이 아는 사이라면 현수막·화분·대접용 간식이 무난합니다."],
    ["첫 출근 선물은 뭐가 좋나요?", "동료·후배 첫 출근에는 텀블러·다과·손편지 정도가 부담이 없어요. 사내 규정과 팀 분위기를 먼저 확인하고 고가 선물은 피하세요."]
  ].concat(EXTRA_FAQ[k] || []); }
};

function page(k) {
  var S = D.SIT[k], url = ORIGIN + "/gift/s/" + S.slug + "/";
  var b = D.BASE[k];
  var title = S.kw + " 얼마? 관계별 적정 금액 (" + YEAR + " 기준) — 선물 금액 판정소";
  var desc = S.kw + " 얼마가 적당할까? 직장 동료 " + b.work[0] + "~" + b.work[2] + "만 원, 친한 친구 " + b.friend[0] + "~" + b.friend[2] + "만 원, 가족 " + b.family[0] + "~" + b.family[2] + "만 원. 실패 없는 선물, 지뢰 선물, 복사용 멘트와 청탁금지법 기준까지.";
  var faq = FAQ_CUSTOM[k] ? FAQ_CUSTOM[k](S, k) : [
    [S.kw + "은 얼마가 적당한가요?", INTRO[k]],
    ["직장 상사에게 " + S.kw + "을 해도 되나요?", "직장에서는 개인보다 팀 단위로 1인 1~3만 원씩 모아 한 가지를 준비하는 편이 안전합니다. 상사가 공무원이고 직무 관련이 있다면 일반 선물은 5만 원까지예요."],
    ["선생님께 " + S.kw + "을 해도 되나요?", "현재 담임·교과 선생님께는 청탁금지법상 가액과 상관없이 선물이 안 됩니다. 학생이 직접 쓴 손편지나 카드만 괜찮아요."]
  ].concat(EXTRA_FAQ[k] || []);
  var rkBudget = Math.round(b.friend[1] * 10000);
  var rkBudgetLabel = b.friend[1] + "만 원";
  var gifts = D.GIFT[k].map(function (band, i) {
    var lbl = ["3만 원 이하", "3~7만 원", "7만 원 이상"][i];
    return "<li><b>" + lbl + "</b> — " + band.slice(0, 3).map(function (g) { return esc(g.n); }).join(", ") + "</li>";
  }).join("\n        ");
  var mines = D.MINE[k].map(function (m) { return "<li><b>" + esc(m.n) + "</b> — " + esc(m.w) + "</li>"; }).join("\n        ");
  var msgs = D.MSG[k].map(function (m) { return "<li><span class=\"msg-k\">" + esc(m.k) + "</span> " + esc(m.v) + "</li>"; }).join("\n        ");
  var others = Object.keys(D.SIT).filter(function (x) { return x !== k; }).map(function (x) {
    return "<a class=\"sit-link\" href=\"/gift/s/" + D.SIT[x].slug + "/\">" + D.SIT[x].emoji + " " + esc(D.SIT[x].kw) + " 얼마</a>";
  }).join("\n      ");
  var ld = {
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: faq.map(function (q) { return { "@type": "Question", name: q[0], acceptedAnswer: { "@type": "Answer", text: q[1] } }; })
  };
  var crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "선물 금액 판정소", item: ORIGIN + "/gift/" },
    { "@type": "ListItem", position: 2, name: S.kw + " 얼마", item: url } ] };
  return "<!DOCTYPE html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n" +
"<meta name=\"google-adsense-account\" content=\"ca-pub-1228559005793652\">\n<script async src=\"https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1228559005793652\" crossorigin=\"anonymous\"></script>\n" +
"<title>" + esc(title) + "</title>\n<meta name=\"description\" content=\"" + esc(desc) + "\">\n<meta name=\"robots\" content=\"index, follow, max-image-preview:large\">\n" +
"<meta name=\"color-scheme\" content=\"light dark\">\n<link rel=\"canonical\" href=\"" + url + "\">\n" +
"<meta property=\"og:title\" content=\"" + esc(S.kw + " 얼마? 관계별 적정 금액") + "\">\n<meta property=\"og:description\" content=\"" + esc(desc) + "\">\n<meta property=\"og:type\" content=\"article\">\n<meta property=\"og:url\" content=\"" + url + "\">\n<meta property=\"og:image\" content=\"" + ORIGIN + "/gift/og.png\">\n<meta property=\"og:locale\" content=\"ko_KR\">\n<meta name=\"twitter:card\" content=\"summary_large_image\">\n" +
"<link rel=\"stylesheet\" href=\"https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css\">\n<link rel=\"stylesheet\" href=\"../../styles.css?v=1.3.0\">\n" +
"<script type=\"application/ld+json\">" + JSON.stringify(ld) + "</script>\n<script type=\"application/ld+json\">" + JSON.stringify(crumbs) + "</script>\n</head>\n<body>\n" +
"<a class=\"skip\" href=\"#main\">본문으로 바로 가기</a>\n<header class=\"top\">\n  <div class=\"wrap top-inner\">\n    <a class=\"brand\" href=\"/gift/\"><span class=\"brand-mark\" aria-hidden=\"true\">🎁</span><span class=\"brand-text\"><b>선물 금액 판정소</b><small><span class=\"yr\">" + YEAR + "</span> 기준 · 1분 판정</small></span></a>\n  </div>\n</header>\n" +
"<main id=\"main\">\n  <section class=\"hero wrap\">\n    <p class=\"eyebrow\"><a href=\"/gift/\">선물 금액 판정소</a> › " + esc(S.kw) + " 얼마</p>\n" +
"    <h1>" + S.emoji + " " + esc(S.kw) + ",<br><em>얼마가 적당할까?</em></h1>\n    <p class=\"lead\">" + esc(INTRO[k]) + "</p>\n" +
"    <p><a class=\"btn btn-primary btn-lg\" href=\"/gift/?sit=" + k + "#formArea\">🎁 내 조건으로 1분 판정 받기</a></p>\n  </section>\n" +
"  <section class=\"wrap info\">\n    <h2 class=\"sec-title\">" + esc(S.kw) + " 관계별 금액 (<span class=\"yr\">" + YEAR + "</span> 기준)</h2>\n    <p class=\"sec-lead\">혼자서 직접 전하는 경우의 흔한 금액대예요. 공개 설문이 없는 항목이 많아 관행 기준입니다.</p>\n" +
"    <div class=\"table-wrap\">\n      " + ratesTable([k], false) + "\n    </div>\n" +
"    <p class=\"table-note\">· " + LEGAL_P + "<br>· 민간 거래처는 법정 한도가 없어요. 회사 윤리규정을 확인하세요.<br>· 출처: " + SRC + "</p>\n" +
(EXTRA_NOTE[k] ? "    <p class=\"table-note extra-note\">· " + EXTRA_NOTE[k] + "</p>\n" : "") +
"    <h2 class=\"sec-title\">실패 확률 낮은 " + esc(S.kw) + "</h2>\n    <ul class=\"plain-list\">\n        " + gifts + "\n    </ul>\n" +
"    <h2 class=\"sec-title\">이건 피하세요 — 지뢰 선물</h2>\n    <ul class=\"plain-list\">\n        " + mines + "\n    </ul>\n" +
"    <h2 class=\"sec-title\">그대로 쓰는 한 줄</h2>\n    <ul class=\"plain-list\">\n        " + msgs + "\n    </ul>\n" +
"    <div class=\"rk-gift-card\" id=\"rkGiftCard\" data-sit=\"" + k + "\" data-budget=\"" + rkBudget + "\" data-budget-label=\"" + esc(rkBudgetLabel) + "\" hidden>\n      <h3><span aria-hidden=\"true\">🎁</span> 이 예산으로 지금 잘 팔리는 선물</h3>\n      <p class=\"card-lead\" id=\"rkGiftNote\">랭킹킹 인기 순위에서 골라요 · 친구 기준 적정 예산 " + esc(rkBudgetLabel) + " 이하</p>\n      <ul class=\"rk-gift-list\" id=\"rkGiftList\"></ul>\n      <div class=\"rk-gift-foot\"><a class=\"rk-gift-all\" id=\"rkGiftAll\" href=\"/rankingking/?utm_source=gift&amp;utm_medium=referral&amp;utm_content=static_" + k + "\">랭킹킹 전체 순위 보러가기 →</a></div>\n    </div>\n" +
"    <div class=\"ad-slot\" aria-label=\"광고\">\n      <span class=\"ad-label\">광고</span>\n      <ins class=\"adsbygoogle\" style=\"display:block;width:100%;min-height:90px\" data-ad-client=\"ca-pub-1228559005793652\" data-ad-format=\"auto\" data-full-width-responsive=\"true\"></ins>\n      <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>\n    </div>\n" +
"    <h2 class=\"sec-title\">자주 묻는 질문</h2>\n    <div class=\"faq\">\n      " + faq.map(function (q) { return "<details><summary>" + esc(q[0]) + "</summary><p>" + esc(q[1]) + "</p></details>"; }).join("\n      ") + "\n    </div>\n" +
"    <p><a class=\"btn btn-primary\" href=\"/gift/?sit=" + k + "#formArea\">친밀도·예산까지 넣어서 판정 받기 →</a></p>\n" +
"    <h2 class=\"sec-title\">다른 상황 선물 얼마</h2>\n    <div class=\"sit-links\">\n      " + others + "\n    </div>\n  </section>\n</main>\n" +
"<footer class=\"foot\">\n  <div class=\"wrap\">\n    <p class=\"foot-brand\"><span aria-hidden=\"true\">🎁</span> 선물 금액 판정소</p>\n    <p class=\"foot-note\">금액은 공개 설문이 없는 항목이 많아 관행 기준으로 잡은 참고값입니다. 청탁금지법 내용은 " + TODAY.slice(0, 7).replace("-", "년 ") + "월 기준이며, 정확한 해석은 국민권익위원회와 소속 기관 안내를 확인하세요.</p>\n    <p class=\"foot-links\"><a href=\"/\">홈</a><a href=\"/gift/\">선물 금액 판정소</a><a href=\"/privacy.html\">개인정보</a></p>\n    <p class=\"foot-copy\">© <span class=\"yr\">" + YEAR + "</span> 선물 금액 판정소</p>\n  </div>\n</footer>\n" +
"<script>(function(){var y=String(new Date(Date.now()+324e5).getUTCFullYear());document.querySelectorAll('.yr').forEach(function(e){e.textContent=y});document.title=document.title.replace(/20\\d\\d/,y);})();</script>\n" +
"<script src=\"/visit.js\" defer></script>\n<script src=\"../../rk-static.js\" defer></script>\n</body>\n</html>\n";
}

function replaceBetween(file, start, end, content) {
  var s = fs.readFileSync(file, "utf8");
  var a = s.indexOf(start), b = s.indexOf(end);
  if (a < 0 || b < 0) throw new Error("marker missing in " + file + ": " + start);
  s = s.slice(0, a + start.length) + "\n" + content + "\n" + s.slice(b);
  fs.writeFileSync(file, s);
}

var keys = Object.keys(D.SIT);
keys.forEach(function (k) {
  var dir = path.join(GIFT_DIR, "s", D.SIT[k].slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), page(k));
});
/* 메인 기준표: 시즌 상황을 위로 */
var order = ["xmas", "seollal", "birthday", "house", "reply", "thanks", "career", "hospital", "birth", "grad", "dol", "daycare", "parents", "opening"];
replaceBetween(path.join(GIFT_DIR, "index.html"), "<!-- RATES:START -->", "<!-- RATES:END -->", "      " + ratesTable(order, true) + "\n      ");
replaceBetween(path.join(ROOT, "sitemap.xml"), "<!-- GIFT-PAGES:START -->", "<!-- GIFT-PAGES:END -->",
  keys.map(function (k) { return "  <url><loc>" + ORIGIN + "/gift/s/" + D.SIT[k].slug + "/</loc><lastmod>" + TODAY + "</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>"; }).join("\n") + "\n  ");
console.log("built " + keys.length + " pages + rates table + sitemap (" + TODAY + ")");
