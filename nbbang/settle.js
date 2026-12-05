/*!
 * 딱정산 — 모임 N빵 정산 엔진
 * UI와 분리된 순수 계산 모듈. 브라우저에서는 window.NBB 로 노출됩니다.
 *
 * 설계 요점
 *  - 차수별 음식값·술값을 따로 나눈다. 음식값은 사람별 가중치(면제 0 / 0.5 / 1 / 1.5 / 2),
 *    술값은 '술 제외'하지 않은 참석자끼리 똑같이 나눈다.
 *  - 절사는 차수마다 하지 않고 개인 총액에서 한 번만 한다(오차 누적 방지).
 *  - 선결제액과 최종 부담금을 상계해 순잔액을 만들고, 이체 횟수를 최소화한다.
 */
(function (global) {
  'use strict';

  var UNITS = [1, 10, 100, 1000];
  var EPS = 1e-7;

  function toInt(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;
    var s = String(v == null ? '' : v).replace(/[^0-9]/g, '');
    if (!s) return 0;
    var n = parseInt(s, 10);
    return Number.isFinite(n) ? n : 0;
  }

  function weightOf(round, id) {
    var raw = round && round.weights ? round.weights[id] : undefined;
    if (raw === undefined || raw === null || raw === '') return 1;
    var n = Number(raw);
    if (!Number.isFinite(n)) return 1;
    return n < 0 ? 0 : n;
  }

  function won(n) {
    return Math.round(Number(n) || 0);
  }

  function fmt(n) {
    return won(n).toLocaleString('ko-KR');
  }

  /* ── 이체 최소화 ───────────────────────────────────────────── */

  // 정확한 최소 이체를 찾는다. 인원이 많거나 탐색 한도를 넘으면 null.
  function exactTransfers(entries) {
    var arr = entries.map(function (e) { return { id: e.id, name: e.name, amt: e.amt }; });
    var n = arr.length;
    var best = null;
    var out = [];
    var nodes = 0;
    var LIMIT = 400000;

    function lowerBound(start) {
      var cnt = 0;
      for (var i = start; i < n; i++) if (arr[i].amt !== 0) cnt++;
      return Math.ceil(cnt / 2);
    }

    function dfs(start) {
      if (++nodes > LIMIT) throw new Error('node-limit');
      while (start < n && arr[start].amt === 0) start++;
      if (start === n) {
        if (!best || out.length < best.length) best = out.slice();
        return;
      }
      if (best && out.length + lowerBound(start) >= best.length) return;

      var a = arr[start];
      var origA = a.amt;
      for (var j = start + 1; j < n; j++) {
        var b = arr[j];
        if (origA * b.amt >= 0) continue;
        var origB = b.amt;
        var t = Math.min(Math.abs(origA), Math.abs(origB));
        a.amt = origA > 0 ? origA - t : origA + t;
        b.amt = origB > 0 ? origB - t : origB + t;
        if (origA > 0) {
          out.push({ from: b.id, fromName: b.name, to: a.id, toName: a.name, amount: t });
        } else {
          out.push({ from: a.id, fromName: a.name, to: b.id, toName: b.name, amount: t });
        }
        dfs(start);
        out.pop();
        a.amt = origA;
        b.amt = origB;
        // 두 잔액이 정확히 상쇄되면 한 번의 이체로 끝내는 것이 항상 최적이다.
        if (origA + origB === 0) break;
      }
    }

    try {
      dfs(0);
    } catch (err) {
      return null;
    }
    return best;
  }

  // 큰 인원에서 빠르게: 채무·채권을 큰 금액부터 짝지어 상계한다.
  function greedyTransfers(entries) {
    var debtors = entries.filter(function (e) { return e.amt < 0; })
      .map(function (e) { return { id: e.id, name: e.name, amt: -e.amt }; })
      .sort(function (a, b) { return b.amt - a.amt; });
    var creditors = entries.filter(function (e) { return e.amt > 0; })
      .map(function (e) { return { id: e.id, name: e.name, amt: e.amt }; })
      .sort(function (a, b) { return b.amt - a.amt; });
    var out = [];
    var i = 0;
    var j = 0;
    var guard = 0;
    while (i < debtors.length && j < creditors.length && guard++ < 10000) {
      var t = Math.min(debtors[i].amt, creditors[j].amt);
      if (t > 0) {
        out.push({
          from: debtors[i].id, fromName: debtors[i].name,
          to: creditors[j].id, toName: creditors[j].name, amount: t
        });
      }
      debtors[i].amt -= t;
      creditors[j].amt -= t;
      if (debtors[i].amt <= 0) i++;
      if (creditors[j].amt <= 0) j++;
    }
    return out;
  }

  function computeTransfers(people) {
    var entries = people
      .filter(function (p) { return p.net !== 0; })
      .map(function (p) { return { id: p.id, name: p.name, amt: p.net }; });
    if (!entries.length) return { transfers: [], exact: true };
    var exact = null;
    if (entries.length <= 12) exact = exactTransfers(entries);
    if (exact) return { transfers: exact, exact: true };
    return { transfers: greedyTransfers(entries), exact: false };
  }

  /* ── 본 계산 ──────────────────────────────────────────────── */

  function settle(meeting) {
    var m = meeting || {};
    var peopleIn = Array.isArray(m.people) ? m.people : [];
    var settings = m.settings || {};
    var people = peopleIn.map(function (p) {
      return { id: p.id, name: p.name || '이름 없음' };
    });
    var ids = {};
    people.forEach(function (p) { ids[p.id] = p; });

    var prepaid = {};
    var exact = {};
    people.forEach(function (p) { prepaid[p.id] = 0; exact[p.id] = 0; });

    var issues = [];
    var rounds = [];
    var totalPaid = 0;
    var roundsIn = Array.isArray(m.rounds) ? m.rounds : [];

    if (!roundsIn.length) {
      issues.push({ code: 'no-round', message: '차수를 하나 이상 추가해 주세요.' });
    }

    roundsIn.forEach(function (r, idx) {
      var label = (r.title && String(r.title).trim()) || (idx + 1) + '차';
      var amount = toInt(r.amount);
      var alcoholInput = toInt(r.alcohol);
      var alcohol = Math.min(alcoholInput, amount);
      var food = amount - alcohol;
      totalPaid += amount;

      if (alcoholInput > amount) {
        issues.push({
          code: 'alcohol-over', roundId: r.id,
          message: label + ' 술값(' + fmt(alcoholInput) + '원)이 결제 금액보다 큽니다.'
        });
      }

      var paidSum = 0;
      var payerList = (Array.isArray(r.payers) ? r.payers : []).filter(function (pay) {
        return pay && ids[pay.personId];
      });
      // 결제자가 한 명이면 금액을 따로 받지 않아도 전액을 낸 것으로 본다.
      if (payerList.length === 1 && toInt(payerList[0].amount) === 0 && amount > 0) {
        payerList = [{ personId: payerList[0].personId, amount: amount }];
      }
      payerList.forEach(function (pay) {
        var a = toInt(pay.amount);
        paidSum += a;
        prepaid[pay.personId] += a;
      });

      var attendees = (Array.isArray(r.attendees) ? r.attendees : []).filter(function (id) { return !!ids[id]; });
      var noAlc = (Array.isArray(r.noAlc) ? r.noAlc : []).filter(function (id) { return attendees.indexOf(id) >= 0; });
      var drinkers = attendees.filter(function (id) { return noAlc.indexOf(id) < 0; });

      if (amount > 0 && !attendees.length) {
        issues.push({
          code: 'no-attendee', roundId: r.id,
          message: label + '에 참석한 사람이 없는데 결제 금액이 있습니다.'
        });
      }
      if (!(r.payers || []).some(function (p) { return p && ids[p.personId]; })) {
        issues.push({ code: 'no-payer', roundId: r.id, message: label + ' 결제한 사람을 골라 주세요.' });
      }
      if (amount > 0 && paidSum !== amount) {
        issues.push({
          code: 'payer-mismatch', roundId: r.id,
          message: label + ' 결제자 합계(' + fmt(paidSum) + '원)가 결제 금액(' + fmt(amount) + '원)과 다릅니다.'
        });
      }

      var wsum = 0;
      attendees.forEach(function (id) { wsum += weightOf(r, id); });
      if (amount > 0 && attendees.length && wsum <= 0) {
        issues.push({
          code: 'weight-zero', roundId: r.id,
          message: label + ' 참석자의 가중치 합이 0입니다. 한 명은 0.5배 이상으로 두세요.'
        });
      }
      if (alcohol > 0 && attendees.length && !drinkers.length) {
        issues.push({
          code: 'alcohol-no-drinker', roundId: r.id,
          message: label + ' 술값이 있는데 마시는 사람이 없습니다. 술 제외를 풀거나 술값을 0원으로 바꿔 주세요.'
        });
      }

      var shares = {};
      if (amount > 0 && attendees.length && wsum > 0) {
        attendees.forEach(function (id) {
          var s = food * weightOf(r, id) / wsum;
          shares[id] = (shares[id] || 0) + s;
          exact[id] += s;
        });
        if (alcohol > 0 && drinkers.length) {
          drinkers.forEach(function (id) {
            var s = alcohol / drinkers.length;
            shares[id] = (shares[id] || 0) + s;
            exact[id] += s;
          });
        }
      }

      rounds.push({
        id: r.id,
        title: label,
        place: r.place || '',
        amount: amount,
        alcohol: alcohol,
        food: food,
        paidSum: paidSum,
        attendees: attendees,
        drinkers: drinkers,
        noAlc: noAlc,
        shares: shares
      });
    });

    // 절사 (개인 총액에서 한 번만)
    var unit = UNITS.indexOf(Number(settings.unit)) >= 0 ? Number(settings.unit) : 1;
    var finalShare = {};
    var flooredSum = 0;
    people.forEach(function (p) {
      var v = Math.floor(exact[p.id] / unit + EPS) * unit;
      finalShare[p.id] = v;
      flooredSum += v;
    });

    var bearer = null;
    if (settings.bearer === 'treasurer') {
      bearer = settings.treasurerId && ids[settings.treasurerId] ? settings.treasurerId : (people[0] && people[0].id);
    } else if (settings.bearer && ids[settings.bearer]) {
      bearer = settings.bearer;
    } else {
      bearer = people[0] && people[0].id;
    }

    var distributed = 0;
    people.forEach(function (p) { distributed += exact[p.id]; });
    var leftover = Math.max(0, Math.round(distributed - flooredSum));
    if (bearer) finalShare[bearer] = (finalShare[bearer] || 0) + leftover;

    var result = people.map(function (p) {
      var fs = finalShare[p.id] || 0;
      return {
        id: p.id,
        name: p.name,
        prepaid: prepaid[p.id],
        exact: Math.round(exact[p.id] * 100) / 100,
        share: fs,
        net: prepaid[p.id] - fs
      };
    });

    var netSum = result.reduce(function (s, p) { return s + p.net; }, 0);
    var blocking = issues.filter(function (i) {
      return ['no-round', 'no-attendee', 'no-payer', 'payer-mismatch', 'weight-zero', 'alcohol-over', 'alcohol-no-drinker', 'zero-total'].indexOf(i.code) >= 0;
    });

    if (!people.length) {
      blocking.push({ code: 'no-people', message: '참석자를 먼저 추가해 주세요.' });
    } else if (totalPaid === 0) {
      blocking.push({ code: 'zero-total', message: '차수별 결제 금액을 입력해 주세요.' });
    }
    if (netSum !== 0 && !blocking.length) {
      blocking.push({ code: 'unbalanced', message: '정산 합계가 맞지 않습니다. 결제 금액을 확인해 주세요.' });
    }

    var transfers = [];
    var exactOpt = true;
    if (blocking.length === 0) {
      var t = computeTransfers(result);
      transfers = t.transfers;
      exactOpt = t.exact;
    }

    // 개인별 차수 상세
    result.forEach(function (p) {
      p.details = rounds.map(function (r) {
        return { roundId: r.id, title: r.title, share: Math.round((r.shares[p.id] || 0) * 100) / 100 };
      });
    });

    return {
      valid: blocking.length === 0 && totalPaid > 0,
      issues: issues,
      blocking: blocking,
      people: result,
      rounds: rounds,
      totalPaid: totalPaid,
      unit: unit,
      leftover: leftover,
      bearerId: bearer,
      transfers: transfers,
      exactTransfers: exactOpt,
      netSum: netSum
    };
  }

  var api = {
    settle: settle,
    toInt: toInt,
    fmt: fmt,
    won: won,
    UNITS: UNITS,
    _exactTransfers: exactTransfers,
    _greedyTransfers: greedyTransfers
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  global.NBB = api;
})(typeof window !== 'undefined' ? window : globalThis);
