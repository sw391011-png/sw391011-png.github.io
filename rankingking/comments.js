/* 랭킹킹 — 공유 댓글 · 간단 회원가입 (Supabase)
   app.js 뒤에 로드되어 상세 시트에 공유 댓글 영역을 붙입니다. */
(function () {
  "use strict";

  var SUPABASE_URL = "https://tzhbjhojehlomjwqyufi.supabase.co";
  var SUPABASE_KEY = "sb_publishable_pirg3EnA1JhTNSN9CVRE7g_MhNz2Niu";

  if (!window.supabase || !window.supabase.createClient) return;

  var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "rk.auth" }
  });

  var session = null;
  var current = null; // { mall, id }
  var channel = null;
  var pollTimer = null;
  var reloadTimer = null;
  var listReq = 0;
  var authMode = "login";
  var busy = false;
  var authSubs = [];
  var sortMode = "new";
  var likeRows = [];      // {comment_id,user_id}
  var commentRows = [];

  /* ── helpers ─────────────────────────── */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function nickname() {
    return (session && session.user && session.user.user_metadata && session.user.user_metadata.nickname) || "";
  }
  function emailFor(nick) {
    var s = String(nick || "").trim().toLowerCase();
    var bytes = new TextEncoder().encode(s);
    var hex = "";
    for (var i = 0; i < bytes.length; i++) hex += ("0" + bytes[i].toString(16)).slice(-2);
    return "u" + hex + "@rankingking.local";
  }
  function parseHash() {
    var out = {};
    (location.hash || "").replace(/^#/, "").split("&").forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf("=");
      if (i < 0) return;
      out[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
    });
    return out;
  }
  function relTime(iso) {
    var t = new Date(iso).getTime();
    if (isNaN(t)) return "";
    var d = Date.now() - t;
    if (d < 60000) return "방금 전";
    if (d < 3600000) return Math.floor(d / 60000) + "분 전";
    if (d < 86400000) return Math.floor(d / 3600000) + "시간 전";
    if (d < 172800000) return "어제";
    if (d < 604800000) return Math.floor(d / 86400000) + "일 전";
    var dt = new Date(t);
    var mm = ("0" + (dt.getMonth() + 1)).slice(-2), dd = ("0" + dt.getDate()).slice(-2);
    if (dt.getFullYear() !== new Date().getFullYear()) return dt.getFullYear() + "." + mm + "." + dd;
    return mm + "." + dd;
  }
  function starStr(n) {
    var r = Math.round(Number(n) || 0), out = "";
    for (var i = 1; i <= 5; i++) out += i <= r ? "★" : "☆";
    return out;
  }
  function toast(msg) {
    var t = document.getElementById("rkToast");
    if (!t) {
      t = document.createElement("div");
      t.id = "rkToast";
      t.className = "rk-toast";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  /* ── 로그인/가입 모달 ─────────────────── */
  var modal, nickIn, pwIn, nickErr, pwErr, formErr, submitBtn, tabs;

  function buildModal() {
    modal = document.createElement("div");
    modal.className = "rk-modal";
    modal.id = "rkAuthModal";
    modal.hidden = true;
    modal.innerHTML =
      '<div class="rk-modal-back" data-close="1"></div>' +
      '<div class="rk-modal-card" role="dialog" aria-modal="true" aria-labelledby="rkAuthTitle">' +
        '<button class="rk-x" type="button" data-close="1" aria-label="닫기">✕</button>' +
        '<h2 id="rkAuthTitle">랭킹킹 <span id="rkAuthMode">로그인</span></h2>' +
        '<p class="rk-sub">닉네임과 비밀번호만 있으면 바로 시작할 수 있어요.</p>' +
        '<div class="rk-tabs" role="tablist">' +
          '<button type="button" data-mode="login" class="on">로그인</button>' +
          '<button type="button" data-mode="signup">회원가입</button>' +
        "</div>" +
        '<label class="rk-field">닉네임' +
          '<input id="rkNick" type="text" maxlength="20" autocomplete="username" placeholder="2~20자" />' +
        "</label>" +
        '<p class="rk-err" id="rkNickErr"></p>' +
        '<label class="rk-field">비밀번호' +
          '<span class="rk-pw-wrap"><input id="rkPw" type="password" maxlength="72" autocomplete="current-password" placeholder="6자 이상" />' +
          '<button type="button" class="rk-eye" id="rkEye" aria-label="비밀번호 보기">보기</button></span>' +
        "</label>" +
        '<p class="rk-err" id="rkPwErr"></p>' +
        '<p class="rk-form-err" id="rkFormErr"></p>' +
        '<button type="button" class="rk-submit" id="rkSubmit">로그인</button>' +
        '<p class="rk-note">가입 시 이메일 인증이 필요 없어요. 닉네임은 댓글에 표시되는 이름이며, 비밀번호를 잊으면 찾을 수 없으니 기억해 주세요.</p>' +
      "</div>";
    document.body.appendChild(modal);

    nickIn = $("#rkNick", modal);
    pwIn = $("#rkPw", modal);
    nickErr = $("#rkNickErr", modal);
    pwErr = $("#rkPwErr", modal);
    formErr = $("#rkFormErr", modal);
    submitBtn = $("#rkSubmit", modal);
    tabs = modal.querySelectorAll(".rk-tabs button");

    modal.addEventListener("click", function (e) {
      if (e.target.closest("[data-close]")) closeModal();
    });
    tabs.forEach(function (b) {
      b.addEventListener("click", function () { setMode(b.getAttribute("data-mode")); });
    });
    $("#rkEye", modal).addEventListener("click", function () {
      var show = pwIn.type === "password";
      pwIn.type = show ? "text" : "password";
      this.textContent = show ? "숨기기" : "보기";
      this.setAttribute("aria-label", show ? "비밀번호 숨기기" : "비밀번호 보기");
    });
    submitBtn.addEventListener("click", submitAuth);
    pwIn.addEventListener("keydown", function (e) { if (e.key === "Enter") submitAuth(); });
    nickIn.addEventListener("keydown", function (e) { if (e.key === "Enter") pwIn.focus(); });
  }

  function setMode(mode) {
    authMode = mode;
    tabs.forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-mode") === mode); });
    $("#rkAuthMode").textContent = mode === "signup" ? "회원가입" : "로그인";
    submitBtn.textContent = mode === "signup" ? "간편 회원가입" : "로그인";
    pwIn.value = "";
    pwIn.type = "password";
    $("#rkEye").textContent = "보기";
    clearErrors();
    setTimeout(function () { nickIn.focus(); }, 30);
  }
  function clearErrors() {
    nickErr.textContent = ""; pwErr.textContent = ""; formErr.textContent = "";
  }
  function openModal(mode) {
    if (!modal) buildModal();
    modal.hidden = false;
    document.body.classList.add("no-scroll");
    setMode(mode || "login");
  }
  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    if (!document.querySelector(".sheet:not([hidden])")) document.body.classList.remove("no-scroll");
    clearErrors();
    pwIn.value = "";
  }

  function submitAuth() {
    if (busy) return;
    clearErrors();
    var nick = nickIn.value.trim();
    var pw = pwIn.value;
    var ok = true;
    if (authMode === "signup" && (nick.length < 2 || nick.length > 20)) {
      nickErr.textContent = "닉네임은 2~20자로 입력해 주세요."; ok = false;
    }
    if (authMode === "login" && !nick) {
      nickErr.textContent = "닉네임을 입력해 주세요."; ok = false;
    }
    if (pw.length < 6) {
      pwErr.textContent = "비밀번호는 6자 이상 입력해 주세요."; ok = false;
    }
    if (!ok) return;

    busy = true;
    submitBtn.disabled = true;
    submitBtn.textContent = authMode === "signup" ? "가입 중…" : "로그인 중…";
    var req = authMode === "signup"
      ? sb.auth.signUp({ email: emailFor(nick), password: pw, options: { data: { nickname: nick } } })
      : sb.auth.signInWithPassword({ email: emailFor(nick), password: pw });

    req.then(function (res) {
      if (res.error) throw res.error;
      if (authMode === "signup" && (!res.data || !res.data.session)) {
        // Confirm email이 켜져 있는 경우
        throw new Error("가입 확인 메일이 필요합니다. 잠시 후 다시 시도해 주세요.");
      }
      toast(authMode === "signup" ? "랭킹킹에 오신 것을 환영합니다!" : "로그인되었습니다.");
      closeModal();
    }).catch(function (err) {
      var msg = String((err && (err.message || err.error_description)) || err || "");
      if (/already registered|already been registered|User already/i.test(msg)) {
        nickErr.textContent = "이미 사용 중인 닉네임입니다.";
      } else if (/Invalid login credentials/i.test(msg)) {
        formErr.textContent = "닉네임 또는 비밀번호를 확인해 주세요.";
      } else if (/rate limit|too many/i.test(msg)) {
        formErr.textContent = "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
      } else if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
        formErr.textContent = "연결이 원활하지 않습니다. 잠시 후 다시 시도해 주세요.";
      } else {
        formErr.textContent = msg || "문제가 발생했습니다. 잠시 후 다시 시도해 주세요.";
      }
    }).then(function () {
      busy = false;
      submitBtn.disabled = false;
      submitBtn.textContent = authMode === "signup" ? "간편 회원가입" : "로그인";
    });
  }

  /* ── 헤더 로그인 버튼 ─────────────────── */
  function renderAuthSlot() {
    var bar = document.querySelector(".bar-meta");
    if (!bar) return;
    var slot = document.getElementById("rkAuthSlot");
    if (!slot) {
      slot = document.createElement("div");
      slot.id = "rkAuthSlot";
      slot.className = "rk-auth-slot";
      bar.appendChild(slot);
    }
    if (session) {
      slot.innerHTML = '<span class="rk-who" title="' + esc(nickname()) + '">' + esc(nickname()) + "</span>" +
        '<button type="button" class="rk-logout" id="rkLogout">로그아웃</button>';
      var lo = $("#rkLogout", slot);
      if (lo) lo.addEventListener("click", function () {
        sb.auth.signOut().then(function () { toast("로그아웃되었습니다."); });
      });
    } else {
      slot.innerHTML = '<button type="button" class="rk-auth-btn" id="rkAuthBtn">로그인 / 가입</button>';
      var ab = $("#rkAuthBtn", slot);
      if (ab) ab.addEventListener("click", function () { openModal("login"); });
    }
  }

  /* ── 공유 댓글 영역 ───────────────────── */
  function sectionHTML() {
    return '<section class="sec rk-comments" id="rkComments">' +
      '<div class="rk-c-head">' +
        '<h3><span class="ico">💬</span>랭킹킹 댓글</h3>' +
        '<div class="rk-c-sum" id="rkSummary"></div>' +
      "</div>" +
      '<p class="note rk-c-intro">랭킹킹 사용자들이 함께 보는 댓글이에요. 공식몰 후기와는 별개입니다.</p>' +
      '<div class="rk-c-tools"><div class="rk-c-sort" role="tablist" aria-label="댓글 정렬">' +
        '<button type="button" data-rksort="new" class="on">최신순</button>' +
        '<button type="button" data-rksort="top">추천순</button>' +
      "</div></div>" +
      '<div id="rkComposer" class="rk-composer"></div>' +
      '<div id="rkList" class="rk-list" aria-live="polite"><p class="rk-empty">댓글을 불러오는 중…</p></div>' +
    "</section>";
  }

  function mountSection() {
    var body = document.getElementById("sheetBody");
    if (!body || !current) return;
    if (document.getElementById("rkComments")) return;
    var mine = document.getElementById("mineSec");
    var wrap = document.createElement("div");
    wrap.innerHTML = sectionHTML();
    var sec = wrap.firstChild;
    if (mine && mine.parentNode === body) {
      mine.insertAdjacentElement("afterend", sec);
    } else {
      var info = body.querySelector(".sec:last-of-type");
      if (info) info.insertAdjacentElement("beforebegin", sec);
      else body.appendChild(sec);
    }
    // 기존 개인 메모와 구분되는 이름으로 바꿔 준다.
    if (mine) {
      var h = mine.querySelector("h3");
      if (h && /내 한줄 후기/.test(h.textContent)) h.innerHTML = '<span class="ico">📝</span>내 쇼핑 메모';
      var note = mine.querySelector(".note");
      if (note && /이 기기에만 저장/.test(note.textContent)) {
        note.textContent = "이 메모는 이 브라우저에만 저장되며 다른 사용자에게 공개되지 않습니다.";
      }
    }
    renderComposer();
    var composer = document.getElementById("rkComposer");
    if (composer) {
      composer.addEventListener("click", function (e) {
        if (e.target.closest("#rkLoginCta")) { openModal("login"); return; }
        var b = e.target.closest(".rk-rate-btn");
        if (!b) return;
        var v = Number(b.getAttribute("data-rate"));
        var wrapEl = b.parentNode;
        wrapEl.querySelectorAll(".rk-rate-btn").forEach(function (x) {
          x.classList.toggle("on", Number(x.getAttribute("data-rate")) <= v);
        });
        wrapEl.setAttribute("data-rate", String(v));
      });
      composer.addEventListener("submit", function (e) { e.preventDefault(); postComment(); });
      composer.addEventListener("input", function (e) {
        if (e.target.id === "rkText") {
          var c = document.getElementById("rkCount");
          if (c) c.textContent = e.target.value.length + "/300";
        }
      });
    }
    var sortBox = document.querySelector("#rkComments .rk-c-sort");
    if (sortBox) sortBox.addEventListener("click", function (e) {
      var b = e.target.closest("[data-rksort]");
      if (!b) return;
      var v = b.getAttribute("data-rksort");
      if (v === sortMode) return;
      sortMode = v;
      sortBox.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
      renderList(commentRows);
    });
    loadComments();
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(function () { if (document.getElementById("rkList")) loadComments(); }, 12000);
  }

  function renderComposer() {
    var box = document.getElementById("rkComposer");
    if (!box) return;
    if (!session) {
      box.innerHTML = '<div class="rk-login-cta">' +
        "<p>로그인하면 이 상품에 대한 생각을 나눌 수 있어요.</p>" +
        '<button type="button" class="btn primary sm" id="rkLoginCta">로그인하고 댓글 남기기</button>' +
        '<p class="note">이메일 없이 닉네임 + 비밀번호만으로 가입됩니다.</p></div>';
      return;
    }
    box.innerHTML = '<form class="rk-form" id="rkForm">' +
      '<div class="rk-form-top"><b>' + esc(nickname()) + "</b><span class=\"rk-form-hint\">으로 남기기</span></div>" +
      '<div class="rk-rate" data-rate="0" role="group" aria-label="별점 선택 (선택)">' +
        [1, 2, 3, 4, 5].map(function (n) {
          return '<button type="button" class="rk-rate-btn" data-rate="' + n + '" aria-label="' + n + '점">★</button>';
        }).join("") +
      "</div>" +
      '<textarea id="rkText" rows="3" maxlength="300" placeholder="상품에 대한 의견이나 사용 경험을 남겨주세요."></textarea>' +
      '<div class="rk-form-foot"><span class="rk-count" id="rkCount">0/300</span>' +
        '<button type="submit" class="rk-post" id="rkPost">댓글 등록</button></div>' +
      '<p class="note">다른 사용자에게 공개됩니다. 욕설·광고·부적절한 내용은 자동으로 비공개 처리될 수 있어요.</p>' +
    "</form>";
  }

  function emptyList(msg, sub) {
    return '<p class="rk-empty">' + esc(msg) + (sub ? '<span>' + esc(sub) + "</span>" : "") + "</p>";
  }

  function likeCount(id) {
    var n = 0;
    for (var i = 0; i < likeRows.length; i++) if (likeRows[i].comment_id === id) n++;
    return n;
  }
  function likedByMe(id) {
    if (!session) return false;
    return likeRows.some(function (r) { return r.comment_id === id && r.user_id === session.user.id; });
  }

  /* 등록 전 1차 거르기(서버의 자동 비공개 처리와 함께 동작). 띄어쓰기·특수문자를 끼워 넣은 변형도 잡는다. */
  var BAD_WORDS = ["시발", "씨발", "씨팔", "ㅅㅂ", "ㅆㅂ", "병신", "ㅂㅅ", "개새끼", "개새기", "좆", "존나", "지랄", "미친년", "미친놈", "니애미", "느금마", "엠창", "꺼져"];
  function blockedReason(text) {
    var flat = String(text).toLowerCase().replace(/[\s.\-_*~!@#$%^&()+=|\\/,'"`;:?<>\[\]{}0-9]/g, "");
    for (var i = 0; i < BAD_WORDS.length; i++) {
      if (flat.indexOf(BAD_WORDS[i]) !== -1) return "욕설·비하 표현이 있어 등록할 수 없어요. 표현을 바꿔 주세요.";
    }
    if (/(https?:\/\/|www\.|\.(com|net|kr|co|io|me|ly)\b|open\.kakao|카톡\s*아이디|텔레그램)/i.test(text)) {
      return "광고·외부 링크는 댓글에 남길 수 없어요.";
    }
    if (/01[016789][\s.-]?\d{3,4}[\s.-]?\d{4}/.test(text) || /[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) {
      return "전화번호·이메일 같은 개인정보는 댓글에 쓰지 말아 주세요.";
    }
    return "";
  }

  function commentHTML(c) {
    var me = session && c.user_id === session.user.id;
    var hidden = c.is_hidden;
    var stars = c.rating ? '<span class="rk-stars" aria-label="별점 ' + c.rating + '점">' + starStr(c.rating) + "</span>" : "";
    var cnt = likeCount(c.id);
    var liked = likedByMe(c.id);
    var likeBtn = '<button type="button" class="rk-like' + (liked ? " on" : "") + '" data-like="' + c.id + '"' +
      (me ? ' disabled title="본인 댓글은 추천할 수 없어요"' : '') + '>👍 도움돼요 <b>' + cnt + "</b></button>";
    var actions = "";
    if (me) {
      actions = '<button type="button" class="rk-act rk-del" data-id="' + c.id + '">삭제</button>';
    } else if (session) {
      actions = '<button type="button" class="rk-act rk-report" data-id="' + c.id + '">신고</button>';
    }
    var hiddenNote = "";
    if (hidden) {
      var why = c.hidden_reason === "reported" ? "신고 3회 누적" : "부적절한 표현 자동 감지";
      hiddenNote = '<div class="rk-hidden-note">비공개 처리된 댓글입니다 · 다른 사용자에게는 보이지 않아요.<br>' +
        '<span>사유: ' + esc(why) + "</span></div>";
    }
    return '<article class="rk-item' + (hidden ? " is-hidden" : "") + '" data-id="' + c.id + '">' +
      '<div class="rk-item-top"><b class="rk-name">' + esc(c.author_name) + "</b>" +
        (me ? '<span class="rk-me">나</span>' : "") +
        '<span class="rk-time">' + esc(relTime(c.created_at)) + "</span></div>" +
      stars +
      '<p class="rk-body">' + esc(c.content) + "</p>" +
      hiddenNote +
      '<div class="rk-item-foot">' + likeBtn + (actions ? '<span class="rk-foot-right">' + actions + "</span>" : "") + "</div>" +
    "</article>";
  }

  function loadComments() {
    if (!current) return;
    var box = document.getElementById("rkList");
    if (!box) return;
    var reqId = ++listReq;
    sb.from("product_comments")
      .select("id,mall,product_id,user_id,author_name,rating,content,is_hidden,hidden_reason,report_count,created_at")
      .eq("mall", current.mall)
      .eq("product_id", current.id)
      .order("created_at", { ascending: false })
      .then(function (res) {
        if (reqId !== listReq) return;
        if (res.error) {
          box.innerHTML = emptyList("댓글을 불러오지 못했어요.", "잠시 후 다시 시도해 주세요.");
          return;
        }
        var rows = res.data || [];
        commentRows = rows;
        loadLikes(rows).then(function () {
          if (reqId !== listReq) return;
          renderList(rows);
        });
      });
  }

  function loadLikes(rows) {
    likeRows = [];
    if (!rows.length) return Promise.resolve();
    var ids = rows.map(function (c) { return c.id; });
    return sb.from("comment_likes").select("comment_id,user_id").in("comment_id", ids)
      .then(function (res) {
        if (!res.error) likeRows = res.data || [];
      });
  }

  function renderList(rows) {
    var box = document.getElementById("rkList");
    if (!box) return;
    var visible = rows.filter(function (c) { return !c.is_hidden; });
    var rated = visible.filter(function (c) { return c.rating; });
    var sum = document.getElementById("rkSummary");
    if (sum) {
      if (rated.length) {
        var avg = rated.reduce(function (a, c) { return a + Number(c.rating); }, 0) / rated.length;
        sum.innerHTML = '<b>' + avg.toFixed(1) + "</b><span>" + starStr(avg) + " · " + rated.length + "명 평가</span>";
      } else {
        sum.innerHTML = '<span class="rk-none">아직 평가 없음</span>';
      }
    }
    var cnt = document.querySelector(".rk-c-head h3");
    if (cnt) cnt.innerHTML = '<span class="ico">💬</span>랭킹킹 댓글 <span class="rk-c-count">' + visible.length + "</span>";

    if (!rows.length) {
      box.innerHTML = emptyList("아직 댓글이 없어요.", "이 상품에 대한 첫 번째 이야기를 남겨보세요.");
      return;
    }
    var ordered = rows.slice();
    if (sortMode === "top") {
      ordered.sort(function (a, b) {
        var d = likeCount(b.id) - likeCount(a.id);
        return d !== 0 ? d : String(b.created_at).localeCompare(String(a.created_at));
      });
    }
    box.innerHTML = ordered.map(commentHTML).join("");
    connectRealtime();
  }

  function connectRealtime() {
    if (channel || !current) return;
    // 댓글 내용이 없는 공개 이벤트(비공개 전환·삭제)를 구독한다.
    // RLS 때문에 비공개로 바뀐 댓글 row는 다른 사용자에게 이벤트가 오지 않는다.
    channel = sb.channel("rk-events-" + current.mall + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "comment_events", filter: "mall=eq." + current.mall }, function (payload) {
        var row = payload.new || {};
        if (!current || row.product_id !== current.id) return;
        clearTimeout(reloadTimer);
        reloadTimer = setTimeout(loadComments, 80);
      })
      .subscribe();
  }
  function dropRealtime() {
    if (channel) { try { sb.removeChannel(channel); } catch (e) {} }
    channel = null;
    clearTimeout(reloadTimer);
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  }

  function postComment() {
    if (!session) { openModal("login"); return; }
    var box = document.getElementById("rkComposer");
    if (!box) return;
    var area = document.getElementById("rkText");
    var rateWrap = box.querySelector(".rk-rate");
    var rate = rateWrap ? Number(rateWrap.getAttribute("data-rate") || 0) : 0;
    var text = (area.value || "").trim();
    if (text.length < 2) { toast("댓글을 2자 이상 입력해 주세요."); area.focus(); return; }
    if (text.length > 300) { toast("댓글은 300자까지 쓸 수 있어요."); return; }
    var blocked = blockedReason(text);
    if (blocked) { toast(blocked); area.focus(); return; }
    var btn = document.getElementById("rkPost");
    if (btn) { btn.disabled = true; btn.textContent = "등록 중…"; }
    sb.from("product_comments").insert({
      mall: current.mall,
      product_id: current.id,
      user_id: session.user.id,
      author_name: nickname(),
      rating: rate || null,
      content: text
    }).select("id,is_hidden,hidden_reason").then(function (res) {
      if (res.error) {
        var m = String(res.error.message || "");
        if (/duplicate key/i.test(m)) toast("이 상품에는 이미 댓글을 남겼어요. 기존 댓글을 삭제한 뒤 다시 쓸 수 있어요.");
        else toast("댓글을 등록하지 못했어요. 잠시 후 다시 시도해 주세요.");
        return;
      }
      var row = (res.data && res.data[0]) || {};
      area.value = "";
      if (rateWrap) {
        rateWrap.setAttribute("data-rate", "0");
        rateWrap.querySelectorAll(".rk-rate-btn").forEach(function (x) { x.classList.remove("on"); });
      }
      var c = document.getElementById("rkCount");
      if (c) c.textContent = "0/300";
      if (row.is_hidden) toast("부적절한 표현이 감지되어 비공개 처리되었습니다. 이 댓글은 본인에게만 보여요.");
      else toast("댓글을 남겼습니다.");
      loadComments();
    }).then(function () {
      if (btn) { btn.disabled = false; btn.textContent = "댓글 등록"; }
    });
  }

  function reportComment(id) {
    if (!session) { openModal("login"); return; }
    if (!window.confirm("이 댓글을 신고할까요?\n같은 댓글은 한 번만 신고할 수 있으며, 신고 3회가 쌓이면 자동으로 비공개 처리됩니다.")) return;
    sb.from("comment_reports").insert({
      comment_id: id,
      reporter_id: session.user.id,
      reason: "부적절한 내용"
    }).then(function (res) {
      if (res.error) {
        if (res.error.code === "23505") toast("이미 신고한 댓글입니다.");
        else if (res.error.code === "42501") toast("본인 댓글은 신고할 수 없어요.");
        else toast("신고를 접수하지 못했어요. 잠시 후 다시 시도해 주세요.");
        return;
      }
      toast("신고가 접수되었습니다.");
      var row = document.querySelector('.rk-item[data-id="' + id + '"] .rk-report');
      if (row) { row.textContent = "신고 완료"; row.disabled = true; }
      loadComments();
    });
  }

  function deleteComment(id) {
    if (!session) return;
    if (!window.confirm("이 댓글을 삭제할까요? 삭제하면 되돌릴 수 없습니다.")) return;
    sb.from("product_comments").delete().eq("id", id).eq("user_id", session.user.id).then(function (res) {
      if (res.error) { toast("댓글을 삭제하지 못했어요."); return; }
      toast("댓글을 삭제했습니다.");
      loadComments();
    });
  }

  function bindList() {
    var box = document.getElementById("rkList");
    if (!box || box._rkBound) return;
    box._rkBound = true;
    box.addEventListener("click", function (e) {
      var rep = e.target.closest(".rk-report");
      if (rep) { reportComment(rep.getAttribute("data-id")); return; }
      var del = e.target.closest(".rk-del");
      if (del) { deleteComment(del.getAttribute("data-id")); return; }
      var like = e.target.closest(".rk-like");
      if (like) toggleLike(like.getAttribute("data-like"));
    });
  }

  function toggleLike(id) {
    if (!session) { openModal("login"); return; }
    var mine = likedByMe(id);
    var req = mine
      ? sb.from("comment_likes").delete().eq("comment_id", id).eq("user_id", session.user.id)
      : sb.from("comment_likes").insert({ comment_id: id, user_id: session.user.id });
    req.then(function (res) {
      if (res.error) {
        if (res.error.code === "23505") toast("이미 추천한 댓글입니다.");
        else if (res.error.code === "42501") toast("본인 댓글은 추천할 수 없어요.");
        else toast("추천을 반영하지 못했어요. 잠시 후 다시 시도해 주세요.");
        return;
      }
      if (mine) likeRows = likeRows.filter(function (r) { return !(r.comment_id === id && r.user_id === session.user.id); });
      else likeRows.push({ comment_id: id, user_id: session.user.id });
      renderList(commentRows);
    });
  }

  /* ── 시트 열림/닫힘 감지 ──────────────── */
  function onSheetChanged() {
    var sheet = document.getElementById("sheet");
    if (!sheet) return;
    if (sheet.hidden) {
      dropRealtime();
      current = null;
      return;
    }
    var h = parseHash();
    if (!h.p) { setTimeout(onSheetChanged, 80); return; }
    var mall = h.m || "daiso";
    if (current && current.mall === mall && current.id === h.p && document.getElementById("rkComments")) {
      bindList();
      return;
    }
    current = { mall: mall, id: h.p };
    dropRealtime();
    mountSection();
    bindList();
  }

  function watchSheet() {
    var sheet = document.getElementById("sheet");
    if (!sheet) return;
    new MutationObserver(function () { onSheetChanged(); }).observe(sheet, { attributes: true, attributeFilter: ["hidden"] });
    var body = document.getElementById("sheetBody");
    if (body) {
      new MutationObserver(function () {
        if (!sheet.hidden) onSheetChanged();
      }).observe(body, { childList: true });
    }
    window.addEventListener("hashchange", function () { if (!sheet.hidden) onSheetChanged(); });
  }

  /* ── 시작 ────────────────────────────── */
  function start() {
    renderAuthSlot();
    watchSheet();
    sb.auth.getSession().then(function (res) {
      session = (res.data && res.data.session) || null;
      renderAuthSlot();
      notifyAuth();
      if (current && document.getElementById("rkComments")) { renderComposer(); loadComments(); }
    });
    sb.auth.onAuthStateChange(function (_event, s) {
      session = s || null;
      renderAuthSlot();
      notifyAuth();
      if (current && document.getElementById("rkComments")) {
        renderComposer();
        bindList();
        loadComments();
      }
    });
  }

  function notifyAuth() {
    authSubs.forEach(function (cb) { try { cb(session); } catch (e) {} });
  }

  window.RKAuth = {
    sb: sb,
    session: function () { return session; },
    nickname: nickname,
    open: function (mode) { openModal(mode || "login"); },
    onChange: function (cb) { if (typeof cb === "function") authSubs.push(cb); }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
