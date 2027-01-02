/* 청년농 되기 — 1분 자격 점검 (입력값은 화면 안에서만 계산하고 저장·전송하지 않음)
   기준: 2026년 각 사업 시행지침의 출생연도 범위를 2027년에 한 해 옮긴 추정. 2027년 공고가 나오면 고칠 것. */
(function () {
  'use strict';
  var Y = 2027; // 판정 기준 사업연도
  // 2026 지침 출생연도 범위 → 2027 추정
  var R = {
    youth: [1986, 2009],     // 영농정착 2026: 1985~2008
    successor: [1977, 2009], // 후계농 2026: 1976~2008
    returnee: [1961, 2009]   // 귀농 2026: 1960.1.1 이후, 만 18세 이상
  };

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function inRange(by, r) { return by >= r[0] && by <= r[1]; }
  function edge(by, r) { return by === r[0] - 1; } // 2026 범위의 마지막 해
  function ageText(by) { return '2027년에 ' + (Y - by) + '세가 되는 해예요'; }

  function judge(v) {
    var by = v.by, list = [];

    // 1. 영농정착지원
    (function () {
      var lv = 'ok', why = [];
      if (by > R.youth[1]) { lv = 'no'; why.push('만 18세가 되는 해부터 신청할 수 있어요.'); }
      else if (edge(by, R.youth)) { lv = 'maybe'; why.push(by + '년생은 2026년 사업의 마지막 출생연도였어요. 2027년 공고의 나이 기준을 꼭 확인해 주세요.'); }
      else if (!inRange(by, R.youth)) { lv = 'no'; why.push('만 40세 미만(2026년 기준 1985~2008년생)이 대상이라 나이 기준을 넘어요.'); }
      if (lv !== 'no') {
        if (v.reg === 'old') { lv = 'no'; why.push('독립경영 3년 이하가 기준이라, 2022년이나 그 전에 경영주로 등록했다면 대상이 아닐 가능성이 커요.'); }
        else if (v.reg === 'none') { why.push('경영체 등록 전인 독립경영 예정자도 신청할 수 있어요. 2026년 선정자는 이듬해 3월 31일까지 독립영농을 시작해야 했어요.'); }
        else if (v.reg === '2023') { why.push('2026년 사업은 2022년 1월 1일 이후 등록자를 받았어요. 2027년엔 2023년 이후 등록자로 한 해 늦춰질 가능성이 커요.'); }
        else { why.push(v.reg + '년 등록이면 독립경영 3년 이하 기준에 들어요. 남은 연차만큼(최장 3년) 받아요.'); }
        if (v.job === 'office') { if (lv === 'ok') lv = 'maybe'; why.push('2026년에는 상근직 재직 중에도 최종 선정 발표 후 농업경영체 등록 전까지 퇴직할 예정이면 신청할 수 있었어요. 2027년 공고에서 요건과 퇴직예정 서약서 등 증빙을 확인하세요. 공고나 선정 전에 미리 퇴직해야 한다는 뜻은 아니에요.'); }
        if (v.job === 'student') { if (lv === 'ok') lv = 'maybe'; why.push('2026년에는 주간 재학·휴학생은 제외였어요. 2027년 개편안 초안은 월 60시간 미만 과정이면 병행을 허용하는 방향이에요.'); }
        if (v.job === 'biz') { if (lv === 'ok') lv = 'maybe'; why.push('2026년에는 본인 명의 사업자등록이 있으면 제외였어요. 개편안은 농외소득 연 4,700만 원 미만이면 허용하는 안을 검토 중이에요.'); }
        why.push('사업장과 거주지가 같은 시·군에 있어야 하고, 세대 건강보험료가 기준(중위소득 140% 수준)을 넘으면 안 되며, 면접 전 병역을 마쳐야 해요.');
      }
      list.push({ lv: lv, name: '청년농업인 영농정착지원', sum: '월 최대 110만 원 · 최장 3년 · 2027년 공고 전', why: why, href: './support.html#settle' });
    })();

    // 2. 후계농 육성자금
    (function () {
      var lv = 'ok', why = [];
      if (by > R.successor[1]) { lv = 'no'; why.push('만 18세가 되는 해부터 신청할 수 있어요.'); }
      else if (edge(by, R.successor)) { lv = 'maybe'; why.push(by + '년생은 2026년 사업의 마지막 출생연도였어요. 2027년 기준을 확인해 주세요.'); }
      else if (!inRange(by, R.successor)) { lv = 'no'; why.push('만 49세까지(2026년 기준 1976~2008년생) 신청할 수 있어요.'); }
      if (lv !== 'no') {
        why.push('영농경력이 없거나 10년 미만이어야 하고, 농업계 학교 졸업이나 시·군이 인정한 농업 교육 이수가 필요해요.');
        if (v.reg === 'old') why.push('2026년 사업은 2017년 이후 경영주로 등록한 사람을 받았어요. 등록 연도를 확인해 주세요.');
        if (v.reg === 'none') why.push('선정 뒤 처음 대출을 받은 날부터 1년 안에 독립경영을 시작해야 해요.');
        why.push('2026년에는 1월 5일~2월 11일 농업e지에서 신청받았어요. 대출 금액은 금융기관 심사로 정해져요.');
      }
      list.push({ lv: lv, name: '후계농업경영인 육성자금', sum: '세대당 최대 5억 원 · 연 1.5% · 5년 거치 20년', why: why, href: './support.html#successor' });
    })();

    // 3. 예비농업인 역량강화
    (function () {
      var lv = 'ok', why = [];
      if (!inRange(by, R.youth) && !edge(by, R.youth)) { lv = 'no'; why.push('만 18~39세가 대상이에요.'); }
      else if (edge(by, R.youth)) { lv = 'maybe'; why.push('나이 기준 경계예요. 모집 공고를 확인해 주세요.'); }
      if (v.reg !== 'none') { lv = 'no'; why.push('농업경영체에 등록하지 않은 예비농업인이 대상이라, 이미 등록했다면 해당하지 않아요.'); }
      if (lv !== 'no') why.push('2027년 새로 생기는 사업이에요. 교육기관은 2027년 1월 25일 선정 예정이고 교육은 3월부터예요. 교육생 모집 공고를 기다려 주세요.');
      list.push({ lv: lv, name: '예비농업인 역량강화 (2027 신설)', sum: '품목 탐색 30시간 · 기초 45시간 · 현장실습 최대 8개월', why: why, href: './support.html#pre' });
    })();

    // 4. 귀농 창업·주택자금
    (function () {
      var lv = 'ok', why = [];
      if (by > R.returnee[1]) { lv = 'no'; why.push('만 18세 이상이 신청할 수 있어요.'); }
      else if (!inRange(by, R.returnee)) { lv = edge(by, R.returnee) ? 'maybe' : 'no'; why.push('만 65세 이하가 기준이에요(주택자금도 같은 기준).'); }
      if (lv !== 'no') {
        if (v.home === 'city') { lv = 'maybe'; why.push('농촌으로 전입하면 신청할 수 있어요. 전입 예정인 해에 사업 신청은 할 수 있지만 자금은 전입한 뒤에 받아요.'); }
        if (v.home === 'moving') why.push('귀농희망자로 신청할 수 있어요. 자금 신청과 대출은 전입한 뒤에 해요.');
        if (v.home === 'moved') why.push('농촌 전입 후 만 6년 안이고, 이사 직전 1년 넘게 농촌 밖에서 살았다면 귀농인으로 신청할 수 있어요.');
        if (v.home === 'rural') { lv = 'maybe'; why.push('원래 농촌에 살았다면 재촌 비농업인(농촌 주민등록 1년 이상, 최근 5년 영농경험 없음)으로 창업자금만 신청할 수 있고 주택자금은 안 돼요.'); }
        why.push('귀농·영농 교육을 8시간 이상 이수해야 하고, 100시간 미만이면 평가에서 최저 등급을 받아요. 시·군에 따라 100시간을 요구하기도 해요.');
      }
      list.push({ lv: lv, name: '귀농 농업창업·주택구입 자금', sum: '창업 3억 원 · 주택 7,500만 원 · 5년 거치 10년', why: why, href: './support.html#return' });
    })();

    // 5. 농지은행 · 청년 농촌보금자리
    (function () {
      var lv = 'ok', why = [];
      if (!inRange(by, R.youth)) { lv = edge(by, R.youth) ? 'maybe' : 'no'; why.push('선임대후매도는 만 39세 이하, 청년 농촌보금자리는 만 40세 미만이 대상이에요.'); }
      if (lv !== 'no') {
        why.push('농지은행 선임대후매도는 농지를 최장 30년 빌려 쓰다 원리금을 다 갚으면 내 땅이 돼요. 농지 취득 이력이 없을수록 우선순위가 높아요.');
        why.push('청년 농촌보금자리는 월 8~25만 원, 보증금 500~2,500만 원 수준의 임대주택이에요. 단지가 있는 시·군에서 입주자를 모집해요.');
      }
      list.push({ lv: lv, name: '농지은행 · 청년 농촌보금자리', sum: '농지 장기 임대 후 매입 · 청년 임대주택', why: why, href: './support.html#land' });
    })();

    // 6. 스마트팜 보육센터 (관심 시)
    if (v.smart) {
      var lvS = inRange(by, R.youth) ? 'ok' : (edge(by, R.youth) ? 'maybe' : 'no');
      list.push({ lv: lvS, name: '스마트팜 청년창업 보육센터', sum: '20개월 교육 · 우수 수료생 임대형 스마트팜 입주', why: lvS === 'no' ? ['만 18~39세가 대상이에요.'] : ['2026년(9기)은 4월 30일~5월 29일 208명을 모집했어요. 해마다 봄에 스마트팜코리아에 공고가 올라와요.', '김제·고흥·상주·밀양 4곳의 혁신밸리에서 교육해요.'], href: './support.html#smart' });
    }

    // 7. 청년창업농 장학금 · 한농대
    if (v.job === 'student' || v.college) {
      var lvC = (by >= 1987 && by <= 2009) ? 'maybe' : 'no';
      list.push({ lv: lvC, name: '청년창업농 장학금', sum: '등록금 전액 + 학업장려금 250만 원', why: lvC === 'no' ? ['2027학년도 1학기는 1987년 1월 1일 이후 출생한 대학생이 대상이에요.'] : ['일반대 3~4학년, 전문대·농업계 대학 1학년 2학기 이상 재학생이 대상이에요. 직전 학기 12학점 이상, 성적 70점 이상이어야 해요.', '2027학년도 1학기 신청은 2027년 1월 5일 17시까지 농어촌희망재단 누리집에서 받아요.', '졸업 후 장학금을 받은 기간만큼 농림축산식품 분야에서 일해야 해요.'], href: './support.html#edu' });
    }
    if (v.college) {
      list.push({ lv: 'maybe', name: '국립한국농수산대학교', sum: '학비·기숙사비 지원 · 2027학년도 570명', why: ['2027학년도 수시 모집은 끝났어요(1차 9월, 2차 10월 접수). 2028학년도 모집요강은 보통 6월쯤 나와요.'], href: './support.html#edu' });
    }

    // 8. 농촌에서 살아보기
    if ((v.tryit || v.home === 'city') && by <= R.youth[1]) {
      list.push({ lv: 'ok', name: '농촌에서 살아보기', sum: '1~8개월 마을에 살며 일과 생활 체험 · 숙소 제공', why: ['이사 전에 지역과 품목을 미리 겪어 볼 수 있어요. 그린대로에서 마을을 골라 신청해요.', '프로그램을 마치면 참가 연수비를 받아요(마을마다 금액이 달라요).'], href: './roadmap.html#step1' });
    }

    var order = { ok: 0, maybe: 1, no: 2 };
    list.sort(function (a, b) { return order[a.lv] - order[b.lv]; });
    return list;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { judge: judge };
  if (typeof document === 'undefined') return;
  var form = document.getElementById('ckForm');
  var out = document.getElementById('ckOut');
  if (!form || !out) return;

  var LABEL = { ok: '알아볼 만해요', maybe: '조건 확인 필요', no: '지금은 어려워요' };

  function render(v, list) {
    var n = list.filter(function (x) { return x.lv === 'ok'; }).length;
    var h = '<p><strong>' + esc(v.by) + '년생</strong>, ' + esc(ageText(v.by)) + '. 바로 알아볼 만한 지원은 <strong>' + n + '개</strong>예요.</p>';
    list.forEach(function (x) {
      h += '<div class="res ' + x.lv + '"><h3><span class="badge">' + LABEL[x.lv] + '</span>' + esc(x.name) + '</h3>' +
        '<p>' + esc(x.sum) + '</p><ul>' + x.why.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' +
        '<p><a href="' + x.href + '">이 지원 자세히 보기</a></p></div>';
    });
    h += '<p class="note">2026년 지침 기준의 참고 판정이에요. 실제 자격은 2027년 시행지침과 시·군 공고, 서류·면접 평가로 정해져요. 궁금한 점은 청년농업인 안내 콜센터(☎1670-0255)나 시·군 농업기술센터에 물어보세요.</p>';
    out.innerHTML = h;
    out.hidden = false;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var byEl = document.getElementById('by');
    var by = parseInt(byEl.value, 10);
    if (!(by >= 1940 && by <= 2015)) {
      out.innerHTML = '<p class="warn" role="alert">태어난 해를 1940~2015 사이 4자리 숫자로 적어 주세요.</p>';
      out.hidden = false;
      byEl.focus();
      return;
    }
    var v = {
      by: by,
      reg: document.getElementById('reg').value,
      job: document.getElementById('job').value,
      home: document.getElementById('home').value,
      smart: document.getElementById('smart').checked,
      college: document.getElementById('college').checked,
      tryit: document.getElementById('try').checked
    };
    render(v, judge(v));
    out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  form.addEventListener('reset', function () { out.hidden = true; out.innerHTML = ''; });
})();
