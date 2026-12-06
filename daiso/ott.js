/* 랭킹킹 OTT 순위 — ott.js (2026-12-06)
   data/ott.json (fetch_ott.py 산출) 을 읽어 플랫폼 탭·검색·카드 목록을 그린다. */
(function () {
  'use strict';

  var DATA_URL = './data/ott.json';
  var state = { tab: 'all', q: '', data: null };

  var el = {
    tabs: document.getElementById('tabs'),
    list: document.getElementById('list'),
    empty: document.getElementById('empty'),
    errorBox: document.getElementById('errorBox'),
    q: document.getElementById('q'),
    clearQ: document.getElementById('clearQ'),
    listTitle: document.getElementById('listTitle'),
    listSub: document.getElementById('listSub'),
    tabNote: document.getElementById('tabNote'),
    staleChip: document.getElementById('staleChip'),
    topUpdated: document.getElementById('topUpdated'),
    footUpdated: document.getElementById('footUpdated'),
    basisPill: document.getElementById('basisPill')
  };

  var TYPE_LABEL = {
    TVSeries: '드라마', TVSeason: '드라마', TVEpisode: '드라마', Movie: '영화',
    CreativeWorkSeries: '시리즈', VideoGame: '게임', TVSeriesSeason: '드라마'
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtDate(iso, label) {
    if (label) return label;
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return d.getMonth() + 1 + '월 ' + d.getDate() + '일 ' +
      String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function scoreText(v) {
    if (typeof v !== 'number' || !isFinite(v)) return '';
    return (Math.round(v * 10) / 10).toFixed(1);
  }

  function currentPlatform() {
    var ps = (state.data && state.data.platforms) || [];
    for (var i = 0; i < ps.length; i++) if (ps[i].id === state.tab) return ps[i];
    return ps[0] || null;
  }

  function changeBadge(p, it) {
    var platformTab = p && p.id !== 'all';
    if (platformTab && typeof it.change === 'number') {
      var c = it.change;
      if (c > 0) return '<span class="chg up" title="전일 플랫폼 순위 대비 ' + c + '계단 상승">▲' + c + '</span>';
      if (c < 0) return '<span class="chg down" title="전일 플랫폼 순위 대비 ' + Math.abs(c) + '계단 하락">▼' + Math.abs(c) + '</span>';
      return '<span class="chg flat" title="전일과 같은 순위">–</span>';
    }
    if (platformTab && it.isNewInList) return '<span class="chg new" title="전일 플랫폼 순위에 없던 작품">NEW</span>';
    if (!platformTab) {
      if (it.isNew) return '<span class="chg new" title="전일 통합 순위에 없던 작품">NEW</span>';
      if (typeof it.delta === 'number') {
        if (it.delta > 0) return '<span class="chg up" title="키노라이츠 통합 순위 전일 대비 ' + it.delta + '계단 상승">▲' + it.delta + '</span>';
        if (it.delta < 0) return '<span class="chg down" title="키노라이츠 통합 순위 전일 대비 ' + Math.abs(it.delta) + '계단 하락">▼' + Math.abs(it.delta) + '</span>';
        return '<span class="chg flat" title="전일과 같은 순위">–</span>';
      }
    }
    return '';
  }

  function metaLine(it) {
    var bits = [];
    if (it.genre && it.genre.length) bits.push(it.genre.slice(0, 2).join(' · '));
    var type = TYPE_LABEL[it.type] || '';
    if (type) bits.push(type);
    if (it.year) bits.push(it.year + '년');
    if (it.episodes) bits.push(it.episodes + '부작');
    if (!bits.length) return '';
    return bits.map(esc).join('<span class="sep">·</span>');
  }

  function cardHtml(it, idx) {
    var top = idx === 0 ? ' top1' : idx === 1 ? ' top2' : idx === 2 ? ' top3' : '';
    var poster = it.poster
      ? '<img src="' + esc(it.poster) + '" alt="' + esc(it.title) + ' 포스터" loading="lazy" decoding="async" referrerpolicy="no-referrer"' +
        (it.posterFallback && it.posterFallback !== it.poster
          ? ' data-fallback="' + esc(it.posterFallback) + '" onerror="this.onerror=null;this.src=this.dataset.fallback"'
          : '') + '>'
      : '<span class="noimg">포스터 없음</span>';
    var detail = it.detail || '';
    var score = scoreText(it.score);
    var rate = score || it.ratingType
      ? '<p class="rate"><i class="light ' + esc(it.ratingType || 'NONE') + '" aria-hidden="true"></i>' +
        (score ? '<span>키노라이츠 ' + esc(score) + '</span>' : '<span>평가 없음</span>') +
        (it.votes ? '<span class="votes">' + Number(it.votes).toLocaleString('ko-KR') + '명 평가</span>' : '') +
        '</p>'
      : '';
    var meta = metaLine(it);
    return '<li class="card' + top + '">' +
      '<a class="poster" href="' + esc(detail) + '" target="_blank" rel="noopener noreferrer">' +
        '<span class="rank" aria-label="' + (it.rank || idx + 1) + '위">' + (it.rank || idx + 1) + '</span>' + poster +
      '</a>' +
      '<div class="body">' +
        '<div class="title-row"><a class="title" href="' + esc(detail) + '" target="_blank" rel="noopener noreferrer">' + esc(it.title) + '</a>' + changeBadge(currentPlatform(), it) + '</div>' +
        (meta ? '<p class="meta">' + meta + '</p>' : '') +
        rate +
        '<div class="acts">' +
          '<a class="yt" href="' + esc(it.trailer || ('https://www.youtube.com/results?search_query=' + encodeURIComponent(it.title + ' 예고편'))) + '" target="_blank" rel="noopener noreferrer">▶ 예고편</a>' +
          '<a class="yt" href="' + esc(it.review || ('https://www.youtube.com/results?search_query=' + encodeURIComponent(it.title + ' 리뷰'))) + '" target="_blank" rel="noopener noreferrer">리뷰</a>' +
          '<a class="kino" href="' + esc(detail) + '" target="_blank" rel="noopener noreferrer">키노라이츠 상세 ↗</a>' +
        '</div>' +
      '</div>' +
    '</li>';
  }

  function filtered(p) {
    if (!p) return [];
    var q = state.q.trim().toLowerCase();
    if (!q) return p.items || [];
    return (p.items || []).filter(function (it) {
      var hay = (it.title || '') + ' ' + ((it.genre || []).join(' ')) + ' ' + (it.year || '') + ' ' + (TYPE_LABEL[it.type] || '');
      return hay.toLowerCase().indexOf(q) >= 0;
    });
  }

  function renderTabs() {
    var ps = (state.data && state.data.platforms) || [];
    el.tabs.innerHTML = ps.map(function (p) {
      var on = p.id === state.tab;
      return '<button class="tab" type="button" role="tab" id="tab-' + esc(p.id) + '" aria-selected="' + on + '" aria-controls="list" data-tab="' + esc(p.id) + '">' +
        '<span class="dot" style="background:' + esc(p.color || '#111') + '"></span>' + esc(p.name) +
        (p.ranked ? ' <span style="opacity:.55;font-weight:600">' + p.ranked + '</span>' : '') +
      '</button>';
    }).join('');
  }

  function renderList() {
    var p = currentPlatform();
    if (!p) return;
    var items = filtered(p);
    el.list.innerHTML = items.map(function (it, i) { return cardHtml(it, i); }).join('');
    el.list.hidden = items.length === 0;
    el.empty.hidden = items.length !== 0;

    el.listTitle.textContent = (state.tab === 'all' ? '전체 통합 순위' : p.name + ' 순위');
    var n = (p.items || []).length;
    el.listSub.textContent = state.tab === 'all'
      ? ((state.data.platforms || []).length - 1) + '개 OTT · ' + n + '편'
      : n + '편';
    el.tabNote.textContent = state.q.trim() ? items.length + '편 찾음' : '';
    el.staleChip.hidden = !p.stale;
    if (p.stale) el.staleChip.textContent = '직전 데이터 · ' + fmtDate(p.fetchedAt);
  }

  function selectTab(id, push) {
    var ps = (state.data && state.data.platforms) || [];
    var exists = ps.some(function (p) { return p.id === id; });
    state.tab = exists ? id : (ps[0] && ps[0].id) || 'all';
    renderTabs();
    renderList();
    if (push !== false && history.replaceState) {
      try { history.replaceState(null, '', '#' + state.tab); } catch (e) { /* noop */ }
    }
    var on = document.getElementById('tab-' + state.tab);
    if (on && on.scrollIntoView) {
      try { on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* noop */ }
    }
  }

  function renderHeader() {
    var d = state.data;
    var when = fmtDate(d.updatedAt, d.updatedLabel);
    el.topUpdated.textContent = when + ' 갱신';
    el.footUpdated.textContent = when;
    el.basisPill.textContent = (d.dateLabel || '') + ' 기준 · OTT 6곳';
  }

  function fail(msg) {
    el.errorBox.hidden = false;
    el.list.hidden = true;
    el.empty.hidden = true;
    el.topUpdated.textContent = '불러오기 실패';
    if (window.console && console.warn) console.warn('[OTT] ' + msg);
  }

  function bind() {
    el.tabs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tab]');
      if (b) selectTab(b.getAttribute('data-tab'));
    });
    el.tabs.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var ps = state.data.platforms;
      var i = ps.findIndex(function (p) { return p.id === state.tab; });
      var n = e.key === 'ArrowRight' ? i + 1 : i - 1;
      if (n < 0) n = ps.length - 1;
      if (n >= ps.length) n = 0;
      e.preventDefault();
      selectTab(ps[n].id);
      var b = document.getElementById('tab-' + ps[n].id);
      if (b) b.focus();
    });
    el.q.addEventListener('input', function () {
      state.q = el.q.value;
      el.clearQ.hidden = !state.q;
      renderList();
    });
    el.clearQ.addEventListener('click', function () {
      el.q.value = ''; state.q = ''; el.clearQ.hidden = true; el.q.focus(); renderList();
    });
  }

  function init() {
    bind();
    el.list.innerHTML = '<li class="skel" aria-hidden="true"></li><li class="skel" aria-hidden="true"></li>';
    fetch(DATA_URL + '?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        if (!d || !Array.isArray(d.platforms) || !d.platforms.length) throw new Error('빈 데이터');
        state.data = d;
        renderHeader();
        var hash = (location.hash || '').replace('#', '');
        selectTab(hash || 'all', false);
      })
      .catch(function (e) { fail(e.message || String(e)); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
