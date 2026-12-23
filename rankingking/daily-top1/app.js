/* 랭킹킹 — 날짜별 1등 기록 (/rankingking/daily-top1/)
   data/ranking.json 의 몰 목록, data/index.json 의 이름·분류,
   data/rank-history/{몰}.json 의 날짜별 순위 기록, data/{몰}.json 의 상품 정보만 읽어
   날짜마다 21곳의 1위 기록을 달력·타임라인으로 보여 줍니다.

   ※ rank-history 의 ranks[상품][날짜] 는 그날 그 몰의 여러 탭(급상승·일간·주간,
     카테고리 등) 가운데 가장 높은 순위를 저장한 값입니다. 그래서 한 몰·하루에
     순위 1위 상품이 여럿일 수 있고(예: 다이소 급상승 1위·일간 1위·주간 1위),
     이 페이지는 순위 1로 기록된 상품을 모두 그날의 '1위 상품'으로 보여 줍니다. */
(function () {
  "use strict";

  var DATA = "../data/";
  var WD = ["일", "월", "화", "수", "목", "금", "토"];

  var state = {
    malls: [], mallInfo: {}, dayData: {}, days: [], mallDays: {},
    selectedDay: "", group: "all", updatedLabel: "", loading: false,
    totalRecords: 0, totalChanges: 0, missingHist: 0
  };

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    updated: $("updatedLabel"), range: $("rangeText"), statDays: $("statDays"),
    statRecords: $("statRecords"), statChanges: $("statChanges"),
    loading: $("loading"), loadingText: $("loadingText"), error: $("error"), retry: $("retryBtn"),
    content: $("content"), calendar: $("calendar"), calSide: $("calSide"), historyNote: $("historyNote"),
    daySec: $("daySec"), dayTitle: $("dayTitle"), daySide: $("daySide"),
    mallFilter: $("mallFilter"), dayGrid: $("dayGrid"),
    timeline: $("timeline"), tlSide: $("tlSide")
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function parts(day) { var p = day.split("-"); return { y: Number(p[0]), m: Number(p[1]), d: Number(p[2]) }; }
  function fmtLong(day) { var p = parts(day); return p.y + "년 " + p.m + "월 " + p.d + "일 (" + WD[new Date(p.y, p.m - 1, p.d).getDay()] + ")"; }
  function fmtShort(day) { var p = parts(day); return p.m + "월 " + p.d + "일 (" + WD[new Date(p.y, p.m - 1, p.d).getDay()] + ")"; }
  function fmtRange(d1, d2) {
    if (!d1) return "";
    if (!d2 || d1 === d2) return fmtLong(d1);
    var a = parts(d1), b = parts(d2);
    if (a.y === b.y && a.m === b.m) return a.y + "년 " + a.m + "월 " + a.d + "일 ~ " + b.d + "일";
    if (a.y === b.y) return a.y + "년 " + a.m + "월 " + a.d + "일 ~ " + b.m + "월 " + b.d + "일";
    return fmtLong(d1) + " ~ " + fmtLong(d2);
  }
  function num(n) { return (Number(n) || 0).toLocaleString("ko-KR"); }

  function fetchJSON(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }

  function mallDisplay(key) {
    var info = state.mallInfo[key] || { label: key, emoji: "", auto: false };
    return (info.emoji ? info.emoji + " " : "") + info.label;
  }
  function winnerValue(w) {
    if (!w.hasProduct) return "";
    if (w.metricText) return w.metricText;
    if (w.price > 0) return num(w.price) + "원";
    return "";
  }
  function changeSymbol(type) {
    if (type === "same") return "–";
    if (type === "up") return "▲";
    if (type === "new") return "N";
    if (type === "down") return "▼";
    return "·";
  }

  function processData(ranking, index, hists, mallDatas) {
    var mallKeys = ((ranking && ranking.meta && ranking.meta.malls) || []).map(function (m) { return m.key; });
    var idxMap = {};
    ((index && index.malls) || []).forEach(function (m) { idxMap[m.key] = m; });

    state.malls = mallKeys.map(function (key) {
      var im = idxMap[key] || {};
      var info = {
        key: key, label: im.label || key, emoji: im.emoji || "",
        auto: im.cat === "auto" || key === "kia" || key === "hyundai"
      };
      state.mallInfo[key] = info;
      return info;
    });
    state.updatedLabel = (ranking && ranking.meta && ranking.meta.updatedLabel) ||
      (index && index.updatedLabel) || "";

    var days = [];
    state.missingHist = 0;

    state.malls.forEach(function (m, i) {
      var h = hists[i];
      if (!h || !h.days || !h.ranks) { state.missingHist++; return; }
      var prods = (mallDatas[i] && mallDatas[i].products) || {};
      var mdays = h.days.filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }).sort();
      if (!mdays.length) { state.missingHist++; return; }
      state.mallDays[m.key] = mdays;
      mdays.forEach(function (d) { if (days.indexOf(d) === -1) days.push(d); });

      var ranks = h.ranks;
      var ids = Object.keys(ranks);
      // 표시 순서: 현재 {몰}.json 의 탭 순서(첫 탭이 대표) → 탭 안 순위가 높은 상품이 먼저.
      // (객체의 숫자형 키는 엔진이 숫자 오름차순으로 정렬하므로 기록 파일 순서에 기대지 않는다.)
      var orderMap = {};
      var md = mallDatas[i];
      if (md && md.tabs) {
        var tabIdx = 0;
        Object.keys(md.tabs).forEach(function (tk) {
          (md.tabs[tk].items || []).forEach(function (it) {
            var tid = String(it.id);
            var okey = tabIdx * 100000 + (Number(it.rank) || 0);
            if (orderMap[tid] === undefined || okey < orderMap[tid]) orderMap[tid] = okey;
          });
          tabIdx += 1;
        });
      }
      var winnersByDay = {};
      mdays.forEach(function (day) {
        var idsToday = [];
        ids.forEach(function (id) {
          if (ranks[id] && ranks[id][day] === 1) idsToday.push(id);
        });
        idsToday.sort(function (a, b) {
          var ka = orderMap[a] === undefined ? 1e9 : orderMap[a];
          var kb = orderMap[b] === undefined ? 1e9 : orderMap[b];
          return ka - kb;
        });
        winnersByDay[day] = idsToday;
      });

      var prevKey = "", streak = 0;
      mdays.forEach(function (day, di) {
        var idsToday = winnersByDay[day] || [];
        if (!idsToday.length) return;
        var prevDay = di > 0 ? mdays[di - 1] : "";
        var prevIds = prevDay ? (winnersByDay[prevDay] || []) : [];
        var key = idsToday.join("|");
        var sameSet = prevDay && key === prevKey;
        var prevSet = {};
        prevIds.forEach(function (id) { prevSet[id] = 1; });
        var curSet = {};
        idsToday.forEach(function (id) { curSet[id] = 1; });
        var added = idsToday.filter(function (id) { return !prevSet[id]; });
        var removed = prevIds.filter(function (id) { return !curSet[id]; });
        if (prevDay && !sameSet) state.totalChanges += 1;
        streak = sameSet ? streak + 1 : 1;
        prevKey = key;

        var change;
        if (!prevDay) {
          change = { type: "first", text: "첫 기록" };
        } else if (sameSet) {
          change = { type: "same", text: idsToday.length === 1 ? streak + "일 연속 1위" : streak + "일 연속 같은 1위" };
        } else if (idsToday.length === 1) {
          var onlyId = idsToday[0];
          var pr = (ranks[onlyId] && typeof ranks[onlyId][prevDay] === "number") ? ranks[onlyId][prevDay] : null;
          if (pr === 1) change = { type: "same", text: "전일 1위 → 1위" };
          else if (pr === null) change = { type: "new", text: "새 1위 (전날 순위 기록 밖)" };
          else change = { type: "up", text: "전일 " + pr + "위 → 1위" };
        } else {
          var parts2 = [];
          if (added.length) parts2.push("새 1위 " + added.length + "개");
          if (removed.length) parts2.push("빠짐 " + removed.length + "개");
          change = {
            type: added.length ? "up" : "down",
            text: parts2.join(" · ") || "1위 묶음 변경"
          };
        }

        var winners = idsToday.map(function (id) {
          var p = prods[id] || prods[String(id)] || null;
          var prevRank = (prevDay && ranks[id] && typeof ranks[id][prevDay] === "number") ? ranks[id][prevDay] : null;
          return {
            id: String(id), rank: 1, hasProduct: !!p,
            name: p ? (p.name || "") : "", image: p ? (p.image || "") : "",
            url: p ? (p.productUrl || "") : "",
            price: p ? Number(p.price) || 0 : 0,
            metricText: p ? (p.metricText || "") : "",
            metricLabel: p ? (p.metricLabel || "") : "",
            prevRank: prevRank, isNewInSet: !!prevDay && added.indexOf(id) !== -1
          };
        });

        if (!state.dayData[day]) state.dayData[day] = {};
        state.dayData[day][m.key] = {
          key: m.key, day: day, winners: winners, change: change, streak: streak,
          count: winners.length,
          firstPrevRank: winners[0] ? winners[0].prevRank : null
        };
        state.totalRecords += winners.length;
      });
    });

    state.days = days.sort();
  }

  function entriesFor(day) {
    var map = state.dayData[day] || {};
    var out = [];
    state.malls.forEach(function (m) { if (map[m.key]) out.push(map[m.key]); });
    return out;
  }
  function countWinners(entries) {
    return entries.reduce(function (n, e) { return n + e.count; }, 0);
  }
  function filteredEntries(day) {
    var list = entriesFor(day);
    if (state.group === "auto") return list.filter(function (e) { return state.mallInfo[e.key].auto; });
    if (state.group === "shop") return list.filter(function (e) { return !state.mallInfo[e.key].auto; });
    return list;
  }

  function renderCalendar() {
    var byMonth = {};
    state.days.forEach(function (d) {
      var p = parts(d);
      var k = p.y + "-" + pad(p.m);
      (byMonth[k] = byMonth[k] || []).push(d);
    });
    var months = Object.keys(byMonth).sort().reverse();
    el.calendar.innerHTML = months.map(function (mk) {
      var p = parts(mk + "-01");
      var firstWd = new Date(p.y, p.m - 1, 1).getDay();
      var lastDay = new Date(p.y, p.m, 0).getDate();
      var cells = [];
      WD.forEach(function (w, i) {
        cells.push('<span class="cal-wd' + (i === 0 ? " is-sun" : i === 6 ? " is-sat" : "") + '">' + w + "</span>");
      });
      for (var b = 0; b < firstWd; b++) cells.push('<span class="cal-cell is-empty" aria-hidden="true"></span>');
      for (var d = 1; d <= lastDay; d++) {
        var ds = p.y + "-" + pad(p.m) + "-" + pad(d);
        if (state.days.indexOf(ds) !== -1) {
          var on = state.selectedDay === ds;
          var es = entriesFor(ds);
          var cells2 = "1위 " + countWinners(es) + "개";
          cells.push('<button type="button" class="cal-cell has-rec' + (on ? " is-on" : "") + '" data-day="' + ds + '" aria-pressed="' + on + '" aria-label="' + esc(fmtLong(ds) + " · " + es.length + "곳, " + cells2 + " 기록" + (on ? " · 선택됨" : "")) + '">' +
            '<span class="cal-n">' + d + '</span><span class="cal-dot" aria-hidden="true"></span></button>');
        } else {
          cells.push('<span class="cal-cell no-rec" aria-hidden="true">' + d + "</span>");
        }
      }
      return '<div class="cal-month"><p class="cal-month-title">' + p.y + "년 " + p.m + "월</p>" +
        '<div class="cal-grid" role="group" aria-label="' + p.y + "년 " + p.m + '월 기록 달력">' + cells.join("") + "</div></div>";
    }).join("");
    el.calSide.textContent = "기록 있는 날 " + state.days.length + "일";
  }

  function thumbHTML(w, emoji, cls, size) {
    if (w.hasProduct && w.image) {
      return '<span class="' + cls + '"><img src="' + esc(w.image) + '" alt="' + esc(w.hasProduct ? w.name : "") + '" width="' + size + '" height="' + size + '" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()"><span class="t1-medal" aria-hidden="true">1</span></span>';
    }
    return '<span class="' + cls + '" aria-hidden="true">' + esc(emoji || "?") + '<span class="t1-medal">1</span></span>';
  }

  function singleCard(e) {
    var w = e.winners[0];
    var emoji = state.mallInfo[e.key].emoji || "?";
    var nameHtml = w.hasProduct
      ? '<h3 class="t1-name">' + (w.url ? '<a href="' + esc(w.url) + '" target="_blank" rel="noreferrer noopener">' + esc(w.name) + "</a>" : esc(w.name)) + "</h3>"
      : '<h3 class="t1-name is-missing" title="상품 ID ' + esc(w.id) + '">상품 정보 없음</h3>';
    var metaHtml;
    if (!w.hasProduct) {
      metaHtml = '<p class="t1-meta">ID ' + esc(w.id) + " · 현재 랭킹 목록에 없는 상품</p>";
    } else {
      var bits = [];
      var v = winnerValue(w);
      if (v) bits.push("<b>" + esc(v) + "</b>");
      if (w.metricLabel) bits.push(esc(w.metricLabel));
      if (!bits.length) bits.push("표시가 정보 없음");
      metaHtml = '<p class="t1-meta">' + bits.join(" · ") + "</p>";
    }
    return '<article class="top1-card" data-key="' + esc(e.key) + '">' +
      '<div class="t1-head"><a class="t1-mall" href="../malls/' + esc(e.key) + '.html">' + esc(mallDisplay(e.key)) + "</a>" +
      '<span class="t1-flag ' + e.change.type + '" title="' + esc(e.change.text) + '">' + esc(e.change.text) + "</span></div>" +
      '<div class="t1-body">' + thumbHTML(w, emoji, "t1-thumb", 72) + '<div class="t1-info">' + nameHtml + metaHtml + "</div></div></article>";
  }

  function multiCard(e) {
    var emoji = state.mallInfo[e.key].emoji || "?";
    var rows = e.winners.map(function (w) {
      var thumb = (w.hasProduct && w.image)
        ? '<span class="t1-mthumb"><img src="' + esc(w.image) + '" alt="' + esc(w.hasProduct ? w.name : "") + '" width="36" height="36" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()"></span>'
        : '<span class="t1-mthumb" aria-hidden="true">' + esc(emoji) + "</span>";
      var name = w.hasProduct
        ? (w.url ? '<a href="' + esc(w.url) + '" target="_blank" rel="noreferrer noopener">' + esc(w.name) + "</a>" : esc(w.name))
        : '상품 정보 없음 <span class="t1-mid">ID ' + esc(w.id) + " · 현재 목록에 없음</span>";
      var val = winnerValue(w);
      var subBits = [];
      if (val) subBits.push(val);
      if (w.hasProduct && w.metricLabel) subBits.push(w.metricLabel);
      if (!w.hasProduct) subBits.push("현재 랭킹 목록에 없는 상품");
      var tag = w.isNewInSet ? '<span class="t1-new">새 1위</span>' : "";
      return '<li class="t1-mrow">' + thumb +
        '<div class="t1-mmain"><p class="t1-mname' + (w.hasProduct ? "" : " is-missing") + '">' + name + tag + "</p>" +
        '<p class="t1-mmeta">' + esc(subBits.join(" · ")) + "</p></div></li>";
    }).join("");
    return '<article class="top1-card is-multi" data-key="' + esc(e.key) + '">' +
      '<div class="t1-head"><a class="t1-mall" href="../malls/' + esc(e.key) + '.html">' + esc(mallDisplay(e.key)) + "</a>" +
      '<span class="t1-flag ' + e.change.type + '" title="' + esc(e.change.text) + '">' + esc(e.change.text) + "</span></div>" +
      '<div class="t1-multi-head">1위 상품 <b>' + e.count + "</b>개 <span class=\"t1-multi-note\">탭·카테고리별 1위 포함</span></div>" +
      '<ul class="t1-multi">' + rows + "</ul></article>";
  }

  function renderDay() {
    var day = state.selectedDay;
    var all = entriesFor(day);
    var list = filteredEntries(day);
    el.dayTitle.innerHTML = esc(fmtLong(day)) + " <small>1등</small>";
    el.daySide.textContent = all.length + "곳 · 1위 상품 " + countWinners(all) + "개" +
      (state.group === "all" ? "" : " (보기 " + list.length + "곳)");

    var totals = { all: all.length, shop: 0, auto: 0, winnersAll: countWinners(all), winnersAuto: countWinners(all.filter(function (e) { return state.mallInfo[e.key].auto; })) };
    totals.shop = totals.all - totals.auto;
    el.mallFilter.innerHTML =
      '<button type="button" class="fchip' + (state.group === "all" ? " is-on" : "") + '" data-group="all" aria-pressed="' + (state.group === "all") + '">전체 <span class="n">' + totals.all + "</span></button>" +
      '<button type="button" class="fchip' + (state.group === "shop" ? " is-on" : "") + '" data-group="shop" aria-pressed="' + (state.group === "shop") + '">쇼핑몰 <span class="n">' + totals.shop + "</span></button>" +
      '<button type="button" class="fchip' + (state.group === "auto" ? " is-on" : "") + '" data-group="auto" aria-pressed="' + (state.group === "auto") + '">자동차 <span class="n">' + totals.auto + "</span></button>";

    el.dayGrid.innerHTML = list.map(function (e) { return e.count === 1 ? singleCard(e) : multiCard(e); }).join("");
  }

  function renderTimeline() {
    var daysDesc = state.days.slice().reverse();
    el.timeline.innerHTML = daysDesc.map(function (day) {
      var list = entriesFor(day);
      var changed = list.filter(function (e) { return e.change.type !== "first" && e.change.type !== "same"; }).length;
      var rows = list.map(function (e) {
        var w = e.winners[0];
        var nm = w.hasProduct ? w.name : "상품 정보 없음 (ID " + w.id + ")";
        if (e.count > 1) nm += " 외 " + (e.count - 1) + "개";
        var nameHtml;
        if (w.hasProduct && w.url) nameHtml = '<a href="' + esc(w.url) + '" target="_blank" rel="noreferrer noopener">' + esc(nm) + "</a>";
        else nameHtml = esc(nm);
        var val = e.count > 1 ? "1위 " + e.count + "개" : winnerValue(w);
        return '<li class="tl-item">' +
          '<span class="tl-mall">' + esc(mallDisplay(e.key)) + "</span>" +
          '<span class="tl-name' + (w.hasProduct ? "" : " is-missing") + '">' + nameHtml + "</span>" +
          '<span class="tl-price">' + esc(val) + "</span>" +
          '<span class="tl-flag ' + e.change.type + '" title="' + esc(e.change.text) + '">' + changeSymbol(e.change.type) + "</span></li>";
      }).join("");
      return '<article class="tl-card" id="tl-' + day + '">' +
        '<header class="tl-head"><h3>' + esc(fmtShort(day)) + " <small>" + list.length + "곳 · 1위 " + countWinners(list) + "개" + (changed ? " · 바뀐 곳 " + changed + "곳" : "") + "</small></h3>" +
        '<button type="button" class="tl-jump" data-day="' + day + '">이 날 크게 보기</button></header>' +
        '<ul class="tl-list">' + rows + "</ul></article>";
    }).join("");
    el.tlSide.textContent = daysDesc.length + "일 기록";
  }

  function fillMeta() {
    var d1 = state.days[0], d2 = state.days[state.days.length - 1];
    el.updated.textContent = "갱신 " + (state.updatedLabel || "");
    el.range.textContent = fmtRange(d1, d2) || "기록 없음";
    el.statDays.textContent = state.days.length + "일";
    el.statRecords.textContent = state.totalRecords + "건";
    el.statChanges.textContent = state.totalChanges + "번";
    var notes = [];
    if (state.days.length && state.days.length <= 14) {
      notes.push("랭킹킹이 상품별 일별 순위를 저장하기 시작한 지 얼마 안 돼 아직 기록이 " + state.days.length + "일치예요. 매일 아침 갱신 뒤 하루씩 늘어나고, 기록이 없는 날은 달력에 흐리게 표시됩니다.");
    }
    notes.push("몰마다 탭·카테고리가 여러 개라 같은 날 순위 1위 상품이 여러 개일 수 있어요. 그날 순위 1로 기록된 상품을 모두 보여 주고, 둘 이상이면 ‘1위 상품 N개’로 묶어 표시합니다. 1위가 바뀐 횟수는 전날과 1위 상품 묶음이 달라진 몰-날짜 수입니다.");
    var hasMissing = false;
    Object.keys(state.dayData).forEach(function (d) {
      Object.keys(state.dayData[d]).forEach(function (k) {
        state.dayData[d][k].winners.forEach(function (w) { if (!w.hasProduct) hasMissing = true; });
      });
    });
    if (hasMissing) notes.push("그날 1위였던 상품이 현재 랭킹 목록에서 빠지면 상품 ID와 ‘현재 랭킹 목록에 없는 상품’으로 표시해요. 과거 기록은 나중에 목록이 바뀌어도 그대로 둡니다.");
    if (state.missingHist) notes.push(state.missingHist + "곳은 순위 기록을 불러오지 못해 빠졌어요.");
    el.historyNote.textContent = notes.join(" ");
  }

  function syncURL() {
    try {
      var s = state.selectedDay ? "?day=" + encodeURIComponent(state.selectedDay) : "";
      history.replaceState(null, "", location.pathname + s);
    } catch (e) { /* noop */ }
  }

  function selectDay(day, opts) {
    if (!state.dayData[day]) return;
    state.selectedDay = day;
    renderCalendar();
    renderDay();
    syncURL();
    if (opts && opts.scroll) el.daySec.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function setLoadingText(done, total) {
    if (el.loadingText) el.loadingText.textContent = "순위 기록을 불러오는 중… (" + done + "/" + total + ")";
  }

  function load() {
    if (state.loading) return;
    state.loading = true;
    state.dayData = {}; state.days = []; state.mallDays = {}; state.totalRecords = 0; state.totalChanges = 0;
    el.loading.hidden = false; el.error.hidden = true; el.content.hidden = true;
    setLoadingText(0, 0);

    Promise.all([
      fetchJSON(DATA + "ranking.json"),
      fetchJSON(DATA + "index.json").catch(function () { return null; })
    ]).then(function (core) {
      var ranking = core[0], index = core[1];
      var keys = ((ranking.meta && ranking.meta.malls) || []).map(function (m) { return m.key; });
      if (!keys.length) throw new Error("no malls in ranking.json");
      var done = 0, total = keys.length;
      setLoadingText(0, total);

      var histPromises = keys.map(function (key) {
        return fetchJSON(DATA + "rank-history/" + encodeURIComponent(key) + ".json")
          .catch(function () { return null; })
          .then(function (h) { done++; setLoadingText(done, total); return h; });
      });
      var mallPromises = keys.map(function (key) {
        return fetchJSON(DATA + encodeURIComponent(key) + ".json").catch(function () { return null; });
      });
      return Promise.all([Promise.all(histPromises), Promise.all(mallPromises), ranking, index]);
    }).then(function (res) {
      processData(res[2], res[3], res[0], res[1]);
      if (!state.days.length) throw new Error("no history data");
      var qDay = "";
      try { qDay = new URLSearchParams(location.search).get("day") || ""; } catch (e) { qDay = ""; }
      state.selectedDay = (qDay && state.dayData[qDay]) ? qDay : state.days[state.days.length - 1];
      fillMeta();
      renderCalendar();
      renderDay();
      renderTimeline();
      el.content.hidden = false;
      el.loading.hidden = true;
      window.__rkDailyTop1 = { state: state };
    }).catch(function (err) {
      el.loading.hidden = true;
      el.error.hidden = false;
      if (window.console) console.warn("[daily-top1] load failed", err);
    }).finally(function () { state.loading = false; });
  }

  function bind() {
    el.calendar.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-day]");
      if (!b) return;
      selectDay(b.getAttribute("data-day"), { scroll: false });
    });
    el.mallFilter.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-group]");
      if (!b) return;
      state.group = b.getAttribute("data-group") || "all";
      renderDay();
    });
    el.timeline.addEventListener("click", function (e) {
      var b = e.target.closest(".tl-jump");
      if (!b) return;
      selectDay(b.getAttribute("data-day"), { scroll: true });
    });
    el.retry.addEventListener("click", load);
  }

  function init() {
    bind();
    load();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
