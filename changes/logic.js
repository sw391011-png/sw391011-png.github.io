(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.WhatChanged = api;
})(globalThis, function () {
  "use strict";
  const unknown = reason => ({ status: "unknown", reason });
  const amount = x => Number.isSafeInteger(x) && x >= 0 && x <= Number.MAX_SAFE_INTEGER / 24;
  const dim = (y, m) => [31, (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28, 31,30,31,30,31,31,30,31,30,31][m-1];
  function parseDate(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const [y,m,d] = s.split("-").map(Number);
    return y >= 1 && m >= 1 && m <= 12 && d >= 1 && d <= dim(y,m) ? {y,m,d} : null;
  }
  function kstToday(now = new Date()) {
    const p = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
    const get = k => p.find(v => v.type === k).value;
    return get("year").padStart(4,"0")+"-"+get("month")+"-"+get("day");
  }
  function datePlusMonths(date, months) {
    const x = parseDate(date);
    if (!x || !Number.isInteger(months) || months < 0) return null;
    const offset = x.m-1+months, y = x.y+Math.floor(offset/12), m = offset%12+1;
    if (y > 9999) return null;
    return [String(y).padStart(4,"0"), String(m).padStart(2,"0"), String(Math.min(x.d,dim(y,m))).padStart(2,"0")].join("-");
  }

  function applicability(rule, profile = {}) {
    if (!rule || rule.verified !== true || !parseDate(rule.effective)) {
      return unknown("공식 적용 조건과 시행일을 확인해야 해요.");
    }
    if (!profile || typeof profile !== "object") profile = {};
    const conditions = [["members","member","가입 상태"],["plans","plan","요금제"],["channels","channel","결제 경로"]];
    const missing = [], mismatch = [];
    for (const [key,input,label] of conditions) {
      if (rule[key] === undefined) continue;
      if (!Array.isArray(rule[key]) || !rule[key].length || rule[key].some(x => typeof x !== "string" || !x.trim() || x === "unknown")) return unknown(label+" 적용 범위를 확인해야 해요.");
      if (typeof profile[input] !== "string" || !profile[input].trim() || profile[input] === "unknown") missing.push(label);
      else if (!rule[key].includes(profile[input])) mismatch.push(label);
    }
    if (rule.enrolledFrom !== undefined || rule.enrolledThrough !== undefined) {
      const a = rule.enrolledFrom, b = rule.enrolledThrough;
      if ((a !== undefined && !parseDate(a)) || (b !== undefined && !parseDate(b)) || (a && b && a > b)) return unknown("공식 가입일 기준을 확인해야 해요.");
      if (!parseDate(profile.enrolled)) missing.push("가입일");
      else if ((a && profile.enrolled < a) || (b && profile.enrolled > b)) mismatch.push("가입일");
    }
    if (mismatch.length) return {status:"not_applies", reason:mismatch.join("·")+" 기준상 이 공지의 적용 대상이 아니에요."};
    if (missing.length) return unknown("선택하거나 입력해 주세요: "+missing.join(", "));
    return {status:"applies", reason:"공식 공지의 적용 조건에 해당해요."};
  }

  function billing(rule, profile, nextBilling, today = kstToday()) {
    const app = applicability(rule,profile);
    if (app.status !== "applies") return app;
    if (rule.billing !== "renewal_on_or_after" || rule.billingPeriod !== "monthly" || !amount(rule.beforeAmount) || !amount(rule.afterAmount)) return unknown("공식 자료에서 첫 적용 결제 규칙과 월 요금을 확인할 수 없어요.");
    const next = parseDate(nextBilling);
    if (!next || !parseDate(today) || nextBilling < today) return unknown("오늘 또는 이후의 실제 다음 결제일을 입력해 주세요.");
    const nextAmount = nextBilling >= rule.effective ? rule.afterAmount : rule.beforeAmount;
    const partial = {status:"partial",reason:"이후 결제일의 월말 조정 규칙이 확인되지 않아 12회 비용은 표시하지 않아요.",
      nextBilling,nextAmount,firstAffected:nextBilling>=rule.effective?nextBilling:null,firstAmount:nextBilling>=rule.effective?rule.afterAmount:null};
    if (rule.billingAnchor !== "same_day_clamp") return partial;
    // February 28 may originate from a billing day of 28, 29, 30 or 31.
    const anchor = profile?.billingDay ?? ((next.d === dim(next.y,next.m) && next.d < 31) ? null : next.d);
    if (!Number.isInteger(anchor) || anchor < 1 || anchor > 31 || Math.min(anchor,dim(next.y,next.m)) !== next.d) return {...partial,reason:"월말 결제일은 기존 결제 기준일(1~31일)을 확인해야 이후 비용을 계산할 수 있어요."};
    const renews = offset => {
      const p = datePlusMonths(nextBilling,offset);
      if (!p) return null;
      const x = parseDate(p);
      return p.slice(0,8)+String(Math.min(anchor,dim(x.y,x.m))).padStart(2,"0");
    };
    const months = [];
    for (let i=0;i<12;i++) {
      const date=renews(i);
      if (!date) return unknown("날짜 계산 범위를 벗어났어요.");
      months.push({date,amount:date>=rule.effective?rule.afterAmount:rule.beforeAmount});
    }
    const target=parseDate(rule.effective);
    const candidate=Math.max(0,(target.y-next.y)*12+target.m-next.m);
    const possible=renews(candidate);
    const firstAffected=!possible?null:possible>=rule.effective?possible:renews(candidate+1);
    const inHorizon=months.some(m=>m.date>=rule.effective);
    const baseline=12*rule.beforeAmount, total=months.reduce((sum,m)=>sum+m.amount,0);
    return {status:"ok",reason:inHorizon?"공식 시행일과 다음 결제일을 기준으로 계산했어요.":"다음 12회 결제에는 변경 금액이 적용되지 않아요.",
      nextBilling,nextAmount,firstAffected,firstAmount:firstAffected?rule.afterAmount:null,months,baseline,total,delta:total-baseline};
  }

  function compare(options, featureKey) {
    if (!Array.isArray(options) || typeof featureKey !== "string" || !featureKey.trim()) return {...unknown("비교할 동일 이용 조건을 선택해 주세요."),rows:[],omitted:[]};
    const rows=[],omitted=[],seen=new Set();
    for (const x of options) {
      const id=typeof x?.id==="string"?x.id:"";
      if (!id || seen.has(id) || x.verified!==true || x.featureKey!==featureKey || !amount(x.monthly) || typeof x.label!=="string" || !x.label.trim()) {
        omitted.push(id); continue;
      }
      const promos=x.promos===undefined?[]:x.promos;
      if (!Array.isArray(promos) || promos.some(p=>!p || !Number.isInteger(p.months) || p.months<=0 || p.months>12 || !amount(p.monthly)) ||
          promos.reduce((sum,p)=>sum+p.months,0)>12) {
        omitted.push(id); continue;
      }
      seen.add(id);
      const months=promos.flatMap(p=>Array(p.months).fill(p.monthly));
      while (months.length<12) months.push(x.monthly);
      const total=months.reduce((sum,x)=>sum+x,0);
      rows.push({id,label:x.label,total,months,monthly:x.monthly});
    }
    if (rows.length<2) return {...unknown("광고·화질 등 같은 조건에서 공식 가격을 확인한 선택지가 두 개 이상 필요해요."),rows,omitted};
    rows.sort((a,b)=>a.total-b.total);
    for (const r of rows) r.aboveLowest=r.total-rows[0].total;
    return {status:"ok",reason:"같은 이용 조건과 입력된 할인 기간의 12개월 비용을 비교했어요.",rows,omitted};
  }

  return Object.freeze({applicability,billing,compare,kstToday,datePlusMonths,parseDate});
});
