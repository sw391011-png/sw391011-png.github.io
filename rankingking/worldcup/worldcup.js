(function () {
  'use strict';
  const ID = /^[a-z0-9-]{1,30}:[a-zA-Z0-9._-]{1,96}$/;
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  const ROUNDS = {16:'16강', 8:'8강', 4:'4강', 2:'결승'};
  function advance(state, side) {
    if (state.winner || ![0, 1].includes(side)) return state;
    const pick = state.round[state.pair * 2 + side];
    const winners = [...state.winners, pick];
    const next = {...state, winners, picks: state.picks + 1};
    if (winners.length < state.round.length / 2) return {...next, pair: state.pair + 1};
    if (winners.length === 1) return {...next, winner: pick};
    return {...next, pair: 0, round: winners, winners: [], semi: winners.length === 4 ? winners : state.semi};
  }
  function statLabel(rows, id, isToday) {
    if (!Array.isArray(rows)) return '';
    let total = 0, picked = 0;
    for (const row of rows) {
      if (!row || !ID.test(row.item_id) || !Number.isSafeInteger(row.wins) || row.wins < 0) return '';
      total += row.wins;
      if (row.item_id === id) picked += row.wins;
    }
    if (!Number.isSafeInteger(total)) return '';
    if (total < 30) return '아직 집계 중';
    return (isToday ? '오늘' : '이날') + ' 우승 투표 중 이 상품은 ' + Math.round(picked / total * 100) + '%예요.';
  }
  function makeState(items) {
    return {round: items, pair: 0, winners: [], semi: [], picks: 0, winner: null};
  }
  function kstDay() {
    return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = {advance, statLabel, makeState};
    return;
  }
  const $ = id => document.getElementById(id);
  const money = new Intl.NumberFormat('ko-KR');
  const base = new URL('../data/worldcup/', location.href);
  const canonical = document.querySelector('link[rel="canonical"]');
  const rootUrl = canonical.href;
  const config = document.querySelector('script[data-worldcup-rpc]');
  let current, state, nonce = 0;
  function add(tag, parent, cls, label) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (label !== undefined) el.textContent = label;
    parent.append(el);
    return el;
  }
  function photo(parent, item) {
    const box = add('span', parent, 'media');
    const img = add('img', box);
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => { box.replaceChildren(); box.textContent = '사진 준비 중'; }, {once:true});
    img.src = item.image;
  }
  function card(parent, item, callback) {
    const el = add(callback ? 'button' : 'div', parent, 'card');
    if (callback) {
      el.type = 'button';
      el.addEventListener('click', callback);
    }
    photo(el, item);
    const info = add('span', el, 'card-body');
    add('span', info, 'meta', item.mall + (item.basis ? ' · ' + item.basis : '') + ' ' + item.rank + '위');
    add('span', info, 'name', item.name);
    add('span', info, 'price', money.format(item.price) + '원');
    return info;
  }
  async function load(file) {
    const res = await fetch(new URL(file + '.json', base), {cache:'no-cache'});
    if (!res.ok) throw new Error('snapshot unavailable');
    const snapshot = await res.json();
    if (!DATE.test(snapshot.date) || (file !== 'latest' && snapshot.date !== file) ||
        !Array.isArray(snapshot.items) || snapshot.items.length !== 16 ||
        new Set(snapshot.items.map(x => x.id)).size !== 16 ||
        snapshot.items.some(x => !ID.test(x.id) || !x.name || !x.mall ||
          !Number.isSafeInteger(x.price) || x.price <= 0 || ![1,2].includes(x.rank) ||
          !/^https:\/\//.test(x.image))) throw new Error('invalid snapshot');
    return snapshot;
  }
  async function rpc(name, payload) {
    const url = config.dataset.worldcupRpc + name;
    const response = await fetch(url, {method:'POST', credentials:'omit',
      headers:{'Content-Type':'application/json', apikey:config.dataset.worldcupKey},
      body:JSON.stringify(payload), signal:AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined});
    if (!response.ok) throw new Error('RPC not ready');
    return name === 'vote_worldcup' ? null : response.json();
  }
  async function vote(day, id) {
    if (day !== kstDay()) return;
    const key = 'rk-worldcup-vote:' + day;
    try {
      if (localStorage.getItem(key)) return;
      // Reserve before the network call. A retry after an ambiguous timeout could count twice.
      localStorage.setItem(key, 'sent');
      await rpc('vote_worldcup', {p_date:day,p_item_id:id});
    } catch (_) { /* stats are optional */ }
  }
  function resultUrl(day, id) {
    const url = new URL(rootUrl);
    url.searchParams.set('w', id);
    url.searchParams.set('d', day);
    return url.href;
  }
  function result(item, snapshot, preview, semi) {
    const ticket = ++nonce;
    $('game').hidden = true;
    $('status').hidden = true;
    $('source').hidden = true;
    $('stats').hidden = true;
    $('stats').textContent = '';
    $('result').hidden = false;
    $('result-title').textContent = preview ? '친구가 고른 우승 상품' : '내 장바구니의 1등!';
    $('restart').textContent = preview ? '나도 하기' : '다시 하기';
    $('winner').replaceChildren();
    const info = card($('winner'), item);
    const a = add('a', info, '', '상품 보러 가기 →');
    if (/^\.\.\/(?:item|malls)\/[\w%.-]+\.html$/.test(item.url) || /^https:\/\//.test(item.url)) {
      a.href = item.url;
      if (a.origin !== location.origin) a.rel = 'noopener noreferrer';
    }
    $('semifinal-list').replaceChildren();
    $('semi').hidden = preview || !semi.length;
    for (const x of semi) add('li', $('semifinal-list'), '', x.mall + ' · ' + x.name);
    canonical.href = resultUrl(snapshot.date, item.id);
    if (!preview) history.replaceState(null, '', '?' + new URL(canonical.href).searchParams);
    $('result-title').focus();
    (async () => {
      if (!preview) await vote(snapshot.date, item.id);
      try {
        const label = statLabel(await rpc('get_worldcup_stats', {p_date:snapshot.date}), item.id, snapshot.date === kstDay());
        if (ticket === nonce && label) {
          $('stats').textContent = label;
          $('stats').hidden = false;
        }
      } catch (_) { /* leave result and sharing available */ }
    })();
  }
  function draw() {
    $('match').textContent = ROUNDS[state.round.length] + ' ' + (state.pair + 1) + '/' + state.round.length / 2;
    $('progress').value = state.picks;
    $('duel').replaceChildren();
    const selected = state;
    function choose(side) {
      if (state !== selected) return;
      state = advance(state, side);
      if (state.winner) result(state.winner, current, false, state.semi);
      else draw();
    }
    for (let side = 0; side < 2; side++) {
      const info = card($('duel'), state.round[state.pair * 2 + side], () => choose(side));
      add('span', info, 'pick', '이 상품 선택 →');
    }
    $('match').focus();
  }
  function start(note = '') {
    ++nonce;
    history.replaceState(null, '', location.pathname);
    canonical.href = rootUrl;
    $('source').textContent = current.date === kstDay() ? current.date + ' 오늘 수집한 랭킹'
      : current.date + ' 최신 수집 랭킹 · 새 랭킹은 수집 후 반영돼요.';
    $('source').hidden = false;
    $('status').textContent = note;
    $('status').hidden = !note;
    $('result').hidden = true;
    $('game').hidden = false;
    state = makeState(current.items);
    draw();
  }
  $('restart').addEventListener('click', () => {
    if (current) start();
    else init(true);
  });
  async function init(forceNew = false) {
    const params = new URLSearchParams(location.search);
    const day = params.get('d') || '', winner = params.get('w') || '';
    try { current = await load('latest'); } catch (_) { /* old share can still load */ }
    if (!forceNew && DATE.test(day) && ID.test(winner)) {
      try {
        const shared = current && current.date === day ? current : await load(day);
        const item = shared.items.find(x => x.id === winner);
        if (item) { result(item, shared, true, []); return; }
      } catch (_) { /* fall back to today's game */ }
    }
    if (current) start(!forceNew && (day || winner) ? '공유된 결과를 찾지 못해 최신 월드컵을 열었어요.' : '');
    else {
      $('result').hidden = true;
      $('status').hidden = false;
      $('status').textContent = '출전 상품을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.';
    }
  }
  init();
})();
