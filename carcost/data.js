/* 카체크 — data.js : 연료 기준값·프리셋·기본 상태 */
(function (global) {
  "use strict";

  var FUELS = {
    gasoline: { label: "가솔린", short: "가솔린", unit: "km/L", priceUnit: "원/L", price: 1826, eff: 13.0, cc: true },
    diesel:   { label: "디젤",   short: "디젤",   unit: "km/L", priceUnit: "원/L", price: 1840, eff: 15.5, cc: true },
    lpg:      { label: "LPG",    short: "LPG",    unit: "km/L", priceUnit: "원/L", price: 1178, eff: 10.5, cc: true },
    hybrid:   { label: "하이브리드", short: "HEV", unit: "km/L", priceUnit: "원/L", price: 1826, eff: 19.5, cc: true },
    ev:       { label: "전기",   short: "전기",   unit: "km/kWh", priceUnit: "원/kWh", price: 295, eff: 5.2, cc: false }
  };

  var FUEL_NOTE = {
    gasoline: "오피넷 전국 평균 휘발유 1,826원/L (2026-12-17)",
    diesel: "오피넷 전국 평균 경유 1,840.13원/L (2026-12-05 기준)",
    lpg: "오피넷 전국 평균 LPG 1,178.04원/L (2026-12-05 기준)",
    hybrid: "휘발유 기준 · 오피넷 1,826원/L (2026-12-17)",
    ev: "공공 완속(30kW 미만) 295.0원/kWh (2026-08-01 개편)"
  };

  /* 모든 가격 단위는 만원. age는 현재 차령(년). */
  function car(over) {
    var base = {
      type: "used", price: 1900, cls: "normal", fuel: "gasoline", cc: 1598, age: 4,
      eff: 13.0, km: 15000, fp: 1826, ins: 80, maint: 60, park: 0,
      loan: false, down: 380, months: 60, rate: 6.0, fee: 15,
      resadj: 100, vat: false, regYear: 2026, sellPrice: 0
    };
    return Object.assign(base, over || {});
  }

  var DEFAULT_A = car({
    type: "new", price: 2000, cls: "normal", fuel: "gasoline", cc: 1598, age: 0,
    eff: 13.2, km: 15000, fp: 1826, ins: 85, maint: 40, park: 0,
    loan: false, down: 400, months: 60, rate: 5.5, fee: 10,
    resadj: 100, vat: true
  });

  var DEFAULT_B = car({
    type: "used", price: 1800, cls: "normal", fuel: "gasoline", cc: 1999, age: 5,
    eff: 11.6, km: 15000, fp: 1826, ins: 80, maint: 65, park: 0,
    loan: false, down: 360, months: 60, rate: 6.2, fee: 15,
    resadj: 100, vat: false
  });

  var PRESETS = [
    {
      id: "avante22", tag: "2,000만원대",
      name: "아반떼 CN7 2022", sub: "1.6 가솔린 · 1,900만원",
      data: car({ price: 1900, age: 4, cc: 1598, eff: 13.0, ins: 75, maint: 60, down: 380 })
    },
    {
      id: "sonata21", tag: "2,000만원대",
      name: "쏘나타 DN8 2021", sub: "2.0 가솔린 · 1,800만원",
      data: car({ price: 1800, age: 5, cc: 1999, eff: 11.6, ins: 80, maint: 65, down: 360 })
    },
    {
      id: "k5_22", tag: "2,000만원대",
      name: "K5 DL3 2022", sub: "1.6 터보 · 2,100만원",
      data: car({ price: 2100, age: 4, cc: 1598, eff: 12.2, ins: 80, maint: 60, down: 420, rate: 6.0 })
    },
    {
      id: "tucson22", tag: "2,000만원대",
      name: "투싼 NX4 2022", sub: "1.6 터보 · 2,150만원",
      data: car({ price: 2150, age: 4, cc: 1598, eff: 11.7, ins: 85, maint: 65, down: 430 })
    },
    {
      id: "avantehev22", tag: "연비형",
      name: "아반떼 CN7 HEV 2022", sub: "하이브리드 · 1,650만원",
      data: car({ price: 1650, age: 4, cc: 1580, eff: 20.5, ins: 75, maint: 65, down: 330, rate: 6.0 })
    },
    {
      id: "avante_new", tag: "신차",
      name: "아반떼 1.6 신차", sub: "2,000만원",
      data: car({ type: "new", price: 2000, age: 0, cc: 1598, eff: 13.2, ins: 85, maint: 40, fee: 10, down: 400, rate: 5.5, vat: true })
    },
    {
      id: "casper_new", tag: "경차 신차",
      name: "캐스퍼 1.0 신차", sub: "경차 · 1,550만원",
      data: car({ type: "new", price: 1550, cls: "compact", age: 0, cc: 998, eff: 14.5, ins: 80, maint: 35, fee: 10, down: 310, vat: true })
    },
    {
      id: "ioniq5_22", tag: "전기 중고",
      name: "아이오닉 5 2022", sub: "전기 · 2,950만원",
      data: car({ price: 2950, fuel: "ev", cc: 0, age: 4, eff: 5.2, fp: 295, ins: 95, maint: 30, down: 590, resadj: 75, fee: 15 })
    }
  ];

  var PAIRS = [
    {
      id: "pair_avante_sonata", tag: "2,000만원 예산",
      name: "신차 아반떼 vs 중고 쏘나타", sub: "같은 돈, 새 준중형 vs 5년 된 중형",
      a: car({ type: "new", price: 2000, age: 0, cc: 1598, eff: 13.2, ins: 85, maint: 40, fee: 10, down: 400, rate: 5.5, vat: true }),
      b: car({ type: "used", price: 1800, age: 5, cc: 1999, eff: 11.6, ins: 80, maint: 65, fee: 15, down: 360, rate: 6.2 })
    },
    {
      id: "pair_k5", tag: "중형 세단",
      name: "신차 K5 vs 중고 K5", sub: "2,950만원 vs 2021년식 1,900만원",
      a: car({ type: "new", price: 2950, age: 0, cc: 1999, eff: 11.5, ins: 95, maint: 45, fee: 10, down: 590, rate: 5.5, vat: true }),
      b: car({ type: "used", price: 1900, age: 5, cc: 1999, eff: 11.8, ins: 80, maint: 65, fee: 15, down: 380, rate: 6.2 })
    },
    {
      id: "pair_tucson", tag: "SUV",
      name: "신차 투싼 vs 중고 투싼", sub: "3,150만원 vs 2022년식 2,150만원",
      a: car({ type: "new", price: 3150, age: 0, cc: 1598, eff: 11.5, ins: 95, maint: 45, fee: 10, down: 630, rate: 5.5, vat: true }),
      b: car({ type: "used", price: 2150, age: 4, cc: 1598, eff: 11.7, ins: 85, maint: 65, fee: 15, down: 430, rate: 6.0 })
    },
    {
      id: "pair_hev", tag: "하이브리드",
      name: "신차 아반떼 HEV vs 중고 HEV", sub: "2,483만원 vs 2022년식 1,650만원",
      a: car({ type: "new", price: 2483, age: 0, cc: 1580, fuel: "hybrid", eff: 20.5, ins: 90, maint: 40, fee: 10, down: 497, rate: 5.5, vat: true }),
      b: car({ price: 1650, age: 4, cc: 1580, fuel: "hybrid", eff: 20.0, ins: 78, maint: 65, fee: 15, down: 330, rate: 6.0 })
    }
  ];

  global.CarData = { FUELS: FUELS, FUEL_NOTE: FUEL_NOTE, PRESETS: PRESETS, PAIRS: PAIRS, DEFAULT_A: DEFAULT_A, DEFAULT_B: DEFAULT_B };
})(window);
