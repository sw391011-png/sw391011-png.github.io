/* 증거함 — app.js : 화면 · 기록 · 서류 · 백업 */
(function () {
  "use strict";

  var TPL = window.EBT, STORE = window.EBS, DOC = window.EBD;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var ESC = DOC.esc;

  var state = {
    cases: [], caseId: null, tab: "record",
    filter: "all", sort: "asc", docId: "statement",
    privacy: true, eventType: "photo",
    editingEventId: null, pending: [], removedIds: [], caseMode: "edit",
    lb: { list: [], index: 0 }
  };
  var imgCache = {};      // id -> {blob, thumbUrl, url, name, size, type}
  var liveUrls = [];
  var lastFocus = null;

  /* ================= 유틸 ================= */
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function debounce(fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); }; }
  function pad2(n) { return n < 10 ? "0" + n : "" + n; }
  function isoDate(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
  function nowTime(d) { return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }
  function money(n) { return (Number(n) || 0).toLocaleString("ko-KR") + "원"; }
  function parseAt(at) { var d = new Date(at); return isNaN(d.getTime()) ? null : d; }

  function dayLabel(ymd) {
    var d = new Date(ymd + "T00:00:00");
    if (isNaN(d.getTime())) return ymd;
    var w = ["일", "월", "화", "수", "목", "금", "토"][d.getDay()];
    return d.getFullYear() + "년 " + (d.getMonth() + 1) + "월 " + d.getDate() + "일 <span class=\"dow\">(" + w + ")</span>";
  }
  function timeLabel(at) {
    var d = parseAt(at); if (!d) return "";
    return pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }
  function mask(s) { return state.privacy ? DOC.maskText(s) : s; }
  function txt(s) { return ESC(mask(s == null ? "" : s)); }

  function toast(msg, isErr) {
    var el = $("#toast");
    el.textContent = msg;
    el.className = "toast show" + (isErr ? " err" : "");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.className = "toast"; }, 2800);
  }

  /* ================= 모달 ================= */
  function anyModalOpen() {
    return $$(".modal").some(function (m) { return !m.hidden; }) || !$("#lightbox").hidden;
  }
  function openModal(id) {
    lastFocus = document.activeElement;
    var m = document.getElementById(id);
    if (!m) return;
    m.hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(function () {
      var f = m.querySelector(".modal-body input:not([type=hidden]), .modal-body textarea, .modal-foot .btn.primary, .modal-head .icon-btn");
      if (f) { try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } }
    }, 70);
  }
  function closeModal(id) {
    var m = id ? document.getElementById(id) : $$(".modal").filter(function (x) { return !x.hidden; }).pop();
    if (!m) return;
    m.hidden = true;
    if (!anyModalOpen()) document.body.style.overflow = "";
    if (lastFocus && document.contains(lastFocus)) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }

  var confirmResolve = null;
  function askConfirm(opts) {
    $("#confirmTitle").textContent = opts.title || "확인";
    $("#confirmText").textContent = opts.text || "";
    var ok = $("#confirmOk");
    ok.textContent = opts.ok || "확인";
    ok.className = "btn " + (opts.danger ? "danger" : "primary");
    $("#confirmCancel").textContent = opts.cancel || "취소";
    openModal("modalConfirm");
    return new Promise(function (resolve) { confirmResolve = resolve; });
  }
  function settleConfirm(val) {
    closeModal("modalConfirm");
    if (confirmResolve) { confirmResolve(val); confirmResolve = null; }
  }

  /* ================= 데이터 ================= */
  function currentCase() {
    for (var i = 0; i < state.cases.length; i++) if (state.cases[i].id === state.caseId) return state.cases[i];
    return null;
  }
  function typeOf(c) { return TPL.typeById((c && c.type) || "custom"); }
  function sortedEvents(asc) {
    var c = currentCase(); if (!c) return [];
    var list = c.events.slice();
    list.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });
    return asc === false ? list.reverse() : list;
  }
  function totalAmount() {
    var c = currentCase(); if (!c) return 0;
    return c.events.reduce(function (n, e) { return n + (Number(e.amount) || 0); }, 0);
  }
  function autoDone(rule) {
    var c = currentCase(); if (!c || !rule) return false;
    var ev = c.events;
    switch (rule) {
      case "photo": return ev.some(function (e) { return e.type === "photo" && (e.images || []).length > 0; });
      case "chat": return ev.some(function (e) { return e.type === "chat"; });
      case "receipt": return ev.some(function (e) { return e.type === "receipt"; }) || totalAmount() > 0;
      case "visit": return ev.some(function (e) { return e.type === "visit"; });
      case "memo": return ev.some(function (e) { return e.type === "memo"; });
      case "events3": return ev.length >= 3;
      case "amount": return totalAmount() > 0;
      case "other": return !!(c.other.name && c.other.phone);
      case "backup": return !!c.backupAt;
      default: return false;
    }
  }
  function checklist() {
    var c = currentCase(); if (!c) return { items: [], reqDone: 0, reqTotal: 0, recDone: 0, recTotal: 0, pct: 0 };
    var t = typeOf(c), out = { items: [], reqReq: 0, reqDone: 0, reqTotal: 0, recDone: 0, recTotal: 0, pct: 0 };
    t.checklist.forEach(function (it) {
      var auto = it.auto ? autoDone(it.auto) : false;
      var done = auto || !!c.checks[it.id];
      out.items.push({ def: it, done: done, auto: auto });
      if (it.level === "req") { out.reqTotal++; if (done) out.reqDone++; }
      else { out.recTotal++; if (done) out.recDone++; }
    });
    var w = (out.reqDone * 2 + out.recDone), tot = (out.reqTotal * 2 + out.recTotal);
    out.pct = tot ? Math.round((w / tot) * 100) : 0;
    return out;
  }

