/*!
 * 랭킹킹 무료 위젯 — 오늘의 다이소 TOP 5
 * rankingking/data/daiso.json 을 읽어 그리는 위젯(widget/daiso-top5.html)을 페이지에 붙여 준다.
 *
 * 붙이는 방법(이 한 줄이면 끝):
 *   <script src="https://sw391011-png.github.io/rankingking/widget/embed.js" async></script>
 *
 * 손잡이(모두 생략 가능):
 *   data-mall="daiso"          지금은 다이소만 지원
 *   data-tab="daily"           daily(오늘 판매량) · rising(급상승) · weekly(주간)
 *   data-n="5"                 보여 줄 상품 수(1~10)
 *   data-max-width="480px"     위젯 최대 너비
 *   data-utm-source="blog"     위젯 안 'by 랭킹킹' 링크에 붙는 유입 표시
 *   data-utm-medium="embed"
 *   data-title="오늘의 다이소 TOP 5"
 *   data-auto-init="false"     자동으로 붙이지 않고 RankingKingWidget.mount() 로 직접 붙일 때
 *
 * 직접 붙이기:
 *   <div id="rk-widget"></div>
 *   <script>RankingKingWidget.mount('#rk-widget', { tab: 'rising', n: 3 });</script>
 */
(function () {
  'use strict';

  var FALLBACK_BASE = 'https://sw391011-png.github.io/rankingking/';
  var DEFAULT_HEIGHT = 372;
  var MIN_HEIGHT = 180;
  var MAX_HEIGHT = 1000;
  var MALLS = { daiso: 'daiso-top5.html' };
  var frames = [];

  function currentScript() {
    if (document.currentScript) { return document.currentScript; }
    var all = document.getElementsByTagName('script');
    for (var i = all.length - 1; i >= 0; i--) {
      if (String(all[i].src || '').indexOf('/widget/embed.js') > -1) { return all[i]; }
    }
    return null;
  }

  function siteBase(script) {
    var src = String((script && script.src) || '');
    var m = /^(https?:\/\/[^/?#]+\/rankingking\/)/.exec(src);
    return m ? m[1] : FALLBACK_BASE;
  }

  function optionsFrom(node) {
    var data = (node && node.dataset) || {};
    var n = parseInt(data.n, 10);
    return {
      mall: String(data.mall || 'daiso').toLowerCase(),
      tab: String(data.tab || 'daily').toLowerCase(),
      n: isNaN(n) ? 5 : Math.min(10, Math.max(1, n)),
      maxWidth: data.maxWidth || '480px',
      title: data.title || '',
      source: data.utmSource || 'widget',
      medium: data.utmMedium || 'embed'
    };
  }

  function widgetSrc(base, opts) {
    var file = MALLS[opts.mall] || MALLS.daiso;
    var query = [];
    query.push('tab=' + encodeURIComponent(opts.tab));
    query.push('n=' + encodeURIComponent(opts.n));
    query.push('utm_source=' + encodeURIComponent(opts.source));
    query.push('utm_medium=' + encodeURIComponent(opts.medium));
    if (opts.title) { query.push('title=' + encodeURIComponent(opts.title)); }
    return base + 'widget/' + file + '?' + query.join('&');
  }

  function findTarget(target) {
    if (!target) { return null; }
    if (typeof target === 'string') { return document.querySelector(target); }
    return target.nodeType === 1 ? target : null;
  }

  function mount(target, extra) {
    var holder = findTarget(target);
    if (!holder) { return null; }
    var script = currentScript();
    var opts = optionsFrom(script);
    for (var key in extra || {}) {
      if (Object.prototype.hasOwnProperty.call(extra, key)) { opts[key] = extra[key]; }
    }
    var base = siteBase(script);

    var wrap = document.createElement('div');
    wrap.className = 'rankingking-widget';
    wrap.style.maxWidth = opts.maxWidth;
    wrap.style.margin = '0 auto';

    var frame = document.createElement('iframe');
    frame.src = widgetSrc(base, opts);
    frame.title = opts.title || '오늘의 다이소 인기순위 TOP ' + opts.n + ' · 랭킹킹';
    frame.loading = 'lazy';
    frame.setAttribute('scrolling', 'no');
    frame.setAttribute('frameborder', '0');
    frame.style.display = 'block';
    frame.style.width = '100%';
    frame.style.height = DEFAULT_HEIGHT + 'px';
    frame.style.border = '0';
    frame.style.overflow = 'hidden';
    wrap.appendChild(frame);
    holder.appendChild(wrap);
    frames.push(frame);
    return frame;
  }

  // 위젯이 스스로 잰 높이를 알려 오면 그만큼 iframe 을 늘린다(스크롤바 없는 카드).
  window.addEventListener('message', function (event) {
    var data = event.data;
    if (!data || data.type !== 'rankingking-widget:height') { return; }
    var height = Math.ceil(Number(data.height) || 0);
    if (!height) { return; }
    height = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, height));
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow === event.source) {
        frames[i].style.height = height + 'px';
        return;
      }
    }
  });

  function autoInit(script) {
    if (!script || script.dataset.autoInit === 'false') { return; }
    // 사이트가 엉뚱한 곳(스크립트 두 번 삽입 등)에 또 붙이지 않게 표시해 둔다.
    if (script.dataset.rkWidgetMounted === '1') { return; }
    script.dataset.rkWidgetMounted = '1';
    var holder = document.createElement('div');
    holder.className = 'rankingking-widget-holder';
    var where = script.parentNode;
    if (where) {
      where.insertBefore(holder, script.nextSibling);
    } else {
      document.body.appendChild(holder);
    }
    mount(holder, null);
  }

  window.RankingKingWidget = { mount: mount, version: '1.0.0' };

  var script = currentScript();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { autoInit(script); });
  } else {
    autoInit(script);
  }
})();
