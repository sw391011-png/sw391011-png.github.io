/* Shareable ranking card. The card uses only verified mall rank-one records
 * supplied by RKGrowthData and a local Canvas, never DOM scraping or a CDN. */
(function (root) {
  "use strict";
  var SITE = "https://sw391011-png.github.io/rankingking/";
  var W = 1080, H = 1350, MAX_ROWS = 3;
  var FONT = '"Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif';

  function dateKST(value) {
    if (typeof value !== "string" || !value.trim()) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      var d = new Date(value + "T00:00:00+09:00");
      if (Number.isFinite(d.getTime()) && d.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }) === value) return value;
      return "";
    }
    if (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return "";
    var ts = Date.parse(value);
    if (!Number.isFinite(ts)) return "";
    var parts = new Intl.DateTimeFormat("en", {
      timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date(ts));
    var values = {};
    parts.forEach(function (p) { values[p.type] = p.value; });
    return values.year + "-" + values.month + "-" + values.day;
  }
  function cleanText(value, n) {
    return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n) : "";
  }
  function formatPrice(row) {
    if (typeof row.price !== "number" || !Number.isFinite(row.price) || row.price <= 0) return "판매가 미확인";
    return (row.originalPrice ? "약 " : "") + Math.round(row.price).toLocaleString("ko-KR") + "원";
  }
  function cardRows(payload) {
    var seen = new Set(), rows = [];
    if (!payload || !Array.isArray(payload.rows)) return rows;
    payload.rows.forEach(function (r) {
      if (rows.length >= MAX_ROWS || !r || r.rank !== 1) return;
      var mall = cleanText(r.mall, 40), name = cleanText(r.name, 200), label = cleanText(r.label, 60);
      var tabLabel = cleanText(r.tabLabel, 80), date = dateKST(r.updatedAt);
      if (!mall || seen.has(mall) || !name || !label || !tabLabel || !date) return;
      seen.add(mall);
      rows.push({
        name: name, label: label, tabLabel: tabLabel, date: date,
        priceText: formatPrice(r),
        originalPrice: cleanText(r.originalPrice, 70)
      });
    });
    return rows;
  }
  function shareURL(method) {
    var url = new URL(SITE);
    url.searchParams.set("utm_source", "rankingking_share");
    url.searchParams.set("utm_medium", "referral");
    url.searchParams.set("utm_campaign", "ranking_card");
    url.searchParams.set("utm_content", method === "copy_link" ? "copy_link" : "card_share");
    return url.href;
  }
  function track(method) {
    try {
      if (typeof root.rkTrack === "function") root.rkTrack("share", {
        method: method,
        content_type: "ranking_card"
      });
    } catch (e) { /* Analytics must not prevent sharing. */ }
  }
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(label, primary) {
    var b = el("button", "rkgc-button" + (primary ? " rkgc-primary" : ""), label);
    b.type = "button";
    return b;
  }
  function rounded(ctx, x, y, w, h, r, fill) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function setFont(ctx, weight, size) { ctx.font = weight + " " + size + "px " + FONT; }
  function fitText(ctx, value, width) {
    if (ctx.measureText(value).width <= width) return value;
    var chars = Array.from(value);
    while (chars.length && ctx.measureText(chars.join("") + "…").width > width) chars.pop();
    return chars.join("") + "…";
  }
  function twoLines(ctx, value, width) {
    if (ctx.measureText(value).width <= width) return [value];
    var chars = Array.from(value), part = "";
    while (chars.length && ctx.measureText(part + chars[0]).width <= width) part += chars.shift();
    // Korean does not require a whitespace boundary; prefer a nearby word boundary if possible.
    var boundary = part.lastIndexOf(" ");
    if (boundary > part.length * 0.75) {
      chars = Array.from(part.slice(boundary + 1)).concat(chars);
      part = part.slice(0, boundary);
    }
    return [part.trim(), fitText(ctx, chars.join("").trim(), width)];
  }
  function draw(canvas, rows, updatedAt) {
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.textBaseline = "top";
    ctx.fillStyle = "#f3f6fd"; ctx.fillRect(0, 0, W, H);
    var gradient = ctx.createLinearGradient(0, 0, W, 320);
    gradient.addColorStop(0, "#101b46"); gradient.addColorStop(1, "#3157e8");
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, W, 324);
    rounded(ctx, 72, 56, 240, 54, 27, "#ffffff");
    setFont(ctx, 700, 27); ctx.fillStyle = "#1f4097";
    ctx.textAlign = "center"; ctx.fillText("랭킹킹 · RANKING", 192, 68);
    ctx.textAlign = "left";
    setFont(ctx, 800, 76); ctx.fillStyle = "#ffffff";
    ctx.fillText("몰별 1위 모아보기", 72, 146);
    setFont(ctx, 500, 30); ctx.fillStyle = "#e1e7ff";
    ctx.fillText("공식몰 공개 순위 · 몰마다 순위 기준이 달라요", 72, 248);

    rows.forEach(function (r, i) {
      var y = 350 + i * 235, left = 108, max = 864;
      rounded(ctx, 72, y, 936, 218, 27, "#ffffff");
      rounded(ctx, left, y + 20, 100, 43, 14, "#e9eeff");
      setFont(ctx, 800, 29); ctx.fillStyle = "#264bc7"; ctx.fillText("1위", left + 21, y + 24);
      setFont(ctx, 700, 29); ctx.fillStyle = "#34405c";
      ctx.fillText(fitText(ctx, r.label + " · " + r.tabLabel, max - 122), left + 120, y + 26);
      setFont(ctx, 700, 40); ctx.fillStyle = "#111827";
      var lines = twoLines(ctx, r.name, max);
      lines.forEach(function (line, j) { ctx.fillText(line, left, y + 76 + j * 49); });
      setFont(ctx, 800, 36); ctx.fillStyle = "#2449cb";
      ctx.fillText(fitText(ctx, r.priceText, 420), left, y + 165);
      setFont(ctx, 500, 25); ctx.fillStyle = "#46546c";
      ctx.textAlign = "right";
      ctx.fillText(r.date + " KST", W - left, y + 173);
      ctx.textAlign = "left";
    });

    if (rows.length < MAX_ROWS) {
      setFont(ctx, 500, 33); ctx.fillStyle = "#46546c";
      ctx.fillText("확인된 1위 상품만 표시했어요.", 108, 350 + rows.length * 235 + 44);
    }
    setFont(ctx, 700, 27); ctx.fillStyle = "#40506b";
    ctx.fillText("순위·가격은 표기된 자료 기준이며 변동될 수 있어요.", 72, 1083);
    var day = dateKST(updatedAt);
    if (day) {
      setFont(ctx, 500, 24);
      ctx.fillText("랭킹킹 전체 데이터 갱신일: " + day + " (한국시간)", 72, 1132);
    }
    ctx.fillStyle = "#111b3b"; ctx.fillRect(0, 1208, W, 142);
    setFont(ctx, 800, 30); ctx.fillStyle = "#ffffff"; ctx.fillText("오늘 자료 확인하기", 72, 1230);
    setFont(ctx, 500, 26); ctx.fillStyle = "#e1e7ff"; ctx.fillText(SITE, 72, 1276);
  }
  function encode(canvas) {
    return new Promise(function (resolve, reject) {
      try {
        canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error("PNG encoder unavailable")); }, "image/png");
      } catch (e) { reject(e); }
    });
  }
  function download(blob, filename) {
    if (!blob) return false;
    var url = URL.createObjectURL(blob);
    var a = el("a");
    a.href = url; a.download = filename;
    try {
      document.body.appendChild(a);
      a.click();
      return true;
    } catch (e) { return false; }
    finally {
      a.remove();
      // Browser may start the actual save asynchronously.
      setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
    }
  }
  async function copy(url) {
    if (root.navigator.clipboard && root.isSecureContext) {
      try { await root.navigator.clipboard.writeText(url); return true; } catch (e) {}
    }
    var prior = document.activeElement, t = el("textarea", "rkgc-copyfield");
    t.value = url; t.setAttribute("readonly", "");
    document.body.appendChild(t); t.select();
    var ok = false;
    try { ok = !!document.execCommand("copy"); } catch (e) {}
    t.remove();
    if (prior && prior.focus) prior.focus();
    return ok;
  }
  function mount(container) {
    if (!container || container.dataset.rkgcMounted === "1") return;
    container.dataset.rkgcMounted = "1";
    container.classList.add("rkgc-panel");
    var title = el("h3", "rkgc-title", "오늘의 1위 공유 카드");
    var desc = el("p", "rkgc-description", "공식몰에서 확인된 1위 상품과 자료 날짜를 이미지로 저장해 보세요.");
    var controls = el("div", "rkgc-controls"), make = button("카드 만들기", true);
    var save = button("PNG 저장"), share = button("카드 공유"), link = button("링크 복사");
    save.disabled = share.disabled = true;
    controls.append(make, save, share, link);
    var status = el("p", "rkgc-status", "상품 자료를 확인한 뒤 카드가 만들어져요.");
    status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    var figure = el("figure", "rkgc-preview");
    figure.hidden = true;
    var canvas = el("canvas", "rkgc-canvas");
    canvas.setAttribute("role", "img");
    var caption = el("figcaption", "rkgc-caption", "순위와 가격은 이미지에 적힌 자료 수집일 기준입니다.");
    figure.append(canvas, caption);
    container.append(title, desc, controls, status, figure);
    var blob = null, fileName = "랭킹킹-몰별-1위.png";
    function say(s) { status.textContent = s; }
    function visibleLink(url) {
      var old = container.querySelector(".rkgc-manual-link");
      if (old) old.remove();
      var field = el("input", "rkgc-manual-link");
      field.value = url; field.readOnly = true; field.type = "url";
      field.setAttribute("aria-label", "공유 링크 직접 복사");
      field.addEventListener("click", function () { field.select(); });
      controls.after(field);
      field.focus(); field.select();
    }
    function clearManualLink() {
      var old = container.querySelector(".rkgc-manual-link");
      if (old) old.remove();
    }
    make.addEventListener("click", async function () {
      make.disabled = save.disabled = share.disabled = true;
      figure.hidden = true; blob = null; clearManualLink();
      say("실제 1위 자료를 확인하고 있어요…");
      try {
        var source = root.RKGrowthData;
        if (!source || typeof source.getCardRows !== "function") throw new Error("Ranking data unavailable");
        var result = await source.getCardRows();
        var rows = cardRows(result);
        if (!rows.length) { say("확인 가능한 1위 상품 자료가 없어요. 다시 시도해 주세요."); return; }
        draw(canvas, rows, result.updatedAt);
        blob = await encode(canvas);
        var day = dateKST(result.updatedAt) || rows[0].date;
        fileName = "랭킹킹-몰별-1위-" + day + ".png";
        canvas.setAttribute("aria-label", rows.map(function (r) {
          return r.label + " " + r.tabLabel + " 1위, " + r.name + ", " + r.priceText + ", " + r.date;
        }).join("; "));
        figure.hidden = false;
        save.disabled = share.disabled = false;
        say("확인된 " + rows.length + "개 몰의 1위 카드가 준비됐어요.");
      } catch (e) { say("카드를 만들지 못했어요. 잠시 후 다시 시도해 주세요."); }
      finally { make.disabled = false; }
    });
    save.addEventListener("click", function () {
      if (blob && download(blob, fileName)) { say("PNG 저장을 요청했어요."); track("card_download"); }
      else say("PNG 저장에 실패했어요. 다시 시도해 주세요.");
    });
    share.addEventListener("click", async function () {
      if (!blob) return;
      clearManualLink();
      var url = shareURL("card_share"), nav = root.navigator;
      var payload;
      if (typeof root.File === "function") {
        payload = { files: [new File([blob], fileName, { type: "image/png" })],
          title: "랭킹킹 몰별 1위", text: "공식몰 공개 순위 보기", url: url };
      }
      var supported = false;
      try {
        supported = !!(payload && typeof nav.share === "function" && typeof nav.canShare === "function" && nav.canShare(payload));
      } catch (e) {}
      if (supported) {
        try {
          await nav.share(payload);
          say("기기에서 카드 공유를 완료했습니다."); track("card_share"); return;
        } catch (e) {
          if (e && e.name === "AbortError") { say("공유를 취소했어요."); return; }
        }
      }
      // No file sharing: download PNG and copy the clean URL, instead of silently sharing text only.
      var saved = download(blob, fileName), copied = await copy(url);
      if (saved) track("card_download");
      if (copied) track("copy_link");
      if (!copied) visibleLink(url);
      say((saved ? "PNG 저장을 요청했어요. " : "PNG 저장에 실패했어요. ") +
        (copied ? "공유 링크를 복사했어요." : "아래 링크를 직접 복사해서 함께 공유해 주세요."));
    });
    link.addEventListener("click", async function () {
      var url = shareURL("copy_link");
      clearManualLink();
      if (await copy(url)) { say("공유 링크를 복사했어요."); track("copy_link"); }
      else { say("자동 복사가 되지 않아요. 아래 링크를 직접 복사해 주세요."); visibleLink(url); }
    });
  }
  root.RKGrowthCard = { mount: mount, cardRows: cardRows, shareURL: shareURL, dateKST: dateKST };
})(window);