function normalizeCase(c) {
    c = c || {};
    var known = TPL.types.some(function (t) { return t.id === c.type; });
    c.id = c.id || "case-" + uid();
    c.type = known ? c.type : "custom";
    c.title = c.title || "제목 없는 사건";
    c.summary = c.summary || "";
    c.my = c.my || {}; c.other = c.other || {};
    c.checks = c.checks || {};
    c.stage = Math.max(0, Math.min(3, Number(c.stage) || 0));
    c.replyDays = Math.max(3, Math.min(60, Number(c.replyDays) || 14));
    c.events = Array.isArray(c.events) ? c.events.filter(function (e) { return e && e.at; }).map(function (e) {
      var okType = TPL.eventTypes.some(function (t) { return t.id === e.type; });
      return {
        id: e.id || "ev-" + uid(), at: String(e.at).slice(0, 16), type: okType ? e.type : "memo",
        title: e.title || "", detail: e.detail || "", amount: Math.max(0, Number(e.amount) || 0),
        images: Array.isArray(e.images) ? e.images : []
      };
    }) : [];
    if (!c.createdAt) c.createdAt = new Date().toISOString();
    if (!c.updatedAt) c.updatedAt = c.createdAt;
    return c;
  }

  function persist(c) {
    c = c || currentCase(); if (!c) return Promise.resolve();
    c.updatedAt = new Date().toISOString();
    return STORE.putCase(c).catch(function () { toast("저장에 실패했습니다. 백업을 만들어 두세요.", true); });
  }
  function activeStore() { try { localStorage.setItem("eb.active", state.caseId || ""); } catch (e) {} }

  function switchCase(id) {
    state.caseId = id; activeStore();
    revokeUrls(); imgCache = {};
    return loadImages(id).then(function () {
      renderAll(); closeModal("modalCases");
    });
  }
  function revokeUrls() {
    liveUrls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
    liveUrls = [];
  }
  function loadImages(caseId) {
    if (!caseId) return Promise.resolve();
    return STORE.getImages(caseId).then(function (recs) {
      recs.forEach(function (r) {
        var thumbUrl = r.thumb ? URL.createObjectURL(r.thumb) : null;
        var url = URL.createObjectURL(r.blob);
        if (thumbUrl) liveUrls.push(thumbUrl);
        liveUrls.push(url);
        imgCache[r.id] = { blob: r.blob, thumbUrl: thumbUrl, url: url, name: r.name, size: r.size, type: r.type };
      });
    }).catch(function () {});
  }

  /* ================= 렌더: 상단 ================= */
  function renderHeader() {
    var c = currentCase(); if (!c) return;
    var t = typeOf(c), cl = checklist();
    $("#caseTypeIcon").innerHTML = TPL.icon(t.icon);
    $("#caseTypeLabel").textContent = t.label;
    $("#caseTitle").textContent = c.title || "제목 없는 사건";
    $("#statEvents").textContent = c.events.length + "건";
    $("#statAmount").textContent = money(totalAmount());
    $("#statReady").textContent = cl.pct + "%";
    $("#miniBar").style.width = cl.pct + "%";
    $("#btnPrivacy").setAttribute("aria-pressed", state.privacy ? "true" : "false");
    $("#btnPrivacy").title = state.privacy ? "개인정보 가림 켜짐 — 눌러서 끄기" : "개인정보 가림 꺼짐 — 눌러서 켜기";
  }

  /* ================= 렌더: 사이드 ================= */
  function renderSide() {
    var c = currentCase(), cl = checklist(); if (!c) return;
    var ring = $("#ringFg"), C = 2 * Math.PI * 42;
    ring.style.strokeDashoffset = (C * (1 - cl.pct / 100)).toFixed(1);
    $(".ring-wrap").className = "ring-wrap" + (cl.pct >= 100 ? " done" : cl.pct < 35 ? " low" : cl.pct < 70 ? " warn" : "");
    $("#sideReady").textContent = cl.pct + "%";
    $("#reqCount").textContent = cl.reqDone + "/" + cl.reqTotal;
    $("#recCount").textContent = cl.recDone + "/" + cl.recTotal;

    var missingReq = cl.items.filter(function (i) { return !i.done && i.def.level === "req"; });
    var missingRec = cl.items.filter(function (i) { return !i.done && i.def.level === "rec"; });
    var title, desc;
    if (!c.events.length) { title = "기록을 시작해 주세요"; desc = "첫 기록을 남기면 체크리스트가 자동으로 채워집니다."; }
    else if (missingReq.length) { title = "필수 자료 " + missingReq.length + "개가 부족합니다"; desc = "지금 있는 기록으로도 서류는 만들 수 있지만, 빠진 자료를 채우면 설득력이 높아집니다."; }
    else if (missingRec.length) { title = "필수 자료는 모두 갖췄습니다"; desc = "권장 자료 " + missingRec.length + "개를 보완하면 더 단단한 기록이 됩니다."; }
    else { title = "모든 자료가 준비되었습니다"; desc = "서류 탭에서 4종 문서를 인쇄하거나 PDF로 저장하세요."; }
    $("#readyTitle").textContent = title;
    $("#readyDesc").textContent = desc;

    var next = nextActions(cl, missingReq);
    $("#nextList").innerHTML = next.length ? next.map(function (n) {
      return '<li><span class="n-ico">' + TPL.icon(n.icon) + "</span><span>" + ESC(n.label) + '<span class="n-sub">' + ESC(n.sub) + "</span></span></li>";
    }).join("") : '<li class="n-empty">할 일이 없습니다. 서류를 확인해 보세요.</li>';

    var banner = $("#nextBanner");
    if (next.length) {
      banner.innerHTML = '<div class="nb-card"><span class="nb-ico">' + TPL.icon(next[0].icon) + "</span><div><b>" + ESC(next[0].label) + "</b><span>" + ESC(next[0].sub) + "</span></div><button class=\"btn subtle small\" data-next=\"0\">열기</button></div>";
    } else { banner.innerHTML = ""; }

    $("#stageMiniLabel").textContent = (c.stage + 1) + "단계 · " + TPL.stages[c.stage].label;
    $("#stageDots").innerHTML = TPL.stages.map(function (s, i) {
      return "<i class=\"" + (i < c.stage ? "done" : i === c.stage ? "on" : "") + "\"></i>";
    }).join("");
  }

  var nextIndex = 0;
  function nextActions(cl, missingReq) {
    var c = currentCase(), out = [];
    if (!c.events.length) out.push({ icon: "plus", label: "첫 기록 추가", sub: "일어난 일을 날짜·시각과 함께", action: "addEvent" });
    if (missingReq.length) out.push({ icon: "alert", label: "필수 자료 보완 — " + missingReq[0].def.label, sub: "증거 점검에서 이유를 확인하세요", action: "tab:check" });
    if (!c.my.name) out.push({ icon: "edit", label: "내 정보 입력", sub: "서류의 작성자로 들어갑니다", action: "case" });
    if (c.events.length && totalAmount() === 0) out.push({ icon: "receipt", label: "피해 금액 입력", sub: "피해 내역서 합계가 자동 계산됩니다", action: "tab:record" });
    if (c.stage < 1 && cl.reqDone === cl.reqTotal) out.push({ icon: "shield", label: "관리주체에 알린 기록 남기기", sub: "1차 협의 단계로 넘어갈 준비가 되었습니다", action: "tab:stage" });
    if (!c.backupAt) out.push({ icon: "download", label: "JSON 백업 만들기", sub: "기기 저장은 언제든 사라질 수 있습니다", action: "backup" });
    if (c.stage >= 2) out.push({ icon: "doc", label: "내용증명 초안 확인", sub: "요구사항과 회신 기한을 확인하세요", action: "tab:docs" });
    nextIndex = out.length;
    return out.slice(0, 3);
  }

  /* ================= 렌더: 타임라인 ================= */
  function renderTimeline() {
    var c = currentCase(); if (!c) return;
    var counts = { all: c.events.length };
    TPL.eventTypes.forEach(function (t) { counts[t.id] = 0; });
    c.events.forEach(function (e) { counts[e.type] = (counts[e.type] || 0) + 1; });

    $("#eventFilters").innerHTML = [{ id: "all", label: "전체" }].concat(TPL.eventTypes).map(function (t) {
      var n = counts[t.id] || 0;
      return '<button class="chip" data-filter="' + t.id + '" aria-pressed="' + (state.filter === t.id ? "true" : "false") + '">' +
        (t.id === "all" ? "전체" : t.short) + ' <span class="cnt">' + n + "</span></button>";
    }).join("");
    $("#sortToggle").textContent = state.sort === "asc" ? "과거순 ↑" : "최신순 ↓";

    var list = sortedEvents(state.sort === "asc");
    if (state.filter !== "all") list = list.filter(function (e) { return e.type === state.filter; });

    $("#timelineEmpty").hidden = c.events.length > 0;
    if (!c.events.length) { $("#timeline").innerHTML = ""; return; }

    if (!list.length) {
      $("#timeline").innerHTML = '<div class="empty-inline" style="padding:26px"><h3>이 유형의 기록이 없습니다</h3><p>다른 유형을 선택하거나 새 기록을 추가해 보세요.</p><button class="btn subtle" data-open-event>기록 추가</button></div>';
      return;
    }

    var groups = [], key = null, cur = null;
    list.forEach(function (e) {
      var k = String(e.at).slice(0, 10);
      if (k !== key) { key = k; cur = { key: k, items: [] }; groups.push(cur); }
      cur.items.push(e);
    });
    var latestId = list.reduce(function (a, b) { return !a || b.at > a.at ? b : a; }, null);

    var idx = 0;
    $("#timeline").innerHTML = groups.map(function (g) {
      return '<div class="day-group"><div class="day-label"><span>' + dayLabel(g.key) + "</span></div>" +
        g.items.map(function (e) {
          var i = idx++;
          return eventCard(e, i, latestId && e.id === latestId.id);
        }).join("") + "</div>";
    }).join("");
  }

  function eventCard(e, i, isLatest) {
    var t = TPL.eventTypeById(e.type);
    var imgs = e.images || [];
    var thumbs = "";
    if (imgs.length) {
      thumbs = '<div class="ev-imgs">' + imgs.slice(0, 4).map(function (id, ix) {
        var rec = imgCache[id];
        var src = rec && rec.thumbUrl ? rec.thumbUrl : "";
        var last = ix === 3 && imgs.length > 4;
        return src
          ? '<button class="thumb" data-img="' + ESC(id) + '" data-ev="' + ESC(e.id) + '" data-ix="' + ix + '" aria-label="첨부 이미지 ' + (ix + 1) + ' 크게 보기"><img src="' + src + '" alt="' + ESC(e.title) + ' 첨부 이미지" loading="lazy" decoding="async">' + (last ? '<span class="img-count">+' + (imgs.length - 3) + "</span>" : "") + "</button>"
          : '<span class="thumb more">파일</span>';
      }).join("") + "</div>";
    }
    return '<article class="ev' + (isLatest ? " latest" : "") + '" style="--i:' + Math.min(i, 12) + '" data-id="' + ESC(e.id) + '">' +
      '<div class="ev-card">' +
        '<div class="ev-top">' +
          '<span class="ev-type t-' + t.id + '">' + TPL.icon(t.icon) + ESC(t.short) + "</span>" +
          '<span class="ev-time">' + timeLabel(e.at) + "</span>" +
          (Number(e.amount) > 0 ? '<span class="ev-amt">' + money(e.amount) + "</span>" : "") +
          '<div class="ev-actions">' +
            '<button class="icon-btn" data-edit="' + ESC(e.id) + '" aria-label="기록 수정">' + TPL.icon("edit") + "</button>" +
            '<button class="icon-btn" data-del="' + ESC(e.id) + '" aria-label="기록 삭제">' + TPL.icon("trash") + "</button>" +
          "</div>" +
        "</div>" +
        "<h4 class=\"ev-title\">" + txt(e.title) + "</h4>" +
        (e.detail ? '<p class="ev-detail">' + txt(e.detail) + "</p>" : "") +
        thumbs +
      "</div></article>";
  }

  /* ================= 렌더: 체크리스트 ================= */
  function renderChecklist() {
    var c = currentCase(), cl = checklist(); if (!c) return;
    $("#checkTypeName").textContent = typeOf(c).label;
    $("#checkScore").textContent = cl.pct + "%";
    $("#reqFrac").textContent = cl.reqDone + "/" + cl.reqTotal;
    $("#recFrac").textContent = cl.recDone + "/" + cl.recTotal;

    var missingReq = cl.items.filter(function (i) { return !i.done && i.def.level === "req"; });
    var missingRec = cl.items.filter(function (i) { return !i.done && i.def.level === "rec"; });
    var box = $("#diagBox");
    if (missingReq.length) {
      box.className = "diag warn";
      box.innerHTML = '<div class="diag-head">' + TPL.icon("alert") + "필수 자료 " + missingReq.length + "개가 비어 있습니다</div>" +
        "<p>지금도 서류는 만들어지지만, 아래 자료가 빠지면 기관 상담에서 같은 설명을 다시 해야 할 수 있습니다.</p>" +
        '<ul class="diag-list">' + missingReq.slice(0, 4).map(function (m) { return "<li>" + ESC(m.def.label) + " — " + ESC(firstSentence(m.def.why)) + "</li>"; }).join("") + "</ul>";
    } else if (missingRec.length) {
      box.className = "diag ok";
      box.innerHTML = '<div class="diag-head">' + TPL.icon("check") + "필수 자료는 모두 준비되었습니다</div>" +
        "<p>권장 자료 " + missingRec.length + "개를 보완하면 조정·협의에서 설명이 한결 수월해집니다.</p>" +
        '<ul class="diag-list">' + missingRec.slice(0, 3).map(function (m) { return "<li>" + ESC(m.def.label) + "</li>"; }).join("") + "</ul>";
    } else {
      box.className = "diag ok";
      box.innerHTML = '<div class="diag-head">' + TPL.icon("shield") + "모든 자료가 준비되었습니다</div><p>이제 서류 탭에서 4종 문서를 확인하고 인쇄하거나 PDF로 저장하세요.</p>";
    }

    $("#checkReq").innerHTML = cl.items.filter(function (i) { return i.def.level === "req"; }).map(checkRow).join("");
    $("#checkRec").innerHTML = cl.items.filter(function (i) { return i.def.level === "rec"; }).map(checkRow).join("");
  }

  function firstSentence(s) {
    var m = String(s || "").split(/[.!?]\s/)[0];
    return m.length > 62 ? m.slice(0, 60) + "…" : m;
  }
  function checkRow(it) {
    var id = ESC(it.def.id);
    var badge = it.auto ? '<span class="auto-badge">기록에서 자동</span>' : "";
    var reason = it.def.why ? '<span class="check-why">' + ESC(it.def.why) + "</span>" : "";
    if (it.auto) {
      return '<div class="check-item done locked" data-check="' + id + '" role="checkbox" aria-checked="true" aria-disabled="true" tabindex="-1">' +
        '<div class="check-box">' + TPL.icon("check") + "</div>" +
        '<div class="check-text"><span class="check-label">' + ESC(it.def.label) + badge + "</span>" + reason + "</div></div>";
    }
    return '<div class="check-item' + (it.done ? " done" : "") + '">' +
      '<label><input type="checkbox" class="check-input" data-check="' + id + '" ' + (it.done ? "checked" : "") + ' aria-label="' + ESC(it.def.label) + '">' +
      '<span class="check-box">' + TPL.icon("check") + "</span>" +
      '<span class="check-text"><span class="check-label">' + ESC(it.def.label) + "</span>" + reason + "</span></label></div>";
  }

  /* ================= 렌더: 단계 ================= */
  function renderStages() {
    var c = currentCase(); if (!c) return;
    var t = typeOf(c);
    $("#stageCurrent").textContent = (c.stage + 1) + "단계 · " + TPL.stages[c.stage].label;
    $("#stepper").innerHTML = '<div class="stepper-track"><i style="width:' + (c.stage / 3 * 100) + '%"></i></div>' +
      TPL.stages.map(function (s, i) {
        var cls = i < c.stage ? "done" : i === c.stage ? "active" : "";
        return '<button class="step ' + cls + '" data-stage="' + i + '" role="tab" aria-selected="' + (i === c.stage) + '">' +
          '<span class="step-dot">' + (i < c.stage ? TPL.icon("check") : (i + 1)) + "</span>" +
          '<span class="step-name">' + ESC(s.label) + "</span></button>";
      }).join("");

    var s = TPL.stages[c.stage];
    $("#stageDetail").innerHTML = '<div class="stage-detail">' +
      '<div class="stage-detail-head"><span class="stage-detail-no">' + (c.stage + 1) + " / 4</span><h3>" + ESC(s.label) + "</h3></div>" +
      '<p class="stage-goal">' + ESC(s.goal) + "</p>" +
      '<ul class="stage-tips">' + s.tips.map(function (tip) { return '<li><span class="tick">' + TPL.icon("check") + "</span><span>" + ESC(tip) + "</span></li>"; }).join("") + "</ul>" +
      (s.links.length ? '<div class="stage-links">' + s.links.map(function (l) {
        return '<a href="' + ESC(l.url) + '" target="_blank" rel="noopener noreferrer">' + ESC(l.label) + TPL.icon("link") + "</a>";
      }).join("") + "</div>" : "") +
      '<div class="stage-next">' +
        (c.stage < 3 ? '<button class="btn primary" data-next-stage="' + (c.stage + 1) + '">' + ESC(TPL.stages[c.stage + 1].label) + " 단계로 표시</button>" : '<button class="btn primary" data-tab-jump="docs">서류 확인하기</button>') +
        (c.stage > 0 ? '<button class="btn ghost" data-next-stage="' + (c.stage - 1) + '">이전 단계</button>' : "") +
      "</div></div>";

    $("#stageFlow").innerHTML = t.flow.map(function (f, i) {
      return '<div class="flow-cell' + (i === c.stage ? " on" : "") + '"><small>' + (i + 1) + "단계</small><span>" + ESC(f) + "</span></div>";
    }).join("");
  }

  /* ================= 렌더: 서류 ================= */
  function buildCtx() {
    var c = currentCase(), t = typeOf(c);
    return {
      caseObj: c, type: t, events: c.events, total: totalAmount(), privacy: state.privacy,
      imageCount: c.events.reduce(function (n, e) { return n + (e.images || []).length; }, 0),
      imgInfo: function (id) { var r = imgCache[id]; return r ? { name: r.name || "", size: r.size || 0, type: r.type || "" } : null; },
      eventLabel: function (id) { return TPL.eventTypeById(id).label; }
    };
  }
  function renderDocs() {
    var c = currentCase(); if (!c) return;
    $("#docTabs").innerHTML = DOC.DOCS.map(function (d) {
      return '<button class="doc-tab" data-doc="' + d.id + '" role="tab" aria-selected="' + (state.docId === d.id) + '">' +
        '<span class="dt-top"><span class="dt-ico">' + TPL.icon(d.icon) + "</span><b>" + ESC(d.title) + "</b></span>" +
        "<small>" + ESC(d.sub) + "</small></button>";
    }).join("");
    $("#replyDays").value = c.replyDays || 14;
    renderPaper();
  }
  function renderPaper() {
    var c = currentCase(); if (!c) return;
    var meta = DOC.meta(state.docId);
    $$("#docTabs .doc-tab").forEach(function (b) { b.setAttribute("aria-selected", b.dataset.doc === state.docId ? "true" : "false"); });
    var pages = paginate(DOC.sheet(state.docId, buildCtx()));
    var run = '<div class="page-run"><span>증거함 · ' + ESC(meta.title) + " (계속)</span><span>" + txt(c.title) + "</span></div>";
    $("#paper").innerHTML = pages.map(function (p, i) {
      return '<div class="paper-sheet"' + (i > 0 ? ' aria-hidden="true"' : '') + '>' + (i > 0 ? run : "") + '<div class="paper-clip" style="height:' + Math.min(1003, Math.ceil(p.height)) + 'px"><div class="paper-flow" style="transform:translateY(-' + Math.round(p.start) + 'px)">' + p.html + "</div></div>" +
        '<span class="page-no">' + (i + 1) + " / " + pages.length + "</span></div>";
    }).join("");
    $("#replyWrap").hidden = state.docId !== "certify";
    $("#docToolbarTitle").textContent = meta.title;
    $("#docToolbarNote").textContent = meta.note + (pages.length > 1 ? " · " + pages.length + "페이지" : "");
    $("#paperHint").className = "paper-hint" + (state.privacy ? "" : " off");
    $("#paperHint").innerHTML = TPL.icon(state.privacy ? "lock" : "eyeOff") +
      (state.privacy ? "개인정보 가림이 켜져 있어 전화번호·계좌·상세 주소가 가려집니다." : "개인정보 가림이 꺼져 있습니다. 인쇄·공유 전에 확인하세요.") +
      (window.innerWidth < 760 ? " <span style=\"color:var(--muted-2)\">· 두 손가락으로 확대할 수 있습니다</span>" : "");
    fitPaper();
  }

  /* 한 장의 긴 문서를 A4 페이지 경계에서 잘라 여러 장으로 나눕니다.
     화면과 인쇄가 같은 잘린 내용을 사용하므로 미리본 그대로 인쇄됩니다. */
  var PAGE_USABLE = 1000;
  function paginate(innerHTML) {
    var measure = $("#measure");
    measure.innerHTML = '<div class="paper-sheet"><div class="paper-clip"><div class="paper-flow">' + innerHTML + "</div></div></div>";
    var flow = measure.querySelector(".paper-flow");
    var H = flow.scrollHeight;
    if (H <= PAGE_USABLE + 2) { measure.innerHTML = ""; return [{ html: innerHTML, start: 0, height: H }]; }

    var flowTop = flow.getBoundingClientRect().top;
    var sel = ".d-head,.d-title,.d-subtitle,.d-meta,.d-sec,.d-p,.d-ul,.d-ev,.d-table tbody tr,.d-sign,.d-foot,.d-note";
    var cands = [].slice.call(flow.querySelectorAll(sel)).map(function (el) {
      return { y: el.getBoundingClientRect().top - flowTop, el: el };
    }).filter(function (c) { return c.y > 100; });
    cands.sort(function (a, b) { return a.y - b.y; });

    var cuts = [], start = 0, guard = 0;
    while (H - start > PAGE_USABLE + 2 && guard++ < 80) {
      var limit = start + PAGE_USABLE, best = null;
      for (var i = 0; i < cands.length; i++) {
        var cd = cands[i];
        if (cd.y > start + 140 && cd.y <= limit) best = cd;
        else if (cd.y > limit) break;
      }
      var cut = best ? best.y : limit;
      if (best && best.el.previousElementSibling && best.el.previousElementSibling.tagName === "H2") {
        var hy = best.el.previousElementSibling.getBoundingClientRect().top - flowTop;
        if (hy > start + 120) cut = hy;
      }
      cuts.push({ start: start, end: cut });
      start = cut;
    }
    cuts.push({ start: start, end: H });
    measure.innerHTML = "";
    return cuts.map(function (c) { return { html: innerHTML, start: c.start, height: c.end - c.start }; });
  }
  function fitPaper() {
    var stage = $("#paperStage"), stack = $("#paper"), fit = $("#paperFit");
    if (!stage || !stack || !fit || $("#panel-docs").hidden) return;
    var cs = getComputedStyle(stage);
    var padL = parseFloat(cs.paddingLeft) || 0, padR = parseFloat(cs.paddingRight) || 0;
    var padT = parseFloat(cs.paddingTop) || 0, padB = parseFloat(cs.paddingBottom) || 0;
    var avail = stage.clientWidth - padL - padR;
    var s = Math.min(1, avail / 794);
    var h = stack.offsetHeight;
    fit.style.width = Math.ceil(794 * s) + "px";
    fit.style.height = Math.ceil(h * s) + "px";
    stack.style.transform = "scale(" + s.toFixed(4) + ")";
    stage.style.height = Math.ceil(h * s + padT + padB) + "px";
  }

  /* ================= 기한 리마인더 ================= */
  function isoToday(offsetDays) {
    var d = new Date(); d.setHours(12, 0, 0, 0); if (offsetDays) d.setDate(d.getDate() + offsetDays);
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function dday(dateStr) {
    var t = new Date(); t.setHours(0, 0, 0, 0);
    var d = new Date(dateStr + "T00:00:00");
    if (isNaN(d.getTime())) return { cls: "", txt: "—" };
    var diff = Math.round((d - t) / 86400000);
    if (diff < 0) return { cls: "over", txt: "D+" + (-diff) + " 지남" };
    if (diff === 0) return { cls: "today", txt: "D-day 오늘" };
    return { cls: diff <= 3 ? "soon" : "", txt: "D-" + diff };
  }
  function renderDeadlines() {
    var c = currentCase(); var host = $("#dlList"); if (!c || !host) return;
    var list = (c.deadlines || []).slice().sort(function (x, y) { return x.date < y.date ? -1 : 1; });
    host.innerHTML = list.length ? list.map(function (dl) {
      var dd = dday(dl.date);
      return '<li data-dl="' + ESC(dl.id) + '"><span class="dl-badge ' + dd.cls + '">' + dd.txt + "</span>" +
        '<span class="dl-t">' + ESC(dl.label) + '</span><span class="dl-d">' + ESC(dl.date) + "</span>" +
        '<button type="button" data-dl-del="' + ESC(dl.id) + '" aria-label="' + ESC(dl.label) + ' 기한 삭제">✕</button></li>';
    }).join("") : '<li style="list-style:none;padding:0;border:0;background:none;font-size:.85rem;color:var(--muted)">아직 등록한 기한이 없어요. 아래에서 추가해 보세요.</li>';
    var dateEl = $("#dlDate");
    if (dateEl && !dateEl.value) dateEl.value = isoToday(c.replyDays || 14);
  }
  function addDeadline() {
    var c = currentCase(); if (!c) return;
    var label = ($("#dlLabel").value || "").trim();
    var date = $("#dlDate").value;
    if (!date) { toast("날짜를 골라 주세요.", true); return; }
    if (!label) label = "기한";
    c.deadlines = c.deadlines || [];
    c.deadlines.push({ id: uid(), label: label.slice(0, 40), date: date });
    persist(c); renderDeadlines();
    $("#dlLabel").value = "";
    toast("기한을 추가했어요: " + label + " (" + date + ")");
  }
  function icsEscape(s) { return String(s || "").replace(/\\/g, "\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n"); }
  function icsDate(dateStr) { return String(dateStr || "").replace(/-/g, ""); }
  function icsNext(dateStr) { var d = new Date(dateStr + "T12:00:00"); d.setDate(d.getDate() + 1); return "" + d.getFullYear() + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2); }
  function downloadDeadlineIcs() {
    var c = currentCase(); if (!c) return;
    var list = (c.deadlines || []).slice().sort(function (x, y) { return x.date < y.date ? -1 : 1; });
    if (!list.length) { toast("먼저 기한을 추가해 주세요.", true); return; }
    var stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    var lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//evidence-box//deadline-reminder//KO", "CALSCALE:GREGORIAN"];
    list.forEach(function (dl, i) {
      lines.push("BEGIN:VEVENT");
      lines.push("UID:" + dl.id + "@evidence-box");
      lines.push("DTSTAMP:" + stamp);
      lines.push("DTSTART;VALUE=DATE:" + icsDate(dl.date));
      lines.push("DTEND;VALUE=DATE:" + icsNext(dl.date));
      lines.push("SUMMARY:" + icsEscape("[증거함] " + dl.label));
      lines.push("DESCRIPTION:" + icsEscape(c.title + " · 기한 " + dl.date));
      lines.push("BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "DESCRIPTION:" + icsEscape(dl.label + " 하루 전"), "END:VALARM");
      lines.push("END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    var blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "evidence-deadlines.ics";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    toast("기한 " + list.length + "건을 .ics 캘린더 파일로 내보냈어요.");
  }

  /* ================= 우체국 인터넷 내용증명 가이드 ================= */
  var EPOST_FORMS = [
    { id: "계약해제통보", use: "계약을 해제하겠다고 알릴 때 (예: 임대차 계약 중도 해지, 시공 계약 해제)" },
    { id: "반품요청서", use: "불량품·하자 제품의 반품과 환불을 요구할 때" },
    { id: "손해배상청구", use: "누수·소음·하자로 생긴 손해의 배상을 청구할 때" },
    { id: "이행독촉통보_1", use: "약속한 이행(보수·환불·원상복구)을 최고하고 기한을 정할 때 (변형 1)" },
    { id: "이행독촉통보_2", use: "약속한 이행(보수·환불·원상복구)을 최고하고 기한을 정할 때 (변형 2)" },
    { id: "이행독촉통보_3", use: "약속한 이행(보수·환불·원상복구)을 최고하고 기한을 정할 때 (변형 3)" },
    { id: "이행독촉통보_4", use: "약속한 이행(보수·환불·원상복구)을 최고하고 기한을 정할 때 (변형 4)" },
    { id: "최고장", use: "이행하지 않으면 법적 절차로 간다는 최고를 보낼 때" },
    { id: "기타", use: "위 8종에 딱 맞지 않는 일반 내용 통보" }
  ];
  var EPOST_FEES = {
    1: { memo: 1300, post: 500, make: 90, reg: 2400 },
    2: { memo: 1950, post: 500, make: 120, reg: 2400 },
    3: { memo: 2600, post: 500, make: 150, reg: 2400 },
    4: { memo: 3250, post: 520, make: 180, reg: 2400 },
    5: { memo: 3900, post: 520, make: 210, reg: 2400 },
    6: { memo: 4550, post: 520, make: 240, reg: 2400 }
  };
  var epostForm = "이행독촉통보_1";
  function renderEpostCalc() {
    var rows = $("#epostRows"); if (!rows) return;
    var n = parseInt(($("#epostSheets") || {}).value || "1", 10) || 1;
    var f = EPOST_FEES[n] || EPOST_FEES[1];
    var items = [["내용증명수수료", f.memo], ["우편요금", f.post], ["제작수수료", f.make], ["등기수수료", f.reg]];
    var cert = $("#epostCert") && $("#epostCert").checked;
    var next = $("#epostNext") && $("#epostNext").checked;
    var copy = $("#epostCopy") && $("#epostCopy").checked;
    if (cert) { items.push(["배달증명 수수료", 1600]); items.push(["배달증명우편요금", 470]); }
    if (next) items.push(["익일특급", 1000]);
    if (copy) items.push(["등본파일", 30]);
    var total = items.reduce(function (s, x) { return s + x[1]; }, 0);
    rows.innerHTML = items.map(function (x) { return "<tr><td>" + ESC(x[0]) + "</td><td>" + x[1].toLocaleString("ko-KR") + "원</td></tr>"; }).join("");
    $("#epostTotal").textContent = total.toLocaleString("ko-KR") + "원";
  }
  function renderEpost() {
    var host = $("#epostForms"); if (!host) return;
    host.innerHTML = EPOST_FORMS.map(function (f) {
      return '<button type="button" class="epost-form" data-epost="' + ESC(f.id) + '" aria-pressed="' + (epostForm === f.id) + '">' + ESC(f.id.replace("_", " ")) + "</button>";
    }).join("");
    var pk = EPOST_FORMS.filter(function (f) { return f.id === epostForm; })[0];
    if ($("#epostPicked")) $("#epostPicked").innerHTML = "<b>선택: " + ESC(pk.id.replace("_", " ")) + "</b> — " + ESC(pk.use);
    renderEpostCalc();
  }
  document.addEventListener("click", function (e) {
    var form = e.target.closest ? e.target.closest("[data-epost]") : null;
    if (form) { epostForm = form.getAttribute("data-epost"); renderEpost(); return; }
    var del = e.target.closest ? e.target.closest("[data-dl-del]") : null;
    if (del) {
      var c = currentCase(); if (!c) return;
      c.deadlines = (c.deadlines || []).filter(function (x) { return x.id !== del.getAttribute("data-dl-del"); });
      persist(c); renderDeadlines(); return;
    }
  });
  document.addEventListener("input", function (e) {
    if (e.target && e.target.closest && e.target.closest("#panel-epost")) renderEpostCalc();
  });
  document.addEventListener("change", function (e) {
    if (e.target && e.target.closest && e.target.closest("#panel-epost")) renderEpostCalc();
  });
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("#dlAdd")) addDeadline();
    if (e.target.closest && e.target.closest("#dlIcs")) downloadDeadlineIcs();
  });

  /* ================= 전체 렌더 ================= */
  function renderAll() {
    var c = currentCase();
    if (!c) { showEmpty(true); return; }
    showEmpty(false);
    renderHeader(); renderSide(); renderTimeline(); renderDeadlines(); renderChecklist(); renderStages(); renderDocs(); renderEpost();
    document.body.dataset.state = "ready";
  }
  function showEmpty(on) {
    $("#emptyState").hidden = !on;
    if (on) {
      document.body.dataset.state = "empty";
      document.getElementById("layout").style.display = "none";
    } else {
      document.getElementById("layout").style.display = "";
    }
  }

  /* ================= 탭 ================= */
  function switchTab(tab) {
    state.tab = tab;
    document.body.dataset.view = tab;
    $$(".tab").forEach(function (b) { b.setAttribute("aria-selected", b.dataset.tab === tab ? "true" : "false"); });
    $$(".tab-panel").forEach(function (p) { p.hidden = p.id !== "panel-" + tab; });
    if (tab === "docs") { renderPaper(); setTimeout(fitPaper, 30); }
    if (window.scrollY > 220) window.scrollTo({ top: 0, behavior: "smooth" });
    try { localStorage.setItem("eb.tab", tab); } catch (e) {}
  }

  /* ================= 기록 폼 ================= */
  function renderEventTypeSeg(selected) {
    state.eventType = selected;
    $("#eventTypeSeg").innerHTML = TPL.eventTypes.map(function (t) {
      return '<button type="button" class="seg-btn" role="radio" aria-checked="' + (t.id === selected) + '" data-etype="' + t.id + '">' +
        TPL.icon(t.icon) + "<span>" + ESC(t.short) + "</span></button>";
    }).join("");
    var et = TPL.eventTypeById(selected);
    $("#evTitle").placeholder = et.ph || "제목";
  }
  function openEventModal(ev, preset) {
    state.editingEventId = ev ? ev.id : null;
    state.pending = []; state.removedIds = [];
    $("#eventModalTitle").textContent = ev ? "기록 수정" : "기록 추가";
    $("#eventSubmit").textContent = ev ? "수정 저장" : "저장";
    $("#eventError").hidden = true;
    var now = new Date();
    $("#evDate").value = ev ? String(ev.at).slice(0, 10) : isoDate(now);
    $("#evTime").value = ev ? String(ev.at).slice(11, 16) : nowTime(now);
    $("#evTitle").value = ev ? ev.title : (preset && preset.title) || "";
    $("#evDetail").value = ev ? (ev.detail || "") : "";
    $("#evAmount").value = ev && Number(ev.amount) > 0 ? ev.amount : "";
    renderEventTypeSeg(ev ? ev.type : (preset && preset.type) || "photo");
    if (ev) {
      (ev.images || []).forEach(function (id) {
        var rec = imgCache[id];
        state.pending.push({ id: id, url: rec ? rec.url : null, name: rec ? rec.name : "불러오지 못한 사진", existing: true, missing: !rec });
      });
    }
    renderPreviews();
    openModal("modalEvent");
  }
  function renderPreviews() {
    $("#evPreviews").innerHTML = state.pending.map(function (p, i) {
      return '<div class="img-prev">' +
        (p.url ? '<img src="' + p.url + '" alt="첨부 미리보기">' : '<span style="display:grid;place-items:center;height:100%;color:#8d918a;font-size:10px">' + (p.missing ? "사진 확인 필요" : "파일") + '</span>') +
        '<button type="button" data-rm="' + i + '" aria-label="첨부 삭제">✕</button>' +
        (p.existing ? "" : '<span class="img-new">새 파일</span>') + "</div>";
    }).join("");
  }

  async function handleFiles(files) {
    if (!files || !files.length) return;
    if (STORE.isFallback()) { toast("이 브라우저는 사진 저장을 지원하지 않습니다. 원본을 별도로 보관해 주세요.", true); return; }
    var added = 0, skipped = 0;
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      var isImg = /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name);
      if (!isImg) { skipped++; continue; }
      if (f.size > 20 * 1024 * 1024) { skipped++; continue; }
      try {
        var out = await compressImage(f);
        var thumb = await makeThumb(out.blob);
        var url = URL.createObjectURL(out.blob);
        liveUrls.push(url);
        state.pending.push({ blob: out.blob, thumb: thumb, url: url, name: f.name, type: out.blob.type || "image/jpeg", size: out.blob.size, w: out.w, h: out.h });
        added++;
      } catch (e) { skipped++; }
    }
    renderPreviews();
    if (skipped) toast(skipped + "개 파일은 첨부하지 못했습니다 (이미지 20MB 이하만).", true);
    if (added) toast(added + "개 사진을 첨부했습니다.");
  }

  function compressImage(file) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        var scale = Math.min(1, 1800 / Math.max(w, h));
        if (scale === 1 && file.size < 1.2 * 1024 * 1024) {
          URL.revokeObjectURL(url); resolve({ blob: file, w: w, h: h }); return;
        }
        var cw = Math.round(w * scale), ch = Math.round(h * scale);
        var cv = document.createElement("canvas"); cv.width = cw; cv.height = ch;
        var ctx = cv.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, 0, 0, cw, ch);
        cv.toBlob(function (b) {
          URL.revokeObjectURL(url);
          resolve({ blob: b || file, w: cw, h: ch });
        }, "image/jpeg", 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve({ blob: file, w: 0, h: 0 }); };
      img.src = url;
    });
  }

  function makeThumb(blob) {
    return new Promise(function (resolve) {
      if (!blob.type || blob.type.indexOf("image/") !== 0) { resolve(null); return; }
      var url = URL.createObjectURL(blob), img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        var scale = Math.min(1, 420 / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
        var cv = document.createElement("canvas"); cv.width = cw; cv.height = ch;
        cv.getContext("2d").drawImage(img, 0, 0, cw, ch);
        cv.toBlob(function (b) { URL.revokeObjectURL(url); resolve(b); }, "image/jpeg", 0.8);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }

  async function saveEvent(e) {
    e.preventDefault();
    var c = currentCase(); if (!c) return;
    var title = $("#evTitle").value.trim();
    var date = $("#evDate").value;
    var time = $("#evTime").value || "00:00";
    var err = $("#eventError");
    if (state.pending.some(function (p) { return !p.id; }) && STORE.isFallback()) { err.textContent = "사진을 저장할 수 없는 브라우저입니다."; err.hidden = false; return; }
    if (!date) { err.textContent = "날짜를 선택해 주세요."; err.hidden = false; return; }
    if (!title) { err.textContent = "제목을 입력해 주세요."; err.hidden = false; $("#evTitle").focus(); return; }
    err.hidden = true;

    var btn = $("#eventSubmit"); btn.disabled = true; btn.textContent = "저장 중…";
    try {
      var ids = [], added = [];
      var next = JSON.parse(JSON.stringify(c));
      var editingId = state.editingEventId;
      var removed = state.removedIds.slice();
      for (var i = 0; i < state.pending.length; i++) {
        var p = state.pending[i];
        if (p.id) { ids.push(p.id); continue; }
        var rec = { id: "img-" + uid(), caseId: c.id, blob: p.blob, thumb: p.thumb || null, name: p.name || "photo.jpg", type: p.type || "image/jpeg", size: p.size || 0, w: p.w || 0, h: p.h || 0, createdAt: new Date().toISOString() };
        added.push(rec);
        ids.push(rec.id);
      }
      var at = date + "T" + time;
      if (editingId) {
        var ev = next.events.filter(function (x) { return x.id === editingId; })[0];
        if (!ev) throw new Error("기록을 찾지 못했습니다.");
        ev.at = at; ev.type = state.eventType; ev.title = title; ev.detail = $("#evDetail").value.trim(); ev.amount = Math.max(0, Number($("#evAmount").value) || 0); ev.images = ids;
      } else {
        next.events.push({ id: "ev-" + uid(), at: at, type: state.eventType, title: title, detail: $("#evDetail").value.trim(), amount: Math.max(0, Number($("#evAmount").value) || 0), images: ids });
      }
      next.updatedAt = new Date().toISOString();
      // 기존 화면의 사건은 트랜잭션 완료 후에만 갱신한다.
      await STORE.commitEvent(next, added, removed);
      state.cases = state.cases.map(function (item) { return item.id === next.id ? next : item; });
      revokeUrls(); imgCache = {};
      await loadImages(next.id);
      closeModal("modalEvent");
      renderAll(); switchTab("record");
      toast(state.editingEventId ? "기록을 수정했습니다." : "기록을 추가했습니다.");
    } catch (ex) {
      toast("저장에 실패했습니다. 다시 시도해 주세요.", true);
    } finally {
      btn.disabled = false; btn.textContent = state.editingEventId ? "수정 저장" : "저장";
    }
  }

  async function deleteEvent(id) {
    var c = currentCase(); if (!c) return;
    var ok = await askConfirm({ title: "기록 삭제", text: "이 기록과 첨부한 사진을 삭제합니다. 되돌릴 수 없습니다.", ok: "삭제", danger: true });
    if (!ok) return;
    var ev = c.events.filter(function (x) { return x.id === id; })[0];
    if (ev) {
      for (var i = 0; i < (ev.images || []).length; i++) { await STORE.deleteImage(ev.images[i]); delete imgCache[ev.images[i]]; }
      c.events = c.events.filter(function (x) { return x.id !== id; });
      await persist(c);
    }
    renderAll();
    toast("기록을 삭제했습니다.");
  }

  /* ================= 사건 폼 ================= */
  function renderTypeGrid(selected) {
    state.caseTypeDraft = selected;
    $("#caseTypeGrid").innerHTML = TPL.types.map(function (t) {
      return '<button type="button" class="type-btn" role="radio" aria-checked="' + (t.id === selected) + '" data-ctype="' + t.id + '">' +
        TPL.icon(t.icon) + "<b>" + ESC(t.label) + "</b><small>" + ESC(t.tagline) + "</small></button>";
    }).join("");
  }
  function openCaseForm(mode) {
    var c = mode === "new" ? null : currentCase();
    if (!c && mode !== "new") return;
    state.caseMode = c ? "edit" : "new";
    $("#caseModalTitle").textContent = c ? "사건 정보" : "새 사건";
    $("#btnDeleteCase").hidden = !c;
    $("#caseError").hidden = true;
    if (c) {
      renderTypeGrid(c.type);
      $("#caseTitleInput").value = c.title || "";
      $("#caseSummary").value = c.summary || "";
      $("#myName").value = c.my.name || ""; $("#myPhone").value = c.my.phone || ""; $("#myAddress").value = c.my.address || "";
      $("#otherName").value = c.other.name || ""; $("#otherPhone").value = c.other.phone || ""; $("#otherAddress").value = c.other.address || "";
      $("#caseDemand").value = c.demand || "";
      $("#caseDemand").placeholder = TPL.typeById(c.type).demand;
      $("#caseTitleInput").placeholder = TPL.typeById(c.type).example;
    } else {
      renderTypeGrid("noise");
      $("#caseTitleInput").value = ""; $("#caseSummary").value = "";
      $("#myName").value = ""; $("#myPhone").value = ""; $("#myAddress").value = "";
      $("#otherName").value = ""; $("#otherPhone").value = ""; $("#otherAddress").value = "";
      $("#caseDemand").value = TPL.typeById("noise").demand;
      $("#caseDemand").placeholder = TPL.typeById("noise").demand;
      $("#caseTitleInput").placeholder = TPL.typeById("noise").example;
    }
    openModal("modalCase");
  }

  async function saveCase(e) {
    e.preventDefault();
    var title = $("#caseTitleInput").value.trim();
    var err = $("#caseError");
    if (!title) { err.textContent = "사건 제목을 입력해 주세요."; err.hidden = false; $("#caseTitleInput").focus(); return; }
    err.hidden = true;
    var data = {
      type: state.caseTypeDraft, title: title,
      summary: $("#caseSummary").value.trim(),
      my: { name: $("#myName").value.trim(), phone: $("#myPhone").value.trim(), address: $("#myAddress").value.trim() },
      other: { name: $("#otherName").value.trim(), phone: $("#otherPhone").value.trim(), address: $("#otherAddress").value.trim() },
      demand: $("#caseDemand").value.trim()
    };
    var c = currentCase();
    if (c && state.caseMode === "edit") {
      Object.keys(data).forEach(function (k) { c[k] = data[k]; });
      await persist(c);
      closeModal("modalCase");
      renderAll();
      toast("사건 정보를 저장했습니다.");
    } else {
      var nc = {
        id: "case-" + uid(), type: data.type, title: data.title, summary: data.summary,
        my: data.my, other: data.other, demand: data.demand || TPL.typeById(data.type).demand,
        replyDays: 14, stage: 0, checks: {}, events: [], backupAt: null,
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
      };
      state.cases.push(nc);
      state.caseId = nc.id; activeStore();
      await STORE.putCase(nc);
      revokeUrls(); imgCache = {};
      state.caseMode = "edit";
      closeModal("modalCase");
      renderAll(); switchTab("record");
      toast("새 사건을 만들었습니다. 기록을 추가해 보세요.");
    }
  }

  async function deleteCaseFromForm() {
    var c = currentCase(); if (!c) return;
    var ok = await askConfirm({ title: "사건 삭제", text: "‘" + c.title + "’ 사건과 기록·사진을 모두 삭제합니다. 되돌릴 수 없습니다.", ok: "삭제", danger: true });
    if (!ok) return;
    await removeCase(c.id);
    closeModal("modalCase");
  }

  async function removeCase(id) {
    await STORE.deleteCase(id);
    await STORE.deleteImagesOfCase(id);
    state.cases = state.cases.filter(function (c) { return c.id !== id; });
    if (state.caseId === id) {
      state.caseId = state.cases[0] ? state.cases[0].id : null;
      activeStore();
      revokeUrls(); imgCache = {};
      if (state.caseId) await loadImages(state.caseId);
    }
    renderAll();
    if (!$("#modalCases").hidden) renderCaseList();
    toast("사건을 삭제했습니다.");
  }

  function renderCaseList() {
    $("#caseList").innerHTML = state.cases.length ? state.cases.map(function (c) {
      var t = TPL.typeById(c.type);
      return '<div class="case-row' + (c.id === state.caseId ? " on" : "") + '" data-case="' + ESC(c.id) + '" role="button" tabindex="0">' +
        '<span class="type-icon">' + TPL.icon(t.icon) + "</span>" +
        '<span class="cr-text"><b>' + ESC(c.title) + "</b><small>" + ESC(t.label) + " · 기록 " + c.events.length + "건 · " + money(c.events.reduce(function (n, e) { return n + (Number(e.amount) || 0); }, 0)) + "</small></span>" +
        '<button class="icon-btn cr-del" data-delcase="' + ESC(c.id) + '" aria-label="사건 삭제">' + TPL.icon("trash") + "</button></div>";
    }).join("") : '<p style="font-size:13px;color:var(--muted);padding:8px 2px">아직 사건이 없습니다. 새 사건을 만들거나 샘플을 불러오세요.</p>';
  }

  /* ================= 샘플 ================= */
  function drawRound(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function wrapText(ctx, text, x, y, maxW, lineH) {
    var lines = [], cur = "";
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch; }
      else cur += ch;
    }
    if (cur) lines.push(cur);
    lines.forEach(function (l, i) { ctx.fillText(l, x, y + i * lineH); });
    return y + lines.length * lineH;
  }
  function sampleCanvas(kind) {
    var W = 900, H = 1200, cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    var ctx = cv.getContext("2d");
    if (kind === "chat") {
      ctx.fillStyle = "#b9cadd"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, 104);
      ctx.fillStyle = "#1b1b1b"; ctx.font = '600 34px -apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
      ctx.fillText("관리사무소", 44, 66);
      ctx.fillStyle = "#8b95a1"; ctx.font = '400 22px -apple-system,"Apple SD Gothic Neo",sans-serif';
      ctx.fillText("2026. 11. 22. 오전 10:20", 44, 152);
      ctx.font = '400 28px -apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
      ctx.fillStyle = "#ffffff"; drawRound(ctx, 40, 190, 560, 170, 22); ctx.fill();
      ctx.fillStyle = "#222"; wrapText(ctx, "안녕하세요, 11/18 밤부터 윗집 발소리와 가구 소리가 계속됩니다. 확인 부탁드립니다.", 68, 240, 500, 40);
      ctx.fillStyle = "#f7e08a"; drawRound(ctx, 260, 420, 600, 170, 22); ctx.fill();
      ctx.fillStyle = "#222"; wrapText(ctx, "전달은 했는데 해당 세대에서 특별한 조치는 없다고 합니다.", 288, 470, 540, 40);
      ctx.fillStyle = "#6b7280"; ctx.font = '400 22px -apple-system,sans-serif';
      ctx.fillText("오전 10:22", 720, 412);
      ctx.fillText("오전 10:41", 420, 618);
      ctx.fillStyle = "#ffffff"; drawRound(ctx, 40, 640, 470, 118, 22); ctx.fill();
      ctx.fillStyle = "#222"; ctx.font = '400 28px -apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
      wrapText(ctx, "알겠습니다. 다시 한 번 요청드리겠습니다.", 68, 690, 410, 40);
      ctx.fillStyle = "#8b95a1"; ctx.font = '400 24px -apple-system,sans-serif';
      ctx.fillText("2026. 11. 22. 관리사무소 안내 문자 (캡처)", 44, 1120);
    } else {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#101b23"); g.addColorStop(1, "#1d2f38");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#8fb2ae"; ctx.font = '500 26px -apple-system,"Apple SD Gothic Neo",sans-serif';
      ctx.fillText("소음 측정", 44, 84);
      ctx.fillStyle = "#f3f6f4"; ctx.font = '800 168px -apple-system,"Helvetica Neue",sans-serif';
      var db = kind === "meter2" ? "49.8" : "52.1";
      ctx.fillText(db, 40, 400);
      ctx.font = '500 48px -apple-system,sans-serif';
      ctx.fillStyle = "#9fc3bd"; ctx.fillText("dB", 470, 400);
      ctx.fillStyle = "#c9dcd8"; ctx.font = '400 30px -apple-system,"Apple SD Gothic Neo",sans-serif';
      ctx.fillText("1분 평균 · 최고 " + (kind === "meter2" ? "58" : "61") + " dB", 44, 470);
      var n = 42, barW = 14, gap = 5, base = 760;
      for (var i = 0; i < n; i++) {
        var hh = 30 + Math.abs(Math.sin(i * 1.7) + Math.sin(i * 0.6)) * 150 + (i % 7) * 12;
        ctx.fillStyle = i % 5 === 0 ? "#d9b978" : "#3f8f7c";
        drawRound(ctx, 44 + i * (barW + gap), base - hh, barW, hh, 6); ctx.fill();
      }
      ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.beginPath(); ctx.moveTo(44, base); ctx.lineTo(44 + n * (barW + gap), base); ctx.stroke();
      ctx.fillStyle = "#c9dcd8"; ctx.font = '400 28px -apple-system,"Apple SD Gothic Neo",sans-serif';
      ctx.fillText("거실 중앙 · 창문 닫음", 44, 860);
      ctx.fillStyle = "#f3f6f4"; ctx.font = '700 64px -apple-system,"Helvetica Neue",sans-serif';
      ctx.fillText(kind === "meter2" ? "23:45" : "23:10", 44, 1010);
      ctx.fillStyle = "#7c9b96"; ctx.font = '400 26px -apple-system,sans-serif';
      ctx.fillText("2026. " + (kind === "meter2" ? "11. 28." : "11. 19.") + " 야간 측정", 44, 1070);
    }
    return new Promise(function (resolve) {
      cv.toBlob(function (blob) { resolve(blob); }, "image/jpeg", 0.9);
    });
  }

  async function loadSample() {
    var existing = state.cases.filter(function (c) { return c.isSample; })[0];
    if (existing) { await switchCase(existing.id); switchTab("record"); toast("샘플 사건을 열었습니다."); return; }
    var s = JSON.parse(JSON.stringify(TPL.sample));
    s.id = "case-sample-" + uid(); s.isSample = true;
    s.createdAt = new Date().toISOString(); s.updatedAt = new Date().toISOString();
    s.backupAt = null;
    for (var i = 0; i < s.events.length; i++) {
      var ev = s.events[i];
      ev.id = "ev-" + uid();
      var imgs = [];
      for (var j = 0; j < (ev.images || []).length; j++) {
        var spec = ev.images[j];
        var kind = spec.sample || "meter";
        var blob = await sampleCanvas(kind);
        var thumb = await makeThumb(blob);
        var rec = { id: "img-" + uid(), caseId: s.id, blob: blob, thumb: thumb, name: kind + ".jpg", type: "image/jpeg", size: blob.size, w: 900, h: 1200, createdAt: new Date().toISOString() };
        await STORE.putImage(rec);
        imgs.push(rec.id);
      }
      ev.images = imgs;
    }
    await STORE.putCase(s);
    state.cases.push(s);
    await switchCase(s.id);
    switchTab("record");
    toast("샘플 사건을 불러왔습니다. 자유롭게 둘러보세요.");
  }

  /* ================= 백업 ================= */
  function blobToDataURL(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
  }
  function dataURLToBlob(data) {
    if (typeof data !== "string" || !/^data:[^,]*;base64,/i.test(data)) return Promise.reject(new Error("지원하지 않는 첨부 형식"));
    return fetch(data).then(function (r) { if (!r.ok) throw new Error("첨부 읽기 실패"); return r.blob(); });
  }

  async function exportAll() {
    if (!state.cases.length) { toast("백업할 사건이 없습니다.", true); return; }
    var btn = $("#btnExport"); if (btn) { btn.disabled = true; }
    toast("백업 파일을 만드는 중입니다…");
    try {
      var cases = [], images = [];
      for (var i = 0; i < state.cases.length; i++) {
        var c = state.cases[i];
        cases.push(JSON.parse(JSON.stringify(c)));
        var recs = await STORE.getImages(c.id, true);
        var available = new Set(recs.map(function (r) { return r.id; }));
        if (c.events.some(function (e) { return (e.images || []).some(function (id) { return !available.has(id); }); })) throw new Error("첨부 사진 누락");
        for (var j = 0; j < recs.length; j++) {
          var r = recs[j];
          images.push({
            id: r.id, caseId: c.id, name: r.name, type: r.type, size: r.size, w: r.w, h: r.h,
            data: await blobToDataURL(r.blob),
            thumb: r.thumb ? await blobToDataURL(r.thumb) : null
          });
        }
      }
      var payload = { app: "evidencebox", version: 1, exportedAt: new Date().toISOString(), cases: cases, images: images };
      var blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      var d = new Date();
      a.href = url;
      a.download = "증거함_백업_" + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + ".json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      var cur = currentCase();
      if (cur) { cur.backupAt = new Date().toISOString(); await persist(cur); renderChecklist(); renderSide(); }
      toast("백업 파일을 저장했습니다. " + (blob.size / 1024 / 1024).toFixed(2) + "MB");
    } catch (e) {
      toast("백업에 실패했습니다. 첨부 사진과 저장 공간을 확인해 주세요. 기존 기록은 그대로입니다.", true);
    } finally { if (btn) btn.disabled = false; }
  }

  async function importFile(file) {
    if (!file) return;
    if (file.size > 200 * 1024 * 1024) { toast("파일이 너무 큽니다 (200MB 이하).", true); return; }
    toast("백업 파일을 불러오는 중입니다…");
    try {
      var text = await file.text();
      var data = JSON.parse(text);
      if (!data || data.app !== "evidencebox" || !Array.isArray(data.cases)) throw new Error("형식이 다릅니다");
      var imported = 0;
      for (var i = 0; i < data.cases.length; i++) {
        var src = data.cases[i];
        var nc = normalizeCase(JSON.parse(JSON.stringify(src)));
        nc.id = "case-" + uid(); nc.isSample = !!src.isSample; nc.backupAt = src.backupAt || null;
        var map = {};
        var srcImages = (data.images || []).filter(function (im) { return im.caseId === src.id; });
        for (var j = 0; j < srcImages.length; j++) {
          var im = srcImages[j];
          var blob = await dataURLToBlob(im.data);
          var thumb = im.thumb ? await dataURLToBlob(im.thumb) : await makeThumb(blob);
          var nid = "img-" + uid();
          map[im.id] = nid;
          await STORE.putImage({ id: nid, caseId: nc.id, blob: blob, thumb: thumb, name: im.name || "photo.jpg", type: im.type || "image/jpeg", size: im.size || blob.size, w: im.w || 0, h: im.h || 0, createdAt: new Date().toISOString() });
        }
        nc.events = (nc.events || []).map(function (ev) {
          ev.images = (ev.images || []).map(function (id) { return map[id] || null; }).filter(Boolean);
          return ev;
        });
        await STORE.putCase(nc);
        state.cases.push(nc);
        imported++;
      }
      if (!imported) { toast("불러올 사건이 없습니다.", true); return; }
      await switchCase(state.cases[state.cases.length - 1].id);
      closeModal("modalBackup");
      toast(imported + "개 사건을 불러왔습니다.");
    } catch (e) {
      toast("파일을 읽지 못했습니다. 증거함에서 내보낸 JSON인지 확인해 주세요.", true);
    }
  }

  async function clearAll() {
    var ok = await askConfirm({ title: "모든 기록 삭제", text: "이 브라우저에 저장된 모든 사건·기록·사진을 삭제합니다. 되돌릴 수 없습니다.\n삭제 전에 꼭 백업해 주세요.", ok: "모두 삭제", danger: true });
    if (!ok) return;
    await STORE.clearAll();
    state.cases = []; state.caseId = null; imgCache = {}; revokeUrls(); activeStore();
    closeModal("modalBackup");
    renderAll();
    toast("모든 기록을 삭제했습니다.");
  }

  /* ================= 인쇄 ================= */
  function printDocs(ids) {
    var c = currentCase(); if (!c) return;
    var ctx = buildCtx();
    var root = $("#printRoot");
    root.innerHTML = ids.map(function (id) { return '<section class="sheet">' + DOC.sheet(id, ctx) + "</section>"; }).join("");
    document.title = "증거함 · " + c.title;
    setTimeout(function () {
      window.print();
      setTimeout(function () { document.title = "증거함 — 생활 분쟁, 기록이 서류가 됩니다"; root.innerHTML = ""; }, 800);
    }, 120);
  }

  /* ================= 이벤트 바인딩 ================= */
  function bind() {
    document.addEventListener("click", function (e) {
      var t = e.target;

      var closer = t.closest("[data-close]");
      if (closer) { closeModal(); return; }

      var tab = t.closest(".tab[data-tab]");
      if (tab) { switchTab(tab.dataset.tab); return; }

      if (t.closest("#btnPrivacy")) { togglePrivacy(); return; }
      if (t.closest("#btnBackup") || t.closest("#btnBackupSide")) { $("#storageInfo").textContent = ""; openModal("modalBackup"); uiStorage(); return; }
      if (t.closest("#btnExport")) { exportAll(); return; }
      if (t.closest("#btnSample2")) { loadSample(); return; }
      if (t.closest("#btnLoadSample")) { closeModal("modalCases"); loadSample(); return; }
      if (t.closest("#btnClearAll")) { clearAll(); return; }
      if (t.closest("#btnCaseSwitch")) { renderCaseList(); openModal("modalCases"); return; }
      if (t.closest("#btnNewCase")) { closeModal("modalCases"); openCaseForm("new"); return; }
      if (t.closest("#btnEmptyNew")) { openCaseForm("new"); return; }
      if (t.closest("#btnEmptySample")) { loadSample(); return; }
      if (t.closest("#btnNewEventTop") || t.closest("#fab") || t.closest("[data-open-event]")) { openEventModal(null); return; }
      if (t.closest("#btnPrintOne")) { printDocs([state.docId]); return; }
      if (t.closest("#btnPrintAll")) { printDocs(DOC.DOCS.map(function (d) { return d.id; })); return; }

      var docTab = t.closest("[data-doc]");
      if (docTab) { state.docId = docTab.dataset.doc; renderPaper(); return; }

      var sort = t.closest("#sortToggle");
      if (sort) { state.sort = state.sort === "asc" ? "desc" : "asc"; renderTimeline(); return; }

      var chip = t.closest("[data-filter]");
      if (chip) { state.filter = chip.dataset.filter; renderTimeline(); return; }

      var edit = t.closest("[data-edit]");
      if (edit) { var ev = currentCase().events.filter(function (x) { return x.id === edit.dataset.edit; })[0]; if (ev) openEventModal(ev); return; }

      var del = t.closest("[data-del]");
      if (del) { deleteEvent(del.dataset.del); return; }

      var thumb = t.closest("[data-img]");
      if (thumb) { openLightbox(thumb.dataset.ev, Number(thumb.dataset.ix) || 0); return; }

      var rm = t.closest("[data-rm]");
      if (rm) {
        var p = state.pending.splice(Number(rm.dataset.rm), 1)[0];
        if (p && p.id) { state.removedIds.push(p.id); }
        renderPreviews(); return;
      }

      var seg = t.closest("[data-etype]");
      if (seg) { renderEventTypeSeg(seg.dataset.etype); return; }

      var ctype = t.closest("[data-ctype]");
      if (ctype) {
        renderTypeGrid(ctype.dataset.ctype);
        var tt = TPL.typeById(ctype.dataset.ctype);
        $("#caseDemand").value = tt.demand;
        $("#caseDemand").placeholder = tt.demand;
        $("#caseTitleInput").placeholder = tt.example;
        return;
      }

      var step = t.closest("[data-stage]");
      if (step) {
        var c = currentCase();
        c.stage = Number(step.dataset.stage);
        persist(c); renderStages(); renderSide(); renderHeader(); return;
      }
      var ns = t.closest("[data-next-stage]");
      if (ns) {
        var c2 = currentCase();
        c2.stage = Number(ns.dataset.nextStage);
        persist(c2); renderStages(); renderSide(); renderHeader(); return;
      }
      var jump = t.closest("[data-tab-jump]");
      if (jump) { switchTab(jump.dataset.tabJump); return; }

      var delCase = t.closest("[data-delcase]");
      if (delCase) {
        e.stopPropagation();
        var cc = state.cases.filter(function (x) { return x.id === delCase.dataset.delcase; })[0];
        if (cc) askConfirm({ title: "사건 삭제", text: "‘" + cc.title + "’ 사건과 기록·사진을 모두 삭제합니다.", ok: "삭제", danger: true }).then(function (ok) { if (ok) removeCase(cc.id); });
        return;
      }
      var caseRow = t.closest("[data-case]");
      if (caseRow) { switchCase(caseRow.dataset.case); return; }

      var nb = t.closest("[data-next]");
      if (nb) { var acts = nextActions(checklist(), checklist().items.filter(function (i) { return !i.done && i.def.level === "req"; })); var a = acts[Number(nb.dataset.next)]; if (a) runAction(a.action); return; }

      if (t.closest("#btnDeleteCase")) { deleteCaseFromForm(); return; }

    });

    document.addEventListener("change", function (e) {
      if (e.target.classList && e.target.classList.contains("check-input")) {
        var c3 = currentCase(); if (!c3) return;
        if (e.target.checked) c3.checks[e.target.dataset.check] = true; else delete c3.checks[e.target.dataset.check];
        persist(c3);
        renderChecklist(); renderSide(); renderHeader();
        return;
      }
      if (e.target.id === "evFiles") { handleFiles(e.target.files); e.target.value = ""; }
      if (e.target.id === "importFile") { var f = e.target.files[0]; e.target.value = ""; if (f) importFile(f); }
      if (e.target.id === "replyDays") {
        var c = currentCase(); if (!c) return;
        c.replyDays = Math.max(3, Math.min(60, Number(e.target.value) || 14));
        e.target.value = c.replyDays;
        persist(c);
        if (state.docId === "certify") renderPaper();
      }
    });

    $("#eventForm").addEventListener("submit", saveEvent);
    $("#caseForm").addEventListener("submit", saveCase);

    var dz = $("#dropZone");
    dz.addEventListener("click", function () { $("#evFiles").click(); });
    dz.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("#evFiles").click(); } });
    ["dragenter", "dragover"].forEach(function (n) {
      dz.addEventListener(n, function (e) { e.preventDefault(); dz.classList.add("drag"); });
    });
    ["dragleave", "drop"].forEach(function (n) {
      dz.addEventListener(n, function (e) { e.preventDefault(); dz.classList.remove("drag"); });
    });
    dz.addEventListener("drop", function (e) {
      if (e.dataTransfer && e.dataTransfer.files) handleFiles(e.dataTransfer.files);
    });

    $("#modalConfirm").addEventListener("click", function (e) {
      if (e.target.id === "confirmOk") settleConfirm(true);
      if (e.target.id === "confirmCancel") settleConfirm(false);
    });

    $("#lbClose").addEventListener("click", closeLightbox);
    $("#lbPrev").addEventListener("click", function () { moveLightbox(-1); });
    $("#lbNext").addEventListener("click", function () { moveLightbox(1); });
    $("#lightbox").addEventListener("click", function (e) { if (e.target.id === "lightbox") closeLightbox(); });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (!$("#lightbox").hidden) { closeLightbox(); return; }
        if (!$("#modalConfirm").hidden) { settleConfirm(false); return; }
        var open = $$(".modal").filter(function (m) { return !m.hidden; });
        if (open.length) closeModal(open[open.length - 1].id);
      }
      if (!$("#lightbox").hidden) {
        if (e.key === "ArrowLeft") moveLightbox(-1);
        if (e.key === "ArrowRight") moveLightbox(1);
      }
    });

    window.addEventListener("resize", debounce(fitPaper, 140));
    window.addEventListener("orientationchange", function () { setTimeout(fitPaper, 250); });
  }

  function runAction(action) {
    if (!action) return;
    if (action === "addEvent") { openEventModal(null); return; }
    if (action === "case") { openCaseForm("edit"); return; }
    if (action === "backup") { openModal("modalBackup"); uiStorage(); return; }
    if (action.indexOf("tab:") === 0) { switchTab(action.slice(4)); return; }
  }

  function togglePrivacy() {
    state.privacy = !state.privacy;
    try { localStorage.setItem("eb.privacy", state.privacy ? "1" : "0"); } catch (e) {}
    $("#btnPrivacy").setAttribute("aria-pressed", state.privacy ? "true" : "false");
    renderTimeline();
    if (state.tab === "docs") renderPaper();
    toast(state.privacy ? "개인정보 가림을 켰습니다." : "개인정보 가림을 껐습니다. 공유 전에 확인하세요.");
  }

  /* ================= 라이트박스 ================= */
  function openLightbox(evId, index) {
    var ev = currentCase().events.filter(function (x) { return x.id === evId; })[0];
    if (!ev || !(ev.images || []).length) return;
    state.lb.list = ev.images.map(function (id) { return { id: id, title: ev.title }; });
    state.lb.index = Math.min(index, state.lb.list.length - 1);
    $("#lightbox").hidden = false;
    document.body.style.overflow = "hidden";
    showLightbox();
  }
  function showLightbox() {
    var item = state.lb.list[state.lb.index];
    if (!item) return;
    var rec = imgCache[item.id];
    $("#lbImg").src = rec ? rec.url : "";
    $("#lbImg").alt = item.title || "첨부 이미지";
    $("#lbCap").textContent = (item.title || "") + " · " + (state.lb.index + 1) + " / " + state.lb.list.length;
    $("#lbPrev").style.display = state.lb.list.length > 1 ? "" : "none";
    $("#lbNext").style.display = state.lb.list.length > 1 ? "" : "none";
  }
  function moveLightbox(d) {
    var n = state.lb.list.length; if (n < 2) return;
    state.lb.index = (state.lb.index + d + n) % n;
    showLightbox();
  }
  function closeLightbox() {
    $("#lightbox").hidden = true;
    $("#lbImg").src = "";
    if (!anyModalOpen()) document.body.style.overflow = "";
  }

  /* ================= 저장 공간 표시 ================= */
  function uiStorage() {
    var el = $("#storageInfo");
    var base = "사건 " + state.cases.length + "개 · 기록 " + state.cases.reduce(function (n, c) { return n + c.events.length; }, 0) + "건";
    if (STORE.isFallback()) { el.textContent = base + " · 이 브라우저는 이미지 저장이 제한됩니다."; return; }
    STORE.estimate().then(function (est) {
      if (est && est.usage != null) el.textContent = base + " · 사용 중 약 " + (est.usage / 1024 / 1024).toFixed(2) + "MB";
      else el.textContent = base;
    }).catch(function () { el.textContent = base; });
  }

  /* ================= 시작 ================= */
  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    if (!/^https?:$/.test(location.protocol)) return;
    navigator.serviceWorker.register("./sw.js").catch(function () {});
  }

  async function init() {
    bind();
    try { state.privacy = localStorage.getItem("eb.privacy") !== "0"; } catch (e) {}
    try {
    await STORE.init();
    try {
      state.cases = await STORE.getAllCases();
      state.cases = state.cases.map(normalizeCase);
      state.cases.sort(function (a, b) { return (a.updatedAt || "") < (b.updatedAt || "") ? 1 : -1; });
    } catch (e) { state.cases = []; }
    var saved = null;
    try { saved = localStorage.getItem("eb.active"); } catch (e) {}
    state.caseId = (saved && state.cases.some(function (c) { return c.id === saved; })) ? saved : (state.cases[0] ? state.cases[0].id : null);
    if (state.caseId) await loadImages(state.caseId);
    renderAll();
    if (!state.cases.length) showEmpty(true);
    var savedTab = null;
    try { savedTab = localStorage.getItem("eb.tab"); } catch (e) {}
    if (savedTab && ["record", "check", "stage", "docs", "epost"].indexOf(savedTab) >= 0) switchTab(savedTab);
    registerSW();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitPaper);
    window.addEventListener("load", function () { setTimeout(fitPaper, 60); });
    } catch (err) {
      document.body.dataset.state = state.cases.length ? "ready" : "empty";
      try { console.error(err); } catch (e) {}
      toast("화면을 불러오는 중 문제가 생겼습니다. 새로고침해 주세요.", true);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
