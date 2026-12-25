/* 랭킹킹 커피 존 — coffee.js (2026-12-21)
   커피 프랜차이즈 아메리카노 가격·용량·할인가, 가맹점 수, 소비자원 만족도를 한 화면에서 비교한다.
   같은 화면의 ‘디저트·MD·원두 존’은 data/coffee-goods.json(브랜드 공식몰·메뉴 기준 실제 판매 품목)을 읽어 보여 준다.
   값은 공개 자료를 손으로 옮긴 것이다. 고칠 때는 BRANDS 와 각 *_BASIS 문구, coffee-goods.json 의 meta 를 함께 바꾼다. */
(function () {
  'use strict';

  var PRICE_BASIS = '2026년 12월 10일 공개 가격 기준';
  var STORE_BASIS = '공정위 2026년 등록 정보공개서(2025년 말 가맹점) · 스타벅스는 직영 2026년 2분기';

  /* tier: low 저가 · mid 중가 · premium 프리미엄
     hot/ice: [정가(원), 용량(ml)] · deal: [적용가, 혜택 이름] · stores: [매장 수, 메모] */
  var BRANDS = [
    { id: 'starbucks', name: '스타벅스', emoji: '⭐', color: '#00704A', tier: 'premium', hot: [4700, 355], ice: [4700, 355], deal: [1880, '롯데 LIKIT Eat 카드'], stores: [2185, '직영'] },
    { id: 'twosome', name: '투썸플레이스', emoji: '🍰', color: '#D6001C', tier: 'premium', hot: [4700, 355], ice: [4700, 414], deal: [1880, '롯데 LIKIT Eat 카드'], stores: [1510, '가맹'] },
    { id: 'mega', name: '메가MGC커피', emoji: '💛', color: '#F5C400', tier: 'low', hot: [1700, 591], ice: [2000, 710], deal: [1000, '커피팩·커피패스(구독료 별도)'], stores: [3969, '가맹'] },
    { id: 'paik', name: '빽다방', emoji: '🟨', color: '#FFD200', tier: 'low', hot: [1700, 510], ice: [2000, 660], deal: [1000, '커피팩·커피패스(구독료 별도)'], stores: [1819, '가맹'] },
    { id: 'compose', name: '컴포즈커피', emoji: '🟡', color: '#F9B000', tier: 'low', hot: [1500, 591], ice: [1800, 591], deal: [800, '커피팩·커피패스(구독료 별도)'], stores: [2649, '가맹'] },
    { id: 'ediya', name: '이디야커피', emoji: '💙', color: '#1B3E8C', tier: 'mid', hot: [3200, 520], ice: [3200, 520], deal: [1600, '하나 이디야 카드'], stores: [2405, '가맹'] },
    { id: 'theventi', name: '더벤티', emoji: '🟣', color: '#5B2C83', tier: 'low', hot: [1500, 600], ice: [2000, 600], deal: [1800, 'T멤버십 VIP'], stores: [1287, '가맹'] },
    { id: 'mammoth', name: '매머드커피', emoji: '🦣', color: '#E2231A', tier: 'low', hot: [1600, 473], ice: [1800, 651], deal: [800, '커피팩·커피패스(구독료 별도)'], stores: [813, '가맹(익스프레스)'] },
    { id: 'hollys', name: '할리스', emoji: '❤️', color: '#C8102E', tier: 'premium', hot: [4700, 354], ice: [4700, 354], deal: [1880, '롯데 LIKIT Eat 카드'], stores: [372, '가맹'] },
    { id: 'paulbassett', name: '폴바셋', emoji: '☕', color: '#1F1F1F', tier: 'premium', hot: [4700, 360], ice: [4700, 360], deal: [1880, '롯데 LIKIT Eat 카드'], stores: null },
    { id: 'angelinus', name: '엔제리너스', emoji: '👼', color: '#7A4B2A', tier: 'premium', hot: [4700, 355], ice: [4700, 355], deal: [3290, '탭탭 커피'], stores: null },
    { id: 'pascucci', name: '파스쿠찌', emoji: '🇮🇹', color: '#00593F', tier: 'premium', hot: [4700, 473], ice: [4700, 473], deal: [3290, '탭탭 커피'], stores: null },
    { id: 'coffeebean', name: '커피빈', emoji: '🫘', color: '#5C2D91', tier: 'premium', hot: [5000, 355], ice: [5000, 355], deal: [2000, 'KB 커피빈 카드'], stores: null }
  ];

  /* 한국소비자원 저가 커피 4사 만족도 (2026년 1월 21일 발표, 1,600명, 5점 만점) */
  var SATISFACTION = [
    { id: 'compose', score: 3.97 },
    { id: 'mega', score: 3.93 },
    { id: 'theventi', score: 3.86 },
    { id: 'paik', score: 3.73 }
  ];

  var TIER_LABEL = { low: '저가', mid: '중가', premium: '프리미엄' };
  var TABS = [
    { id: 'value', label: '💧 가성비 (100ml당)' },
    { id: 'price', label: '💸 정가 싼 순' },
    { id: 'deal', label: '💳 할인 적용가' },
    { id: 'stores', label: '🏪 매장 많은 순' },
    { id: 'satisfaction', label: '😊 만족도' }
  ];

  var state = { tab: 'value', temp: 'ice', tier: 'all', cups: 20 };
  var byId = {};
  BRANDS.forEach(function (b) { byId[b.id] = b; });

  function $(id) { return document.getElementById(id); }
  function won(n) { return n.toLocaleString('ko-KR') + '원'; }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function per100(b) { var p = b[state.temp]; return p[0] / p[1] * 100; }
  function tempLabel() { return state.temp === 'ice' ? '아이스' : '따뜻한'; }

  function rows() {
    var list = BRANDS.filter(function (b) { return state.tier === 'all' || b.tier === state.tier; });
    var t = state.tab;
    if (t === 'satisfaction') {
      return SATISFACTION.map(function (s) { return { b: byId[s.id], v: s.score }; })
        .filter(function (r) { return state.tier === 'all' || r.b.tier === state.tier; });
    }
    if (t === 'stores') list = list.filter(function (b) { return b.stores; });
    var key = {
      value: function (b) { return per100(b); },
      price: function (b) { return b[state.temp][0]; },
      deal: function (b) { return b.deal[0]; },
      stores: function (b) { return -b.stores[0]; }
    }[t];
    return list.map(function (b) { return { b: b, v: key(b) }; })
      .sort(function (x, y) { return x.v - y.v || x.b.name.localeCompare(y.b.name, 'ko'); });
  }

  function main(r) {
    var b = r.b, p = b[state.temp];
    switch (state.tab) {
      case 'value': return { big: won(Math.round(r.v)), small: '100ml당 · ' + won(p[0]) + ' / ' + p[1] + 'ml' };
      case 'price': return { big: won(p[0]), small: tempLabel() + ' ' + p[1] + 'ml · 100ml당 ' + won(Math.round(per100(b))) };
      case 'deal': return { big: won(b.deal[0]), small: b.deal[1] + ' · 정가 ' + won(b.ice[0]) };
      case 'stores': return { big: b.stores[0].toLocaleString('ko-KR') + '곳', small: b.stores[1] };
      case 'satisfaction': return { big: r.v.toFixed(2) + '점', small: '5점 만점 · 한국소비자원' };
    }
  }

  function barPct(r, all) {
    if (state.tab === 'satisfaction') return Math.round(r.v / 5 * 100);
    var vals = all.map(function (x) { return Math.abs(x.v); });
    var max = Math.max.apply(null, vals);
    if (state.tab === 'stores') return Math.round(Math.abs(r.v) / max * 100);
    return Math.round(Math.abs(r.v) / max * 100); // 가격형 탭은 막대가 짧을수록 싸다
  }

  function renderTabs() {
    $('tabs').innerHTML = TABS.map(function (t) {
      return '<button class="tab" role="tab" type="button" data-tab="' + t.id + '" aria-selected="' + (t.id === state.tab) + '">' + t.label + '</button>';
    }).join('');
  }

  function renderList() {
    var rs = rows();
    var tab = state.tab;
    var heads = {
      value: [tempLabel() + ' 아메리카노 100ml당 가격', '용량까지 따진 진짜 가성비 · ' + PRICE_BASIS],
      price: [tempLabel() + ' 아메리카노 정가', '대표 사이즈 · ' + PRICE_BASIS],
      deal: ['아이스 아메리카노 할인 적용가', '카드·구독 혜택 1회 적용 · ' + PRICE_BASIS],
      stores: ['매장 수 순위', STORE_BASIS],
      satisfaction: ['저가 커피 4사 소비자 만족도', '한국소비자원 · 2026년 1월 발표 · 1,600명 조사']
    }[tab];
    $('listTitle').textContent = heads[0];
    $('listSub').textContent = heads[1];
    $('tempWrap').hidden = !(tab === 'value' || tab === 'price');

    if (!rs.length) {
      $('list').innerHTML = '';
      $('empty').hidden = false;
      return;
    }
    $('empty').hidden = true;
    $('list').innerHTML = rs.map(function (r, i) {
      var m = main(r), b = r.b;
      var pct = barPct(r, rs);
      return '<li class="cz-row' + (i < 3 ? ' top' + (i + 1) : '') + '">' +
        '<span class="cz-rank">' + (i + 1) + '</span>' +
        '<span class="cz-logo" style="--c:' + b.color + '" aria-hidden="true">' + b.emoji + '</span>' +
        '<div class="cz-body">' +
          '<div class="cz-name"><b>' + esc(b.name) + '</b><span class="cz-tier ' + b.tier + '">' + TIER_LABEL[b.tier] + '</span></div>' +
          '<div class="cz-bar"><i style="width:' + pct + '%;background:' + b.color + '"></i></div>' +
          '<div class="cz-small">' + esc(m.small) + '</div>' +
        '</div>' +
        '<strong class="cz-big">' + esc(m.big) + '</strong>' +
      '</li>';
    }).join('');
  }

  /* 한 달 커피값 계산기 */
  function renderCalc() {
    var cups = state.cups;
    $('cupsOut').textContent = cups + '잔';
    var list = BRANDS.slice().sort(function (a, b) { return a.ice[0] - b.ice[0]; });
    var cheapest = list[0], priciest = list[list.length - 1];
    $('calcList').innerHTML = list.map(function (b) {
      return '<li><span>' + b.emoji + ' ' + esc(b.name) + '</span><b>' + won(b.ice[0] * cups) + '</b><em>할인 시 ' + won(b.deal[0] * cups) + '</em></li>';
    }).join('');
    var gap = (priciest.ice[0] - cheapest.ice[0]) * cups;
    $('calcGap').innerHTML = '아이스 아메리카노 한 달 ' + cups + '잔이면 <b>' + esc(priciest.name) + '</b>와 <b>' + esc(cheapest.name) + '</b> 차이가 <b>' + won(gap) + '</b>, 1년이면 <b>' + won(gap * 12) + '</b>예요.';
  }

  /* 오늘 뭐 마시지 — 예산 안에서 무작위 */
  function pick() {
    var budget = Number($('budget').value);
    var ok = BRANDS.filter(function (b) { return b.ice[0] <= budget; });
    var out = $('pickOut');
    if (!ok.length) { out.textContent = '그 예산이면 집에서 내려 마셔요 ☕'; return; }
    var b = ok[Math.floor(Math.random() * ok.length)];
    out.innerHTML = '오늘은 <b>' + b.emoji + ' ' + esc(b.name) + '</b> 아이스 아메리카노 ' + won(b.ice[0]) + ' (' + b.ice[1] + 'ml)';
  }

  /* ── 디저트·MD·원두 존 ─────────────────────────────────── */
  var goods = { loaded: false, loading: false, items: [], meta: null, cat: 'all', brand: 'all', q: '', sort: 'price_asc' };
  var goodsBrands = {};

  function loadGoods() {
    if (goods.loaded || goods.loading) return;
    goods.loading = true;
    $('gList').innerHTML = '<div class="skel"></div><div class="skel"></div><div class="skel"></div><div class="skel"></div>';
    $('gEmpty').hidden = true;
    fetch('./data/coffee-goods.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        goods.meta = data.meta || {};
        goods.items = data.items || [];
        goodsBrands = {};
        (goods.meta.brands || []).forEach(function (b) { goodsBrands[b.id] = b; });
        var sel = $('gBrand');
        var cur = sel.value;
        sel.innerHTML = '<option value="all">전체 브랜드</option>' + (goods.meta.brands || []).map(function (b) {
          return '<option value="' + esc(b.id) + '">' + b.emoji + ' ' + esc(b.name) + '</option>';
        }).join('');
        sel.value = goodsBrands[cur] ? cur : 'all';
        goods.loaded = true;
        goods.loading = false;
        renderGoods();
      })
      .catch(function (err) {
        goods.loading = false;
        $('gList').innerHTML = '';
        $('gEmpty').hidden = false;
        $('gEmpty').innerHTML = '<strong>상품 자료를 불러오지 못했어요</strong>잠시 뒤 새로고침해 주세요. (' + esc(err.message) + ')';
      });
  }

  function catLabel(id) {
    var cs = (goods.meta && goods.meta.categories) || [];
    for (var i = 0; i < cs.length; i++) if (cs[i].id === id) return cs[i].emoji + ' ' + cs[i].label;
    return id;
  }

  function goodsRows() {
    var q = goods.q.trim().toLowerCase();
    var list = goods.items.filter(function (it) {
      if (goods.cat !== 'all' && it.cat !== goods.cat) return false;
      if (goods.brand !== 'all' && it.brand !== goods.brand) return false;
      if (q) {
        var b = goodsBrands[it.brand] || {};
        var hay = [it.name, it.spec, it.note, it.src, b.name || '', catLabel(it.cat)].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    var order = {};
    ((goods.meta && goods.meta.brands) || []).forEach(function (b, i) { order[b.id] = i; });
    if (goods.sort === 'price_asc') {
      list.sort(function (a, b) { return a.price - b.price || a.name.localeCompare(b.name, 'ko'); });
    } else if (goods.sort === 'price_desc') {
      list.sort(function (a, b) { return b.price - a.price || a.name.localeCompare(b.name, 'ko'); });
    } else if (goods.sort === 'brand') {
      list.sort(function (a, b) { return (order[a.brand] - order[b.brand]) || (a.cat.localeCompare(b.cat)) || (a.price - b.price); });
    } else {
      list.sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });
    }
    return list;
  }

  function renderGoods() {
    if (!goods.loaded) return;
    var rs = goodsRows();
    var total = goods.items.length;
    $('gCount').textContent = rs.length === total ? '전체 ' + total + '개 상품' : '전체 ' + total + '개 중 ' + rs.length + '개 상품';
    $('gReset').hidden = !(goods.cat !== 'all' || goods.brand !== 'all' || goods.q);
    if (!rs.length) {
      $('gList').innerHTML = '';
      $('gEmpty').hidden = false;
      $('gEmpty').innerHTML = '<strong>조건에 맞는 상품이 없어요</strong>카테고리·브랜드·검색어를 바꿔 보세요.';
      return;
    }
    $('gEmpty').hidden = true;
    $('gList').innerHTML = rs.map(function (it) {
      var b = goodsBrands[it.brand] || { name: it.brand, emoji: '☕', color: '#71717A' };
      return '<article class="cz-gcard">' +
        '<div class="cz-gbadges">' +
          '<span class="cz-gbadge cat">' + esc(catLabel(it.cat)) + '</span>' +
          '<span class="cz-gbadge br" style="--c:' + b.color + '">' + b.emoji + ' ' + esc(b.name) + '</span>' +
        '</div>' +
        '<h3 class="cz-gname">' + esc(it.name) + '</h3>' +
        (it.spec ? '<p class="cz-gspec">' + esc(it.spec) + '</p>' : '') +
        '<p class="cz-gnote">' + esc(it.note) + '</p>' +
        '<div class="cz-gfoot">' +
          '<strong class="cz-gprice">' + won(it.price) + '</strong>' +
          '<a class="cz-glink" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">공식몰·메뉴 보기 ↗</a>' +
        '</div>' +
        '<p class="cz-gsrc">' + esc(it.src) + '</p>' +
      '</article>';
    }).join('');
  }

  function bindGoods() {
    $('gCatChips').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cat]');
      if (!btn) return;
      goods.cat = btn.getAttribute('data-cat');
      [].forEach.call(this.querySelectorAll('[data-cat]'), function (x) {
        x.setAttribute('aria-pressed', String(x === btn));
      });
      renderGoods();
    });
    $('gBrand').addEventListener('change', function () { goods.brand = this.value; renderGoods(); });
    $('gSort').addEventListener('change', function () { goods.sort = this.value; renderGoods(); });
    $('gSearch').addEventListener('input', function () { goods.q = this.value; renderGoods(); });
    $('gReset').addEventListener('click', function () {
      goods.cat = 'all'; goods.brand = 'all'; goods.q = ''; goods.sort = 'price_asc';
      [].forEach.call($('gCatChips').querySelectorAll('[data-cat]'), function (x) {
        x.setAttribute('aria-pressed', String(x.getAttribute('data-cat') === 'all'));
      });
      $('gBrand').value = 'all'; $('gSort').value = 'price_asc'; $('gSearch').value = '';
      renderGoods();
    });
  }

  function setMode(mode) {
    var isGoods = mode === 'goods';
    $('americanoPanel').hidden = isGoods;
    $('goodsPanel').hidden = !isGoods;
    $('modeAmericano').setAttribute('aria-pressed', String(!isGoods));
    $('modeGoods').setAttribute('aria-pressed', String(isGoods));
    if (isGoods) {
      loadGoods();
      $('goodsPanel').scrollIntoView({ block: 'start', behavior: 'auto' });
    } else {
      $('americanoPanel').scrollIntoView({ block: 'start', behavior: 'auto' });
    }
  }

  function bind() {
    $('tabs').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-tab]');
      if (!btn) return;
      state.tab = btn.getAttribute('data-tab');
      renderTabs(); renderList();
    });
    $('tierChips').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-tier]');
      if (!btn) return;
      state.tier = btn.getAttribute('data-tier');
      [].forEach.call(this.querySelectorAll('[data-tier]'), function (x) {
        x.setAttribute('aria-pressed', String(x === btn));
      });
      renderList();
    });
    $('tempWrap').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-temp]');
      if (!btn) return;
      state.temp = btn.getAttribute('data-temp');
      [].forEach.call(this.querySelectorAll('[data-temp]'), function (x) {
        x.setAttribute('aria-pressed', String(x === btn));
      });
      renderList();
    });
    $('cups').addEventListener('input', function () { state.cups = Number(this.value); renderCalc(); });
    $('pickBtn').addEventListener('click', pick);
    $('modeAmericano').addEventListener('click', function () { setMode('americano'); });
    $('modeGoods').addEventListener('click', function () { setMode('goods'); });
    bindGoods();
  }

  $('basisPill').textContent = PRICE_BASIS;
  renderTabs(); renderList(); renderCalc(); bind();
  if (/[?&]mode=goods\b/.test(location.search) || location.hash === '#goods') setMode('goods');
})();
