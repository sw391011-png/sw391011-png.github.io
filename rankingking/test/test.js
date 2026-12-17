/* 랭킹킹 쇼핑 성향 테스트 — test.js
   오늘 data/<몰>.json 의 첫 번째 탭 1위 상품 16개로 3개를 고르면 유형이 나온다.
   숫자는 data/*.json 값만 쓰고, 참여자 수 같은 수치는 만들지 않는다. */
(function () {
  "use strict";

  /* 몰 → 유형. 배열 순서가 화면 카드 순서다. */
  var MALLS = [
    { key: "daiso", type: "cheap" },
    { key: "aliexpress", type: "cheap" },
    { key: "costco", type: "bulk" },
    { key: "emart", type: "bulk" },
    { key: "nobrand", type: "bulk" },
    { key: "kurly", type: "fresh" },
    { key: "oliveyoung", type: "care" },
    { key: "hwahae", type: "care" },
    { key: "musinsa", type: "outfit" },
    { key: "uniqlo", type: "outfit" },
    { key: "nike", type: "outfit" },
    { key: "samsung", type: "tech" },
    { key: "kakao", type: "gift" },
    { key: "yes24", type: "book" },
    { key: "aladin", type: "book" },
    { key: "hanssem", type: "home" }
  ];

  /* 데이터를 못 불러와도 몰 이름은 보여 줄 수 있게 기본값을 둔다. */
  var LABEL = {
    daiso: "다이소", aliexpress: "알리익스프레스", costco: "코스트코", emart: "이마트",
    nobrand: "노브랜드", kurly: "마켓컬리", oliveyoung: "올리브영", hwahae: "화해",
    musinsa: "무신사", uniqlo: "유니클로", nike: "나이키", samsung: "삼성",
    kakao: "카카오 선물하기", yes24: "예스24", aladin: "알라딘", hanssem: "한샘"
  };

  var TYPES = {
    cheap: {
      name: "천원의 행복파", emoji: "🪙", malls: ["daiso", "aliexpress"],
      desc: "1,000원짜리 하나만 사도 하루가 즐거워요. 작은 지출로 만족을 크게 뽑는 솜씨가 있어요."
    },
    bulk: {
      name: "대용량 저장파", emoji: "🧺", malls: ["costco", "emart", "nobrand"],
      desc: "한 번 사면 한 달은 버텨야 해요. 창고형·대용량 코스를 정확하게 골라요."
    },
    fresh: {
      name: "새벽배송 미식파", emoji: "🥬", malls: ["kurly"],
      desc: "먹는 일은 대충 넘기지 않아요. 아침에 문 앞에 놓인 상자를 가장 반겨요."
    },
    care: {
      name: "자기관리파", emoji: "✨", malls: ["oliveyoung", "hwahae"],
      desc: "거울 앞에서 3분은 더 써요. 피부와 몸에 쓰는 돈은 아끼지 않아요."
    },
    outfit: {
      name: "옷장 업데이트파", emoji: "👕", malls: ["musinsa", "uniqlo", "nike"],
      desc: "오늘 입을 옷을 고르다 옷장을 한 번 더 열어요. 새 옷 앞에서 고민이 짧아져요."
    },
    tech: {
      name: "얼리어답터", emoji: "📱", malls: ["samsung"],
      desc: "새 기기가 나오면 사양표부터 봐요. 직접 만져 보기 전에 리뷰는 다 봤어요."
    },
    gift: {
      name: "선물 천사", emoji: "🎁", malls: ["kakao"],
      desc: "물건보다 사람이 먼저 떠올라요. 선물 고르는 시간이 제일 즐거워요."
    },
    book: {
      name: "책벌레", emoji: "📚", malls: ["yes24", "aladin"],
      desc: "한 권 사면 세 권 값어치는 해요. 밑줄 그은 책장이 제일 든든해요."
    },
    home: {
      name: "집꾸미기파", emoji: "🛋️", malls: ["hanssem"],
      desc: "집이 곧 취향이에요. 소파 하나 바꾸는 데 일주일을 써요."
    }
  };

  var MAX_PICK = 3;
  var picked = [];          /* [{mall, id, name, price, priceText, image, emoji, type}] */
  var loaded = false;
  var autoTimer = null;

  var el = {
    grid: document.getElementById("tkGrid"),
    count: document.getElementById("tkCount"),
    go: document.getElementById("tkGo"),
    loading: document.getElementById("tkLoading"),
    error: document.getElementById("tkError"),
    reload: document.getElementById("tkReload"),
    pickStage: document.getElementById("pickStage"),
    result: document.getElementById("resultStage"),
    intro: document.getElementById("tkIntro"),
    updated: document.getElementById("tkUpdated"),
    toast: document.getElementById("tkToast")
  };

  /* ── 작은 도구들 ───────────────────────────── */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function won(n) {
    n = Number(n) || 0;
    return n > 0 ? n.toLocaleString("ko-KR") + "원" : "가격 정보 없음";
  }
  function toast(msg) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.toast.classList.remove("is-on"); }, 2400);
  }

  /* ── 데이터: 몰마다 첫 번째 탭의 1위 상품 ───── */
  function fetchMall(m) {
    return fetch("../data/" + m.key + ".json", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(m.key); return r.json(); })
      .then(function (d) {
        var tabs = d.tabs || {};
        var tabKey = Object.keys(tabs)[0];
        var tab = tabKey ? tabs[tabKey] : null;
        var first = tab && tab.items && tab.items[0];
        if (!first) throw new Error(m.key);
        var p = (d.products || {})[first.id];
        if (!p || !p.name) throw new Error(m.key);
        return {
          key: m.key,
          label: d.label || LABEL[m.key] || m.key,
          type: m.type,
          id: String(first.id),
          name: String(p.name),
          price: Number(p.price) || 0,
          priceText: p.priceText ? String(p.priceText) : "",
          image: String(p.image || ""),
          emoji: String(d.emoji || "🛍️"),
          updatedLabel: (d.meta && d.meta.updatedLabel) || ""
        };
      });
  }

  function loadAll() {
    el.error.hidden = true;
    el.loading.hidden = false;
    return Promise.all(MALLS.map(function (m) {
      return fetchMall(m).catch(function () { return null; });
    })).then(function (rows) {
      var ok = rows.filter(Boolean);
      loaded = ok.length > 0;
      el.loading.hidden = true;
      if (!ok.length) {
        el.grid.innerHTML = "";
        el.error.hidden = false;
        return;
      }
      renderGrid(ok);
      if (ok.length < MALLS.length) {
        el.error.hidden = false;
        el.error.querySelector("strong").textContent = "상품 " + ok.length + "개만 불러왔어요";
        el.error.querySelector(".muted").textContent =
          "잠시 뒤 다시 불러오면 16개가 모두 채워져요. 지금도 고르기는 할 수 있어요.";
      }
      var up = ok.map(function (r) { return r.updatedLabel; }).filter(Boolean)[0];
      if (up && el.updated) el.updated.textContent = "오늘 랭킹 갱신 " + up;
    });
  }

  function renderGrid(rows) {
    el.grid.innerHTML = rows.map(function (r) {
      return '<li><button class="tk-pick" type="button" data-key="' + esc(r.key) + '" aria-pressed="false">' +
        '<span class="tk-thumb"><img src="' + esc(r.image) + '" alt="' + esc(r.name) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
        '<span class="tk-fb" aria-hidden="true">' + esc(r.emoji) + "</span></span>" +
        '<span class="tk-info"><span class="tk-name">' + esc(r.name) + "</span>" +
        '<span class="tk-price">' + esc(won(r.price)) + "</span></span>" +
        '<span class="tk-order" aria-hidden="true"></span>' +
        "</button></li>";
    }).join("");
    window.RK_TEST_ROWS = rows;   /* 테스트 스크립트가 16개를 확인할 때 쓴다 */
    el.grid.querySelectorAll("img").forEach(function (img) {
      img.addEventListener("error", function () {
        var t = img.parentNode;
        if (t) t.classList.add("is-empty");
      });
      if (img.complete && img.naturalWidth === 0) {
        var t2 = img.parentNode;
        if (t2) t2.classList.add("is-empty");
      }
    });
    bindCards();
    syncBar();
  }

  function bindCards() {
    el.grid.querySelectorAll(".tk-pick").forEach(function (btn) {
      btn.addEventListener("click", function () { toggle(btn.getAttribute("data-key")); });
    });
  }

  function rowByKey(key) {
    var rows = window.RK_TEST_ROWS || [];
    for (var i = 0; i < rows.length; i++) if (rows[i].key === key) return rows[i];
    return null;
  }

  function toggle(key) {
    var at = -1;
    for (var i = 0; i < picked.length; i++) if (picked[i].key === key) at = i;
    if (at >= 0) {
      picked.splice(at, 1);
    } else {
      if (picked.length >= MAX_PICK) { toast("3개까지 고를 수 있어요. 하나를 풀고 다시 골라 주세요."); return; }
      var row = rowByKey(key);
      if (!row) return;
      picked.push(row);
    }
    paint();
    syncBar();
    clearTimeout(autoTimer);
    if (picked.length === MAX_PICK) {
      autoTimer = setTimeout(function () { showResult(resolveType(picked), picked); }, 520);
    }
  }

  function paint() {
    el.grid.querySelectorAll(".tk-pick").forEach(function (btn) {
      var key = btn.getAttribute("data-key");
      var idx = -1;
      for (var i = 0; i < picked.length; i++) if (picked[i].key === key) idx = i;
      btn.setAttribute("aria-pressed", idx >= 0 ? "true" : "false");
      var ord = btn.querySelector(".tk-order");
      if (ord) ord.textContent = idx >= 0 ? String(idx + 1) : "";
    });
  }

  function syncBar() {
    if (el.count) el.count.textContent = String(picked.length);
    if (el.go) el.go.disabled = picked.length !== MAX_PICK;
  }

  /* 동점이면 첫 번째로 고른 상품의 유형 */
  function resolveType(picks) {
    var counts = {};
    picks.forEach(function (p) { counts[p.type] = (counts[p.type] || 0) + 1; });
    var max = 0;
    Object.keys(counts).forEach(function (k) { if (counts[k] > max) max = counts[k]; });
    for (var i = 0; i < picks.length; i++) {
      if (counts[picks[i].type] === max) return picks[i].type;
    }
    return picks[0].type;
  }

  /* ── 결과 화면 ─────────────────────────────── */
  function shareUrl(typeKey) {
    return location.origin + location.pathname + "?type=" + encodeURIComponent(typeKey);
  }

  function renderPicks(picks) {
    if (!picks || !picks.length) return "";
    return '<div class="tk-picks">' + picks.map(function (p, i) {
      var thumb = p.image
        ? '<img src="' + esc(p.image) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">'
        : "";
      return '<div class="tk-pickrow"><span class="num">' + (i + 1) + "</span>" +
        '<span class="thumb">' + (thumb || esc(p.emoji)) + "</span>" +
        '<span class="body"><span class="nm">' + esc(p.name) + "</span>" +
        '<span class="meta"><b>' + esc(p.label) + "</b> · " + esc(won(p.price)) + "</span></span></div>";
    }).join("") + "</div>";
  }

  function showResult(typeKey, picks) {
    var t = TYPES[typeKey];
    if (!t) return;
    var direct = !(picks && picks.length);
    var primary = t.malls[0];
    var others = t.malls.slice(1).map(function (k) {
      return '<a href="../malls/' + esc(k) + '.html">' + esc(LABEL[k]) + " 랭킹</a>";
    }).join('<span class="sep">·</span>');

    el.pickStage.hidden = true;
    if (el.intro) el.intro.hidden = true;
    el.result.hidden = false;
    el.result.innerHTML =
      '<div class="tk-rcard">' +
        '<p class="tk-rlabel">' + (direct ? "친구가 보낸 결과" : "내 쇼핑 성향") + "</p>" +
        '<h2 class="tk-rname" id="tkResultName"><span class="tk-emoji" aria-hidden="true">' + t.emoji + "</span>" + esc(t.name) + "</h2>" +
        '<p class="tk-rdesc">' + esc(t.desc) + "</p>" +
        renderPicks(picks) +
        '<div class="tk-actions">' +
          (direct
            ? '<button class="btn primary" type="button" id="tkAgain">나도 테스트하기</button>' +
              '<a class="btn ghost" href="../malls/' + esc(primary) + '.html">이 유형의 오늘 랭킹 보기 →</a>'
            : '<a class="btn primary" href="../malls/' + esc(primary) + '.html">이 유형의 오늘 랭킹 보기 →</a>' +
              '<button class="btn ghost" type="button" id="tkSave">결과 카드 저장</button>' +
              '<button class="btn ghost" type="button" id="tkShare">친구는 뭐 나올까? 링크 복사</button>') +
        "</div>" +
        '<p class="tk-rfoot">' + (others ? "다른 몰도 보기: " + others + '<span class="sep">·</span>' : "") +
          '<a href="../">오늘 몰별 1위 전체 보기</a></p>' +
        (direct ? "" : '<p class="tk-rfoot">마음에 안 들면 <a href="./" id="tkAgain2">다시 골라보기</a>로 돌아갈 수 있어요.</p>') +
      "</div>";

    var again = document.getElementById("tkAgain") || document.getElementById("tkAgain2");
    if (again) again.addEventListener("click", function (e) { e.preventDefault(); resetPicks(); });
    var save = document.getElementById("tkSave");
    if (save) save.addEventListener("click", function () { saveCard(typeKey, picks); });
    var share = document.getElementById("tkShare");
    if (share) share.addEventListener("click", function () { copyShare(typeKey); });

    document.title = t.name + " — 쇼핑 성향 테스트 | 랭킹킹";
    window.scrollTo(0, 0);
  }

  function resetPicks() {
    picked = [];
    clearTimeout(autoTimer);
    el.result.hidden = true;
    el.result.innerHTML = "";
    el.pickStage.hidden = false;
    if (el.intro) el.intro.hidden = false;
    if (history.replaceState) history.replaceState(null, "", location.pathname);
    paint();
    syncBar();
    document.title = "쇼핑 성향 테스트 — 오늘 몰별 1등 3개로 보는 내 쇼핑 유형 | 랭킹킹";
    if (!loaded) loadAll();
    window.scrollTo(0, 0);
  }

  function copyShare(typeKey) {
    var url = shareUrl(typeKey);
    var done = function () { toast("링크를 복사했어요. 친구에게 붙여 넣어 보세요."); };
    var fail = function () {
      window.prompt("이 링크를 복사해 주세요", url);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
    function fallbackCopy() {
      try {
        var ta = document.createElement("textarea");
        ta.value = url;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "-1000px";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        ok ? done() : fail();
      } catch (e) { fail(); }
    }
  }

  /* ── 결과 카드 PNG ─────────────────────────── */
  function loadImage(src, ms) {
    return new Promise(function (resolve) {
      if (!src) return resolve(null);
      var img = new Image();
      var settled = false;
      var timer = setTimeout(function () { if (!settled) { settled = true; resolve(null); } }, ms || 2500);
      img.crossOrigin = "anonymous";
      img.onload = function () { if (!settled) { settled = true; clearTimeout(timer); resolve(img); } };
      img.onerror = function () { if (!settled) { settled = true; clearTimeout(timer); resolve(null); } };
      img.src = src;
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxW) {
    var lines = [], line = "";
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      var test = line + ch;
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = ch.replace(/^\s+/, "");
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawCard(typeKey, picks) {
    var t = TYPES[typeKey];
    var W = 1080, H = 1350;
    return document.fonts.ready.then(function () {
      return Promise.all((picks || []).map(function (p) { return loadImage(p.image, 2500); }));
    }).then(function (imgs) {
      var c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      var ctx = c.getContext("2d");
      var FONT = '"Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';

      ctx.fillStyle = "#FAFAFA";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#3157E8";
      ctx.fillRect(0, 0, W, 12);

      /* 워드마크 */
      ctx.textBaseline = "alphabetic";
      ctx.font = "800 52px " + FONT;
      ctx.fillStyle = "#111113";
      ctx.fillText("랭킹킹", 72, 118);
      var wmW = ctx.measureText("랭킹킹").width;
      ctx.fillStyle = "#3157E8";
      ctx.fillText(".", 72 + wmW, 118);
      ctx.font = "600 26px " + FONT;
      ctx.fillStyle = "#71717A";
      ctx.textAlign = "right";
      var today = new Date();
      ctx.fillText("쇼핑 성향 테스트 · " + (today.getMonth() + 1) + "월 " + today.getDate() + "일",
        W - 72, 112);
      ctx.textAlign = "left";

      /* 카드 */
      ctx.save();
      ctx.shadowColor = "rgba(17,17,19,.10)";
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 12;
      ctx.fillStyle = "#FFFFFF";
      roundRect(ctx, 56, 168, W - 112, 1000, 40);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "#ECECEF";
      ctx.lineWidth = 2;
      roundRect(ctx, 56, 168, W - 112, 1000, 40);
      ctx.stroke();

      /* 유형 */
      ctx.font = "700 30px " + FONT;
      ctx.fillStyle = "#3157E8";
      ctx.fillText("내 쇼핑 성향", 104, 254);

      ctx.font = "800 86px " + FONT;
      ctx.fillStyle = "#111113";
      var nameLines = wrapLines(ctx, t.name, W - 208);
      var ny = 352;
      nameLines.slice(0, 2).forEach(function (ln) { ctx.fillText(ln, 104, ny); ny += 98; });

      ctx.font = "500 38px " + FONT;
      ctx.fillStyle = "#3F3F46";
      var dLines = wrapLines(ctx, t.desc, W - 208).slice(0, 2);
      var dy = ny + 6;
      dLines.forEach(function (ln) { ctx.fillText(ln, 104, dy); dy += 54; });

      /* 고른 3개 */
      var top = Math.max(dy + 14, 610);
      if ((picks || []).length) {
        ctx.strokeStyle = "#E1E1E5";
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(104, top - 26);
        ctx.lineTo(W - 104, top - 26);
        ctx.stroke();
        ctx.setLineDash([]);
        picks.forEach(function (p, i) {
          var y = top + i * 158;
          var box = 116;
          ctx.save();
          roundRect(ctx, 104, y, box, box, 22);
          ctx.clip();
          if (imgs[i]) {
            var im = imgs[i];
            var ratio = Math.max(box / im.width, box / im.height);
            var dw = im.width * ratio, dh = im.height * ratio;
            ctx.drawImage(im, 104 + (box - dw) / 2, y + (box - dh) / 2, dw, dh);
          } else {
            ctx.fillStyle = "#F4F4F5";
            ctx.fillRect(104, y, box, box);
          }
          ctx.restore();

          ctx.font = "800 30px " + FONT;
          ctx.fillStyle = "#3157E8";
          ctx.fillText(String(i + 1), 244, y + 30);

          ctx.font = "600 32px " + FONT;
          ctx.fillStyle = "#111113";
          var nLines = wrapLines(ctx, p.name, W - 380).slice(0, 2);
          nLines.forEach(function (ln, k) { ctx.fillText(ln, 286, y + 34 + k * 40); });

          ctx.font = "600 27px " + FONT;
          ctx.fillStyle = "#71717A";
          ctx.fillText((p.label || "") + " · " + won(p.price), 286, y + 106);
        });
      } else {
        ctx.font = "600 32px " + FONT;
        ctx.fillStyle = "#71717A";
        ctx.fillText("이 유형의 몰", 104, top + 10);
        ctx.font = "700 36px " + FONT;
        ctx.fillStyle = "#111113";
        ctx.fillText(t.malls.map(function (k) { return LABEL[k]; }).join(" · "), 104, top + 62);
      }

      /* 아래 안내 */
      ctx.font = "600 26px " + FONT;
      ctx.fillStyle = "#A1A1AA";
      ctx.fillText("오늘 몰별 1등 상품으로 만든 30초 테스트 · rankingking", 72, H - 124);
      ctx.font = "700 30px " + FONT;
      ctx.fillStyle = "#3F3F46";
      ctx.fillText("sw391011-png.github.io/rankingking/test", 72, H - 74);

      return new Promise(function (resolve, reject) {
        if (c.toBlob) {
          c.toBlob(function (blob) { blob ? resolve(blob) : reject(new Error("blob")); }, "image/png");
        } else {
          try { resolve(dataUrlToBlob(c.toDataURL("image/png"))); } catch (e) { reject(e); }
        }
      });
    });
  }

  function dataUrlToBlob(url) {
    var bin = atob(url.split(",")[1]);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: "image/png" });
  }

  function saveCard(typeKey, picks) {
    toast("결과 카드를 만드는 중이에요…");
    drawCard(typeKey, picks).then(function (blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "rankingking-쇼핑성향-" + TYPES[typeKey].name + ".png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      toast("결과 카드를 저장했어요. 사진첩이나 다운로드 폴더를 확인해 보세요.");
    }).catch(function () {
      toast("카드를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.");
    });
  }

  /* ── 시작 ──────────────────────────────────── */
  function typeFromUrl() {
    var m = /[?&]type=([a-z]+)/.exec(location.search);
    var key = m ? m[1] : "";
    return TYPES[key] ? key : "";
  }

  el.go.addEventListener("click", function () {
    if (picked.length === MAX_PICK) {
      clearTimeout(autoTimer);
      showResult(resolveType(picked), picked);
    }
  });
  el.reload.addEventListener("click", function () { loadAll(); });

  var direct = typeFromUrl();
  if (direct) {
    el.pickStage.hidden = true;
    showResult(direct, null);
  }
  loadAll();
})();
