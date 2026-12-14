window.MedEngine = (() => {
  "use strict";
  const SLOTS = ["emptyAM", "morning", "lunch", "dinner", "bed"];
  const LABELS = {
    emptyAM: {ko:"아침 공복", en:"Before breakfast"},
    morning: {ko:"아침 식후", en:"After breakfast"},
    lunch: {ko:"점심 식후", en:"After lunch"},
    dinner: {ko:"저녁 식후", en:"After dinner"},
    bed: {ko:"취침 전", en:"Bedtime"}
  };
  const bi = (ko,en) => ({ko,en});
  const fmt = n => Number(n.toFixed(6)).toString();
  const validNum = n => n !== null && n !== undefined &&
    n !== "" && Number.isFinite(Number(n)) && Number(n) >= 0;
  const pairKey = (a,b) => JSON.stringify([a,b].sort());
  const minutes = t => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t || ""))
      throw new Error("Invalid slot time: "+t);
    const [h,m] = t.split(":").map(Number);
    return h*60+m;
  };
  const distance = (a,b) => {
    const d = Math.abs(minutes(a)-minutes(b));
    return Math.min(d,1440-d);
  };
  const getTimes = (db,times) => Object.assign(
    {},Object.fromEntries((db.slotDefs||[]).map(s=>[s.id,s.defaultTime])),times
  );
  const nameOf = (db,id) => db.ingredients[id]?.name || bi(id,id);
  const has = (item,id) => item.ingredients.some(g=>g.id===id);
  const isMedicine = item => ["rx","otc"].includes(item.cat);
  function analyze({db,selection=[],times={}}) {
    times = getTimes(db,times);
    const warnings=[],moves=[],totals=new Map(),pairs=new Map();
    const schedule=Object.fromEntries(SLOTS.map(s=>[s,[]]));
    const catalog=new Map(db.items.map(i=>[i.id,i]));
    const selected=[...new Map(selection.map(s=>[s.id,s])).values()]
      .map(s=>({...s,item:catalog.get(s.id)}));
    const push=(kind,level,title,detail,fix,extra={})=>
      warnings.push({kind,level,title,detail,fix,...extra});
    // 1. 성분별 하루 총량 집계.
    // amt: 1회 제품 단위 수, freq: 하루 복용 횟수.
    // est:true는 추정량으로 계산하되 doseUnknown을 발생시키지 않는다.
    for (const s of selected) {
      if (!s.item) throw new Error("Unknown item: "+s.id);
      const unknown=s.doseUnknown===true ||
        s.item.ingredients.some(g=>!validNum(g.amt));
      const invalidDose=!validNum(s.amt)||!validNum(s.freq);
      for (const g of s.item.ingredients) {
        if (!totals.has(g.id))
          totals.set(g.id,{sum:0,products:new Set(),unknown:false,est:false});
        const t=totals.get(g.id);
        t.products.add(s.id);
        t.est ||= !!s.item.est;
        if (s.doseUnknown===true||invalidDose||!validNum(g.amt))
          t.unknown=true;
        else
          t.sum+=Number(g.amt)*Number(s.amt)*Number(s.freq);
      }
      if (unknown) push("doseUnknown",1,
        bi("함량 확인 필요 · "+s.item.name.ko,
           "Verify dose · "+s.item.name.en),
        bi("미확인 성분 함량이 있어 하루 총량이 정확하지 않을 수 있어요.",
           "Unknown ingredient amounts may prevent an accurate daily total."),
        bi("실제 제품 표시량과 복용 횟수를 확인할 수 있어요.",
           "Verify actual label amounts and dosing frequency."),
        {itemId:s.id});
    }
    // 2. 성분 중복 및 상한 초과.
    for (const [id,t] of totals) {
      const g=db.ingredients[id],n=nameOf(db,id);
      if (t.products.size>=2) push("duplicate",2,
        bi("중복 성분 · "+n.ko,"Duplicate ingredient · "+n.en),
        bi(`${t.products.size}개 제품에 포함되어 있어요.`,
           `Present in ${t.products.size} products.`),
        bi("제품별 함량과 중복 복용 여부를 확인할 수 있어요.",
           "Review product amounts and overlapping use."),
        {ingredient:id});
      if (g&&validNum(g.ul)&&t.sum>Number(g.ul))
        push("over",3,
          bi("상한 초과 · "+n.ko,"Above reference limit · "+n.en),
          bi(`하루 합계 ${fmt(t.sum)} ${g.unit} · 상한 ${g.ul} ${g.unit}${t.est?" · 추정값 포함":""}${t.unknown?" · 미확인량 제외":""}`,
             `Daily total ${fmt(t.sum)} ${g.unit} · Limit ${g.ul} ${g.unit}${t.est?" · Includes estimates":""}${t.unknown?" · Excludes unknown amounts":""}`),
          bi("실제 함량과 복용량을 약사에게 확인하는 것이 좋아요.",
             "Review actual amounts and doses with a pharmacist."),
          {ingredient:id});
    }
    // 3. 상호작용 검사 및 성분쌍 중복 제거.
    const present=id=>totals.has(id);
    const active=c=>present(c.a)&&present(c.b)&&
      (c.a!==c.b||totals.get(c.a).products.size>=2);
    for (const c of (db.conflicts||[]).filter(active)) {
      const key=pairKey(c.a,c.b),old=pairs.get(key);
      if (!old||c.severity>old.severity||
          (c.severity===old.severity&&c.gapMin>old.gapMin))
        pairs.set(key,c);
    }
    for (const c of pairs.values()) {
      // 동일 성분 중복은 일반 duplicate 대신 해당 성분의
      // 구체적인 상호작용 경고 하나만 표시한다.
      if (c.a===c.b&&c.type==="overlap") {
        const i=warnings.findIndex(w=>
          w.kind==="duplicate"&&w.ingredient===c.a);
        if (i>=0) warnings.splice(i,1);
      }
      // 임상적으로 중요한 성분 중복·출혈·진정 위험 등은
      // 처방약 여부와 관계없이 원본 severity:3을 유지한다.
      // 상한 미만이라는 이유로 심각한 상호작용을 낮추지 않는다.
      push(c.severity===3?"rx":c.type,
        c.severity,c.title,c.detail,c.fix,
        {a:c.a,b:c.b,gapMin:c.gapMin});
    }
    // 4. 음식 관련 참고 정보: level 1, 점수 감점 없음.
    const foodSeen=new Set(),synergySeen=new Set();
    for (const r of db.foodRules||[]) {
      const key=pairKey(r.ingredient,r.type);
      if (!present(r.ingredient)||foodSeen.has(key)||pairs.has(key))
        continue;
      foodSeen.add(key);

      push("food",1,r.title,r.detail,r.fix,{
        ingredient:r.ingredient,
        type:r.type,
        gapMin:r.gapMin,
        conditional:true,
        referenceOnly:true,
        scoreExcluded:true
      });
    }
    // 5. 시너지 정보.
    for (const r of db.synergies||[]) {
      const key=pairKey(r.a,r.b);
      if (!active(r)||pairs.has(key)||synergySeen.has(key)) continue;
      synergySeen.add(key);
      push("synergy",0,r.title,r.detail,null,{a:r.a,b:r.b});
    }
    // 6. 모든 선택 항목을 5개 시간대에 배치.
    // 자동 배치 결과는 실제 복용 지시가 아닌 확인용 초안이다.
    const candidates=s=>{
      const food=s.item.withFood||s.food===true;
      const preferred=[...new Set(s.item.slots?.length?
        s.item.slots:[food?"morning":"emptyAM"])]
        .filter(x=>SLOTS.includes(x)&&(!food||x!=="emptyAM"));
      return preferred.length?preferred:[food?"morning":"emptyAM"];
    };
    const placed=[];
    const gaps=(a,b)=>[...pairs.values()].filter(c=>
      c.gapMin>=120&&
      !["food","alcohol","overlap","empty_stomach"].includes(c.type)&&
      ((has(a,c.a)&&has(b,c.b))||(has(a,c.b)&&has(b,c.a))));
    const blockers=(s,slot)=>placed.flatMap(p=>gaps(s.item,p.item)
      .filter(c=>distance(times[slot],times[p.slot])<c.gapMin)
      .map(c=>({c,p})));
    for (const s of selected.sort((a,b)=>
      candidates(a).length-candidates(b).length)) {
      const opts=candidates(s);
      const ranked=opts.map(slot=>({slot,hits:blockers(s,slot)}))
        .sort((a,b)=>a.hits.length-b.hits.length||
          schedule[a.slot].length-schedule[b.slot].length||
          opts.indexOf(a.slot)-opts.indexOf(b.slot));
      const {slot:to,hits}=ranked[0];
      // 시간표 배치 실패 자체는 level 2.
      // 원본 상호작용의 severity는 변경하지 않는다.
      if (hits.length) {
        push("scheduleConflict",2,
          bi("복용 간격 확인 · "+s.item.name.ko,
             "Review timing · "+s.item.name.en),
          bi("후보 시간대에서 필요한 복용 간격을 확보하지 못했어요.",
             "Available slots do not satisfy the required intervals."),
          bi("복용 전 실제 처방과 시간 간격을 약사에게 확인할 수 있어요.",
             "Confirm prescribed timing and intervals with a pharmacist."),
          {itemId:s.id,slot:to,unresolved:true});
      } else if (to!==opts[0]) {
        const hit=blockers(s,opts[0])
          .sort((a,b)=>b.c.gapMin-a.c.gapMin)[0];
        if (hit) {
          const {c,p}=hit;
          const n=nameOf(db,has(p.item,c.a)?c.a:c.b);
          const h=fmt(c.gapMin/60);
          moves.push({itemId:s.id,to,reason:bi(
            `${n.ko}와(과) ${h}시간 간격을 확보하도록 옮겼어요.`,
            `Moved to maintain a ${h}-hour gap from ${n.en}.`)});
        }
      }
      schedule[to].push(s.id);
      placed.push({item:s.item,slot:to});
      // 추정 함량은 scheduleReview 문구에서만 별도 안내.
      // 일정 확인 안내는 참고 정보이므로 점수에서 제외한다.
      if (isMedicine(s.item)||s.item.est||s.doseUnknown||
          !validNum(s.amt)||Number(s.freq)!==1) {
        const ko=[
          "자동 배치된 시간은 실제 복용 지시가 아니에요."
        ];
        const en=[
          "The assigned slot is not a dosing instruction."
        ];
        if (s.item.est) {
          ko.push("제품별 성분 함량이 달라 실제 표시량을 확인할 수 있어요.");
          en.push("Ingredient amounts are estimated and may vary by product.");
        }
        if (Number(s.freq)!==1) {
          ko.push("하루 복용 횟수는 실제 제품 지침에 맞춰 확인할 수 있어요.");
          en.push("Verify daily dosing frequency against actual directions.");
        }
        if (isMedicine(s.item)) {
          ko.push("처방과 필요 시 복용 여부를 우선 확인할 수 있어요.");
          en.push("Verify prescribed timing and as-needed use first.");
        }
        if (!validNum(s.amt)||!validNum(s.freq)) {
          ko.push("복용량 또는 횟수가 입력되지 않아 총량 계산이 불완전할 수 있어요.");
          en.push("Missing dose or frequency may make totals incomplete.");
        }
        push("scheduleReview",1,
          bi("복용 일정 확인 · "+s.item.name.ko,
             "Review schedule · "+s.item.name.en),
          bi(ko.join(" "),en.join(" ")),
          bi("제품 설명서와 처방을 확인할 수 있어요.",
             "Verify the product label and prescription."),
          {itemId:s.id,slot:to,reviewOnly:true,scoreExcluded:true});
      }
    }
    // 7. 안전도 점수는 쓰지 않는다(YMYL).
    // "몇 점"이라는 숫자는 근거가 될 수 없으므로,
    // 확인이 필요한 '건수'와 '항목'만 그대로 보여 준다.
    // 참고 목록은 일반 경고보다 아래에 표시.
    warnings.sort((a,b)=>
      Number(!!a.scoreExcluded)-Number(!!b.scoreExcluded)||
      b.level-a.level);
    // 8. 성분별 1일 합계 표용 요약.
    const totalsList=[...totals.entries()].map(([id,t])=>{
      const g=db.ingredients[id]||{};
      return {
        id, name:nameOf(db,id), unit:g.unit||"", ul:validNum(g.ul)?Number(g.ul):null,
        sum:Math.round(t.sum*1000)/1000, products:[...t.products],
        unknown:t.unknown, est:t.est,
        over:validNum(g.ul)&&t.sum>Number(g.ul)
      };
    }).sort((a,b)=>(b.over?1:0)-(a.over?1:0)||b.sum-a.sum);
    // 9. 건수 기반 요약(YMYL). 개별 경고의 근거·출처가 최종 판단 기준이다.
    const need=warnings.filter(w=>!w.scoreExcluded&&
      w.kind!=="synergy"&&(w.level||0)>=2).length;
    const gap=warnings.filter(w=>
      (w.kind==="scheduleConflict")||
      ((w.gapMin||0)>=120&&!w.scoreExcluded)).length;
    const counts={
      total:warnings.filter(w=>!w.scoreExcluded).length,
      need, gap,
      over:warnings.filter(w=>w.kind==="over").length,
      duplicate:warnings.filter(w=>w.kind==="duplicate").length,
      rx:warnings.filter(w=>w.kind==="rx").length,
      food:warnings.filter(w=>w.kind==="food").length,
      unknown:warnings.filter(w=>w.kind==="doseUnknown").length,
      synergy:warnings.filter(w=>w.kind==="synergy").length
    };
    return {warnings,schedule,moves,counts,totals:totalsList};

  }
  function buildICS({
    db,plan,times={},lang="ko",alarmMin=10,
    start,title="MEDCHECK",namesFor
  }) {
    times=getTimes(db,times);
    const esc=s=>String(s??"").replace(/\\/g,"\\\\")
      .replace(/\r\n|\r|\n/g,"\\n")
      .replace(/;/g,"\\;").replace(/,/g,"\\,");
    const stamp=d=>d.toISOString()
      .replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");
    const date=start||new Intl.DateTimeFormat("sv-SE",{
      timeZone:"Asia/Seoul"
    }).format(new Date());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)||
        !Number.isFinite(Date.parse(date))||
        new Date(date).toISOString().slice(0,10)!==date)
      throw new Error("Invalid start date");
    if (!validNum(alarmMin)||!Number.isInteger(Number(alarmMin)))
      throw new Error("Invalid alarmMin");
    const day=date.replace(/-/g,""),now=stamp(new Date());
    const schedule=plan.schedule||plan,encoder=new TextEncoder();
    // UTF-8 기준 75옥텟 폴딩.
    const fold=line=>{
      let out="",bytes=0;
      for (const ch of line) {
        const n=encoder.encode(ch).length;
        if (bytes+n>75) {
          out+="\r\n ";
          bytes=1;
        }
        out+=ch;
        bytes+=n;
      }
      return out;
    };
    const lines=[
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//MEDCHECK//KO",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VTIMEZONE",
      "TZID:Asia/Seoul",
      "BEGIN:STANDARD",
      "DTSTART:19700101T000000",
      "TZOFFSETFROM:+0900",
      "TZOFFSETTO:+0900",
      "TZNAME:KST",
      "END:STANDARD",
      "END:VTIMEZONE"
    ];
    // est / otc / rx 포함 모든 슬롯을 내보낸다.
    // 반복 알림은 매일 복용 명령이 아닌 복용 여부 확인 알림이다.
    for (const slot of SLOTS) {
      const ids=(schedule[slot]||[]).map(x=>
        typeof x==="string"?x:x.itemId||x.id);
      if (!ids.length) continue;
      const items=ids.map(id=>db.items.find(i=>i.id===id));
      minutes(times[slot]);
      const begin=new Date(`${date}T${times[slot]}:00Z`);
      const local=d=>stamp(d).replace(/Z$/,"");
      const label=db.slotDefs?.find(s=>s.id===slot)?.label?.[lang]||
        LABELS[slot][lang]||LABELS[slot].ko;
      const review=lang==="ko"?"복용 여부 확인":"Review medication";
      const summary=`${title} · ${label} (${ids.length}${lang==="ko"?"개":" items"}) · ${review}`;
      const names=ids.map((id,i)=>
        namesFor?.(id)||items[i]?.name?.[lang]||
        items[i]?.name?.ko||id).join(", ");
      const notice=lang==="ko"?
        "자동 생성된 확인용 일정입니다. 매일 복용하라는 지시가 아닙니다. 실제 처방, 제품 설명서, 복용 횟수 및 상호작용 경고를 확인하세요.":
        "Automatically generated review reminder, not a daily dosing instruction. Check prescriptions, labels, dosing frequency and interaction warnings.";
      const relevant=(plan.warnings||[]).filter(w=>
        (w.level===3||w.kind==="scheduleConflict")&&
        (ids.includes(w.itemId)||items.some(i=>
          i&&[w.a,w.b,w.ingredient].some(g=>g&&has(i,g)))));
      const alerts=relevant.map(w=>
        w.title?.[lang]||w.title?.ko||"").filter(Boolean);
      const desc=[names,notice,...alerts].join("\n");
      lines.push(
        "BEGIN:VEVENT",
        `UID:medcheck-${slot}-${day}@medcheck`,
        `DTSTAMP:${now}`,
        `DTSTART;TZID=Asia/Seoul:${local(begin)}`,
        `DTEND;TZID=Asia/Seoul:${local(new Date(+begin+900000))}`,
        `SUMMARY:${esc(summary)}`,
        `DESCRIPTION:${esc(desc)}`,
        "RRULE:FREQ=DAILY",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${esc(summary)}`,
        `TRIGGER:${Number(alarmMin)===0?"PT0M":`-PT${Number(alarmMin)}M`}`,
        "END:VALARM",
        "END:VEVENT"
      );
    }
    lines.push("END:VCALENDAR");
    return lines.map(fold).join("\r\n")+"\r\n";
  }
  return {analyze,buildICS};
})();
