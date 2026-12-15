/* PLC 닥터 v3 — 사전·조립기·계산기 데이터
   원칙: 파라미터 번호/정의/쪽수는 확보한 지멘스 공식 PDF에서 직접 확인한 것만 넣습니다.
   (G120C List Manual 02/2023 A5E33840768, V90 PN Operating Instructions 05/2022 A5E37208830,
    S120/S150 List Manual 04/2014 6SL3097-4AP00-0BP5, S210 Operating Instructions 06/2020 A5E41702836B)
   쪽수는 PDF 페이지 번호입니다(앱의 코드 카드와 같은 기준). */
(function () {
  'use strict';

  var SRC = {
    g120c: { t: 'SINAMICS G120C List Manual (02/2023, A5E33840768)', u: 'https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf' },
    v90: { t: 'SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)', u: 'https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf' },
    s120: { t: 'SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)', u: 'https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf' },
    s210: { t: 'SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)', u: 'https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf' }
  };

  var SHOCK = '⚡ 감전 주의: 전원 차단 후 DC링크 커패시터 방전(최소 5분 이상 대기 및 잔류전압 확인) 전까지 단자 접촉 금지';

  /* ---- STW1 16비트: V90 PN Operating Instructions 05/2022, 텔레그램별 정의(각 p.212~215) ----
     같은 16비트라도 텔레그램이 다르면 비트 뜻이 달라집니다. 그래서 텔레그램을 골라서 조립합니다. */
  function bits(list) {
    var out = [];
    for (var i = 0; i < 16; i++) {
      var hit = null;
      for (var k = 0; k < list.length; k++) { if (list[k].b === i) { hit = list[k]; break; } }
      out.push(hit || { b: i, n: '(Reserved)', d: '이 텔레그램 기준 예약(Reserved)' });
    }
    return out;
  }
  var STW = {
    t1: {
      id: 't1', label: '표준 텔레그램 1·2·3·5', pg: 212,
      bits: bits([
        { b: 0, n: 'ON/OFF1', d: '1 = ON(펄스 인에이블 가능) / 0 = OFF1(램프로 제동 후 펄스 차단)' },
        { b: 1, n: 'No OFF2', d: '1 = OFF2 아님(인에이블 가능) / 0 = OFF2(즉시 펄스 차단, 스위치온 금지)' },
        { b: 2, n: 'No OFF3', d: '1 = OFF3 아님 / 0 = OFF3(OFF3 램프 p1135로 제동 후 펄스 차단)' },
        { b: 3, n: 'Enable operation', d: '1 = 운전 인에이블(펄스 인에이블) / 0 = 운전 금지(펄스 억제)' },
        { b: 4, n: 'Operating condition', d: '1 = 램프 발생기 인에이블 가능 / 0 = 램프 발생기 출력 0' },
        { b: 5, n: 'Continue RFG', d: '1 = 램프 발생기 계속 / 0 = 출력 동결(Freeze)' },
        { b: 6, n: 'Enable setpoint', d: '1 = 설정값 인에이블 / 0 = 설정값 0으로' },
        { b: 7, n: 'Acknowledge fault', d: '0→1 상승 에지로 폴트 확인(리셋)' },
        { b: 10, n: 'Control via PLC', d: '1 = PLC 제어. 1이 아니면 지령이 갱신되지 않습니다' },
        { b: 11, n: 'Setpoint inversion', d: '1 = 설정값 반전(회전 방향 반전)' }
      ])
    },
    t102: {
      id: 't102', label: '텔레그램 102·105', pg: 213,
      bits: bits([
        { b: 0, n: 'ON/OFF1', d: '1 = ON / 0 = OFF1' },
        { b: 1, n: 'No OFF2', d: '1 = OFF2 아님 / 0 = OFF2(즉시 펄스 차단)' },
        { b: 2, n: 'No OFF3', d: '1 = OFF3 아님 / 0 = OFF3(p1135 램프)' },
        { b: 3, n: 'Enable operation', d: '1 = 펄스 인에이블 / 0 = 펄스 억제' },
        { b: 4, n: 'Operating condition', d: '1 = 램프 발생기 인에이블 가능 / 0 = 출력 0' },
        { b: 5, n: 'Continue RFG', d: '1 = 램프 계속 / 0 = 동결' },
        { b: 6, n: 'Enable setpoint', d: '1 = 설정값 인에이블 / 0 = 0으로' },
        { b: 7, n: 'Acknowledge fault', d: '폴트 확인' },
        { b: 10, n: 'Control via PLC', d: '1 = PLC 제어' },
        { b: 11, n: 'RFG active', d: '1 = 램프 발생기 활성' },
        { b: 12, n: 'Open holding brake', d: '1 = 보류 브레이크 무조건 개방' },
        { b: 14, n: 'Torque control', d: '1 = 토크 제어 / 0 = 속도 제어' }
      ])
    },
    tpos: {
      id: 'tpos', label: '텔레그램 7·9·110·111 (위치결정)', pg: 215,
      bits: bits([
        { b: 0, n: 'ON/OFF1', d: '1 = ON / 0 = OFF1' },
        { b: 1, n: 'No OFF2', d: '1 = OFF2 아님 / 0 = OFF2(즉시 펄스 차단)' },
        { b: 2, n: 'No OFF3', d: '1 = OFF3 아님 / 0 = OFF3(p1135 램프)' },
        { b: 3, n: 'Enable operation', d: '1 = 펄스 인에이블 / 0 = 펄스 억제' },
        { b: 4, n: 'Do not reject task', d: '1 = 트래버싱 작업 거부 안 함 / 0 = 거부(최대 감속으로 정지)' },
        { b: 5, n: 'No intermediate stop', d: '1 = 중간 정지 아님 / 0 = 중간 정지' },
        { b: 6, n: 'Activate traversing task', d: '트래버싱 작업 활성' },
        { b: 7, n: 'Acknowledge fault', d: '폴트 확인' },
        { b: 8, n: 'Jog 1', d: '1 = Jog 1 신호' },
        { b: 9, n: 'Jog 2', d: '1 = Jog 2 신호' },
        { b: 10, n: 'Control via PLC', d: '1 = PLC 제어' },
        { b: 11, n: 'Start referencing', d: '1 = 원점 복귀 시작 / 0 = 정지' },
        { b: 13, n: 'External block change', d: '외부 블록 변경' }
      ])
    }
  };

  /* 프리셋은 표준 텔레그램 1 비트 정의에서 그대로 계산되는 값입니다. */
  var STW_PRESETS = [
    { v: 0x047E, ko: '준비 (OFF1)', note: 'b0=0, b1~b6=1' },
    { v: 0x047F, ko: '운전 (ON)', note: 'b0=1 포함' },
    { v: 0x04FE, ko: '고장 리셋', note: 'b7=1(확인)' },
    { v: 0x0C7F, ko: '역전 운전', note: 'b11=1(설정값 반전)' }
  ];

  /* ---- 현장 파라미터 30선 ---- */
  var PARAMS = [
    { n: 'p0304', en: 'Rated motor voltage / Mot U_rated', ko: '모터 명판의 정격전압. 명판과 다르면 전류 한계·열모델 계산이 틀어집니다.', tag: '모터 데이터', src: 'g120c', pg: 60 },
    { n: 'p0305', en: 'Rated motor current / Mot I_rated', ko: '모터 정격전류. 과부하(I²t) 보호와 토크 한계의 기준값입니다.', tag: '모터 데이터', src: 'g120c', pg: 60 },
    { n: 'p0306', en: 'Number of motors connected in parallel / Motor qty', ko: '한 인버터로 모터 여러 대를 돌릴 때의 병렬 대수. 정격전류 계산에 반영됩니다.', tag: '모터 데이터', src: 'g120c', pg: 61 },
    { n: 'p0307', en: 'Rated motor power / Mot P_rated', ko: '모터 정격출력(kW). 명판값을 그대로 넣습니다.', tag: '모터 데이터', src: 'g120c', pg: 61 },
    { n: 'p0308', en: 'Rated motor power factor / Mot cos phi rated', ko: '모터 정격 역률(cos φ). 전류 추정과 용량 판정에 쓰입니다.', tag: '모터 데이터', src: 'g120c', pg: 61 },
    { n: 'p0310', en: 'Rated motor frequency / Mot f_rated', ko: '모터 정격주파수(Hz). 50/60Hz 모터를 혼동하면 V/f 특성이 어긋납니다.', tag: '모터 데이터', src: 'g120c', pg: 62 },
    { n: 'p0311', en: 'Rated motor speed / Mot n_rated', ko: '모터 정격회전수(rpm). 슬립을 포함한 실제 명판 회전수입니다.', tag: '모터 데이터', src: 'g120c', pg: 62 },
    { n: 'p0340', en: 'Automatic calculation motor/control parameters / Calc auto par', ko: '모터·제어 파라미터 자동 계산. 1이면 전체 계산, 0이면 계산하지 않음.', tag: '시운전·저장', src: 'g120c', pg: 67 },
    { n: 'p0341', en: 'Motor moment of inertia / Mot M_mom of inert', ko: '모터 자체의 관성 모멘트. 속도 루프 게인 자동 계산의 기준입니다.', tag: '튜닝', src: 'g120c', pg: 67 },
    { n: 'p0342', en: 'Ratio between the total and motor moment of inertia / Mot MomInert Ratio', ko: '부하를 포함한 전체 관성 ÷ 모터 관성(관성비). 속도 루프 게인 계산에 직접 들어갑니다.', tag: '튜닝', src: 's120', pg: 221 },
    { n: 'p0640', en: 'Current limit / Current limit', ko: '전류 한계(모터 정격전류에 대한 %). 토크 한계를 사실상 결정합니다.', tag: '제어·램프', src: 'g120c', pg: 95 },
    { n: 'p1080', en: 'Minimum speed / n_min', ko: '최소 속도. 0으로 두면 정지까지 허용합니다.', tag: '제어·램프', src: 'g120c', pg: 146 },
    { n: 'p1082', en: 'Maximum speed / n_max', ko: '최대 속도. 기계 허용 회전수를 넘지 않게 제한합니다.', tag: '제어·램프', src: 'g120c', pg: 146 },
    { n: 'p1120', en: 'Ramp-function generator ramp-up time / RFG ramp-up time', ko: '가속(램프 상승) 시간 — 0에서 최대속도까지 걸리는 시간.', tag: '제어·램프', src: 'g120c', pg: 150 },
    { n: 'p1121', en: 'Ramp-function generator ramp-down time / RFG ramp-down time', ko: '감속(램프 하강) 시간 — 최대속도에서 0까지 걸리는 시간.', tag: '제어·램프', src: 'g120c', pg: 151 },
    { n: 'p1135', en: 'OFF3 ramp-down time / OFF3 t_RD', ko: 'OFF3(급정지) 명령 때 쓰는 감속 시간. 일반 감속(p1121)과 따로 둡니다.', tag: '제어·램프', src: 'g120c', pg: 152 },
    { n: 'p1000', en: 'Speed setpoint selection / n_set sel', ko: '속도 지령을 어디서 받을지(키패드·아날로그·필드버스·MOP) 고르는 설정.', tag: '제어·램프', src: 'g120c', pg: 131 },
    { n: 'p0604', en: 'Mot_temp_mod 2/sensor alarm threshold / Mod 2/sens A_thr', ko: '모터 온도 경보(A) 임계. 이 값을 넘으면 경보가 뜹니다.', tag: '온도 감시', src: 'g120c', pg: 86 },
    { n: 'p0605', en: 'Mot_temp_mod 1/2/sensor threshold and temperature value / Mod1/2/sens T_thr', ko: '모터 온도 폴트(F) 임계. 경보 임계 초과 후 지연시간이 지나면 폴트가 됩니다.', tag: '온도 감시', src: 'g120c', pg: 87 },
    { n: 'p0610', en: 'Motor overtemperature response / Mot temp response', ko: '모터 과열 시 반응(경보만/폴트 등). F07011의 정지 반응을 바꿀 때 봅니다.', tag: '온도 감시', src: 'g120c', pg: 88 },
    { n: 'p0010', en: 'Drive commissioning parameter filter / Drv comm. par_filt', ko: '시운전용 파라미터 필터. 1이면 빠른 시운전에 필요한 항목만 보입니다.', tag: '시운전·저장', src: 'g120c', pg: 29 },
    { n: 'p3900', en: 'Completion of quick commissioning / Compl quick_comm', ko: '빠른 시운전 종료. 모터 데이터 계산과 함께 시운전을 마칩니다.', tag: '시운전·저장', src: 'g120c', pg: 292 },
    { n: 'p0971', en: 'Save parameters / Save par', ko: '파라미터를 RAM에서 ROM으로 저장. 전원을 껐다 켜도 값이 남게 합니다.', tag: '시운전·저장', src: 'g120c', pg: 128 },
    { n: 'p2118', en: 'Change message type message number / Chng type msg_no', ko: '메시지 종류를 바꿀 메시지 번호(예: F07011). 현장에서 경보로 낮출 때 씁니다.', tag: '통신', src: 'g120c', pg: 243 },
    { n: 'p2119', en: 'Change message type type / Change type type', ko: 'p2118에서 고른 메시지를 어떤 종류(경보/폴트)로 바꿀지 지정합니다.', tag: '통신', src: 'g120c', pg: 243 },
    { n: 'r0021', en: 'CO: Actual speed smoothed / Actual speed', ko: '평활된 실제 회전수. 램프·과부하 판정을 볼 때 기준으로 씁니다.', tag: '모니터', src: 'g120c', pg: 30 },
    { n: 'r0945', en: 'Fault code / Fault code', ko: '발생한 고장 번호(버퍼 64개). 현재 고장 8건 + 확인된 과거 고장이 이어집니다.', tag: '고장 이력', src: 'g120c', pg: 125 },
    { n: 'r0947', en: 'Fault number / Fault number', ko: '고장 번호 — r0945와 같은 값입니다.', tag: '고장 이력', src: 'g120c', pg: 126 },
    { n: 'r0948', en: 'Fault time received in milliseconds / t_fault recv ms', ko: '고장이 발생한 시각(ms). 언제 났는지 볼 때 씁니다.', tag: '고장 이력', src: 'g120c', pg: 126 },
    { n: 'r0949', en: 'Fault value / Fault value', ko: '고장 부가값(정수). 같은 코드라도 이 값으로 세부 원인이 갈립니다.', tag: '고장 이력', src: 'g120c', pg: 126 }
  ];

  /* ---- 현장 용어 ---- */
  var GLOSSARY = [
    { k: 'DC링크 (DC link)', d: '드라이브 안에서 교류를 정류해 만든 직류 회로. 모터로 나가는 펄스의 에너지가 여기에 모입니다. 전원을 끊어도 이 커패시터에 전압이 남습니다.', src: 'g120c', pg: 38 },
    { k: '프리차지 (Pre-charging)', d: '전원 투입 순간 DC링크 커패시터를 저항 등을 통해 천천히 충전하는 과정. 돌입전류로 퓨즈·정류부가 상하지 않게 합니다.', src: 'g120c', pg: 96 },
    { k: 'OFF1 / OFF2 / OFF3', d: '정지 명령 3종. OFF1 = 램프로 제동 후 펄스 차단 / OFF2 = 즉시 펄스 차단 / OFF3 = OFF3 램프(p1135)로 제동 후 펄스 차단.', src: 'v90', pg: 212 },
    { k: 'STO (Safe Torque Off)', d: '안전 기능. 구동 전원을 안전하게 끊어 모터에 토크가 생기지 않게 합니다. 우회·단락 시키지 말고 매뉴얼 절차대로 시험합니다.', src: 'g120c', pg: 350 },
    { k: 'BOP / IOP', d: '드라이브에 꽂는 조작 패널. BOP(Basic Operator Panel)는 기본형이고, IOP는 화면·파라미터 복사 기능이 있는 지능형 패널입니다.', src: 'v90', pg: 149 },
    { k: 'MLFB (주문번호)', d: '지멘스 제품의 주문번호. 명판의 6SL… 번호로 모델과 용량을 확인합니다(이 앱은 앞자리로 모델을 자동 선택).' },
    { k: 'PROFIdrive', d: '지멘스 드라이브의 필드버스 통신 규격. PLC가 보내는 제어워드(STW)와 드라이브가 돌려주는 상태워드(ZSW)로 운전합니다.', src: 'v90', pg: 212 },
    { k: 'STW1 (제어워드1)', d: 'PLC → 드라이브로 가는 16비트 명령. ON/OFF·인에이블·리셋·회전반전 등이 비트로 들어 있습니다.', src: 'v90', pg: 212 },
    { k: 'ZSW1 (상태워드1)', d: '드라이브 → PLC로 오는 16비트 상태. 운전 준비·운전 중·폴트·경고·스위치온 금지 등을 알려 줍니다. 이 앱의 상태워드 화면에서 값을 풀어 볼 수 있습니다.' },
    { k: '27648', d: 'S7 아날로그 입력의 100% 기준 원시값. 0~10V·0~20mA가 0~27648로 들어오고, 4~20mA는 4mA 지점부터 시작합니다. 32767은 단선 표시로 쓰입니다.' },
    { k: 'LU (Length Unit)', d: 'EPOS(기본 위치결정)에서 쓰는 길이 단위. 보통 1LU = 1µm로 두고, 1mm = 1000LU가 됩니다.', src: 'v90', pg: 175 },
    { k: 'EPOS (기본 위치결정)', d: '드라이브가 직접 위치 지령을 받아 위치결정하는 모드. V90은 p29003 = 1로 전환합니다.', src: 'v90', pg: 141 },
    { k: '백래시 (Backlash)', d: '기어·볼스크류 사이의 유격. 방향을 바꿀 때 지령과 실제가 어긋나는 원인입니다. V90은 p2583으로 보정합니다.', src: 'v90', pg: 177 },
    { k: 'Kv / Kp (위치·속도 게인)', d: '위치 루프·속도 루프의 비례 게인. 크면 응답이 빠르고 진동 위험이 커집니다.', src: 'v90', pg: 248 },
    { k: 'Tn (적분 시정수)', d: '속도 루프 적분 시간. 너무 짧으면 헌팅·진동이 생기고, 길면 정상 편차가 남습니다.', src: 'v90', pg: 248 },
    { k: '노치 필터 (Notch)', d: '특정 주파수만 골라 이득을 낮추는 필터. 기계 공진(휘파람·고주파 소음)을 눌러 게인을 더 올릴 수 있게 합니다.', src: 'v90', pg: 259 }
  ];

  /* ---- 모터 참고 사양표 (계산값) ----
     3상 유도전동기 I = P×1000 / (√3×V×cosφ×η). 효율·역률은 4극 표준형의 통상 범위에서 잡은 가정값이며
     명판값이 우선입니다. 표에 가정값을 함께 적어 계산 근거를 숨기지 않습니다. */
  var MOTOR = [
    { kw: 0.37, eff: 0.72, pf: 0.75 }, { kw: 0.55, eff: 0.74, pf: 0.76 },
    { kw: 0.75, eff: 0.77, pf: 0.79 }, { kw: 1.1, eff: 0.79, pf: 0.80 },
    { kw: 1.5, eff: 0.81, pf: 0.82 }, { kw: 2.2, eff: 0.83, pf: 0.83 },
    { kw: 3, eff: 0.84, pf: 0.84 }, { kw: 4, eff: 0.85, pf: 0.85 },
    { kw: 5.5, eff: 0.87, pf: 0.86 }, { kw: 7.5, eff: 0.88, pf: 0.87 },
    { kw: 11, eff: 0.89, pf: 0.88 }, { kw: 15, eff: 0.90, pf: 0.88 },
    { kw: 18.5, eff: 0.91, pf: 0.89 }, { kw: 22, eff: 0.91, pf: 0.89 },
    { kw: 30, eff: 0.92, pf: 0.89 }, { kw: 37, eff: 0.93, pf: 0.89 },
    { kw: 45, eff: 0.93, pf: 0.89 }, { kw: 55, eff: 0.94, pf: 0.89 },
    { kw: 75, eff: 0.94, pf: 0.89 }, { kw: 90, eff: 0.95, pf: 0.89 },
    { kw: 110, eff: 0.95, pf: 0.89 }
  ];

  /* ---- 서보 이동거리·기어비 공식 (공식 매뉴얼 확인분) ---- */
  var SERVO = {
    v90: [
      { p: 'p29247', en: 'LU per load revolution', ko: '부하 1회전당 LU', pg: 175, src: 'v90' },
      { p: 'p29248', en: 'Load revolutions (Mechanical gear: Numerator)', ko: '기계 기어: 부하 회전수(분자)', pg: 175, src: 'v90' },
      { p: 'p29249', en: 'Motor revolutions (Mechanical gear: Denominator)', ko: '기계 기어: 모터 회전수(분모)', pg: 175, src: 'v90' },
      { p: 'p2583', en: 'Backlash compensation', ko: '백래시 보정량', pg: 177, src: 'v90' },
      { p: 'p2604', en: 'Reference point', ko: '기준점(원점) 좌표', pg: 177, src: 'v90' }
    ],
    s120: [
      { p: 'p2503', en: 'LR length unit LU per 10 mm', ko: '10mm당 LU (리니어 스케일 기준)', pg: 922, src: 's120' },
      { p: 'p2504', en: 'LR motor/load motor revolutions', ko: '기어비 분자: 모터 회전수', pg: 922, src: 's120' },
      { p: 'p2505', en: 'LR motor/load load revolutions', ko: '기어비 분모: 부하 회전수', pg: 923, src: 's120' },
      { p: 'p2506', en: 'LR length unit LU per load revolution', ko: '부하 1회전당 LU', pg: 923, src: 's120' }
    ]
  };

  /* ---- 수동 튜닝 가이드 ---- */
  var TUNING = {
    order: [
      { t: '① 관성비 확인', d: '부하 관성 ÷ 모터 관성. 이 값이 틀리면 게인을 아무리 만져도 소용없습니다. V90은 p29022, S120은 p0342입니다.', ps: 'V90 p29022 · S120 p0342' },
      { t: '② 공진부터 잡기', d: '고주파 소음이 있으면 게인을 올리기 전에 노치 필터로 공진을 줄입니다. V90은 p1656 활성·p1658 주파수·p1659 댐핑, 노치 2~4는 p1663~p1676입니다.', ps: 'V90 p1656/p1658/p1659/p1663~p1676' },
      { t: '③ 속도 루프 (Kp → Tn)', d: '비례게인을 조금씩 올려 진동 직전까지 올린 뒤, 적분시정수로 잔류 편차를 줄입니다. V90은 p29120·p29121, S120은 p1460·p1462입니다.', ps: 'V90 p29120/p29121 · S120 p1460/p1462' },
      { t: '④ 위치 루프 + 피드포워드', d: '마지막에 위치 게인을 올리고, 추종 오차가 남으면 피드포워드를 채웁니다. V90 p29110·p29111, S120 p2538·p2534입니다.', ps: 'V90 p29110/p29111 · S120 p2538/p2534' }
    ],
    symptom: [
      { s: '고주파 소음·휘파람(기계 공진)', c: '속도 게인이 공진 주파수를 건드림', a: '공진 주파수를 찾아 노치 필터 적용, 또는 속도 게인을 10~20% 낮춥니다.', ps: 'V90 p1658·p1663~ / S120 p1658' },
      { s: '저주파 헌팅(축이 앞뒤로 출렁)', c: '속도 게인 과다 또는 적분시정수(Tn)가 너무 짧음', a: '속도 게인을 낮추고 Tn을 늘립니다. 관성비(p29022/p0342)도 함께 확인합니다.', ps: 'V90 p29120·p29121·p29022' },
      { s: '정지 위치에서 삐빅·오버슈트', c: '위치 게인 과다 또는 가감속이 급격', a: '위치 게인을 낮추거나 저크 제한·S-커브로 가감속을 완만하게 합니다.', ps: 'V90 p29110·p2572/p2573' },
      { s: '응답이 굼뜨고 추종 오차 큼', c: '게인이 낮거나 피드포워드 부족', a: '속도·위치 게인을 단계적으로 올리되, 오버슈트 직전 값의 70~80%에서 멈춥니다.', ps: 'V90 p29120·p29110·p29111' }
    ],
    notes: [
      'V90은 p29021로 튜닝 모드를 고릅니다: 0 = 수동(자동 튜닝 끔), 1 = 원버튼 자동 튜닝, 3 = 실시간 자동 튜닝, 5 = 수동(게인을 기본값으로).',
      '원버튼 자동 튜닝은 서보온 후 시험 신호로 축이 실제로 움직입니다. 회전 한계(p29027)와 기계 간섭을 먼저 확인하세요.',
      '실시간 자동 튜닝은 가속 시간 100ms 이상, 가감속 토크가 정격의 15% 이상일 때 제대로 동작합니다.',
      'S210은 웹서버의 One Button Tuning으로 조정하며, 동적 특성을 Conservative(60%) / Standard(80%) / Dynamic(100%) 중에서 고릅니다.',
      'S120은 p0340(자동 계산)으로 모터·제어 파라미터를 계산한 뒤, 필요하면 위 수동 절차로 다듬습니다.'
    ]
  };

  window.PD3DATA = {
    shock: SHOCK, sources: SRC, stw: STW, stwPresets: STW_PRESETS,
    params: PARAMS, glossary: GLOSSARY, motor: MOTOR, servo: SERVO, tuning: TUNING,
    repoIssues: 'https://github.com/sw391011-png/sw391011-png.github.io/issues/new'
  };
})();
