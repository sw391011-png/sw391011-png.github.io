/* engine.js — 사기 문자 판독 엔진 (통합 구현 v1.0.0)
 * 브라우저 안에서만 실행. 네트워크·fetch·eval·DOM 접근 없음. 순수 함수.
 * 신호 id는 i18n 키(sg.<id>.t / .d)와 1:1로 맞춰져 있다.
 */
window.ScamEngine = (() => {
  "use strict";
  const D = window.SCAM_DATA || {};
  const suffixOnly = new Set(["go.kr","or.kr","ac.kr","gov",".gov.uk",".gouv.fr",".go.jp",".gov.vn",".gov"]);
  const official = new Set((D.officialDomains || []).map(s => s.toLowerCase()).filter(s => !suffixOnly.has(s)));
  const shorteners = new Set((D.shorteners || []).map(s => s.toLowerCase()));
  const tlds = (D.suspiciousTlds || []).map(s => s.toLowerCase());
  const brands = D.brands || [];
  const types = D.types || [];

  const hostMatch = (h, d) => {
    d = String(d || "").toLowerCase().replace(/^\.+/, "");
    if (!h || !d) return false;
    return h === d || h.endsWith("." + d);
  };
  const isOfficialHost = h => {
    for (const d of official) if (hostMatch(h, d)) return true;
    for (const b of brands) for (const d of (b.officialHosts || [])) if (hostMatch(h, d)) return true;
    return false;
  };
  const brandHosts = name => {
    const b = brands.find(x => x.name === name);
    return b ? (b.officialHosts || []).map(s => s.toLowerCase()) : [];
  };

  const W = {
    cred: 30, remote: 35, apk: 35, ipHost: 30, crypto: 30, money: 25, lookalike: 25,
    idcard: 25, shortUrl: 25, threat: 22, impersonate: 20, family: 20, badTld: 20,
    urgency: 18, invest: 18, port: 15, lure: 15, card: 14, wedding: 12, typo: 8, unverifiedUrl: 20, official: 0
  };
  const HIGH = new Set(["cred", "remote", "apk", "ipHost", "crypto", "money", "lookalike", "idcard", "shortUrl", "threat"]);

  const RX = {
    urgency: [/(지금|즉시|당장|긴급|오늘|금일|당일|최종\s*(통보|안내|경고)|마지막\s*안내|기한\s*임박|한도\s*초과|정지\s*예정|당일|24시간\s*내|48시간\s*내)/gi,
      /\d+\s*(분|시간)\s*(이내|안에)/gi,
      /(urgent|immediately|act now|final notice|last warning|within \d+ ?(hours?|days?)|expires?|suspend(ed)?|limit exceeded|today|tonight)/gi],
    threat: [/(법적\s*조치|고소|고발|입건|압류|체납|수사|처벌|구속|영장|동결|계좌\s*정지|이용\s*정지|카드\s*정지|이용이\s*제한|반송|폐기|소멸|자동\s*삭제|이용\s*중단)/gi,
      /(legal action|arrest|penalt(y|ies)|lawsuit|frozen|seized|suspended account|account (will be )?(closed|blocked)|returned|destroyed|deleted automatically)/gi],
    money: [/(입금|송금|이체|보내\s*주세요|보내줘|납부|청구|비용이?\s*청구|결제\s*하)/gi,
      /(보증금|수수료|예치금|선입금|세금|인출\s*비용|해제\s*비용)[^.\n]{0,12}(입금|송금|보내|납부|결제)/gi,
      /(transfer (money|funds)|send (money|payment|funds)|wire transfer|upfront (payment|fee)|pay (the |a )?(fee|deposit)|(fee|fees|charge|charges|deposit)[^.\n]{0,25}(charged|required|due|applies)|payment required)/gi],
    lure: [/(환급|지원금|보조금|당첨|경품|무료|수익\s*보장|원금\s*보장|확정\s*수익|고수익|리딩방|보너스)/gi,
      /(refund|prize|reward|guaranteed (return|profit)|risk[- ]free|bonus|claim your)/gi],
    cred: [/(인증번호|인증\s*코드|보안\s*코드|비밀번호|카드\s*번호|CVC|CVV|OTP|주민등록번호|계좌\s*인증)/gi,
      /(계좌\s*비밀번호|비밀번호를?\s*(입력|알려|보내|변경)|인증번호를?\s*(입력|알려|보내|회신))/gi,
      /(password|verification code|one[- ]time code|card number|cvv|pin (number)?|otp)/gi],
    idcard: [/(신분증|주민등록증|운전면허증|통장\s*사본|통장\s*앞면|명의|가족관계증명서|등본)/gi,
      /(id card|passport|bank statement|proof of identity|aadhaar|ssn|national id)/gi],
    remote: [/(원격\s*(제어|지원|접속|조작)|퀵\s*서포트|퀵서포트|애니데스크|팀뷰어)/gi,
      /(teamviewer|anydesk|quicksupport|rustdesk|remote (access|support|control)|screen sharing app)/gi],
    apk: [/\.apk(\b|[?#])/gi, /(출처를?\s*알\s*수\s*없는\s*앱|보안\s*앱[^.\n]{0,12}설치|인증\s*앱[^.\n]{0,12}설치)/gi,
      /(install (an? )?(app|application) from|unknown sources|sideload)/gi],
    family: [/(엄마|아빠|어머니|아버지|아들|딸)[^.\n]{0,8}(나야|나인데|나다|번호\s*바뀌|폰\s*고장)/gi,
      /((폰|휴대폰|핸드폰|휴대전화)[^.\n]{0,10}(고장|분실|액정|물에|바뀌))|((새|임시|다른)\s*번호로?\s*(연락|저장))/gi,
      /(hi |hey )?(mum|mom|dad)[,.]? it'?s me|my phone (broke|is broken|died)|new number|temporary number/gi],
    impersonate: [/(검찰|경찰|금융감독원|금융위원회|국세청|홈택스|건강보험공단|국민연금|법원|법무부|정부24|한국인터넷진흥원|수사관|담당\s*검사)/g,
      /(prosecutor|police|irs|hmrc|fbi|ftc|social security|medicare|revenue service|customs|interpol)/gi],
    wedding: [/(청첩장|결혼식|예식|부고|빈소|발인|조문|장례|삼가|근조)/g,
      /(wedding invitation|invitation card|funeral|obituary|condolence|memorial service)/gi],
    invest: [/(리딩방|투자\s*(방|금|수익|계좌)|종목\s*추천|선물\s*거래|코인|가상자산|비트코인|원금\s*보장|확정\s*수익)/g,
      /(invest(ment)? (group|room|fund)|trading (group|signal)|guaranteed profit|crypto|bitcoin|forex)/gi],
    crypto: [/(0x[a-f0-9]{30,}|[13][a-km-zA-HJ-NP-Z1-9]{25,34}|(USDT|USDC|BTC|ETH)\s*(지갑|주소|송금))/g,
      /(wallet address|usdt|trc20|erc20)/gi],
    card: [/(카드\s*(정지|해지|승인|결제)|해외\s*결제|이상\s*거래|이상거래|카드사|승인\s*내역)/g,
      /(card (blocked|suspended|declined)|unusual (activity|transaction)|overseas (payment|transaction))/gi],
    typo: [/(귀하의|귀하께서|되었습니다만|바랍니다\s*바랍니다|안녕하십니까\s*고객님|ㅋㅋ|;;)/g,
      /(dear (customer|user|sir\/madam)|kindly (do|note)|please to|do the needful)/gi]
  };

  const mask = t => {
    let s = String(t || "");
    s = s.replace(/(01[016789])[-.\s]?\d{3,4}[-.\s]?(\d{4})/g, "$1-****-$2");
    s = s.replace(/(\d{6})[-.\s]?[1-4]\d{6}/g, "$1-*******");
    s = s.replace(/([\w.+-]+)@([\w-]+\.[\w.]+)/g, (m, a, b) => a.slice(0, 2) + "***@" + b);
    s = s.replace(/(\d{2,6})[-.\s]?(\d{2,6})[-.\s]?(\d{2,7})/g, (m, a, b, c) => (a + b + c).length >= 10 ? a + "-****-" + c : m);
    s = s.replace(/(계좌|account)\s*(번호)?\s*[:：]?\s*(\d{6,14})/gi, (m, k, n, d) => k + " " + (n || "") + " " + d.slice(0, 2) + "-****-" + d.slice(-3));
    return s;
  };

  const URLRX = /((?:https?:\/\/|hxxps?:\/\/|www\.)[^\s<>"'`]+|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,12})(?::\d{1,5})?(?:\/[^\s<>"'`]*)?)/gi;

  const parseHost = raw => {
    const clean = String(raw).replace(/[),.;!?'"”’]+$/, "");
    try { const u = new URL(/^https?:\/\//i.test(clean) ? clean : "https://" + clean); return { raw: clean, host: u.hostname.toLowerCase(), port: u.port, path: u.pathname }; }
    catch (e) { return null; }
  };

  const lev = (a, b) => {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const m = a.length, n = b.length, d = [];
    for (let i = 0; i <= m; i++) d[i] = [i];
    for (let j = 0; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  };

  const TYPE_KEYS = {
    delivery: /(택배|운송장|배송|반송|집하|등기|parcel|package|delivery|shipment|courier)/i,
    wedding: /(청첩장|결혼식|예식|wedding|invitation)/i,
    obituary: /(부고|빈소|발인|조문|장례|obituary|funeral|condolence)/i,
    authority: /(검찰|경찰|수사|금융감독원|명의도용|대포통장|prosecutor|police|investigation)/i,
    tax: /(국세청|홈택스|종합소득세|가산금|세금|환급금|tax|irs|hmrc)/i,
    family: /(엄마|아빠|어머니|아버지|나야|번호\s*바뀌|mum|mom|dad|new number)/i,
    secondhand: /(중고|안전결제|거래\s*오류|보증금|당근|번개|marketplace|escrow|second[- ]hand|item you|secure payment|transaction error)/i,
    card: /(카드\s*(정지|해지|승인|결제|사)|카드사|승인\s*내역|이상\s*거래|이상거래|해외\s*결제|은행\s*보안|card (alert|blocked|suspended|payment)|unusual (activity|transaction)|overseas (payment|transaction)|bank (alert|security))/i,
    subsidy: /(지원금|환급|보조금|건강보험|본인부담금|정부24|benefit|refund|grant|subsidy)/i,
    invest: /(리딩방|투자|수익|종목|코인|선물거래|investment|trading|crypto)/i
  };

  function analyze(input) {
    const raw = String(input || "").slice(0, 20000);
    const text = raw.replace(/\u200b|\u200c|\u200d|\ufeff/g, "").replace(/hxxps?:\/\//gi, m => m.replace("xx", "tt"));
    const found = new Map();
    const add = (id, ev) => {
      if (!found.has(id)) found.set(id, { id, weight: W[id], severity: HIGH.has(id) ? "high" : (W[id] >= 18 ? "mid" : "low"), evidence: [] });
      const rec = found.get(id);
      if (ev) { const e = String(ev).trim().slice(0, 40); if (e && !rec.evidence.includes(e) && rec.evidence.length < 3) rec.evidence.push(e); }
    };

    // --- URL 분석
    const urls = [], seen = new Set();
    let allOfficial = true;
    const rawUrls = text.match(URLRX) || [];
    for (const r of rawUrls) {
      const p = parseHost(r);
      if (!p || p.host.indexOf(".") < 0) { allOfficial = false; add("unverifiedUrl", ""); continue; }
      if (seen.has(p.raw)) continue;
      seen.add(p.raw);
      const flags = [];
      const off = isOfficialHost(p.host);
      if (!off) {
        allOfficial = false;
        add("unverifiedUrl", p.host);
        if (shorteners.has(p.host)) { flags.push("shortUrl"); add("shortUrl", p.host); }
        if (/^(\d{1,3}\.){3}\d{1,3}$/.test(p.host)) { flags.push("ipHost"); add("ipHost", p.host); }
        if (tlds.some(t => p.host.endsWith(t))) { flags.push("badTld"); add("badTld", p.host); }
        if (p.port && p.port !== "80" && p.port !== "443") { flags.push("port"); add("port", p.host + ":" + p.port); }
        if (/\.apk(\b|[?#])/i.test(p.raw)) { flags.push("apk"); add("apk", p.host + "/…apk"); }
        // 브랜드 유사 도메인
        for (const b of brands) {
          for (const h of (b.officialHosts || [])) {
            const core = h.split(".")[0];
            if (core.length < 3) continue;
            const labels = p.host.split(".").slice(0, -1);
            for (const lb of labels) {
              const bare = lb.replace(/[-_]/g, "");
              if (bare !== core && (lev(bare, core) <= 1 || (bare.includes(core) && bare.length <= core.length + 4))) {
                flags.push("lookalike"); add("lookalike", p.host + " ≠ " + h);
              }
            }
          }
        }
        // 사칭: 본문에 브랜드 이름 + 공식 호스트 불일치
        for (const b of brands) {
          const names = [b.name].concat(b.aliases || []);
          const hit = names.some(n => n && n.length > 1 && text.toLowerCase().indexOf(String(n).toLowerCase()) >= 0);
          if (!hit) continue;
          {
            const ok = (b.officialHosts || []).some(h => hostMatch(p.host, h) || p.host.endsWith("." + h));
            if (!ok && /[가-힣]/.test(b.name)) { add("impersonate", p.host + " ≠ " + b.name); }
            else if (!ok && /^[A-Za-z]/.test(b.name) && b.name.length > 4) { add("impersonate", p.host + " ≠ " + b.name); }
          }
        }
      }
      if (urls.length < 5) urls.push({ raw: p.raw, host: p.host, official: off, flags });
    }
    if (!rawUrls.length && /https?:\/\//i.test(text)) add("unverifiedUrl", "");
    if (allOfficial && urls.length) add("official", urls[0].host);

    // --- 문구 신호
    for (const id in RX) {
      if (id === "impersonate" && found.has("impersonate")) continue;
      for (const re of RX[id]) {
        re.lastIndex = 0;
        const m = re.exec(text);
        if (m) { add(id, (m[0] || "").replace(/\s+/g, " ")); break; }
      }
    }

    // --- 점수
    let score = 0;
    for (const [id, rec] of found) score += rec.weight;
    score = Math.max(0, Math.min(100, Math.round(score)));
    const level = score >= 80 ? "danger" : score >= 50 ? "suspicious" : score >= 20 ? "caution" : "safe";

    const signals = [...found.values()].sort((a, b) => b.weight - a.weight).slice(0, 8);

    // --- 유형 추정
    let typeId = null, best = 0;
    for (const t of types) {
      const re = TYPE_KEYS[t.id]; if (!re) continue;
      const hits = (text.match(new RegExp(re.source, "gi")) || []).length;
      const s = hits + (signals.some(x => x.id === t.id) ? 1 : 0);
      if (hits > 0 && s > best) { best = s; typeId = t.id; }
    }

    return { score, level, signals, urls, typeId, redacted: mask(raw) };
  }

  return { analyze, mask, version: "1.0.1" };
})();
