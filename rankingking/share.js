/* 랭킹킹 공유 버튼.
 * 카카오 JavaScript 키가 없어 카카오 SDK 대신 기기 공유 시트(Web Share API)를 엽니다.
 * 휴대폰에서는 공유 목록에서 카카오톡을 고르면 되고, 공유 시트가 없는 브라우저(PC 등)는 링크를 복사합니다. */
(function () {
  // 카테고리 이름은 고정 목록만 사용. 상품명·검색어·결과 유형·외부 UTM을 캠페인으로 보내지 않음.
  var SHARE_SECTIONS = ["malls", "test", "drops", "top10", "weekly", "prices", "yearend",
    "report", "gift", "compare", "daily-top1", "history", "archive", "daiso-category",
    "daiso-beauty", "daiso-writing", "item", "season", "en", "ja", "guides", "coupon"];
  function sectionName(pathname) {
    var parts = pathname.replace(/^\/+/, "").toLowerCase().split("/");
    if (parts[0] !== "rankingking" && parts[0] !== "daiso") return "other";
    var section = parts[1] || "home";
    if (section === "index.html") return "home";
    return SHARE_SECTIONS.indexOf(section) !== -1 || section === "home" ? section : "other";
  }
  function pageUrl(method) {
    var c = document.querySelector('link[rel="canonical"]');
    var url;
    try { url = new URL(c && c.href || location.pathname, location.origin); }
    catch (e) { url = new URL(location.pathname, location.origin); }
    if (url.origin !== location.origin) url = new URL(location.pathname, location.origin);
    // 이전 유입의 UTM이나 해시(사용자 입력)를 재공유하지 않습니다.
    url.search = "";
    url.hash = "";
    url.searchParams.set("utm_source", "rankingking_share");
    url.searchParams.set("utm_medium", "referral");
    url.searchParams.set("utm_campaign", "organic_share_" + sectionName(url.pathname));
    url.searchParams.set("utm_content", method);
    return url.href;
  }
  function track(method) {
    try {
      // visit.js의 옵트아웃 및 first-party-only 정책을 우회하지 않음.
      if (typeof window.rkTrack === "function") {
        window.rkTrack("share", { method: method, content_type: "page" });
      }
    } catch (e) { /* 집계가 공유를 막지 않도록 */ }
  }
  function pageTitle() {
    return document.title.replace(/\s*\|\s*랭킹킹\s*$/, "");
  }
  function shareText() {
    var title = pageTitle();
    var d = document.querySelector('meta[name="description"]');
    var desc = (d && d.content ? d.content : "").replace(/\s+/g, " ").trim();
    if (desc.length > 110) desc = desc.slice(0, 109).trim() + "…";
    return desc ? title + " — " + desc : title + " — 랭킹킹";
  }
  function say(box, text) {
    var msg = box.querySelector(".rk-share-msg");
    if (msg) msg.textContent = text;
  }
  function copy(box) {
    var url = pageUrl("copy_link");
    function done() { track("copy_link"); say(box, "링크를 복사했어요. 원하는 곳에 붙여 넣으세요."); }
    function fallback() {
      var t = document.createElement("textarea");
      t.value = url; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(t);
      if (ok) done(); else say(box, "복사가 안 돼요. 주소창의 링크를 길게 눌러 복사해 주세요.");
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(done, fallback);
    } else {
      fallback();
    }
  }
  function share(box) {
    if (navigator.share) {
      navigator.share({ title: pageTitle(), text: shareText(), url: pageUrl("native_share") })
        .then(function () { track("native_share"); })
        .catch(function (e) { if (!e || e.name !== "AbortError") copy(box); });
    } else {
      copy(box);
    }
  }
  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("[data-share],[data-copy]");
    if (!btn) return;
    var box = btn.closest("[data-rk-share]");
    if (!box) return;
    if (btn.hasAttribute("data-share")) share(box); else copy(box);
  });
})();
