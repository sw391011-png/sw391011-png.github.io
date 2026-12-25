/* Shared read-only normalized history for the additive lottery modules. */
(function (root) {
  'use strict';
  var rawPromise, normalizedPromise;
  function normalize(data) {
    if (!data || (!Array.isArray(data.rounds) && !Array.isArray(data.draws))) throw new Error('회차 데이터 형식 오류');
    var rows = data.draws || data.rounds, seen = new Set();
    return rows.map(function (r) {
      var d = Array.isArray(r) ? {round:r[0],date:r[1],numbers:r.slice(2,8),bonus:r[8]} : {round:r.round,date:r.date,numbers:r.numbers,bonus:r.bonus};
      if (!Number.isInteger(d.round) || d.round < 1 || seen.has(d.round) || !/^\d{4}-\d{2}-\d{2}$/.test(d.date || '') ||
          !Array.isArray(d.numbers) || d.numbers.length !== 6 || new Set(d.numbers).size !== 6 ||
          d.numbers.some(function(n){return !Number.isInteger(n)|| n<1 || n>45}) ||
          !Number.isInteger(d.bonus) || d.bonus<1 || d.bonus>45 || d.numbers.includes(d.bonus)) throw new Error('잘못된 회차 데이터');
      seen.add(d.round); d.numbers = d.numbers.slice().sort(function(a,b){return a-b}); return d;
    }).sort(function(a,b){return a.round-b.round});
  }
  function loadRaw() {
    if (!rawPromise) rawPromise = fetch('data/history.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()});
    return rawPromise;
  }
  function load() {
    if (!normalizedPromise) normalizedPromise = Promise.resolve().then(loadRaw).then(function(raw){
      var draws=normalize(raw); if(!draws.length)throw new Error('빈 데이터'); return {draws:draws,fallback:false};
    }).catch(function(){
      var draws=normalize(root.LOTTO_HISTORY_FALLBACK);
      if(draws.length!==100)throw new Error('폴백 데이터 오류');
      return {draws:draws,fallback:true};
    });
    return normalizedPromise;
  }
  root.LottoHistory={load:load,loadRaw:loadRaw,normalize:normalize};
})(window);
