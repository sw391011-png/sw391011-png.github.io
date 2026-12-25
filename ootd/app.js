/* 오늘 뭐 입지 — app.js
   날씨: 기상청_단기예보 조회서비스 (공공데이터포털, 공공저작물 제1유형)
         초단기실황(getUltraSrtNcst) + 단기예보(getVilageFcst)
   지역 검색: OpenStreetMap Nominatim
   모든 계산은 브라우저에서 하고, 저장하는 값은 설정 3가지와 마지막 지역뿐입니다. */
(function () {
  "use strict";

  var STORE_KEY = "ootd_prefs_v1";
  var KMA_API = "https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0";
  var KMA_KEY = "3c8d9799e9d4adae0281cf8539f4e8c6ea48cbf7f983bafd7b8cd1876e469398";
  var API_OSM = "https://nominatim.openstreetmap.org/search";

  var CITIES = [
    { name: "서울특별시", label: "서울", lat: 37.5665, lon: 126.9780 },
    { name: "인천광역시", label: "인천", lat: 37.4563, lon: 126.7052 },
    { name: "부천시", label: "부천", lat: 37.5034, lon: 126.7660 },
    { name: "수원시", label: "수원", lat: 37.2636, lon: 127.0286 },
    { name: "성남시", label: "성남", lat: 37.4200, lon: 127.1267 },
    { name: "부산광역시", label: "부산", lat: 35.1796, lon: 129.0756 },
    { name: "울산광역시", label: "울산", lat: 35.5384, lon: 129.3114 },
    { name: "대구광역시", label: "대구", lat: 35.8714, lon: 128.6014 },
    { name: "대전광역시", label: "대전", lat: 36.3504, lon: 127.3845 },
    { name: "광주광역시", label: "광주", lat: 35.1595, lon: 126.8526 },
    { name: "제주특별자치도", label: "제주", lat: 33.4996, lon: 126.5312 },
    { name: "청주시", label: "청주", lat: 36.6424, lon: 127.4890 },
    { name: "전주시", label: "전주", lat: 35.8242, lon: 127.1480 },
    { name: "춘천시", label: "춘천", lat: 37.8813, lon: 127.7300 },
    { name: "강릉시", label: "강릉", lat: 37.7519, lon: 128.8761 }
  ];

  /* 8구간 — 체감온도(보정 후) 기준 */
  var BANDS = [
    {
      max: 4, key: "freeze", range: "4° 이하", mood: "많이 추워요",
      tip: "열이 빠져나가는 머리·목·손을 막는 게 핵심이에요.",
      palette: ["#22324d", "#8d9bb5", "#eaeef6"],
      cloth: { outer: "longpadding", outerColor: "#2b3a55", sleeve: "long" },
      guide: { top: "두꺼운 니트·발열 내의", bottom: "기모 바지·내복", outer: "롱패딩, 목도리·장갑·털모자" },
      items: {
        casual: { outer: "롱패딩", top: "기모 맨투맨+발열 내의", bottom: ["기모 청바지", "기모 청바지·스커트"], shoes: "방한 부츠" },
        office: { outer: "울 코트+목도리", top: "두꺼운 니트+발열 내의", bottom: ["기모 슬랙스", "기모 슬랙스"], shoes: "앵클 부츠" },
        sport: { outer: "방풍 패딩 재킷", top: "기능성 긴팔+플리스", bottom: ["기모 트레이닝 팬츠", "기모 트레이닝 팬츠"], shoes: "방한 러닝화" }
      }
    },
    {
      max: 9, key: "cold", range: "5~9°", mood: "추워요",
      tip: "니트 한 장보다 얇은 이너를 받쳐 입으면 덜 부해요.",
      palette: ["#33415c", "#a3b1c6", "#f1f4f9"],
      cloth: { outer: "padding", outerColor: "#3a4a66", sleeve: "long" },
      guide: { top: "니트·기모 맨투맨", bottom: "기모 바지·두꺼운 청바지", outer: "코트·경량패딩, 목도리" },
      items: {
        casual: { outer: "경량패딩", top: "맨투맨+히트텍", bottom: ["기모 청바지", "기모 청바지·스커트"], shoes: "앵클 부츠" },
        office: { outer: "싱글 코트", top: "니트+셔츠", bottom: ["두께 있는 슬랙스", "두께 있는 슬랙스"], shoes: "앵클 부츠" },
        sport: { outer: "바람막이+플리스", top: "기능성 긴팔", bottom: ["기모 트레이닝 팬츠", "기모 트레이닝 팬츠"], shoes: "러닝화" }
      }
    },
    {
      max: 13, key: "chilly", range: "10~13°", mood: "쌀쌀해요",
      tip: "바람을 막는 겉옷이 같은 온도에서도 훨씬 따뜻해요.",
      palette: ["#3f5b52", "#a9bfae", "#f3efe4"],
      cloth: { outer: "jacket", outerColor: "#43584f", sleeve: "long" },
      guide: { top: "니트·맨투맨·후드티", bottom: "청바지·두께 있는 면바지", outer: "재킷·트렌치코트, 얇은 스카프" },
      items: {
        casual: { outer: "데님·코치 재킷", top: "니트·맨투맨", bottom: ["청바지", "청바지·스커트"], shoes: "스니커즈" },
        office: { outer: "트렌치코트", top: "셔츠+얇은 니트", bottom: ["슬랙스", "와이드 슬랙스"], shoes: "로퍼" },
        sport: { outer: "경량 바람막이", top: "기능성 긴팔", bottom: ["트레이닝 팬츠", "트레이닝 팬츠"], shoes: "러닝화" }
      }
    },
    {
      max: 17, key: "cool", range: "14~17°", mood: "선선해요",
      tip: "낮에 벗기 쉬운 겹쳐입기가 실패가 적어요.",
      palette: ["#4a5a7a", "#c2b6a3", "#f7f3ea"],
      cloth: { outer: "cardigan", outerColor: "#5a6a86", sleeve: "long" },
      guide: { top: "긴팔 티·얇은 니트·셔츠", bottom: "청바지·면바지", outer: "가디건·얇은 재킷·바람막이" },
      items: {
        casual: { outer: "가디건", top: "긴팔 티·얇은 니트", bottom: ["청바지", "청바지·스커트"], shoes: "스니커즈" },
        office: { outer: "얇은 재킷·블레이저", top: "셔츠", bottom: ["슬랙스", "와이드 슬랙스"], shoes: "로퍼" },
        sport: { outer: "얇은 바람막이", top: "긴팔 기능성", bottom: ["트레이닝 팬츠", "트레이닝 팬츠"], shoes: "러닝화" }
      }
    },
    {
      max: 21, key: "mild", range: "18~21°", mood: "쾌적해요",
      tip: "햇볕이 좋아도 바람 부는 날엔 한 겹 더 입으세요.",
      palette: ["#3d6f8e", "#bcd3de", "#f6f4ec"],
      cloth: { outer: "shirt", outerColor: "#6e92ab", sleeve: "long" },
      guide: { top: "긴팔 티·얇은 셔츠", bottom: "청바지·면바지", outer: "얇은 셔츠·가디건 (아침·저녁용)" },
      items: {
        casual: { outer: "얇은 셔츠", top: "긴팔 티·반팔 티", bottom: ["면바지", "면바지·스커트"], shoes: "스니커즈" },
        office: { outer: "얇은 가디건", top: "셔츠", bottom: ["슬랙스", "와이드 슬랙스"], shoes: "로퍼" },
        sport: { outer: "없음", top: "반팔 기능성", bottom: ["반바지·트레이닝", "반바지·트레이닝"], shoes: "러닝화" }
      }
    },
    {
      max: 24, key: "warm", range: "22~24°", mood: "따뜻해요",
      tip: "해가 지면 2~3° 떨어져요. 저녁 약속이면 얇은 겉옷을 챙기세요.",
      palette: ["#2f6f8f", "#9dc6d6", "#fbf6ea"],
      cloth: { outer: "none", outerColor: "#7fb0c4", sleeve: "short" },
      guide: { top: "반팔 티·얇은 셔츠", bottom: "청바지·면바지·슬랙스", outer: "저녁용 얇은 겉옷" },
      items: {
        casual: { outer: "없음", top: "반팔 티", bottom: ["청바지·면바지", "청바지·스커트"], shoes: "스니커즈" },
        office: { outer: "얇은 가디건", top: "반팔·얇은 셔츠", bottom: ["슬랙스", "와이드 슬랙스"], shoes: "로퍼" },
        sport: { outer: "없음", top: "반팔 기능성", bottom: ["반바지", "반바지"], shoes: "러닝화" }
      }
    },
    {
      max: 27, key: "hot", range: "25~27°", mood: "더워요",
      tip: "옷 두께보다 소재가 중요해요. 땀이 잘 마르는 옷이 편해요.",
      palette: ["#2f7f8c", "#a8d8d2", "#fdf4e3"],
      cloth: { outer: "none", outerColor: "#8cc6c0", sleeve: "short" },
      guide: { top: "반팔 티·린넨 셔츠", bottom: "얇은 면·린넨 바지", outer: "겉옷 필요 없음 · 선크림" },
      items: {
        casual: { outer: "없음", top: "반팔 티·린넨 셔츠", bottom: ["얇은 면바지·반바지", "얇은 면바지·스커트"], shoes: "스니커즈" },
        office: { outer: "없음", top: "얇은 셔츠·블라우스", bottom: ["린넨 슬랙스", "린넨 와이드 슬랙스"], shoes: "로퍼" },
        sport: { outer: "없음", top: "민소매·반팔 기능성", bottom: ["반바지", "반바지"], shoes: "러닝화" }
      }
    },
    {
      max: 99, key: "scorch", range: "28° 이상", mood: "무더워요",
      tip: "실내 냉방이 센 곳에 오래 있다면 얇은 겉옷 하나를 가방에 넣어 두세요.",
      palette: ["#2b8f9b", "#ffe0a3", "#fff8e6"],
      cloth: { outer: "none", outerColor: "#9adbd3", sleeve: "short" },
      guide: { top: "민소매·반팔·린넨", bottom: "반바지·얇은 바지", outer: "겉옷 필요 없음 · 선크림·양산" },
      items: {
        casual: { outer: "없음", top: "민소매·반팔", bottom: ["린넨 반바지", "린넨 반바지·스커트"], shoes: "샌들" },
        office: { outer: "실내용 얇은 겉옷", top: "린넨 셔츠·블라우스", bottom: ["통 넓은 슬랙스", "통 넓은 슬랙스"], shoes: "로퍼" },
        sport: { outer: "없음", top: "민소매 기능성", bottom: ["반바지", "반바지"], shoes: "러닝화" }
      }
    }
  ];

  var state = {
    lat: CITIES[0].lat, lon: CITIES[0].lon,
    name: CITIES[0].name, label: CITIES[0].label,
    source: "default",
    prefs: { cold: 0, heat: 0, style: "casual", gender: "m", depart: 8, "return": 19 },
    kma: null, grid: null,
    timeKey: "am", dayIdx: 1,
    loading: false, err: null
  };

  /* ───────── 유틸 ───────── */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function round(n) { return Math.round(n); }
  function num(n) { return (typeof n === "number" && isFinite(n)) ? n : null; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  /* 받침에 따라 ‘을/를’ 고르기 */
  function josaEul(word) {
    var s = String(word == null ? "" : word).replace(/[\s.,!~]+$/, "");
    var ch = s.charCodeAt(s.length - 1);
    if (!(ch >= 0xac00 && ch <= 0xd7a3)) return "을";
    return ((ch - 0xac00) % 28) ? "을" : "를";
  }

  function toast(msg) {
    var t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("on"); }, 2200);
  }

  function savePrefs() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ prefs: state.prefs, loc: { lat: state.lat, lon: state.lon, name: state.name, label: state.label, source: state.source } })); }
    catch (e) { /* 저장 실패는 화면에 영향 없음 */ }
  }
  function loadPrefs() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (o && o.prefs) {
        var s = o.prefs;
        if (typeof s.cold !== "number") s.cold = typeof s.sens === "number" && s.sens <= 0 ? s.sens : 0;
        if (typeof s.heat !== "number") s.heat = typeof s.sens === "number" && s.sens >= 0 ? s.sens : 0;
        if ([-2, 0, 1].indexOf(s.cold) < 0) s.cold = 0;
        if ([-1, 0, 2].indexOf(s.heat) < 0) s.heat = 0;
        if (["casual", "office", "sport"].indexOf(s.style) < 0) s.style = "casual";
        if (["m", "f"].indexOf(s.gender) < 0) s.gender = "m";
        if (!(s.depart >= 0 && s.depart <= 23)) s.depart = 8;
        if (!(s["return"] >= 0 && s["return"] <= 23)) s["return"] = 19;
        state.prefs = { cold: s.cold, heat: s.heat, style: s.style, gender: s.gender, depart: s.depart, "return": s["return"] };
      }
      if (o && o.loc && isFinite(o.loc.lat) && isFinite(o.loc.lon)) {
        state.lat = o.loc.lat; state.lon = o.loc.lon;
        state.name = o.loc.name || "현재 위치";
        state.label = o.loc.label || state.name;
        state.source = o.loc.source || "saved";
      }
    } catch (e) { /* 무시 */ }
  }

  /* ───────── 날씨 코드·지수 ───────── */
  /* 강수형태 PTY: 0없음 1비 2비/눈 3눈 4소나기 5빗방울 6빗방울·눈날림 7눈날림 / 하늘상태 SKY: 1맑음 3구름많음 4흐림 */
  function isNightHour(h) { return h != null && (h < 6 || h >= 19); }
  function condInfo(pty, sky, hour) {
    var night = isNightHour(hour);
    var p = num(pty) == null ? 0 : num(pty);
    if (p === 1) return { icon: "🌧️", text: "비" };
    if (p === 2) return { icon: "🌨️", text: "비 또는 눈" };
    if (p === 3) return { icon: "🌨️", text: "눈" };
    if (p === 4) return { icon: "🌦️", text: "소나기" };
    if (p === 5) return { icon: "🌦️", text: "빗방울" };
    if (p === 6) return { icon: "🌧️", text: "빗방울·눈날림" };
    if (p === 7) return { icon: "🌨️", text: "눈날림" };
    var s = num(sky);
    if (s === 1) return { icon: night ? "🌙" : "☀️", text: "맑음" };
    if (s === 3) return { icon: night ? "☁️" : "⛅", text: "구름 많음" };
    if (s === 4) return { icon: "☁️", text: "흐림" };
    return { icon: night ? "🌙" : "🌤️", text: "맑은 편" };
  }
  function windLabel(ms) {
    if (num(ms) == null) return "--";
    if (ms < 4) return "약함";
    if (ms < 9) return "보통";
    if (ms < 14) return "강함";
    return "매우 강함";
  }

  /* ───────── 체감온도 (기상청 산출식) ─────────
     겨울(10~4월, 기온 10℃ 이하·풍속 1.3m/s 이상): 13.12 + 0.6215Ta − 11.37V^0.16 + 0.3965V^0.16Ta  (V: km/h)
     여름(5~9월, 기온 27℃ 이상): −0.2442 + 0.55399Tw + 0.45535Ta − 0.0022Tw² + 0.00278TwTa + 3.0  (Tw: Stull 습구온도)
     그 밖에는 기온을 그대로 체감온도로 봅니다. */
  function stullWetBulb(t, rh) {
    return t * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) +
      Math.atan(t + rh) - Math.atan(rh - 1.676331) +
      0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) - 4.686035;
  }
  function feelsLike(t, wind, rh, month) {
    var ta = num(t);
    if (ta == null) return null;
    var m = month == null ? kst().getUTCMonth() + 1 : month;
    var ws = num(wind), humidity = num(rh);
    if (ta <= 10 && ws != null && ws >= 1.3) {
      var v = ws * 3.6;
      var chill = 13.12 + 0.6215 * ta - 11.37 * Math.pow(v, 0.16) + 0.3965 * Math.pow(v, 0.16) * ta;
      return chill > ta ? ta : chill;
    }
    if (m >= 5 && m <= 9 && ta >= 27 && humidity != null) {
      var tw = stullWetBulb(ta, humidity);
      return -0.2442 + 0.55399 * tw + 0.45535 * ta - 0.0022 * tw * tw + 0.00278 * tw * ta + 3.0;
    }
    return ta;
  }

  /* ───────── 기상청 격자 변환 (dfs_xy_conv) ───────── */
  var GRID = { RE: 6371.00877, GRID: 5.0, SLAT1: 30.0, SLAT2: 60.0, OLON: 126.0, OLAT: 38.0, XO: 43, YO: 136 };
  function dfsXyConv(lat, lon) {
    var DEGRAD = Math.PI / 180.0;
    var re = GRID.RE / GRID.GRID;
    var slat1 = GRID.SLAT1 * DEGRAD, slat2 = GRID.SLAT2 * DEGRAD;
    var olon = GRID.OLON * DEGRAD, olat = GRID.OLAT * DEGRAD;
    var sn = Math.tan(Math.PI * 0.25 + slat2 * 0.5) / Math.tan(Math.PI * 0.25 + slat1 * 0.5);
    sn = Math.log(Math.cos(slat1) / Math.cos(slat2)) / Math.log(sn);
    var sf = Math.tan(Math.PI * 0.25 + slat1 * 0.5);
    sf = Math.pow(sf, sn) * Math.cos(slat1) / sn;
    var ro = Math.tan(Math.PI * 0.25 + olat * 0.5);
    ro = re * sf / Math.pow(ro, sn);
    var ra = Math.tan(Math.PI * 0.25 + lat * DEGRAD * 0.5);
    ra = re * sf / Math.pow(ra, sn);
    var theta = lon * DEGRAD - olon;
    if (theta > Math.PI) theta -= 2.0 * Math.PI;
    if (theta < -Math.PI) theta += 2.0 * Math.PI;
    theta *= sn;
    return {
      nx: Math.floor(ra * Math.sin(theta) + GRID.XO + 0.5),
      ny: Math.floor(ro - ra * Math.cos(theta) + GRID.YO + 0.5)
    };
  }

  /* ───────── 기상청 시각·발표시간 ───────── */
  var KST_MS = 9 * 3600 * 1000;
  function kst(ms) { return new Date((ms == null ? Date.now() : ms) + KST_MS); }
  function kstHour() { return kst().getUTCHours(); }
  function kstYmd(offset) {
    var d = kst(Date.now() + (offset || 0) * 86400000);
    return "" + d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate());
  }
  /* 초단기실황은 매시 정각 자료를 40분쯤 뒤에 제공 → 45분 전 시각을 기준으로 */
  function ncstBase(ms) {
    var d = kst(ms - 45 * 60000);
    return {
      date: "" + d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()),
      time: pad(d.getUTCHours()) + "00"
    };
  }
  /* 단기예보는 02·05·08·11·14·17·20·23시 발표(발표 10분 뒤 제공) → 20분 전 시각 기준 최근 발표분 */
  var FCST_SLOTS = [2, 5, 8, 11, 14, 17, 20, 23];
  function vilageBase(ms) {
    var d = kst(ms - 20 * 60000);
    var h = d.getUTCHours(), pick = null;
    for (var i = 0; i < FCST_SLOTS.length; i++) if (FCST_SLOTS[i] <= h) pick = FCST_SLOTS[i];
    if (pick == null) {
      var p = new Date(d.getTime() - 86400000);
      return { date: "" + p.getUTCFullYear() + pad(p.getUTCMonth() + 1) + pad(p.getUTCDate()), time: "2300" };
    }
    return { date: "" + d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()), time: pad(pick) + "00" };
  }

  function kmaGet(op, base, rows) {
    var url = KMA_API + "/" + op + "?serviceKey=" + KMA_KEY +
      "&pageNo=1&numOfRows=" + rows + "&dataType=JSON" +
      "&base_date=" + base.date + "&base_time=" + base.time +
      "&nx=" + state.grid.nx + "&ny=" + state.grid.ny;
    return fetchJSON(url, 15000).then(function (j) {
      var head = j && j.response && j.response.header;
      if (!head || String(head.resultCode) !== "00") {
        throw new Error("kma " + (head ? head.resultCode + " " + head.resultMsg : "응답 형식 오류"));
      }
      var items = j.response.body && j.response.body.items && j.response.body.items.item;
      if (!items) return [];
      return Array.isArray(items) ? items : [items];
    });
  }
  /* 직전 발표분이 아직 안 올라왔을 때 한 시간 앞 발표분으로 한 번 더 시도합니다. */
  function kmaGetSafe(op, baseFn, rows) {
    return kmaGet(op, baseFn(Date.now()), rows).catch(function () {
      return kmaGet(op, baseFn(Date.now() - 70 * 60000), rows);
    });
  }

  function fnum(v) { var n = parseFloat(v); return isFinite(n) ? n : null; }

  function parseNcst(items) {
    if (!items || !items.length) throw new Error("kma empty");
    var o = {};
    items.forEach(function (it) { o[it.category] = it.obsrValue; });
    return {
      date: String(items[0].baseDate), time: String(items[0].baseTime),
      temp: fnum(o.T1H), hum: fnum(o.REH), wind: fnum(o.WSD),
      pty: fnum(o.PTY), rn1: fnum(o.RN1), vec: fnum(o.VEC)
    };
  }

  function parseFcst(items) {
    var byDate = {}, base = null;
    (items || []).forEach(function (it) {
      var dk = String(it.fcstDate), tk = String(it.fcstTime).slice(0, 2) + "00";
      var day = byDate[dk] || (byDate[dk] = {});
      var ser = day[it.category] || (day[it.category] = {});
      ser[tk] = it.fcstValue;
      if (!base) base = { date: String(it.baseDate), time: String(it.baseTime) };
    });
    return { byDate: byDate, base: base };
  }

  function nearestKey(ser, hour, maxGap) {
    if (!ser) return null;
    var limit = maxGap == null ? 13 : maxGap;
    var best = null, gap = limit + 0.001;
    for (var k in ser) {
      if (!Object.prototype.hasOwnProperty.call(ser, k)) continue;
      var d = Math.abs(parseInt(k, 10) / 100 - hour);
      if (d < gap) { gap = d; best = k; }
    }
    return best;
  }
  function pickAt(ser, key) {
    if (!ser) return null;
    if (ser[key] != null) return fnum(ser[key]);
    var k = nearestKey(ser, parseInt(key, 10) / 100);
    return k == null ? null : fnum(ser[k]);
  }
  function dayBucket(dateKey) {
    return (state.kma && state.kma.fcst && state.kma.fcst.byDate[dateKey]) || null;
  }
  function slotAt(dateKey, hour, maxGap) {
    var day = dayBucket(dateKey);
    if (!day || !day.TMP) return null;
    var k = nearestKey(day.TMP, hour, maxGap);
    if (!k) return null;
    var t = fnum(day.TMP[k]);
    if (t == null) return null;
    return {
      key: k, hour: parseInt(k, 10) / 100, temp: t,
      pop: pickAt(day.POP, k), pty: pickAt(day.PTY, k), sky: pickAt(day.SKY, k),
      reh: pickAt(day.REH, k), wsd: pickAt(day.WSD, k)
    };
  }

  var PTY_ORDER = [3, 2, 1, 4, 6, 7, 5];
  function dayStat(offset) {
    var dateKey = kstYmd(offset);
    var day = dayBucket(dateKey);
    if (!day || !day.TMP) return null;
    var month = parseInt(dateKey.slice(4, 6), 10);
    var temps = [], appMax = null, appMin = null, pop = null, windMax = null;
    var ptySeen = {};
    for (var k in day.TMP) {
      if (!Object.prototype.hasOwnProperty.call(day.TMP, k)) continue;
      var t = fnum(day.TMP[k]);
      if (t == null) continue;
      temps.push(t);
      var a = feelsLike(t, pickAt(day.WSD, k), pickAt(day.REH, k), month);
      if (a != null) {
        appMax = appMax == null ? a : Math.max(appMax, a);
        appMin = appMin == null ? a : Math.min(appMin, a);
      }
      var p = pickAt(day.POP, k);
      if (p != null) pop = pop == null ? p : Math.max(pop, p);
      var ty = pickAt(day.PTY, k);
      if (ty != null && ty > 0) ptySeen[ty] = true;
      var w = pickAt(day.WSD, k);
      if (w != null) windMax = windMax == null ? w : Math.max(windMax, w);
    }
    if (!temps.length) return null;
    var lo = Math.min.apply(null, temps), hi = Math.max.apply(null, temps);
    var tmn = day.TMN ? fnum(firstVal(day.TMN)) : null;
    var tmx = day.TMX ? fnum(firstVal(day.TMX)) : null;
    if (tmn != null) lo = Math.min(lo, tmn);
    if (tmx != null) hi = Math.max(hi, tmx);
    var pty = null;
    for (var i = 0; i < PTY_ORDER.length; i++) if (ptySeen[PTY_ORDER[i]]) { pty = PTY_ORDER[i]; break; }
    var mid = slotAt(dateKey, 12, 4) || slotAt(dateKey, 15, 4) || slotAt(dateKey, 12);
    return {
      dateKey: dateKey, month: month, max: hi, min: lo,
      appMax: appMax == null ? hi : appMax, appMin: appMin == null ? lo : appMin,
      pop: pop, pty: pty, sky: mid ? mid.sky : null,
      windMax: windMax, tmn: tmn, tmx: tmx
    };
  }
  function firstVal(ser) {
    for (var k in ser) if (Object.prototype.hasOwnProperty.call(ser, k)) return ser[k];
    return null;
  }
  /* 앞으로 hours 시간 안의 최대 강수확률 */
  function popMaxNext(hours) {
    var end = hours || 12, startH = kstHour(), res = null;
    for (var off = 0; off <= 1; off++) {
      var day = dayBucket(kstYmd(off));
      if (!day || !day.POP) continue;
      for (var k in day.POP) {
        if (!Object.prototype.hasOwnProperty.call(day.POP, k)) continue;
        var ahead = off * 24 + parseInt(k, 10) / 100 - startH;
        if (ahead < 0 || ahead > end) continue;
        var v = fnum(day.POP[k]);
        if (v != null) res = res == null ? v : Math.max(res, v);
      }
    }
    return res;
  }

  /* ───────── 코디 엔진 ───────── */
  function bandOf(t) {
    for (var i = 0; i < BANDS.length; i++) if (t <= BANDS[i].max) return BANDS[i];
    return BANDS[BANDS.length - 1];
  }
  function effTemp(apparent) {
    var v = num(apparent);
    if (v == null) return null;
    var cold = state.prefs.cold || 0, heat = state.prefs.heat || 0;
    var off = 0;
    if (v <= 14) off = cold;
    else if (v >= 24) off = heat;
    else off = Math.abs(cold) >= Math.abs(heat) ? cold : heat;
    return v + off;
  }
  function pickGender(v) {
    if (Array.isArray(v)) return state.prefs.gender === "f" ? (v[1] || v[0]) : v[0];
    return v;
  }
  function itemsOf(band) {
    var set = band.items[state.prefs.style] || band.items.casual;
    return {
      outer: pickGender(set.outer),
      top: pickGender(set.top),
      bottom: pickGender(set.bottom),
      shoes: pickGender(set.shoes)
    };
  }
  function hasOuter(it) { return it.outer && it.outer !== "없음"; }
  function shortLine(band) {
    var it = itemsOf(band);
    var parts = [];
    if (hasOuter(it)) parts.push(it.outer.split("+")[0]);
    parts.push(it.top.split("+")[0]);
    return parts.join(" + ");
  }

  /* ───────── 날씨 불러오기 ───────── */
  function fetchJSON(url, timeout) {
    return new Promise(function (resolve, reject) {
      var ctrl = ("AbortController" in window) ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); reject(new Error("timeout")); }, timeout || 12000);
      fetch(url, ctrl ? { signal: ctrl.signal, mode: "cors" } : { mode: "cors" })
        .then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        })
        .then(function (j) { clearTimeout(timer); resolve(j); })
        .catch(function (e) { clearTimeout(timer); reject(e); });
    });
  }

  function loadWeather(opts) {
    var silent = opts && opts.silent;
    state.err = null;
    state.loading = true;
    if (!silent) setLoadingUI(true);

    state.grid = dfsXyConv(state.lat, state.lon);

    var ncst = kmaGetSafe("getUltraSrtNcst", ncstBase, 60).then(parseNcst);
    var fcst = kmaGetSafe("getVilageFcst", vilageBase, 1500).then(parseFcst);

    return Promise.all([ncst, fcst]).then(function (r) {
      state.kma = { nc: r[0], fcst: r[1], grid: state.grid };
      state.loading = false;
      renderAll();
      return state.kma;
    }).catch(function (e) {
      state.loading = false;
      state.err = e && e.message === "timeout" ? "날씨 응답이 늦어지고 있어요" : "날씨를 불러오지 못했어요";
      renderError();
      return null;
    });
  }

  function setLoadingUI(on) {
    var hero = $("#hero");
    if (hero) hero.classList.toggle("is-loading", !!on);
  }

  function renderError() {
    setLoadingUI(false);
    var note = $("#heroNote");
    if (note) note.textContent = (state.err || "날씨를 불러오지 못했어요") + " — 잠시 뒤 ‘새로고침’을 눌러 주세요.";
    var updated = $("#updated");
    if (updated) updated.textContent = "연결 오류 · 기상청 응답 없음";
    var desc = $("#weatherDesc");
    if (desc && !state.kma) desc.textContent = "날씨를 못 받았어요";
  }

  /* ───────── 요약 계산 ───────── */
  function todayKey() {
    var d = kst();
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }

  function summary() {
    if (!state.kma || !state.kma.nc) return null;
    var nc = state.kma.nc;
    var hour = parseInt(nc.time.slice(0, 2), 10);
    var month = parseInt(nc.date.slice(4, 6), 10) || (kst().getUTCMonth() + 1);
    var temp = num(nc.temp), hum = num(nc.hum), wind = num(nc.wind), pty = num(nc.pty);
    var app = feelsLike(temp, wind, hum, month);
    if (app == null) app = temp;

    var today = dayStat(0);
    var max = today ? today.max : null, min = today ? today.min : null;
    var appMax = today ? today.appMax : null, appMin = today ? today.appMin : null;
    if (temp != null) {
      max = max == null ? temp : Math.max(max, temp);
      min = min == null ? temp : Math.min(min, temp);
    }
    if (app != null) {
      appMax = appMax == null ? app : Math.max(appMax, app);
      appMin = appMin == null ? app : Math.min(appMin, app);
    }

    var nowSlot = slotAt(kstYmd(0), hour, 4);
    var sky = nowSlot ? nowSlot.sky : null;
    if (sky == null) {
      var nxSlot = slotAt(kstYmd(1), 0, 4);
      sky = nxSlot ? nxSlot.sky : null;
    }
    if (sky == null && today) sky = today.sky;
    var info = condInfo(pty, sky, hour);
    var rn1 = num(nc.rn1);
    var rainType = pty === 1 || pty === 2 || pty === 4 || pty === 5 || pty === 6;
    var snowType = pty === 2 || pty === 3 || pty === 6 || pty === 7;

    var h3 = hour + 3, d3 = 0;
    if (h3 >= 24) { h3 -= 24; d3 = 1; }
    var ahead = slotAt(kstYmd(d3), h3, 4);
    var trend = (ahead && ahead.temp != null && temp != null) ? ahead.temp - temp : null;

    return {
      temp: temp, app: app, effective: effTemp(app), max: max, min: min,
      appMax: appMax, appMin: appMin, pop: today ? today.pop : null,
      popNext: popMaxNext(12), wind: wind, humidity: hum, pty: pty,
      info: info, isDay: !isNightHour(hour), rain: rainType || (rn1 || 0) > 0,
      snow: snowType, trend: trend, month: month, hour: hour,
      updated: { date: nc.date, time: nc.time }, sky: sky,
      hasDailyExtremes: !!(today && (today.tmx != null || today.tmn != null))
    };
  }

  function trendText(s) {
    if (!s || s.trend == null) return "3시간 뒤 --";
    var d = Math.round(s.trend);
    if (d === 0) return "3시간 뒤 그대로";
    return "3시간 뒤 " + Math.abs(d) + "°" + (d > 0 ? " 오름" : " 내림");
  }
  function trendAdvice(s) {
    if (!s || s.trend == null) return "";
    var d = s.trend;
    if (d <= -3) return "3시간 뒤 " + Math.abs(Math.round(d)) + "° 내려가요, 겉옷 하나 더 챙기세요!";
    if (d <= -1.5) return "3시간 뒤 " + Math.abs(Math.round(d)) + "° 내려가요, 한 겹 더 입으세요.";
    if (d >= 3) return "3시간 뒤 " + Math.round(d) + "° 올라요, 벗기 쉬운 겹쳐입기가 좋아요.";
    return "";
  }

  /* ───────── 렌더: 상단 ───────── */
  function renderAll() {
    setLoadingUI(false);
    renderLocation();
    renderHero();
    renderLook();
    renderTime();
    renderCommute();
    renderAir();
    renderChecklist();
    renderForecast();
    renderGuide();
    renderShare();
  }

  function renderLocation() {
    var name = state.name;
    $("#locName").textContent = name;
    $("#topLocName").textContent = state.label || name;
    var src = $("#locSrc");
    src.textContent = state.source === "gps" ? "현재 위치" : state.source === "search" ? "검색" : state.source === "city" ? "빠른 선택" : state.source === "saved" ? "저장된 지역" : "기본 지역";
    $$("#cityChips .city").forEach(function (b) {
      b.classList.toggle("is-on", b.dataset.label === state.label && Math.abs(parseFloat(b.dataset.lat) - state.lat) < 0.02);
      b.setAttribute("aria-pressed", b.classList.contains("is-on") ? "true" : "false");
    });
  }

  function renderHero() {
    var s = summary();
    if (!s) { renderError(); return; }
    $("#curTemp").textContent = s.temp == null ? "--" : round(s.temp);
    $("#weatherDesc").textContent = s.info.text;
    $("#feelsLine").textContent = "체감 " + (s.app == null ? "--" : round(s.app) + "°") + ((state.prefs.cold || state.prefs.heat) ? " · 내 기준 " + round(s.effective) + "°" : "");
    $("#heroIcon").textContent = s.info.icon;
    $("#maxTemp").textContent = s.max == null ? "--°" : round(s.max) + "°";
    $("#minTemp").textContent = s.min == null ? "--°" : round(s.min) + "°";
    var mmLabels = $$(".minmax em");
    if (mmLabels.length === 2) {
      mmLabels[0].textContent = s.hasDailyExtremes ? "최고" : "남은 최고";
      mmLabels[1].textContent = s.hasDailyExtremes ? "최저" : "남은 최저";
    }

    if (s.max != null && s.min != null) {
      var span = Math.max(s.max - s.min, 1);
      var pos = s.temp == null ? 50 : clamp(((s.temp - s.min) / span) * 100, 0, 100);
      var bar = $("#tempBar");
      if (bar) { bar.style.left = pos + "%"; }
    }

    // 3시간 뒤 기온 변화 (기상청 단기예보 TMP)
    var chipDiff = $("#chipDiff");
    chipDiff.textContent = trendText(s);
    chipDiff.className = "chip" + (s.trend != null && s.trend <= -1.5 ? " cool" : "");
    chipDiff.title = "기상청 단기예보 3시간 뒤 기온";

    $("#chipRain").textContent = "강수 " + (s.popNext == null ? "--" : round(s.popNext) + "%");
    $("#chipRain").className = "chip" + (s.popNext != null && s.popNext >= 60 ? " cool" : "");
    $("#chipRain").title = "앞으로 12시간 최대 강수확률";
    var wl = windLabel(s.wind);
    $("#chipWind").textContent = "바람 " + wl + (s.wind == null ? "" : " " + s.wind.toFixed(1) + "m/s");
    $("#chipWind").className = "chip" + (s.wind != null && s.wind >= 9 ? " warn" : "");
    $("#chipHumid").textContent = "습도 " + (s.humidity == null ? "--" : round(s.humidity) + "%");
    var rangeEl = $("#chipRange");
    if (rangeEl) {
      rangeEl.textContent = (s.max != null && s.min != null) ? (s.hasDailyExtremes ? "일교차 " : "남은 일교차 ") + round(s.max - s.min) + "°" : "일교차 --";
      rangeEl.className = "chip" + (s.max != null && s.min != null && s.max - s.min >= 8 ? " cool" : "");
    }

    var note = $("#heroNote");
    var band = bandOf(s.effective == null ? 15 : s.effective);
    var txt = "지금 " + (s.temp == null ? "--" : round(s.temp)) + "°C, 체감 " + (s.app == null ? "--" : round(s.app)) + "°C — " + band.range + " 구간이라 <b>" + esc(shortLine(band)) + josaEul(shortLine(band)) + " 추천해요</b>.";
    var adv = trendAdvice(s);
    if (adv) txt += " " + esc(adv);
    note.innerHTML = txt;

    var upd = $("#updated");
    var ud = s.updated.date, ut = s.updated.time;
    upd.textContent = parseInt(ud.slice(4, 6), 10) + "월 " + parseInt(ud.slice(6, 8), 10) + "일 " +
      ut.slice(0, 2) + ":" + ut.slice(2, 4) + " 기준 · 기상청 초단기실황";
    var fb = state.kma && state.kma.fcst && state.kma.fcst.base;
    if (fb) {
      upd.title = "단기예보 " + parseInt(fb.date.slice(4, 6), 10) + "월 " + parseInt(fb.date.slice(6, 8), 10) + "일 " +
        fb.time.slice(0, 2) + ":" + fb.time.slice(2, 4) + " 발표분";
    }
  }

  /* ───────── 렌더: 오늘의 코디 ───────── */
  function renderLook() {
    var s = summary();
    if (!s) return;
    var band = bandOf(s.effective == null ? 15 : s.effective);
    var it = itemsOf(band);
    var badge = $("#bandBadge");
    badge.textContent = band.range + " 구간";

    $("#bandTitle").textContent = "오늘은 " + band.mood;

    var parts = [];
    if (hasOuter(it)) parts.push(it.outer.split("+")[0]);
    parts.push(it.top.split("+")[0]);
    $("#lookLine").innerHTML = "<b>" + esc(parts.join(" + ")) + "</b> 조합을 추천해요";
    $("#lookWhy").textContent = "체감 " + (s.app == null ? "--" : round(s.app)) + "°" + (state.prefs.sens ? " (내 기준 " + round(s.effective) + "°)" : "") + " · " + band.tip;

    var rows = [
      ["겉옷", hasOuter(it) ? it.outer : "겉옷 없음"],
      ["상의", it.top],
      ["하의", it.bottom],
      ["신발", it.shoes]
    ];
    $("#itemList").innerHTML = rows.map(function (r) {
      return "<li><span class=\"k\">" + r[0] + "</span><span class=\"v\">" + esc(r[1]) + "</span></li>";
    }).join("");

    $("#palette").innerHTML = band.palette.map(function (c) {
      return "<span class=\"sw\" style=\"background:" + c + "\" title=\"" + c + "\"></span>";
    }).join("") + "<span class=\"pal-label\">추천 컬러 조합</span>";

    // 일교차 겹쳐입기 안내
    var layer = $("#layerNote");
    if (s.max != null && s.min != null) {
      var range = s.max - s.min;
      if (range >= 8) {
        var bMin = bandOf(effTemp(s.appMin));
        var bMax = bandOf(effTemp(s.appMax));
        var itMin = itemsOf(bMin), itMax = itemsOf(bMax);
        layer.hidden = false;
        layer.innerHTML = "<strong>일교차 " + round(range) + "°</strong> — 아침·밤엔 " +
          esc(hasOuter(itMin) ? itMin.outer : itMin.top) + "까지, 낮엔 " + esc(hasOuter(itMax) ? itMax.outer : itMax.top) +
          " 정도로. 벗기 쉬운 겹쳐입기를 추천해요.";
      } else {
        layer.hidden = true;
        layer.textContent = "";
      }
    }

    renderAvatar(band, s);
  }

  /* ───────── 코디 아바타 SVG ───────── */
  function avatarPlan(band, s) {
    var style = state.prefs.style, gender = state.prefs.gender;
    var kind = band.cloth.outer;
    if (style === "sport" && kind !== "none") kind = band.max <= 9 ? "padding" : "jacket";
    if (style === "office" && band.key === "chilly") kind = "trench";
    if (style === "office" && band.key === "cool") kind = "jacket";
    if (style === "office" && (band.key === "mild" || band.key === "warm")) kind = "cardigan";

    var legs = "long";
    if (gender === "f" && band.max >= 18) legs = "skirt";
    else if (band.max >= 22 && style !== "office") legs = "short";

    var shoes = "sneakers";
    if (band.max <= 9) shoes = "boots";
    else if (band.max >= 28 && style !== "office") shoes = "sandals";

    var scarf = band.max <= 9;
    var umbrella = !!(s && (s.rain || s.snow || (s.popNext != null && s.popNext >= 60)));
    var night = !(s && s.isDay);

    return {
      kind: kind, legs: legs, shoes: shoes, scarf: scarf, mask: false, umbrella: umbrella,
      snow: !!(s && s.snow), rain: !!(s && s.rain), night: night,
      sleeve: band.cloth.sleeve, outerColor: band.cloth.outerColor,
      palette: band.palette, hair: gender === "f" ? "#3b2b23" : "#2b2118",
      alt: band.range + " " + band.mood + " 코디 그림"
    };
  }

  function renderAvatar(band, s) {
    var host = $("#avatar");
    if (!host) return;
    host.innerHTML = avatarSVG(avatarPlan(band, s));
  }

  function avatarSVG(p) {
    var sky = p.night ? ["#1f2c45", "#3c4f70"] : (p.rain ? ["#cdd8e4", "#eef2f7"] : p.snow ? ["#e4edf7", "#fbfdff"] : ["#d9ecff", "#f7fbff"]);
    var topC = p.palette[0], midC = p.palette[1], lightC = p.palette[2];
    var skin = "#f1c9a5", skin2 = "#e0b18c";
    var hairC = p.hair;
    var S = [];

    S.push('<svg viewBox="0 0 300 340" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(p.alt) + '">');
    S.push('<defs><linearGradient id="ootdSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sky[0] + '"/><stop offset="1" stop-color="' + sky[1] + '"/></linearGradient></defs>');
    S.push('<rect width="300" height="340" rx="20" fill="url(#ootdSky)"/>');

    /* 하늘 */
    if (p.night) {
      S.push('<circle cx="244" cy="56" r="19" fill="#f7f2d8"/><circle cx="234" cy="49" r="17" fill="' + sky[0] + '"/>');
      [[40, 40], [72, 66], [206, 34], [178, 74], [96, 30]].forEach(function (st) {
        S.push('<circle cx="' + st[0] + '" cy="' + st[1] + '" r="1.8" fill="#ffffff" opacity=".75"/>');
      });
    } else {
      S.push('<circle cx="244" cy="56" r="21" fill="#ffd88a"/>');
      S.push('<circle cx="244" cy="56" r="29" fill="#ffe6ad" opacity=".35"/>');
    }
    var cloudC = p.night ? "#5a6c8c" : "#ffffff";
    S.push('<g opacity="' + (p.rain || p.snow ? ".95" : ".85") + '">');
    S.push('<ellipse cx="58" cy="66" rx="26" ry="13" fill="' + cloudC + '"/>');
    S.push('<ellipse cx="78" cy="58" rx="18" ry="12" fill="' + cloudC + '"/>');
    S.push('<ellipse cx="196" cy="106" rx="22" ry="10" fill="' + cloudC + '" opacity=".8"/>');
    S.push('</g>');

    if (p.rain) {
      for (var i = 0; i < 14; i++) {
        var x = 22 + (i * 21) % 262, y = 18 + ((i * 37) % 130);
        S.push('<line x1="' + x + '" y1="' + y + '" x2="' + (x - 4) + '" y2="' + (y + 12) + '" stroke="#8fb6d8" stroke-width="2" stroke-linecap="round" opacity=".55"/>');
      }
    }
    if (p.snow) {
      for (var j = 0; j < 16; j++) {
        var sx = 16 + (j * 29) % 270, sy = 14 + ((j * 41) % 150);
        S.push('<circle cx="' + sx + '" cy="' + sy + '" r="' + (1.6 + (j % 3) * 0.7) + '" fill="#ffffff" opacity=".9"/>');
      }
    }

    /* 바닥 */
    S.push('<ellipse cx="150" cy="308" rx="80" ry="13" fill="#0e1a2b" opacity=".10"/>');

    /* 다리 */
    var legY = 222, shoeY = 292;
    if (p.legs === "skirt") {
      S.push('<path d="M125 218h50l10 42h-70z" fill="' + midC + '"/>');
      S.push('<rect x="131" y="258" width="12" height="36" rx="6" fill="' + skin + '"/>');
      S.push('<rect x="157" y="258" width="12" height="36" rx="6" fill="' + skin + '"/>');
    } else if (p.legs === "short") {
      S.push('<rect x="131" y="218" width="17" height="46" rx="8" fill="' + midC + '"/>');
      S.push('<rect x="152" y="218" width="17" height="46" rx="8" fill="' + midC + '"/>');
      S.push('<rect x="134" y="262" width="11" height="32" rx="5" fill="' + skin + '"/>');
      S.push('<rect x="155" y="262" width="11" height="32" rx="5" fill="' + skin + '"/>');
    } else {
      S.push('<rect x="131" y="218" width="17" height="76" rx="8" fill="' + midC + '"/>');
      S.push('<rect x="152" y="218" width="17" height="76" rx="8" fill="' + midC + '"/>');
    }

    /* 신발 */
    if (p.shoes === "boots") {
      S.push('<rect x="127" y="284" width="24" height="20" rx="7" fill="#2a2f3a"/>');
      S.push('<rect x="149" y="284" width="24" height="20" rx="7" fill="#2a2f3a"/>');
    } else if (p.shoes === "sandals") {
      S.push('<rect x="128" y="296" width="24" height="8" rx="4" fill="#8a6a4f"/>');
      S.push('<rect x="148" y="296" width="24" height="8" rx="4" fill="#8a6a4f"/>');
    } else {
      S.push('<rect x="126" y="292" width="26" height="14" rx="6" fill="#f6f7fa" stroke="#c9d2e0" stroke-width="1.5"/>');
      S.push('<rect x="148" y="292" width="26" height="14" rx="6" fill="#f6f7fa" stroke="#c9d2e0" stroke-width="1.5"/>');
    }

    /* 상의(몸통) + 소매 */
    S.push('<rect x="119" y="126" width="62" height="100" rx="17" fill="' + topC + '"/>');
    if (p.sleeve === "short") {
      S.push('<rect x="102" y="132" width="19" height="38" rx="9" fill="' + topC + '"/>');
      S.push('<rect x="179" y="132" width="19" height="38" rx="9" fill="' + topC + '"/>');
      S.push('<circle cx="111" cy="176" r="7" fill="' + skin + '"/>');
      S.push('<circle cx="189" cy="176" r="7" fill="' + skin + '"/>');
    } else {
      S.push('<rect x="102" y="132" width="19" height="62" rx="9" fill="' + topC + '"/>');
      S.push('<rect x="179" y="132" width="19" height="62" rx="9" fill="' + topC + '"/>');
      S.push('<circle cx="111" cy="200" r="7" fill="' + skin + '"/>');
      S.push('<circle cx="189" cy="200" r="7" fill="' + skin + '"/>');
    }

    /* 겉옷 */
    var len = { longpadding: 128, padding: 82, coat: 122, trench: 112, jacket: 74, cardigan: 80, shirt: 70, none: 0 }[p.kind] || 0;
    if (p.kind && p.kind !== "none" && len) {
      var oy = 126, ow = 74, ox = 113;
      S.push('<rect x="' + ox + '" y="' + oy + '" width="' + ow + '" height="' + len + '" rx="18" fill="' + p.outerColor + '"/>');
      // 열린 앞면
      S.push('<rect x="136" y="' + (oy + 2) + '" width="28" height="' + (len - 6) + '" rx="10" fill="' + topC + '"/>');
      // 겉옷 소매
      var osl = p.kind === "shirt" || p.kind === "cardigan" ? 52 : 64;
      S.push('<rect x="100" y="130" width="18" height="' + osl + '" rx="9" fill="' + p.outerColor + '"/>');
      S.push('<rect x="182" y="130" width="18" height="' + osl + '" rx="9" fill="' + p.outerColor + '"/>');
      // 깃
      S.push('<path d="M136 126 L150 146 L164 126 Z" fill="' + p.outerColor + '" opacity=".96"/>');
      if (p.kind === "longpadding" || p.kind === "padding") {
        for (var q = oy + 16; q < oy + len - 6; q += 16) {
          S.push('<line x1="' + (ox + 6) + '" y1="' + q + '" x2="' + (ox + 30) + '" y2="' + q + '" stroke="#ffffff" stroke-width="1.4" opacity=".22"/>');
          S.push('<line x1="' + (ox + 44) + '" y1="' + q + '" x2="' + (ox + ow - 6) + '" y2="' + q + '" stroke="#ffffff" stroke-width="1.4" opacity=".22"/>');
        }
      }
    }

    /* 목·머리 */
    S.push('<rect x="142" y="114" width="16" height="14" rx="5" fill="' + skin2 + '"/>');
    if (p.scarf) {
      S.push('<rect x="134" y="126" width="32" height="12" rx="6" fill="#d9534f"/>');
      S.push('<rect x="150" y="136" width="13" height="30" rx="6" fill="#c4453f"/>');
    }
    S.push('<circle cx="150" cy="98" r="27" fill="' + skin + '"/>');
    if (state.prefs.gender === "f") {
      S.push('<path d="M120 100c0-20 13-32 30-32s30 12 30 32v6c0 8-4 12-8 12V96c-6-8-14-12-22-12s-16 4-22 12v22c-4 0-8-4-8-12z" fill="' + hairC + '"/>');
      S.push('<rect x="118" y="96" width="9" height="42" rx="4.5" fill="' + hairC + '"/>');
      S.push('<rect x="173" y="96" width="9" height="42" rx="4.5" fill="' + hairC + '"/>');
    } else {
      S.push('<path d="M122 96c0-19 13-30 28-30s28 11 28 30v4c-4-10-14-15-28-15s-24 5-28 15z" fill="' + hairC + '"/>');
    }

    /* 얼굴 */
    if (p.mask) {
      S.push('<circle cx="141" cy="96" r="2.3" fill="#2f2a26"/><circle cx="159" cy="96" r="2.3" fill="#2f2a26"/>');
      S.push('<rect x="135" y="103" width="30" height="15" rx="7" fill="#ffffff" stroke="#dfe5ee" stroke-width="1.2"/>');
      S.push('<line x1="137" y1="108" x2="163" y2="108" stroke="#e8edf4" stroke-width="1.4"/>');
      S.push('<line x1="137" y1="113" x2="163" y2="113" stroke="#e8edf4" stroke-width="1.4"/>');
    } else {
      S.push('<circle cx="141" cy="96" r="2.3" fill="#2f2a26"/><circle cx="159" cy="96" r="2.3" fill="#2f2a26"/>');
      S.push('<path d="M143 106q7 6 14 0" fill="none" stroke="#b5644f" stroke-width="2" stroke-linecap="round"/>');
      S.push('<ellipse cx="131" cy="103" rx="4" ry="2.6" fill="#e79a86" opacity=".45"/>');
      S.push('<ellipse cx="169" cy="103" rx="4" ry="2.6" fill="#e79a86" opacity=".45"/>');
    }

    /* 우산 */
    if (p.umbrella) {
      S.push('<g>');
      S.push('<path d="M204 148h0" />');
      S.push('<path d="M196 118a42 42 0 0 1 84 0z" fill="' + (p.snow ? "#8fa6c4" : "#2f6df6") + '" opacity=".92"/>');
      S.push('<path d="M196 118a42 42 0 0 1 84 0" fill="none" stroke="#1f3f8f" stroke-width="2" opacity=".35"/>');
      S.push('<line x1="238" y1="118" x2="238" y2="176" stroke="#3a4560" stroke-width="3" stroke-linecap="round"/>');
      S.push('<path d="M238 176a8 8 0 0 0 14 6" fill="none" stroke="#3a4560" stroke-width="3" stroke-linecap="round"/>');
      S.push('</g>');
    }

    S.push('</svg>');
    return S.join("");
  }

  /* ───────── 렌더: 시간대별 ───────── */
  var TIMES = [
    { key: "am", hour: 7, label: "아침 출근" },
    { key: "pm", hour: 13, label: "낮" },
    { key: "eve", hour: 18, label: "저녁 퇴근" }
  ];

  function timePoint(hour) {
    var key = kstYmd(0), dayLabel = null;
    var s = slotAt(key, hour, 4);
    if (!s) { key = kstYmd(1); s = slotAt(key, hour, 4); dayLabel = "내일"; }
    if (!s) return null;
    var month = parseInt(key.slice(4, 6), 10);
    var temp = s.temp, wind = s.wsd, hum = s.reh;
    var nc = state.kma && state.kma.nc;
    /* 지금 시각과 같은 시간대라면 초단기실황 값을 씁니다(상단과 같은 체감온도) */
    if (nc && !dayLabel && Math.abs(s.hour - kstHour()) <= 1) {
      if (num(nc.temp) != null) temp = nc.temp;
      if (num(nc.wind) != null) wind = nc.wind;
      if (num(nc.hum) != null) hum = nc.hum;
    }
    var a = feelsLike(temp, wind, hum, month);
    if (a == null) a = temp;
    return {
      hour: hour, slotHour: s.hour, dayLabel: dayLabel,
      temp: temp, app: a, eff: effTemp(a), pop: s.pop, pty: s.pty, sky: s.sky
    };
  }

  function renderTime() {
    var tp = timePoint(TIMES.filter(function (t) { return t.key === state.timeKey; })[0].hour);
    var card = $("#timeCard");
    if (!tp) { card.innerHTML = '<p class="time-empty">이 시간대 자료가 아직 없어요.</p>'; }
    else {
      var band = bandOf(tp.eff == null ? 15 : tp.eff);
      var it = itemsOf(band);
      var info = condInfo(tp.pty, tp.sky, tp.slotHour);
      var isNow = !tp.dayLabel && Math.abs(kstHour() - tp.slotHour) <= 2;
      card.innerHTML =
        '<div class="time-top">' +
          '<span class="time-hour">' + (tp.dayLabel ? tp.dayLabel + " " : (isNow ? "지금 · " : "")) + pad(tp.slotHour) + "시</span>" +
          '<span class="time-temp">' + (tp.temp == null ? "--" : round(tp.temp)) + "°</span>" +
          '<span class="time-weather">' + info.icon + " " + esc(info.text) + " · 체감 " + (tp.app == null ? "--" : round(tp.app)) + "°</span>" +
        "</div>" +
        '<p class="time-line">' + esc(shortLine(band)) + " <span style=\"font-weight:600;color:var(--ink-3)\">(" + band.range + ")</span></p>" +
        '<p class="time-sub">' + esc(hasOuter(it) ? it.outer + " · " + it.bottom : it.top + " · " + it.bottom) + "</p>" +
        '<div class="time-tags">' +
          '<span class="chip">강수 ' + (tp.pop == null ? "--" : round(tp.pop) + "%") + "</span>" +
          '<span class="chip">' + band.mood + "</span>" +
          (hasOuter(it) ? '<span class="chip strong">' + esc(it.outer.split("+")[0]) + " 챙기기</span>" : "") +
        "</div>";
    }

    var s = summary();
    var warn = $("#rangeWarn");
    if (s && s.max != null && s.min != null && s.max - s.min >= 8) {
      var bMin = bandOf(effTemp(s.appMin)), bMax = bandOf(effTemp(s.appMax));
      warn.hidden = false;
      warn.innerHTML = "일교차 " + round(s.max - s.min) + "° — 아침·밤엔 " + esc(bMin.mood) + ", 낮엔 " + esc(bMax.mood) + ". 아침엔 패딩·코트를 입고 낮엔 벗기 편한 겹쳐입기가 좋아요.";
    } else {
      warn.hidden = true;
      warn.textContent = "";
    }
  }

  /* ───────── 출발·귀가 시간 기온차 ───────── */
  function pointAt(hour, offset) {
    var key = kstYmd(offset || 0);
    var s = slotAt(key, hour, 4);
    if (!s && !offset) { key = kstYmd(1); s = slotAt(key, hour, 4); }
    if (!s) return null;
    var month = parseInt(key.slice(4, 6), 10);
    var a = feelsLike(s.temp, s.wsd, s.reh, month);
    if (a == null) a = s.temp;
    return { hour: s.hour, temp: s.temp, app: a, eff: effTemp(a), day: offset || 0 };
  }
  function renderCommute() {
    var el2 = $("#commuteNote");
    if (!el2) return;
    var dh = state.prefs.depart, rh = state.prefs["return"];
    var dep = pointAt(dh, 0);
    var ret = pointAt(rh, rh <= dh ? 1 : 0);
    if (!dep || !ret) {
      el2.innerHTML = "날씨를 불러오면 <b>출발·귀가 시간</b>대 기온과 기온차를 알려드려요.";
      return;
    }
    var bd = bandOf(dep.eff == null ? 15 : dep.eff), br = bandOf(ret.eff == null ? 15 : ret.eff);
    var diff = Math.round(Math.abs((dep.eff || 0) - (ret.eff || 0)));
    var tip = diff >= 6 ? "기온차가 커요 — 벗고 입기 편한 <b>겹쳐입기</b>와 겉옷을 꼭 챙기세요." :
      diff >= 3 ? "기온차가 조금 있어요 — 가벼운 <b>겉옷 한 장</b>을 챙기면 좋아요." : "기온차가 작아요 — 한 겹으로도 괜찮아요.";
    el2.innerHTML = "🚶 <b>출발 " + pad(dep.hour) + "시</b> " + round(dep.temp) + "° (체감 " + round(dep.eff) + "°, " + esc(shortLine(bd)) + ")<br>" +
      "🌙 <b>귀가 " + pad(ret.hour) + "시</b> " + (ret.day ? "내일 " : "") + round(ret.temp) + "° (체감 " + round(ret.eff) + "°, " + esc(shortLine(br)) + ")<br>" +
      "↔ 기온차 <b>" + diff + "°</b> — " + tip;
  }

  /* ───────── 미세먼지·자외선 안내 ───────── */
  function renderAir() {
    var box = $("#airBox");
    if (!box) return;
    var s = summary();
    var m = new Date().getMonth() + 1;
    var season = (m >= 12 || m <= 2) ? "winter" : (m >= 6 && m <= 8) ? "summer" : "mid";
    var tips = [];
    if (season === "winter") {
      tips.push("겨울철 자외선은 약한 편이지만, 맑은 날 눈·빙판 반사가 강한 곳에서는 선글라스가 도움이 돼요.");
      tips.push("미세먼지·초미세먼지가 '나쁨' 이상이면 외출 시 KF94 마스크를 챙기고 실내 환기는 짧게 하세요.");
    } else if (season === "summer") {
      tips.push("여름철 자외선 지수는 '높음~매우 높음'이 자주 나와요. 자외선 차단제·모자·양산을 챙기세요.");
      tips.push("미세먼지가 나쁜 날에는 야외 활동 시간을 줄이고 귀가 후 손·얼굴을 씻어 주세요.");
    } else {
      tips.push("자외선 지수 '높음' 이상이면 자외선 차단제·모자를 챙기세요.");
      tips.push("미세먼지 '나쁨' 이상이면 마스크를 챙기고 실외 운동은 줄이세요.");
    }
    if (s && s.wind != null && s.wind >= 9) tips.push("지금 바람이 강해요(" + s.wind.toFixed(1) + "m/s) — 미세먼지가 날릴 수 있어 마스크를 챙기세요.");
    if (s && s.info && s.info.text && /비|눈/.test(s.info.text)) tips.push("지금 " + s.info.text + " — 우산·방수 겉옷을 챙기고, 미세먼지는 비 온 뒤 나아질 수 있어요.");
    var tags = ['<span class="air-tag">😷 미세먼지: 에어코리아 확인</span>', '<span class="air-tag">☀️ 자외선: 기상청 생활기상지수 확인</span>'];
    if (s) tags.push('<span class="air-tag">💨 바람 ' + (s.wind == null ? "--" : s.wind.toFixed(1) + "m/s") + '</span>');
    box.innerHTML = '<div>' + tags.join("") + '</div><p style="margin:8px 0 0">' + tips.map(function (t) { return "· " + esc(t); }).join("<br>") + '</p>';
  }

  function currentPeriod() {
    var h = kstHour();
    if (h < 11) return "am";
    if (h < 17) return "pm";
    return "eve";
  }

  /* ───────── 렌더: 준비물 ───────── */
  function checklistData() {
    var s = summary();
    if (!s) return [];
    var out = [];
    var range = (s.max != null && s.min != null) ? s.max - s.min : 0;

    if (s.snow) out.push({ icon: "🌨️", text: "미끄럼 주의 · 방수 신발", cls: "cool" });
    else if (s.rain) out.push({ icon: "☔", text: "우산", cls: "cool" });
    else if (s.popNext != null && s.popNext >= 30) out.push({ icon: "🌂", text: "접이식 우산", cls: "cool" });

    if (s.rain || s.snow) out.push({ icon: "👟", text: "방수 신발", cls: "cool" });
    if (s.effective != null && s.effective <= 9) out.push({ icon: "🧣", text: "목도리", cls: "cool" });
    if (s.effective != null && s.effective <= 0) out.push({ icon: "🧤", text: "장갑·핫팩", cls: "cool" });
    if (range >= 8) out.push({ icon: "🧥", text: "벗기 쉬운 겉옷 하나 더", cls: "cool" });
    if (s.trend != null && s.trend <= -3 && range < 8) out.push({ icon: "🧥", text: "겉옷 하나 더", cls: "cool" });
    if (s.wind != null && s.wind >= 9) out.push({ icon: "💨", text: "바람막이 (바람 " + round(s.wind) + "m/s)", cls: "" });
    if (s.effective != null && s.effective >= 26) out.push({ icon: "💧", text: "물병", cls: "" });
    if (s.effective != null && s.effective >= 28 && !s.rain) out.push({ icon: "🌂", text: "양산", cls: "" });
    return out;
  }

  function renderChecklist() {
    var list = checklistData();
    var host = $("#checkBadges");
    var count = $("#checkCount");
    if (!list.length) {
      host.innerHTML = '<p class="badge none">오늘은 따로 챙길 게 없어요 — 가볍게 나가세요.</p>';
      count.textContent = "0";
      return;
    }
    count.textContent = String(list.length);
    host.innerHTML = list.map(function (b) {
      return '<span class="badge ' + b.cls + '"><span class="bi" aria-hidden="true">' + b.icon + "</span>" + esc(b.text) + "</span>";
    }).join("");
  }

  /* ───────── 렌더: 4일 예보 (기상청 단기예보 제공 범위: 오늘·내일·모레·글피) ───────── */
  function dayParts(offset) {
    var d = kst(Date.now() + offset * 86400000);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), wd: d.getUTCDay() };
  }
  function dayLabel(offset) {
    if (offset === 0) return "오늘";
    if (offset === 1) return "내일";
    if (offset === 2) return "모레";
    if (offset === 3) return "글피";
    var p = dayParts(offset);
    return ["일", "월", "화", "수", "목", "금", "토"][p.wd] + "요일";
  }
  function dayShort(offset) {
    var p = dayParts(offset);
    return p.m + "/" + p.d;
  }

  function dayData(offset) {
    var st = dayStat(offset);
    if (!st) return null;
    return {
      offset: offset, max: st.max, min: st.min, appMax: st.appMax, appMin: st.appMin,
      pop: st.pop, pty: st.pty, sky: st.sky,
      info: condInfo(st.pty, st.sky, 12)
    };
  }

  function renderForecast() {
    var seg = $("#segDay");
    var tabs = [0, 1, 2, 3];
    seg.innerHTML = tabs.map(function (o) {
      var has = !!dayStat(o);
      return '<button type="button" role="tab" data-v="' + o + '" class="' + (o === state.dayIdx ? "is-on" : "") + '" aria-selected="' + (o === state.dayIdx) + '"' + (has ? "" : " disabled") + ">" +
        dayLabel(o) + "<small>" + dayShort(o) + "</small></button>";
    }).join("");

    var t = dayData(state.dayIdx);
    var card = $("#dayCard");
    if (!t) {
      card.innerHTML = '<p class="time-empty">' + (state.kma ? "이 날짜 예보가 아직 없어요." : "예보를 불러오는 중이에요…") + "</p>";
      return;
    }
    var bDay = bandOf(effTemp(t.appMax));
    var bMorn = bandOf(effTemp(t.appMin));
    var itDay = itemsOf(bDay), itMorn = itemsOf(bMorn);
    var range = (t.max != null && t.min != null) ? t.max - t.min : 0;
    var now = summary();
    var remains = t.offset === 0 && !(now && now.hasDailyExtremes);

    card.innerHTML =
      '<div class="d-top"><span class="d-date">' + dayLabel(t.offset) + " · " + dayShort(t.offset) + '</span><span class="d-weather">' + t.info.icon + " " + esc(t.info.text) + "</span></div>" +
      '<div class="d-temp"><span class="hi">' + (t.max == null ? "--" : round(t.max)) + '°</span><span class="lo">' + (t.min == null ? "--" : round(t.min)) + '°</span><span class="rain">강수 ' + (t.pop == null ? "--" : round(t.pop) + "%") + "</span></div>" +
      '<p class="d-line">낮엔 <b>' + esc(shortLine(bDay)) + (bMorn.key !== bDay.key ? "</b>, 아침엔 <b>" + esc(shortLine(bMorn)) : "") + "</b></p>" +
      '<p class="d-sub">' +
        (hasOuter(itDay) ? "겉옷은 " + esc(itDay.outer) + ". " : "겉옷은 없어도 돼요. ") +
        (hasOuter(itMorn) && bMorn.key !== bDay.key ? "이른 시간엔 " + esc(itMorn.outer) + "까지 챙기면 좋아요. " : "") +
        (range >= 8 ? "일교차 " + round(range) + "°로 커요. " : "") +
        (t.offset === 0 && remains ? "남은 오늘 시간 기준이에요." : "") +
      "</p>";
  }

  /* ───────── 렌더: 가이드 표 ───────── */
  function renderGuide() {
    var s = summary();
    var cur = s ? bandOf(s.effective == null ? 15 : s.effective) : null;
    $("#guideBody").innerHTML = BANDS.map(function (b) {
      var on = cur && b.key === cur.key;
      return "<tr" + (on ? ' class="is-now"' : "") + ">" +
        "<td>" + b.range + "</td>" +
        "<td>" + esc(b.guide.top) + "</td>" +
        "<td>" + esc(b.guide.bottom) + "</td>" +
        "<td>" + esc(b.guide.outer) + "</td></tr>";
    }).join("");
    var now = $("#guideNow");
    if (cur) { now.hidden = false; now.textContent = "지금 " + cur.range; }
  }

  /* ───────── 렌더: 공유 ───────── */
  function shareText() {
    var s = summary();
    if (!s) return "날씨를 불러오면 공유 문구가 만들어져요.";
    var band = bandOf(s.effective == null ? 15 : s.effective);
    var bits = [];
    bits.push("오늘 " + (state.label || state.name) + " " + round(s.temp) + "°C(체감 " + round(s.app) + "°)");
    bits.push("— " + shortLine(band) + " 추천!");
    bits.push(s.info.icon);
    if (s.popNext != null && s.popNext >= 30) bits.push("강수 " + round(s.popNext) + "%");
    if (s.max != null && s.min != null && s.max - s.min >= 8) bits.push("일교차 " + round(s.max - s.min) + "°");
    return bits.join(" ").replace(/\s+/g, " ").trim() + "\nhttps://sw391011-png.github.io/ootd/";
  }

  function renderShare() {
    var el = $("#shareText");
    if (el) el.textContent = shareText();
  }

  /* ───────── 지역 변경 ───────── */
  function setLocation(o, opts) {
    state.lat = o.lat; state.lon = o.lon;
    state.name = o.name || "현재 위치";
    state.label = o.label || o.name || "현재 위치";
    state.source = o.source || "search";
    savePrefs();
    renderLocation();
    if (opts && opts.scroll) {
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { window.scrollTo(0, 0); }
    }
    closeSearch();
    loadWeather();
  }

  function openSearch() {
    var p = $("#searchPanel");
    p.hidden = false;
    $("#btnSearchOpen").setAttribute("aria-expanded", "true");
    try { p.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) { }
    setTimeout(function () { $("#searchInput").focus(); }, 60);
  }
  function closeSearch() {
    var p = $("#searchPanel");
    if (!p) return;
    p.hidden = true;
    var b = $("#btnSearchOpen");
    if (b) b.setAttribute("aria-expanded", "false");
  }

  function geolocate() {
    var btn = $("#btnLocate");
    if (!navigator.geolocation) { toast("이 브라우저에서는 위치를 쓸 수 없어요. 지역 검색을 이용해 주세요."); return; }
    btn.disabled = true;
    btn.textContent = "찾는 중…";
    navigator.geolocation.getCurrentPosition(function (pos) {
      btn.disabled = false;
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg> 현재 위치';
      setLocation({ lat: pos.coords.latitude, lon: pos.coords.longitude, name: "현재 위치", label: "현재 위치", source: "gps" }, { scroll: true });
      toast("현재 위치의 날씨로 바꿨어요");
    }, function () {
      btn.disabled = false;
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg> 현재 위치';
      toast("위치를 못 받았어요. ‘지역 검색’으로 동네를 골라 주세요.");
      openSearch();
    }, { timeout: 9000, maximumAge: 300000 });
  }

  /* ───────── 검색 ───────── */
  function searchLocal(q) {
    return CITIES.filter(function (c) {
      return c.label.indexOf(q) >= 0 || c.name.indexOf(q) >= 0;
    }).map(function (c) {
      return { name: c.name, label: c.label, sub: "주요 도시", lat: c.lat, lon: c.lon };
    });
  }

  function searchOSM(q) {
    var url = API_OSM + "?format=jsonv2&limit=6&countrycodes=kr&accept-language=ko&addressdetails=1&q=" + encodeURIComponent(q);
    return fetchJSON(url, 9000).then(function (arr) {
      if (!Array.isArray(arr)) return [];
      return arr.map(function (r) {
        var parts = String(r.display_name || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
        var name = r.name || parts[0] || q;
        var rest = parts.filter(function (p) { return p !== name && p !== "대한민국" && p !== "South Korea"; });
        return {
          name: name, label: name, sub: rest.slice(0, 2).join(" "),
          lat: parseFloat(r.lat), lon: parseFloat(r.lon)
        };
      }).filter(function (r) { return isFinite(r.lat) && isFinite(r.lon); });
    });
  }

  function showResults(list) {
    var host = $("#searchResults");
    if (!list.length) {
      host.innerHTML = '<p class="hint">결과가 없어요. 시·군·구 이름으로 다시 찾아보세요. (예: 해운대구, 수원시)</p>';
      return;
    }
    host.innerHTML = list.map(function (r, i) {
      return '<button type="button" class="search-item" role="option" data-i="' + i + '">' +
        "<span><b>" + esc(r.name) + "</b><small>" + esc(r.sub || "대한민국") + "</small></span>" +
        '<span class="go">선택</span></button>';
    }).join("");
    $$("#searchResults .search-item").forEach(function (btn, i) {
      btn.addEventListener("click", function () {
        var r = list[i];
        setLocation({ lat: r.lat, lon: r.lon, name: r.name, label: r.label, source: "search" }, { scroll: true });
        toast(r.name + " 날씨로 바꿨어요");
      });
    });
  }

  function doSearch(q) {
    q = (q || "").trim();
    if (!q) return;
    var host = $("#searchResults");
    $("#searchHint").textContent = "찾는 중…";
    host.innerHTML = "";
    var local = searchLocal(q);
    if (local.length) {
      showResults(local);
      $("#searchHint").textContent = "동네까지 좁히려면 검색어를 더 넣어 보세요.";
      return;
    }
    searchOSM(q).then(function (list) {
      showResults(list || []);
      $("#searchHint").textContent = list && list.length ? "원하는 곳을 누르면 그 지역 날씨로 바뀌어요." : "동네 이름까지 넣으면 더 정확해요.";
    }).catch(function () {
      host.innerHTML = '<p class="hint">검색이 잠시 안 되네요. 잠시 뒤 다시 시도해 주세요.</p>';
      $("#searchHint").textContent = "동네 이름까지 넣으면 더 정확해요.";
    });
  }

  /* ───────── 이벤트 ───────── */
  function bindChrome() {
    // 도시 칩
    $("#cityChips").innerHTML = CITIES.map(function (c) {
      return '<button type="button" class="city" data-label="' + esc(c.label) + '" data-lat="' + c.lat + '" aria-pressed="false">' + esc(c.label) + "</button>";
    }).join("");
    $$("#cityChips .city").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var c = CITIES.filter(function (x) { return x.label === btn.dataset.label; })[0];
        if (!c) return;
        setLocation({ lat: c.lat, lon: c.lon, name: c.name, label: c.label, source: "city" }, { scroll: true });
      });
    });

    // 현재 위치·검색
    $("#btnLocate").addEventListener("click", geolocate);
    $("#btnSearchOpen").addEventListener("click", function () {
      var p = $("#searchPanel");
      if (p.hidden) openSearch(); else closeSearch();
    });
    $("#topLoc").addEventListener("click", openSearch);
    $("#searchForm").addEventListener("submit", function (e) {
      e.preventDefault();
      doSearch($("#searchInput").value);
    });

    // 설정 세그먼트
    function bindSeg(sel, attr, apply) {
      $$(sel + " button").forEach(function (b) {
        b.addEventListener("click", function () {
          $$(sel + " button").forEach(function (x) { x.classList.remove("is-on"); x.setAttribute("aria-pressed", "false"); });
          b.classList.add("is-on");
          b.setAttribute("aria-pressed", "true");
          apply(b.dataset.v);
          savePrefs();
          renderAll();
        });
      });
    }
    bindSeg("#segCold", "cold", function (v) { state.prefs.cold = parseInt(v, 10) || 0; });
    bindSeg("#segHeat", "heat", function (v) { state.prefs.heat = parseInt(v, 10) || 0; });
    bindSeg("#segStyle", "style", function (v) { state.prefs.style = v; });
    bindSeg("#segGender", "gender", function (v) { state.prefs.gender = v; });

    // 출발·귀가 시간 선택
    var opts = "";
    for (var hh = 5; hh <= 23; hh++) opts += '<option value="' + hh + '">' + pad(hh) + "시</option>";
    var dSel = $("#departHour"), rSel = $("#returnHour");
    if (dSel) { dSel.innerHTML = opts; dSel.value = String(state.prefs.depart); }
    if (rSel) { rSel.innerHTML = opts; rSel.value = String(state.prefs["return"]); }
    if (dSel) dSel.addEventListener("change", function () { state.prefs.depart = parseInt(dSel.value, 10) || 8; savePrefs(); renderCommute(); });
    if (rSel) rSel.addEventListener("change", function () { state.prefs["return"] = parseInt(rSel.value, 10) || 19; savePrefs(); renderCommute(); });

    // 시간대 탭
    $$("#segTime button").forEach(function (b) {
      b.addEventListener("click", function () {
        $$("#segTime button").forEach(function (x) { x.classList.remove("is-on"); x.setAttribute("aria-selected", "false"); });
        b.classList.add("is-on"); b.setAttribute("aria-selected", "true");
        state.timeKey = b.dataset.v;
        renderTime();
      });
    });

    // 4일 탭 (오늘·내일·모레·글피)
    $("#segDay").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-v]");
      if (!b) return;
      var v = parseInt(b.dataset.v, 10);
      state.dayIdx = isNaN(v) ? 1 : v;
      renderForecast();
    });

    // 공유·새로고침
    $("#btnCopyShare").addEventListener("click", copyShare);
    $("#btnRefresh").addEventListener("click", function () {
      toast("날씨를 새로 받아왔어요");
      loadWeather();
    });
  }


  /* 채워지지 않은 광고 슬롯은 큰 빈 칸으로 남으므로 접어 둔다 (채워지면 다시 보임) */
  function watchAdSlot() {
    var ins = document.querySelector(".ad-slot ins.adsbygoogle");
    var wrap = document.querySelector(".ad-slot");
    if (!ins || !wrap) return;
    function apply() {
      var st = ins.getAttribute("data-ad-status");
      if (st === "unfilled") {
        wrap.hidden = true;
      } else if (st === "filled") {
        wrap.hidden = false;
      }
    }
    apply();
    try {
      new MutationObserver(apply).observe(ins, { attributes: true, attributeFilter: ["data-ad-status"] });
    } catch (e) { }
    [1200, 3000, 6000].forEach(function (ms) { setTimeout(apply, ms); });
  }

  function copyShare() {
    var text = shareText();
    var note = $("#shareNote");
    function done(ok) {
      note.textContent = ok ? "복사했어요. 카톡·스레드에 붙여 넣으세요." : "복사가 안 됐어요. 위 문구를 길게 눌러 복사해 주세요.";
      note.style.color = ok ? "var(--good)" : "var(--warn)";
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }).catch(function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      done(!!ok);
    } catch (e) { done(false); }
  }

  /* ───────── 시작 ───────── */
  function init() {
    loadPrefs();

    // 설정 버튼 상태 복원
    $$("#segCold button").forEach(function (b) {
      var on = parseInt(b.dataset.v, 10) === state.prefs.cold;
      b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $$("#segHeat button").forEach(function (b) {
      var on = parseInt(b.dataset.v, 10) === state.prefs.heat;
      b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $$("#segStyle button").forEach(function (b) {
      var on = b.dataset.v === state.prefs.style;
      b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $$("#segGender button").forEach(function (b) {
      var on = b.dataset.v === state.prefs.gender;
      b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });

    state.timeKey = currentPeriod();
    $$("#segTime button").forEach(function (b) {
      var on = b.dataset.v === state.timeKey;
      b.classList.toggle("is-on", on); b.setAttribute("aria-selected", on ? "true" : "false");
    });

    bindChrome();
    renderLocation();
    renderGuide();
    loadWeather();

    // 광고 — 채워지지 않은 슬롯은 빈 상자로 남지 않게 접는다
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { }
    watchAdSlot();

    // 탭이 다시 보이면 10분 이상 지난 자료는 새로 받기
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState !== "visible") return;
      var nc = state.kma && state.kma.nc;
      if (!nc) return;
      var stamp = nc.date.slice(0, 4) + "-" + nc.date.slice(4, 6) + "-" + nc.date.slice(6, 8) +
        "T" + nc.time.slice(0, 2) + ":" + nc.time.slice(2, 4) + ":00+09:00";
      var age = (Date.now() - new Date(stamp).getTime()) / 60000;
      if (age > 20) loadWeather({ silent: true });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
