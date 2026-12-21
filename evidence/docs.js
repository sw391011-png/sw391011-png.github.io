/* 증거함 — 개인정보 가림 · A4 서류 4종 생성 */
window.EBD = (function () {
  "use strict";

  var DOCS = [
    { id: "statement", title: "사건 경위서", sub: "무슨 일이 있었는지 시간 순서로 정리", icon: "doc", note: "관리사무소·기관·상대방에게 사건을 설명하는 기본 문서" },
    { id: "damage", title: "피해 내역서", sub: "피해 항목과 금액 합계표", icon: "receipt", note: "금액이 입력된 기록만 합산합니다" },
    { id: "certify", title: "내용증명 초안", sub: "요구사항과 회신 기한을 담은 시정 요청", icon: "shield", note: "발송 전 반드시 내용을 확인하세요" },
    { id: "evidence", title: "증거 자료 목록", sub: "제출할 자료를 번호로 정리한 표", icon: "folder", note: "사진·대화·영수증을 한눈에" }
  ];

  var AGENCY = {
    noise: "층간소음 이웃사이센터 및 관할 환경분쟁조정위원회",
    leak: "관할 지방환경분쟁조정위원회 또는 하자심사·분쟁조정위원회",
    lease: "주택임대차분쟁조정위원회",
    defect: "하자심사·분쟁조정위원회",
    trade: "수사기관 또는 법원",
    custom: "관할 조정기관"
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  /* 전화번호 · 계좌 · 상세 주소 · 주민번호 가림 */
  function maskText(input) {
    if (input == null) return "";
    var t = String(input);
    // 휴대폰
    t = t.replace(/(01[016789])[-.\s]?(\d{3,4})[-.\s]?(\d{4})/g, "$1-****-$3");
    // 지역번호·대표번호
    t = t.replace(/(^|[^\d*])(0\d{1,2})[-.\s]?(\d{3,4})[-.\s]?(\d{4})/g, function (m, pre, a, b, c) {
      return pre + a + "-****-" + c;
    });
    // 계좌번호 (숫자-숫자-숫자) — 날짜(2026-11-25)는 제외
    t = t.replace(/(^|[^\d*])(\d{2,6})-(\d{2,6})-(\d{2,8})(?!\d)/g, function (m, pre, a, b, c) {
      if (/^(19|20)\d{2}$/.test(a) && b.length <= 2 && c.length <= 2) return m;
      return pre + a + "-" + new Array(Math.min(b.length, 6) + 1).join("*") + "-****" + c.slice(-2);
    });
    // 주민등록번호
    t = t.replace(/(^|[^\d*])(\d{6})[-]?(\d{7})(?!\d)/g, function (m, pre, a, b) { return pre + a + "-*******"; });
    // 상세 주소 (동·읍·면·로·길 뒤 번지 이하)
    t = t.replace(/((?:[가-힣]+(?:특별시|광역시|시|도)\s*)?(?:[가-힣]+(?:구|군|시)\s*)?[가-힣]+(?:동|읍|면|로|길))\s+[0-9][0-9\-]*(?:\s*[0-9]+(?:동|호|층|호수))*/g, "$1 ***");
    return t;
  }

  function makeText(privacy) {
    return function (v) { return esc(privacy ? maskText(v) : v); };
  }

  function nl2br(safe) { return String(safe).replace(/\r?\n/g, "<br>"); }

  function pad(n) { return n < 10 ? "0" + n : "" + n; }

  function parseDate(str) {
    if (!str) return null;
    var d = new Date(str);
    if (isNaN(d.getTime())) return null;
    return d;
  }

  function dateOnly(str) {
    var d = parseDate(str);
    if (!d) return "—";
    return d.getFullYear() + ". " + (d.getMonth() + 1) + ". " + d.getDate() + ".";
  }

  function dateTime(str) {
    var d = parseDate(str);
    if (!d) return "—";
    return d.getFullYear() + ". " + (d.getMonth() + 1) + ". " + d.getDate() + ". " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function clip(s, n) {
    var t = String(s == null ? "" : s).replace(/\s+/g, " ").trim();
    if (t.length <= n) return t;
    var cut = t.slice(0, n);
    var sp = cut.lastIndexOf(" ");
    if (sp > n * 0.55) cut = cut.slice(0, sp);
    return cut.replace(/[.,;:]$/, "") + "…";
  }

  function money(n) {
    var v = Number(n) || 0;
    return v.toLocaleString("ko-KR") + "원";
  }

  function todayText() {
    var d = new Date();
    return d.getFullYear() + ". " + (d.getMonth() + 1) + ". " + d.getDate() + ".";
  }

  function firstLast(events) {
    if (!events.length) return { first: null, last: null };
    var sorted = events.slice().sort(function (a, b) { return a.at < b.at ? -1 : 1; });
    return { first: sorted[0].at, last: sorted[sorted.length - 1].at };
  }

  function docHeader(kind, T) {
    return '<div class="d-head"><div class="d-logo"><span class="d-seal">증</span><span class="d-logoname">증거함</span></div>' +
      '<div class="d-kind">' + T(kind) + "</div></div>";
  }

  function metaTable(rows, T) {
    return '<table class="d-meta">' + rows.map(function (r) {
      return '<tr><th>' + T(r[0]) + "</th><td>" + r[1] + "</td></tr>";
    }).join("") + "</table>";
  }

  function signBlock(T, name) {
    return '<div class="d-sign"><div class="d-sign-date">' + todayText() + "</div>" +
      '<div class="d-sign-name">작성자　' + T(name || "________") + "　　<span class=\"d-sign-line\">(서명 또는 인)</span></div></div>";
  }

  function docFooter(extra) {
    return '<div class="d-foot"><span>증거함으로 작성한 문서입니다. 법적 효력을 보장하는 법률 자문이 아닙니다.</span><span>증거함 · evidence box</span></div>' +
      (extra ? '<div class="d-foot-note">' + extra + "</div>" : "");
  }

  function caseMeta(ctx, T) {
    return metaTable([
      ["사건명", T(ctx.caseObj.title)],
      ["사건 유형", T(ctx.type.label)],
      ["작성자", T(ctx.caseObj.my.name || "________") + (ctx.caseObj.my.phone ? " · " + T(ctx.caseObj.my.phone) : "")],
      ["상대방", T(ctx.caseObj.other.name || "________") + (ctx.caseObj.other.phone ? " · " + T(ctx.caseObj.other.phone) : "")],
      ["작성일", todayText()]
    ], T);
  }

  function introSentence(ctx, T) {
    var p = firstLast(ctx.events);
    var period = p.first ? dateOnly(p.first) + "부터 " + dateOnly(p.last) + "까지" : "기록된 시점";
    var s = "본인은 " + T(ctx.caseObj.other.name || "상대방") + "을(를) 상대로 " + T(ctx.type.label) + "에 관한 아래와 같은 일을 겪었습니다. " +
      "발생 기간은 " + period + "이며, 현재까지 남긴 기록은 " + ctx.events.length + "건, 그중 금액으로 확인되는 피해는 " + money(ctx.total) + "입니다.";
    return s;
  }

  /* ---------- 1. 사건 경위서 ---------- */
  function statement(ctx, T) {
    var rows = ctx.events.slice().sort(function (a, b) { return a.at < b.at ? -1 : 1; });
    var body = rows.map(function (ev, i) {
      var imgs = (ev.images || []).length;
      return '<div class="d-ev"><div class="d-ev-h"><span class="d-ev-no">' + (i + 1) + "</span>" +
        '<span class="d-ev-date">' + dateTime(ev.at) + "</span>" +
        '<span class="d-ev-title">' + T(ev.title || "(제목 없음)") + "</span>" +
        '<span class="d-ev-type">' + T(ctx.eventLabel(ev.type)) + "</span></div>" +
        (ev.detail ? '<p class="d-ev-body">' + nl2br(T(ev.detail)) + "</p>" : "") +
        ((ev.amount > 0 || imgs) ? '<div class="d-ev-foot">' +
          (ev.amount > 0 ? "<span>피해 금액 " + money(ev.amount) + "</span>" : "") +
          (imgs ? "<span>첨부 " + imgs + "점</span>" : "") + "</div>" : "") +
        "</div>";
    }).join("");

    var amountRows = rows.filter(function (e) { return Number(e.amount) > 0; });
    var summaryHTML = (ctx.caseObj.summary || "").trim()
      ? nl2br(T(ctx.caseObj.summary).trim())
      : introSentence(ctx, T);

    return docHeader("사건 경위서", T) +
      '<h1 class="d-title">사 건 경 위 서</h1>' +
      caseMeta(ctx, T) +
      '<section class="d-sec"><h2>1. 사건 개요</h2><p class="d-p">' + summaryHTML +
      "</p></section>" +
      '<section class="d-sec"><h2>2. 발생 경위</h2>' +
      (rows.length ? '<div class="d-evs">' + body + "</div>" : '<p class="d-p d-empty">아직 기록이 없습니다.</p>') +
      "</section>" +
      '<section class="d-sec"><h2>3. 피해 내용 및 금액</h2>' +
      (amountRows.length
        ? '<ul class="d-ul">' + amountRows.map(function (e) { return "<li>" + dateOnly(e.at) + " " + T(e.title) + " — " + money(e.amount) + "</li>"; }).join("") + "</ul>" +
          '<p class="d-total">합계　<b>' + money(ctx.total) + "</b></p>"
        : '<p class="d-p">현재까지 금액으로 산정한 피해는 없습니다. 금액이 발생했다면 타임라인에 피해 금액을 입력해 주세요.</p>') +
      "</section>" +
      '<section class="d-sec"><h2>4. 요구 사항</h2><p class="d-p">' + nl2br(T(ctx.caseObj.demand || "________________")) + "</p></section>" +
      '<section class="d-sec"><h2>5. 첨부 자료</h2><p class="d-p">피해 내역서 1부, 증거 자료 목록 1부, 현장 사진·대화 캡처 등 ' + ctx.imageCount + "점</p></section>" +
      signBlock(T, ctx.caseObj.my.name) +
      docFooter("");
  }

  /* ---------- 2. 피해 내역서 ---------- */
  function damage(ctx, T) {
    var rows = ctx.events.filter(function (e) { return Number(e.amount) > 0; })
      .sort(function (a, b) { return a.at < b.at ? -1 : 1; });
    var noAmount = ctx.events.filter(function (e) { return !(Number(e.amount) > 0); });

    var table = rows.length ? '<table class="d-table"><thead><tr><th class="c-no">연번</th><th class="c-date">발생 일시</th><th>피해 내용</th><th class="c-type">구분</th><th class="c-money">금액</th></tr></thead><tbody>' +
      rows.map(function (e, i) {
        return "<tr><td class=\"c-no\">" + (i + 1) + "</td><td>" + dateTime(e.at) + "</td><td>" + T(e.title) +
          (e.detail ? '<div class="d-sub">' + nl2br(T(clip(e.detail, 150))) + "</div>" : "") +
          "</td><td class=\"c-type\">" + T(ctx.eventLabel(e.type)) + "</td><td class=\"c-money\">" + money(e.amount) + "</td></tr>";
      }).join("") +
      '</tbody><tfoot><tr><td colspan="4" class="d-sum-label">합계</td><td class="c-money d-sum">' + money(ctx.total) + "</td></tr></tfoot></table>"
      : '<p class="d-p d-empty">금액이 입력된 기록이 없습니다. 타임라인에서 영수증·견적 기록에 피해 금액을 입력하면 자동으로 합계가 계산됩니다.</p>';

    return docHeader("피해 내역서", T) +
      '<h1 class="d-title">피 해 내 역 서</h1>' +
      metaTable([
        ["사건명", T(ctx.caseObj.title)],
        ["작성자", T(ctx.caseObj.my.name || "________")],
        ["작성일", todayText()]
      ], T) +
      '<section class="d-sec"><p class="d-p">위 사건과 관련하여 아래와 같이 피해 내역을 정리합니다. 금액은 영수증·견적서 등 기록에 입력된 값이며, 실제 배상액은 협의·조정 결과에 따라 달라질 수 있습니다.</p></section>' +
      '<section class="d-sec">' + table + "</section>" +
      (noAmount.length ? '<section class="d-sec"><h2>금액을 산정하지 않은 기록</h2><p class="d-p d-small">' +
        noAmount.map(function (e) { return dateOnly(e.at) + " " + T(e.title); }).join(" · ") + "</p></section>" : "") +
      '<p class="d-note">※ 합계는 입력된 금액의 단순 합산입니다. 부가세, 수리 전 견적과 실제 지출의 차이, 정신적 피해 등은 포함되지 않았습니다.</p>' +
      signBlock(T, ctx.caseObj.my.name) +
      docFooter("");
  }

  /* ---------- 3. 내용증명 초안 ---------- */
  function certify(ctx, T) {
    var rows = ctx.events.slice().sort(function (a, b) { return a.at < b.at ? -1 : 1; });
    var days = Number(ctx.caseObj.replyDays) || 14;
    var demand = (ctx.caseObj.demand || "").trim();

    return docHeader("내용증명", T) +
      '<div class="d-draft">초안 · 발송 전 확인</div>' +
      '<h1 class="d-title">내 용 증 명</h1>' +
      '<div class="d-subtitle">' + T(ctx.caseObj.title) + "에 관한 시정 요청</div>" +
      '<table class="d-addr"><tr><th>수신인</th><td>' + T(ctx.caseObj.other.name || "________") +
      (ctx.caseObj.other.address ? "<br>" + T(ctx.caseObj.other.address) : "") +
      (ctx.caseObj.other.phone ? "<br>" + T(ctx.caseObj.other.phone) : "") + "</td></tr>" +
      "<tr><th>발신인</th><td>" + T(ctx.caseObj.my.name || "________") +
      (ctx.caseObj.my.address ? "<br>" + T(ctx.caseObj.my.address) : "") +
      (ctx.caseObj.my.phone ? "<br>" + T(ctx.caseObj.my.phone) : "") + "</td></tr></table>" +
      '<section class="d-sec"><h2>1. 사실관계</h2><p class="d-p">' +
      nl2br(T(ctx.caseObj.summary || "").trim() || "본인은 귀하와 관련하여 아래와 같은 사실이 있음을 알려드립니다.") + "</p>" +
      (rows.length ? '<ul class="d-ul d-ul-dense">' + rows.slice(0, 20).map(function (e) {
        return "<li>" + dateTime(e.at) + " — " + T(e.title) + (e.detail ? " (" + T(clip(e.detail, 55)) + ")" : "") + "</li>";
      }).join("") + "</ul>" : "") +
      "</section>" +
      '<section class="d-sec"><h2>2. 요구 사항</h2><p class="d-p">' + nl2br(T(demand || "________________")) + "</p></section>" +
      '<section class="d-sec"><h2>3. 회신 기한</h2><p class="d-p">위 요구 사항에 대하여 이 문서를 받은 날로부터 ' + days + "일 이내에 서면으로 회신하여 주시기 바랍니다.</p></section>" +
      '<section class="d-sec"><h2>4. 향후 조치</h2><p class="d-p">기한 내에 회신이 없거나 요구 사항이 이행되지 않을 경우, ' + T(AGENCY[ctx.type.id] || "관할 조정기관") + "에 조정을 신청하거나 법적 절차를 진행할 수 있음을 알려드립니다.</p></section>" +
      '<section class="d-sec"><h2>첨부</h2><p class="d-p">사건 경위서 1부 · 피해 내역서 1부 · 증거 자료 목록 1부</p></section>' +
      signBlock(T, ctx.caseObj.my.name) +
      docFooter("발송 안내 — 내용증명은 같은 내용 2통을 작성해 1통을 보내고 1통은 발송인이 보관합니다. 우체국 방문 또는 인터넷우체국(epost.go.kr)에서 접수할 수 있습니다.");
  }

  /* ---------- 4. 증거 자료 목록 ---------- */
  function kbText(n) {
    if (!n) return "";
    if (n >= 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + "MB";
    return Math.max(1, Math.round(n / 1024)) + "KB";
  }
  function evidence(ctx, T) {
    var rows = ctx.events.slice().sort(function (a, b) { return a.at < b.at ? -1 : 1; });
    var fileCount = 0, totalBytes = 0;
    var table = rows.length
      ? '<table class="d-table d-table-ev"><thead><tr><th class="c-no">파일번호</th><th>자료명</th><th class="c-date">취득 일시</th><th class="c-type">형태</th><th class="c-attach">첨부 파일</th></tr></thead><tbody>' +
        rows.map(function (e, i) {
          var imgs = e.images || [];
          var no = "E-" + ("0" + (i + 1)).slice(-2);
          var detail = imgs.map(function (id, k) {
            var info = ctx.imgInfo ? ctx.imgInfo(id) : null;
            if (info && info.size) totalBytes += info.size;
            fileCount++;
            var nm = info && info.name ? clip(info.name, 20) + " " : "";
            var sz = info && info.size ? kbText(info.size) : "";
            return no + "-" + (k + 1) + " " + esc(nm) + (sz ? "(" + sz + ")" : "");
          }).join("<br>");
          return "<tr><td class=\"c-no\">" + no + "</td><td><b>" + T(e.title) + "</b>" +
            (e.detail ? '<div class="d-sub">' + T(clip(e.detail, 44)) + "</div>" : "") +
            "</td><td>" + dateTime(e.at) + "</td><td class=\"c-type\">" + T(ctx.eventLabel(e.type)) + "</td><td class=\"c-attach\">" +
            (imgs.length ? "파일 " + imgs.length + "개<br>" + detail : "원본 보관") + "</td></tr>";
        }).join("") + "</tbody></table>"
      : '<p class="d-p d-empty">아직 기록이 없습니다.</p>';

    var counts = {};
    rows.forEach(function (e) { counts[e.type] = (counts[e.type] || 0) + 1; });
    var summary = Object.keys(counts).map(function (k) { return ctx.eventLabel(k) + " " + counts[k] + "건"; }).join(" · ");

    return docHeader("증거 자료 목록", T) +
      '<h1 class="d-title">증 거 자 료 목 록</h1>' +
      metaTable([
        ["사건명", T(ctx.caseObj.title)],
        ["작성자", T(ctx.caseObj.my.name || "________")],
        ["작성일", todayText()]
      ], T) +
      '<section class="d-sec"><p class="d-p">아래 자료는 위 사건과 관련하여 본인이 수집·보관한 기록입니다. 총 <b>' + rows.length + "건</b>" +
      (summary ? " (" + summary + ")" : "") + "이며, ‘첨부’ 표시가 있는 자료는 이미지 파일로 함께 보관하고 있습니다.</p></section>" +
      '<section class="d-sec">' + table + "</section>" +
      (fileCount ? '<p class="d-note">※ 첨부 파일 ' + fileCount + '개 · 합계 약 ' + kbText(totalBytes) + '. 증거함은 사진을 넣을 때 긴 변 1800px 이하·JPEG 품질 0.86으로 자동 압축합니다(1.2MB 미만 원본은 그대로 두고, 1장당 20MB까지만 첨부). 제출용은 파일번호(E-01-1 등)를 원본 파일 이름 앞에 붙여 두면 찾기 쉬워요.</p>' : '') +
      '<p class="d-note">※ 제출 시 사진 파일 이름과 촬영 일시가 함께 남도록 원본을 첨부하세요. 상대방의 개인정보가 포함된 자료는 제출 범위를 확인한 뒤 첨부하세요.</p>' +
      signBlock(T, ctx.caseObj.my.name) +
      docFooter("");
  }

  var BUILDERS = { statement: statement, damage: damage, certify: certify, evidence: evidence };

  /* 인쇄·미리보기 공통: A4 한 장 */
  function sheet(docId, ctx) {
    var T = makeText(ctx.privacy);
    var fn = BUILDERS[docId] || BUILDERS.statement;
    return '<div class="sheet-inner">' + fn(ctx, T) + "</div>";
  }

  function meta(docId) {
    for (var i = 0; i < DOCS.length; i++) if (DOCS[i].id === docId) return DOCS[i];
    return DOCS[0];
  }

  return {
    DOCS: DOCS, maskText: maskText, esc: esc, makeText: makeText, clip: clip,
    dateOnly: dateOnly, dateTime: dateTime, money: money, todayText: todayText,
    sheet: sheet, meta: meta
  };
})();
