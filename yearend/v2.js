/* 13월의 월급 v2 — 시즌 자동 전환 · 맞벌이 배분 · 검증 사례 · 공유 카드
   app.js(계산 엔진) 뒤에 로드되어 화면을 덧입혀요. */
'use strict';

(function () {
  const $ = (id) => document.getElementById(id);
  const YE = () => window.YE;
  const won = (n) => YE().won(n);
  const man = (n) => YE().man(n);
  const compact = (n) => YE().compact(n);

  const SEASONS = {
    dec: {
      label: '12월 모드',
      heroTitle: '12월, 아직 줄일 수 있는 세금이 있을까요?',
      heroSub: '총급여와 올해 쓴 돈만 넣으면, 남은 12월에 무엇을 하면 <strong>얼마를 더 돌려받는지</strong> 바로 계산해 드려요.',
      heroHead: '12월 추가 절세 예상액',
      cta: '내 12월 절세 가능액 확인하기',
      resultTitle: '돌려받을 돈 (2027년 2월 정산)',
      shareLead: '12월에 더 돌려받기'
    },
    feb: {
      label: '1~2월 모드',
      heroTitle: '간소화 자료에 빠진 공제, 아직 찾을 수 있어요',
      heroSub: '회사에 내기 전에 <strong>빠진 공제</strong>를 채워 넣으면 결정세액이 바로 줄어요. 2월 급여일이 마지막 기한이에요.',
      heroHead: '추가로 찾을 수 있는 환급액',
      cta: '빠진 공제 확인하기',
      resultTitle: '최종 환급액 (2월 급여 반영)',
      shareLead: '간소화에 빠진 공제 찾기'
    },
    may: {
      label: '5월 모드',
      heroTitle: '놓친 공제, 5년 안에 돌려받으세요',
      heroSub: '경정청구로 <strong>지난 연말정산에서 빠진 공제</strong>를 다시 청구할 수 있어요. 5월 종합소득세 신고 때 함께 하면 편해요.',
      heroHead: '경정청구 예상 환급액',
      cta: '경정청구 금액 계산하기',
      resultTitle: '경정청구 예상 환급액',
      shareLead: '놓친 공제 5년 안에 찾기'
    }
  };

  const MONTH_LABEL = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];

  function autoSeason(today) {
    const m = today.getMonth() + 1;
    if (m === 12 || m === 11) return 'dec';
    if (m === 1 || m === 2) return 'feb';
    if (m >= 3 && m <= 6) return 'may';
    return 'dec';
  }

  function currentSeason() {
    const s = YE().getState();
    const today = YE().nowKST();
    return s.season && s.season !== 'auto' ? s.season : autoSeason(today);
  }

  function todayLabel(today) {
    return today.getFullYear() + '년 ' + (today.getMonth() + 1) + '월 ' + today.getDate() + '일';
  }

  /* ── 시즌 적용 ─────────────────────────────── */
  function applySeason() {
    const season = currentSeason();
    const meta = SEASONS[season] || SEASONS.dec;
    const today = YE().nowKST();
    document.body.dataset.season = season;

    document.querySelectorAll('[data-season-set]').forEach((btn) => {
      btn.classList.toggle('is-on', btn.dataset.seasonSet === (YE().getState().season || 'auto'));
    });
    if ($('seasonNow')) $('seasonNow').textContent = meta.label;
    if ($('seasonDate')) {
      $('seasonDate').textContent = todayLabel(today) + ' · ' + (YE().getState().season === 'auto' ? '날짜로 자동 선택' : '직접 선택');
    }
    if ($('yearBadge')) $('yearBadge').textContent = '2026년 귀속';
    if ($('heroTitle')) $('heroTitle').textContent = meta.heroTitle;
    if ($('heroSub')) $('heroSub').innerHTML = meta.heroSub;
    if ($('heroHeadLabel')) $('heroHeadLabel').textContent = meta.heroHead;
    if ($('ctaLabel')) $('ctaLabel').textContent = meta.cta;
    if ($('resultTitle')) $('resultTitle').textContent = meta.resultTitle;
    if ($('heroYear')) $('heroYear').textContent = '2026년 귀속';

    const dday = $('dday');
    if (dday) {
      if (season === 'dec') {
        const end = new Date(today.getFullYear(), 11, 31);
        const days = Math.round((end - today) / 86400000);
        dday.textContent = days > 0 ? '12월 31일까지 ' + days + '일' : '2026년 연말정산 마감';
      } else if (season === 'feb') {
        const due = new Date(today.getFullYear() + (today.getMonth() <= 1 ? 0 : 1), 1, 25);
        const days = Math.round((due - today) / 86400000);
        dday.textContent = days >= 0 ? '2월 급여일까지 ' + days + '일' : '2월 정산 마감 · 경정청구로 가능';
      } else {
        const due = new Date(today.getMonth() < 4 ? today.getFullYear() : today.getFullYear() + 1, 4, 31);
        const days = Math.round((due - today) / 86400000);
        dday.textContent = days >= 0 ? '5월 31일까지 ' + days + '일' : '경정청구는 언제든 가능';
      }
    }
    if ($('basisDate')) {
      $('basisDate').innerHTML = '기준일 ' + todayLabel(today) + ' · 2026년 귀속 세법 반영 · <a href="https://www.nts.go.kr" target="_blank" rel="noopener">국세청</a> · <a href="https://www.law.go.kr" target="_blank" rel="noopener">국가법령정보센터</a>';
    }
    renderTimeline();
    renderTodos(season);
    applySeasonLight();
  }

  function renderTodos(season) {
    const box = $('quickTodos');
    if (!box) return;
    const lists = {
      dec: ['연금저축은 <strong>12월 31일</strong>까지, IRP는 금융사 마감일까지', '고향사랑기부 10만원은 사실상 <strong>전액 환급</strong>', '카드 문턱 못 넘으면 공제 <strong>0원</strong>'],
      feb: ['공제 신고서는 <strong>2월 급여일</strong>까지 회사에 제출', '간소화에 없는 <strong>고향사랑기부·국민성장펀드</strong>는 증빙을 직접 챙기기', '빠진 공제는 나중에 <strong>경정청구</strong>로도 찾을 수 있어요'],
      may: ['<strong>5월 31일</strong>까지 종합소득세 신고서에 경정청구를 함께', '계약서·영수증·보험증서 같은 <strong>증빙</strong>을 먼저 모으세요', '경정청구는 <strong>최근 5년</strong> 귀속분까지 가능']
    };
    box.innerHTML = (lists[season] || lists.dec).map((t) => '<li>' + t + '</li>').join('');
  }

  /* ── 12월 일정표 (날짜 자동) ───────────────── */
  function renderTimeline() {
    const ol = $('timeline');
    if (!ol) return;
    const today = YE().nowKST();
    const year = today.getMonth() === 11 ? today.getFullYear() : today.getFullYear();
    const dec31 = new Date(year, 11, 31);
    const lastBiz = (() => {
      let d = new Date(year, 11, 31);
      while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
      return d;
    })();

    const items = [
      { date: null, title: '카드 문턱과 연금 한도 확인', body: '카드사 앱에서 ‘연간 이용금액’을 확인하고, 연금저축·IRP는 올해 넣은 금액을 봐요. 900만원까지 남은 한도가 곧 절세 여력이에요.', now: true },
      { date: new Date(year, 11, 20), label: '12월 중', title: '공제 서류 미리 챙기기', body: '월세는 계약서·주민등록등본·이체 내역, 의료비·교육비는 결제 내역을 모아 두세요. 회사 제출 기한은 보통 1월 중순이에요.' },
      { date: dec31, title: '연금저축 납입·고향사랑기부·혼인신고 마감', body: '연금저축은 12월 31일 23시 59분까지 입금돼야 올해분으로 인정돼요. 고향사랑기부와 혼인신고(50만원 공제)도 이날까지예요.' },
      { date: lastBiz, label: '12월 마지막 영업일', title: 'IRP 입금 마감', body: 'IRP는 금융사별로 오후에 마감하는 경우가 많아요. 12월 30일까지 넣어 두는 게 안전해요.' },
      { date: new Date(year + 1, 0, 15), title: '회사에 공제 신고서 제출', body: '국세청 ‘연말정산 미리보기·간소화 서비스’가 열리면 자료를 내려받아 확인하고, 빠진 공제를 직접 추가하세요.' },
      { date: new Date(year + 1, 1, 25), title: '13월의 월급, 환급 또는 추납', body: '2월 급여에 반영돼요. 환급이면 월급이 늘고, 추납이면 그만큼 빠져요.' }
    ];

    const todayTime = today.getTime();
    let nowMarked = false;
    ol.innerHTML = items.map((it) => {
      let cls = '';
      let label;
      if (it.now) {
        label = (today.getMonth() + 1) + '월 ' + today.getDate() + '일 · 오늘';
        cls = 'now';
        nowMarked = true;
      } else {
        label = it.label || ((it.date.getMonth() + 1) + '월 ' + it.date.getDate() + '일');
        if (it.date.getFullYear() !== year) label = it.date.getFullYear() + '년 ' + label;
        if (!nowMarked && it.date.getTime() >= todayTime) { cls = 'now'; label += ' · 다음'; nowMarked = true; }
        else if (it.date.getTime() < todayTime) cls = 'past';
      }
      return '<li class="' + cls + '"><span class="tl-date">' + label + '</span><div class="tl-body"><h3>' + it.title + '</h3><p>' + it.body + '</p></div></li>';
    }).join('');
  }

  /* ── 1~2월 패널 ────────────────────────────── */
  function renderFeb() {
    if (!$('febVerify')) return;
    const base = YE().compute();
    const has = (YE().getState().gross || 0) > 0;
    $('febDetermined').textContent = has ? won(base.determined) : '—';
    $('febWithheld').textContent = has ? won(base.withheld) : '—';
    const refund = base.total;
    $('febRefund').textContent = has ? (refund >= 0 ? '+' + won(refund) : '−' + won(-refund)) : '—';
    $('febRefund').className = refund < 0 ? 'is-negative' : '';
    if (!has) {
      $('febNote').textContent = '총급여를 입력하면 회사 정산과 비교할 숫자가 나와요.';
    } else if (refund > 0) {
      $('febNote').textContent = '회사 정산 결과가 이 금액보다 적으면, 간소화에 없는 공제(고향사랑기부·국민성장펀드·월세 서류)를 빠뜨렸을 수 있어요.';
    } else if (refund < 0) {
      $('febNote').textContent = '추납이 나오는 경우예요. 놓친 공제를 추가하면 추납액이 줄어들 수 있어요.';
    } else {
      $('febNote').textContent = '환급도 추납도 없는 상태예요. 남은 공제가 있는지 한 번 더 확인하세요.';
    }
  }

  /* ── 5월 패널 ──────────────────────────────── */
  const MAY_FIELDS = [
    ['missRent', 'rent', '월세'],
    ['missMedical', 'medical', '의료비'],
    ['missEdu', 'edu', '교육비'],
    ['missSavings', 'savings', '연금저축'],
    ['missIrp', 'irp', 'IRP'],
    ['missDonation', 'donation', '기부금'],
    ['missInsurance', 'insurance', '보장성보험료'],
    ['missHousingSaving', 'housingSaving', '주택청약']
  ];

  function withExtra(state, extra) {
    const s = Object.assign({}, state);
    Object.keys(extra).forEach((k) => {
      if (!extra[k]) return;
      s[k] = (s[k] || 0) + extra[k];
    });
    return s;
  }

  function renderMay() {
    const box = $('mayRefund');
    if (!box) return;
    const state = YE().getState();
    if (!state.missed) return;
    const extra = state.missed;
    const has = (state.gross || 0) > 0;
    const base = YE().compute();
    const after = YE().computeOn(withExtra(state, extra));

    const extraSum = Object.keys(extra).reduce((a, k) => a + (extra[k] || 0), 0);
    if (!has || extraSum <= 0) {
      box.textContent = '—';
      box.className = 'refund-number';
      $('maySub').textContent = has ? '빠뜨린 금액을 넣으면 계산해 드려요' : '먼저 총급여를 입력해 주세요';
      $('mayRows').innerHTML = '';
      renderDeadlines();
      return;
    }

    const saved = Math.max(0, base.determined - after.determined);
    const local = Math.round(saved * 0.1);
    const room = Math.max(0, base.withheld - after.determined);
    const refund = Math.round(Math.min(saved + local, room * 1.1));
    box.textContent = won(refund);
    box.className = 'refund-number' + (refund > 0 ? '' : ' is-negative');
    $('maySub').textContent = saved > 0
      ? '결정세액 ' + won(base.determined) + ' → ' + won(after.determined)
      : '이미 결정세액이 0원이라 더 줄어들지 않아요';

    $('mayRows').innerHTML = [
      ['몸통 소득세 감소', won(saved)],
      ['지방소득세 감소', won(local)],
      ['기납부로 돌려받을 수 있는 한도', won(room * 1.1)]
    ].map((r) => '<li><span>' + r[0] + '</span><strong>' + r[1] + '</strong></li>').join('') +
      (refund < saved + local ? '<li class="sum"><span>한도 적용 후 청구액</span><strong>' + won(refund) + '</strong></li>' : '');
    renderDeadlines();
  }

  function renderDeadlines() {
    const ul = $('mayDeadlines');
    if (!ul) return;
    const year = YE().nowKST().getFullYear();
    const rows = [];
    for (let i = 1; i <= 5; i++) {
      const y = year - i;
      rows.push('<li><span>' + y + '년 귀속</span><strong>법정신고기한부터 5년</strong></li>');
    }
    ul.innerHTML = rows.join('');
  }

  /* ── 맞벌이 배분 ───────────────────────────── */
  const COUPLE_FIELDS = ['spouseGross', 'spouseSavings', 'spouseIrp', 'spouseRent', 'spouseMedical', 'spouseEdu', 'spouseCredit', 'spouseDebit'];

  function spouseState(c) {
    return {
      gross: c.gross || 0, dependents: 0, children: 0, seniors: 0, disabled: 0, childCredit: 0,
      female: false, single: false, married: false, birth: 0,
      credit: c.credit || 0, debit: c.debit || 0, cash: 0, market: 0, transit: 0, culture: 0,
      savings: c.savings || 0, irp: c.irp || 0, rent: c.rent || 0, medical: c.medical || 0,
      edu: c.edu || 0, donation: 0, hometown: 0, insurance: 0, insuranceDis: 0,
      housingSaving: 0, jeonse: 0, mortgage: 0, growthFund: 0,
      jobChange: false, prevGross: 0, prevWithheld: 0,
      withheldMode: c.withheldMode || 'auto', withheld: c.withheld || 0, ratio: 100
    };
  }

  function computeFor(patch) {
    const live = YE().getState();
    const merged = Object.assign({}, live, patch);
    return YE().computeOn(merged);
  }

  function renderCouple() {
    const box = $('coupleResult');
    if (!box) return;
    const state = YE().getState();
    const c = state.couple || {};
    if ($('coupleEnabled')) $('coupleEnabled').checked = !!c.enabled;
    if ($('coupleFields')) $('coupleFields').hidden = !c.enabled;
    if (!c.enabled) {
      box.innerHTML = '<p class="couple-empty">배우자 소득을 넣으면 <strong>자녀·부양가족을 누가 가져갈 때 유리한지</strong> 비교해 드려요.</p>';
      return;
    }
    if (!(state.gross > 0) || !(c.gross > 0)) {
      box.innerHTML = '<p class="couple-empty">본인 총급여와 배우자 총급여를 모두 넣어 주세요.</p>';
      return;
    }

    const kids = state.children || 0;
    const deps = state.dependents || 0;
    const kidCredit = state.childCredit || 0;
    const spouseBase = spouseState(c);

    const scenarios = [
      {
        name: '본인이 모두 가져가기',
        me: { children: kids, dependents: deps, childCredit: kidCredit },
        you: { children: 0, dependents: 0, childCredit: 0 }
      },
      {
        name: '배우자가 모두 가져가기',
        me: { children: 0, dependents: 0, childCredit: 0 },
        you: { children: kids, dependents: deps, childCredit: kidCredit }
      },
      {
        name: '자녀는 본인, 부양가족은 배우자',
        me: { children: kids, dependents: 0, childCredit: kidCredit },
        you: { children: 0, dependents: deps, childCredit: 0 }
      }
    ];

    const rows = scenarios.map((sc) => {
      const me = computeFor(sc.me);
      const you = computeFor(Object.assign({}, spouseBase, sc.you));
      return { name: sc.name, me: me.determined, you: you.determined, sum: me.determined + you.determined, meRefund: me.total, youRefund: you.total };
    });
    const best = rows.reduce((a, b) => (b.sum < a.sum ? b : a), rows[0]);
    const bestStrict = rows.some((r) => r !== best && r.sum > best.sum);

    const meNow = YE().compute();
    const youNow = computeFor(spouseBase);
    const nowSum = meNow.determined + youNow.determined;

    const table = '<table class="couple-table"><caption>누가 공제를 가져갈 때 부부 합계 세금이 적은가</caption>' +
      '<thead><tr><th>배분</th><th>본인 세금</th><th>배우자 세금</th><th>합계 세금</th></tr></thead><tbody>' +
      rows.map((r) => '<tr class="' + (r === best && bestStrict ? 'best' : '') + '"><td>' + r.name +
        (r === best && bestStrict ? ' <span class="best-tag">추천</span>' : '') + '</td><td>' +
        compact(r.me) + '</td><td>' + compact(r.you) + '</td><td><strong>' + compact(r.sum) + '</strong></td></tr>').join('') +
      '</tbody></table>';

    const notes = [];
    if (kids + deps === 0) notes.push('<p class="couple-note">위 ‘나와 가족’에서 <strong>자녀·부양가족 수</strong>를 먼저 넣으면 배분 차이가 보여요. 지금은 가져갈 공제가 없어 세 배분이 같아요.</p>');
    if (youNow.determined <= 0) notes.push('<p class="couple-note">배우자 쪽은 결정세액이 0원에 가까워 공제를 몰아 줘도 돌려받을 금액이 크게 늘지 않아요.</p>');

    const tips = [];
    tips.push('<li>자녀·부양가족 기본공제를 올린 쪽만 <strong>카드 한도가 늘어나요</strong>(자녀 1명 350만·2명 이상 400만원). 카드를 많이 쓴 쪽에 올리는 게 유리해요.</li>');
    if (kids > 0) tips.push('<li>자녀세액공제는 금액이 같아서, <strong>세금이 남아 있는 쪽</strong>이 가져가야 실제로 돌려받아요. 한쪽 결정세액이 0원이면 그쪽으로 몰면 공제가 사라져요.</li>');
    tips.push('<li>의료비·교육비는 공제율이 같아(15%) 남은 세금이 있는 쪽에 넣는 게 유리해요. 월세는 계약 주소가 다른 시·군·구일 때만 각자 받을 수 있어요.</li>');
    const saveAmt = Math.max(0, nowSum - best.sum);
    if (saveAmt > 0) {
      tips.push('<li>지금 배분(합계 세금 <strong>' + compact(nowSum) + '</strong>)에서 가장 유리한 배분(<strong>' + compact(best.sum) + '</strong>)으로 바꾸면 <strong>' +
        compact(saveAmt) + '</strong>을 덜 내요.</li>');
    } else {
      tips.push('<li>지금 배분이 이미 가장 유리해요. 부부 합계 세금 <strong>' + compact(nowSum) + '</strong>.</li>');
    }

    box.innerHTML = table + notes.join('') + '<ul class="couple-tips">' + tips.join('') + '</ul>';
  }

  /* ── 검증 사례 3건 ─────────────────────────── */
  const CASES = [
    {
      id: 'junior', title: '사회초년생 3,500만원',
      desc: '부양가족 없음 · 신용카드 800만·체크 400만 · 월세 600만 · 연금저축 300만',
      patch: { gross: 3500, dependents: 0, children: 0, credit: 800, debit: 400, rent: 600, savings: 300 }
    },
    {
      id: 'single', title: '1인 가구 월세 5,000만원',
      desc: '부양가족 없음 · 신용카드 1,200만·체크 600만 · 월세 840만 · 없음',
      patch: { gross: 5000, dependents: 0, children: 0, credit: 1200, debit: 600, rent: 840 }
    },
    {
      id: 'dual', title: '맞벌이 외자녀 8,000만원',
      desc: '자녀 1명·부모 1명 부양 · 신용카드 2,000만·체크 800만 · 보장성보험 100만',
      patch: { gross: 8000, dependents: 2, children: 1, childCredit: 1, credit: 2000, debit: 800, insurance: 100, female: true }
    }
  ];

  function caseResult(patch) {
    const live = YE().getState();
    return YE().computeOn(Object.assign({}, live, patch));
  }

  function renderCases() {
    const grid = $('caseGrid');
    if (!grid) return;
    grid.innerHTML = CASES.map((cs) => {
      const r = caseResult(cs.patch);
      const rows = [
        ['총급여', won(r.gross)],
        ['근로소득공제', '−' + won(r.lod)],
        ['인적공제', '−' + won(r.personal.total)],
        ['카드 소득공제', '−' + won(r.cardDed)],
        ['과세표준', won(r.taxBase)],
        ['산출세액', won(r.calcTax)],
        ['근로소득세액공제', '−' + won(r.workCredit)],
        ['세액공제 합계', '−' + won(r.appliedCredits)],
        ['결정세액', won(r.determined)],
        ['기납부세액(추정)', won(r.withheld)]
      ];
      const refund = r.total;
      return '<article class="case-card" id="case-' + cs.id + '">' +
        '<header><h3>' + cs.title + '</h3><p>' + cs.desc + '</p></header>' +
        '<ul class="case-rows">' + rows.map((x) => '<li><span>' + x[0] + '</span><strong>' + x[1] + '</strong></li>').join('') + '</ul>' +
        '<p class="case-result"><span>예상 ' + (refund >= 0 ? '환급' : '추납') + '</span><strong>' + won(Math.abs(refund)) + '</strong></p>' +
        '<p class="case-check">홈택스 모의계산과 같은 정의로 단계별 대조 · 차이는 실제 건보료·원천징수 비율</p>' +
        '<button class="ghost-btn" type="button" data-load-case="' + cs.id + '">이 값으로 계산하기</button>' +
        '</article>';
    }).join('');

    grid.querySelectorAll('[data-load-case]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cs = CASES.find((x) => x.id === btn.dataset.loadCase);
        if (!cs) return;
        const state = YE().getState();
        Object.keys(cs.patch).forEach((k) => { state[k] = cs.patch[k]; });
        ['gross', 'credit', 'debit', 'cash', 'market', 'transit', 'culture', 'savings', 'irp', 'rent', 'medical', 'edu', 'donation', 'hometown'].forEach((k) => {
          const el = $(k);
          if (el) el.value = state[k] ? new Intl.NumberFormat('ko-KR').format(state[k]) : '';
        });
        ['dependents', 'children', 'childCredit'].forEach((k) => {
          const out = $(k + 'Out');
          if (out) out.textContent = (state[k] || 0) + '명';
        });
        if ($('female')) $('female').checked = !!state.female;
        YE().notify();
        YE().toast(cs.title + ' 사례로 채웠어요');
        $('secBasic').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  /* ── 공유 카드 ─────────────────────────────── */
  let shareBlob = null;
  let shareFileName = '13wol-card.png';

  function sharePhrase() {
    const base = YE().compute();
    const withSim = YE().compute(YE().getState().sim);
    const season = currentSeason();
    const lead = (SEASONS[season] || SEASONS.dec).shareLead;
    const refund = Math.round(withSim.total);
    let delta = Math.round(withSim.total - base.total);
    let potential = false;
    if (delta === 0 && (YE().getState().gross || 0) > 0) {
      // 아직 계획을 안 세웠으면 남은 한도로 받을 수 있는 최대치를 보여 줘요
      const pensionMax = Math.floor(Math.min(base.pension.room, base.pension.cap) / 100000) * 100000;
      const cardRoom = Math.max(0, base.card.baseLimit + base.card.addLimit - base.card.ded);
      const debit = base.card.above ? Math.min(3000000, Math.floor(cardRoom / 0.30 / 100000) * 100000) : 0;
      const hometown = Math.max(0, 200000 - (YE().getState().hometown || 0) * 10000);
      const all = YE().compute({ debit, pension: pensionMax, hometown });
      const gap = Math.round(all.total - base.total);
      if (gap > 0) { delta = gap; potential = true; }
    }
    return { refund, delta, lead, base, withSim, season, potential };
  }

  function updateSharePreview() {
    const el = $('sharePhrasePreview');
    if (!el) return;
    const p = sharePhrase();
    const bit = p.lead + ' · 내 13월의 월급 ' + (p.refund >= 0 ? '+' : '−') + compact(Math.abs(p.refund));
    const tail = p.delta ? ' · 12월에 ' + (p.delta >= 0 ? '+' : '−') + compact(Math.abs(p.delta)) + ' 더' + (p.potential ? ' (최대)' : '') : '';
    el.textContent = bit + tail;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  async function drawShareCard() {
    const canvas = $('shareCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const p = sharePhrase();

    if (document.fonts && document.fonts.load) {
      try {
        await Promise.all([
          document.fonts.load('800 100px "Pretendard Variable"', '가'),
          document.fonts.load('700 44px "Pretendard Variable"', '가'),
          document.fonts.load('500 30px "Pretendard Variable"', '가')
        ]);
      } catch (e) { /* 폰트 실패하면 시스템 폰트로 */ }
    }
    const FONT = '"Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';

    ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#173B35');
    g.addColorStop(0.55, '#122A31');
    g.addColorStop(1, '#0B1626');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 격자 무늬
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 54) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 54) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // 골드 원형 광원
    const rg = ctx.createRadialGradient(W * 0.86, H * 0.12, 0, W * 0.86, H * 0.12, W * 0.9);
    rg.addColorStop(0, 'rgba(216,184,117,0.28)');
    rg.addColorStop(1, 'rgba(216,184,117,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);

    // 헤더 로고
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, 72, 72, 96, 96, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(216,184,117,0.55)';
    ctx.lineWidth = 2;
    roundRect(ctx, 72, 72, 96, 96, 24);
    ctx.stroke();
    ctx.fillStyle = '#D8B875';
    ctx.font = '800 46px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('13', 120, 137);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '700 40px ' + FONT;
    ctx.fillText('13월의 월급', 192, 116);
    ctx.fillStyle = 'rgba(216,184,117,0.95)';
    ctx.font = '500 26px ' + FONT;
    ctx.fillText('연말정산 역전 계산기 · 2026년 귀속', 192, 152);

    // 시즌 배지
    ctx.fillStyle = 'rgba(216,184,117,0.14)';
    roundRect(ctx, W - 72 - 208, 76, 208, 60, 30);
    ctx.fill();
    ctx.strokeStyle = 'rgba(216,184,117,0.45)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, W - 72 - 208, 76, 208, 60, 30);
    ctx.stroke();
    ctx.fillStyle = '#EBD9B4';
    ctx.font = '600 26px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText((SEASONS[p.season] || SEASONS.dec).label, W - 72 - 104, 115);
    ctx.textAlign = 'left';

    // 큰 문구: 12월에 더 돌려받기
    let size = 96;
    ctx.font = '800 ' + size + 'px ' + FONT;
    while (ctx.measureText(p.lead).width > W - 144 && size > 52) {
      size -= 4;
      ctx.font = '800 ' + size + 'px ' + FONT;
    }
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.fillText(p.lead, 72, 320);

    // 금액
    const sign = p.refund >= 0 ? '+' : '−';
    const amount = sign + compact(Math.abs(p.refund));
    size = 168;
    ctx.font = '800 ' + size + 'px ' + FONT;
    while (ctx.measureText(amount).width > W - 144 && size > 96) {
      size -= 6;
      ctx.font = '800 ' + size + 'px ' + FONT;
    }
    ctx.fillStyle = '#D8B875';
    ctx.fillText(amount, 72, 540);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = '600 44px ' + FONT;
    ctx.fillText('내 13월의 월급', 76, 620);

    // 구분선
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(72, 700);
    ctx.lineTo(W - 72, 700);
    ctx.stroke();

    // 12월에 더
    const deltaText = p.delta === 0
      ? '지금은 더 줄일 세금이 없어요'
      : (p.potential ? '12월에 ' : '12월에 ') + (p.delta > 0 ? '+' : '−') + compact(Math.abs(p.delta)) + (p.potential ? '까지 더 받을 수 있어요' : ' 더 돌려받아요');
    size = 56;
    ctx.font = '700 ' + size + 'px ' + FONT;
    while (ctx.measureText(deltaText).width > W - 144 && size > 34) {
      size -= 2;
      ctx.font = '700 ' + size + 'px ' + FONT;
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(deltaText, 72, 790);

    // 요약 3줄
    const rows = [
      ['총급여', won(p.withSim.gross)],
      ['예상 결정세액', won(p.withSim.determined)],
      ['내 한계세율', YE().pct(p.withSim.marginal)]
    ];
    rows.forEach((r, i) => {
      const y = 900 + i * 96;
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      roundRect(ctx, 72, y - 56, W - 144, 80, 20);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.66)';
      ctx.font = '500 32px ' + FONT;
      ctx.fillText(r[0], 108, y - 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 34px ' + FONT;
      ctx.textAlign = 'right';
      ctx.fillText(r[1], W - 108, y - 4);
      ctx.textAlign = 'left';
    });

    // 푸터
    ctx.fillStyle = 'rgba(216,184,117,0.95)';
    ctx.font = '700 32px ' + FONT;
    ctx.fillText('sw391011-png.github.io/yearend', 72, H - 108);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '500 24px ' + FONT;
    ctx.fillText('참고용 추정 · 실제 금액은 홈택스·회사 정산 기준', 72, H - 62);

    shareBlob = await new Promise((resolve) => {
      if (canvas.toBlob) canvas.toBlob((b) => resolve(b), 'image/png');
      else resolve(null);
    });
  }

  async function openShare() {
    const dlg = $('shareDialog');
    if (!dlg) return;
    dlg.hidden = false;
    if ($('shareStatus')) $('shareStatus').textContent = '이미지를 만드는 중…';
    try {
      await drawShareCard();
      if ($('shareStatus')) $('shareStatus').textContent = shareBlob ? '완성! 저장하거나 공유하세요.' : '이미지를 만들지 못했어요.';
    } catch (e) {
      if ($('shareStatus')) $('shareStatus').textContent = '이미지를 만들지 못했어요: ' + e.message;
    }
  }

  function downloadShare() {
    const canvas = $('shareCanvas');
    if (!canvas) return;
    const p = sharePhrase();
    const name = '13wol-' + Math.abs(p.refund) + '.png';
    if (canvas.toBlob) {
      canvas.toBlob((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }, 'image/png');
    } else {
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = name;
      a.click();
    }
    if ($('shareStatus')) $('shareStatus').textContent = '이미지를 저장했어요. 다운로드 폴더를 확인하세요.';
  }

  async function webShare() {
    const canvas = $('shareCanvas');
    if (!canvas) return;
    let blob = shareBlob;
    if (!blob && canvas.toBlob) blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    if (!blob) { downloadShare(); return; }
    const p = sharePhrase();
    const file = new File([blob], '13wol.png', { type: 'image/png' });
    const text = p.lead + ' · 내 13월의 월급 ' + (p.refund >= 0 ? '+' : '−') + compact(Math.abs(p.refund));
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: '13월의 월급', text: text, url: location.origin + location.pathname });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: '13월의 월급', text: text, url: location.origin + location.pathname });
        return;
      } catch (e) { if (e.name === 'AbortError') return; }
    }
    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text + ' ' + location.origin + location.pathname);
        if ($('shareStatus')) $('shareStatus').textContent = '공유 문구를 복사했어요. 카톡에 붙여넣으세요.';
      } catch (e) { downloadShare(); }
    }
  }

  /* ── 카드 사용액 연간 추정 ─────────────────── */
  function openCardEstimate() {
    const dlg = $('cardEstimateDialog');
    if (!dlg) return;
    dlg.hidden = false;
    const sel = $('estMonths');
    if (sel && !sel.options.length) {
      for (let i = 1; i <= 11; i++) {
        const o = document.createElement('option');
        o.value = String(i);
        o.textContent = i + '월까지 (' + i + '개월)';
        sel.appendChild(o);
      }
      sel.value = '9';
    }
    updateEstPreview();
  }

  function estValue(id) {
    const el = $(id);
    if (!el) return 0;
    return Number((el.value || '').replace(/[^\d]/g, '')) || 0;
  }

  function estAnnual(months) {
    const m = Math.max(1, months || 9);
    return {
      credit: Math.round(estValue('estCredit') * 12 / m),
      debit: Math.round(estValue('estDebit') * 12 / m),
      cash: Math.round(estValue('estCash') * 12 / m),
      market: Math.round(estValue('estMarket') * 12 / m)
    };
  }

  function updateEstPreview() {
    const el = $('estPreview');
    if (!el) return;
    const months = Number($('estMonths') ? $('estMonths').value : 9) || 9;
    const a = estAnnual(months);
    const total = a.credit + a.debit + a.cash + a.market;
    el.innerHTML = '연간 추정: 신용 <strong>' + man(a.credit * 10000) + '</strong> · 체크 <strong>' + man(a.debit * 10000) +
      '</strong> · 현금영수증 <strong>' + man(a.cash * 10000) + '</strong> · 전통시장 <strong>' + man(a.market * 10000) +
      '</strong><br><span class="est-hint">합계 ' + won(total * 10000) + ' · 남은 ' + (12 - months) + '개월을 같은 속도로 쓴다고 가정</span>';
  }

  function applyCardEstimate() {
    const months = Number($('estMonths').value) || 9;
    const a = estAnnual(months);
    const state = YE().getState();
    ['credit', 'debit', 'cash', 'market'].forEach((k) => {
      state[k] = a[k];
      const el = $(k);
      if (el) el.value = a[k] ? new Intl.NumberFormat('ko-KR').format(a[k]) : '';
    });
    YE().notify();
    $('cardEstimateDialog').hidden = true;
    YE().toast(months + '개월 사용액으로 연간 추정해 넣었어요');
  }

  /* ── 홈택스 붙여넣기 파서 ──────────────────── */
  const HM_MAP = [
    { field: 'gross', keys: ['총급여', '과세급여', '급여총액', '총 급여'] },
    { field: 'credit', keys: ['신용카드'] },
    { field: 'debit', keys: ['직불카드', '체크카드', '직불', '체크'] },
    { field: 'cash', keys: ['현금영수증'] },
    { field: 'market', keys: ['전통시장'] },
    { field: 'transit', keys: ['대중교통'] },
    { field: 'culture', keys: ['문화체육', '문화·체육', '체육'] },
    { field: 'savings', keys: ['연금저축'] },
    { field: 'irp', keys: ['IRP', '아이알피'] },
    { field: 'rent', keys: ['월세'] },
    { field: 'medical', keys: ['의료비'] },
    { field: 'edu', keys: ['교육비'] },
    { field: 'donation', keys: ['기부금'] },
    { field: 'insurance', keys: ['보장성'] },
    { field: 'housingSaving', keys: ['청약'] },
    { field: 'growthFund', keys: ['국민성장', '성장펀드'] },
    { field: 'hometaxExpected', keys: ['예상 환급액', '환급액', '돌려받을 세금'] }
  ];

  function parseHometax(text) {
    const found = {};
    text.split(/\n|·|,/).forEach((line) => {
      const clean = line.replace(/\s+/g, ' ').trim();
      if (!clean) return;
      HM_MAP.forEach((m) => {
        if (found[m.field] !== undefined) return;
        const key = m.keys.find((k) => clean.indexOf(k) >= 0);
        if (!key) return;
        const tail = clean.slice(clean.indexOf(key) + key.length);
        const numMatch = tail.match(/([0-9][0-9,\s]{2,})\s*(원)?/);
        if (!numMatch) return;
        const raw = Number(numMatch[1].replace(/[\s,]/g, ''));
        if (!raw) return;
        const won10k = raw >= 100000 ? Math.round(raw / 10000) : raw;
        if (won10k > 0 && won10k < 1000000) found[m.field] = won10k;
      });
    });
    return found;
  }

  function runHometaxParse() {
    const box = $('hometaxPaste');
    const preview = $('hometaxPreview');
    if (!box || !preview) return;
    const found = parseHometax(box.value || '');
    const keys = Object.keys(found);
    if (!keys.length) {
      preview.hidden = false;
      preview.innerHTML = '<p class="paste-none">숫자를 찾지 못했어요. “총급여 48,000,000”처럼 항목 이름과 숫자를 함께 붙여넣어 주세요.</p>';
      return;
    }
    const labels = {
      gross: '총급여', credit: '신용카드', debit: '체크카드', cash: '현금영수증', market: '전통시장',
      transit: '대중교통', culture: '문화·체육', savings: '연금저축', irp: 'IRP', rent: '월세',
      medical: '의료비', edu: '교육비', donation: '기부금', insurance: '보장성보험료',
      housingSaving: '주택청약', growthFund: '국민성장펀드', hometaxExpected: '홈택스 예상 환급액'
    };
    const state = YE().getState();
    preview.hidden = false;
    preview.innerHTML = '<p class="paste-title">이렇게 채울게요 (만원)</p><ul class="paste-list">' +
      keys.map((k) => '<li><span>' + (labels[k] || k) + '</span><strong>' + new Intl.NumberFormat('ko-KR').format(found[k]) + '만원</strong></li>').join('') +
      '</ul><button class="primary-btn" type="button" id="applyHometax">이 값 적용하기</button>';

    $('applyHometax').addEventListener('click', () => {
      keys.forEach((k) => {
        state[k] = found[k];
        const el = $(k);
        if (el) el.value = new Intl.NumberFormat('ko-KR').format(found[k]);
      });
      YE().notify();
      preview.innerHTML = '<p class="paste-title">적용했어요. 화면에서 숫자를 확인하세요.</p>';
      YE().toast('홈택스 숫자를 채웠어요');
    });
  }

  /* ── 시작 ─────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', () => {
    const state = YE().getState();

    // 시즌 버튼
    document.querySelectorAll('[data-season-set]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.season = btn.dataset.seasonSet;
        YE().setState({ season: state.season });
        applySeason();
        YE().notify();
      });
    });

    // 모달 열고 닫기
    const openers = [
      ['openCardEstimate', openCardEstimate],
      ['openShareCard', openShare]
    ];
    openers.forEach(([id, fn]) => { if ($(id)) $(id).addEventListener('click', fn); });
    [['closeCardEstimate', 'cardEstimateDialog'], ['closeShare', 'shareDialog']].forEach(([btn, dlg]) => {
      if ($(btn)) $(btn).addEventListener('click', () => { $(dlg).hidden = true; });
      if ($(dlg)) $(dlg).addEventListener('click', (e) => { if (e.target === $(dlg)) $(dlg).hidden = true; });
    });
    if ($('applyCardEstimate')) $('applyCardEstimate').addEventListener('click', applyCardEstimate);
    if ($('estMonths')) $('estMonths').addEventListener('change', updateEstPreview);
    ['estCredit', 'estDebit', 'estCash', 'estMarket'].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', () => {
        const digits = el.value.replace(/[^\d]/g, '').slice(0, 6);
        el.value = digits ? new Intl.NumberFormat('ko-KR').format(Number(digits)) : '';
        updateEstPreview();
      });
    });
    if ($('downloadShare')) $('downloadShare').addEventListener('click', downloadShare);
    if ($('webShare')) $('webShare').addEventListener('click', webShare);
    if ($('hometaxParse')) $('hometaxParse').addEventListener('click', runHometaxParse);

    // 맞벌이 토글
    if ($('coupleEnabled')) {
      $('coupleEnabled').addEventListener('change', (e) => {
        state.couple.enabled = e.target.checked;
        YE().setState({ couple: state.couple });
        renderCouple();
        updateSharePreview();
      });
    }
    ['spouseGross', 'spouseSavings', 'spouseIrp', 'spouseRent', 'spouseMedical', 'spouseEdu', 'spouseCredit', 'spouseDebit'].forEach((id) => {
      const el = $(id);
      if (!el) return;
      const key = id.replace('spouse', '').toLowerCase();
      el.value = state.couple[key] ? new Intl.NumberFormat('ko-KR').format(state.couple[key]) : '';
      el.addEventListener('input', () => {
        const digits = el.value.replace(/[^\d]/g, '').slice(0, 6);
        el.value = digits ? new Intl.NumberFormat('ko-KR').format(Number(digits)) : '';
        state.couple[key] = digits ? Number(digits) : 0;
        YE().setState({ couple: state.couple });
        renderCouple();
      });
    });

    // 5월 누락 항목
    MAY_FIELDS.forEach(([id, key]) => {
      const el = $(id);
      if (!el) return;
      el.value = state.missed[key] ? new Intl.NumberFormat('ko-KR').format(state.missed[key]) : '';
      el.addEventListener('input', () => {
        const digits = el.value.replace(/[^\d]/g, '').slice(0, 6);
        el.value = digits ? new Intl.NumberFormat('ko-KR').format(Number(digits)) : '';
        state.missed[key] = digits ? Number(digits) : 0;
        YE().setState({ missed: state.missed });
        renderMay();
      });
    });

    // URL 파라미터로 채우기 (?gross=4000&season=dec ...)
    const params = new URLSearchParams(location.search);
    let touched = false;
    if (params.get('season')) { state.season = params.get('season'); touched = true; }
    ['gross', 'credit', 'debit', 'cash', 'market', 'transit', 'culture', 'savings', 'irp', 'rent', 'medical', 'edu', 'donation', 'hometown',
      'children', 'dependents', 'childCredit', 'seniors', 'disabled', 'insurance', 'insuranceDis',
      'housingSaving', 'jeonse', 'mortgage', 'growthFund', 'prevGross', 'prevWithheld'].forEach((k) => {
      const v = params.get(k);
      if (!v) return;
      const n = Number(v);
      if (!isFinite(n)) return;
      state[k] = n;
      const el = $(k);
      if (el && el.tagName === 'INPUT') el.value = new Intl.NumberFormat('ko-KR').format(n);
      const out = $(k + 'Out');
      if (out) out.textContent = n + '명';
      touched = true;
    });
    if (touched) YE().notify();

    applySeason();
    renderCases();

    document.addEventListener('ye:change', () => {
      applySeasonLight();
    });
  });

  function applySeasonLight() {
    const season = currentSeason();
    const state = YE().getState();
    const has = (state.gross || 0) > 0;
    if (season !== 'dec' && $('heroDelta')) {
      const v = YE().compute().total;
      const heroDelta = $('heroDelta');
      heroDelta.textContent = has ? (v >= 0 ? '+' : '−') + compact(Math.abs(v)) : '—';
      heroDelta.className = 'hero-number' + (v < 0 ? ' is-negative' : '') + (has ? '' : ' is-empty');
      $('heroCaption').textContent = has
        ? (season === 'may' ? '5월 경정청구로 돌려받을 수 있는 금액이에요.' : '회사 정산 결과와 비교해 볼 금액이에요.')
        : '총급여를 입력하면 계산이 시작돼요.';
    }
    renderFeb();
    renderMay();
    renderCouple();
    updateSharePreview();
  }

  document.addEventListener('ye:ready', () => {
    // app.js 초기 렌더 후 한 번 더 맞춰요
    applySeason();
  });
})();
