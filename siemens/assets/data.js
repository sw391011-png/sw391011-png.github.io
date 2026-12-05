/* PLC 닥터 데이터 — 지멘스 공식 매뉴얼 검증본 (2026-12-05)
   원칙: 공식 문서에서 확인한 코드·원인·조치만 수록. 미확인 코드는 넣지 않는다. */
(function () {
  'use strict';

  var S = {
    s120list: { t: 'SINAMICS S120/S150 List Manual (04/2014)', u: 'https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf' },
    s120fh1: { t: 'SINAMICS S120 Function Manual FH1 — Monitoring and protective functions', u: 'https://www.manualsdir.com/manuals/84895/efficient-networks-siemens-sinamics-s120.html?page=291' },
    s120drive: { t: 'SINAMICS S120 Drive functions 06/2020 — Position control', u: 'https://cache.industry.siemens.com/dl/files/535/109781535/att_1029533/v1/S120_drive_fct_man_0620_en-US.pdf' },
    s120safe: { t: 'SINAMICS S120 Safety Integrated 06/2020', u: 'https://cache.industry.siemens.com/dl/files/722/109781722/att_1031219/v1/S120_safety_fct_man_0620_en-US.pdf' },
    g120list: { t: 'SINAMICS G120 List Manual 04/2018 (faults and alarms)', u: 'https://www.manualshelf.com/manual/siemens/cu230p-2-can/user-manual-english/page-798.html' },
    v90: { t: 'SINAMICS V90 Operating Instructions 05/2022', u: 'https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf' },
    ouc: { t: 'TIA Portal — TSEND_C ERROR/STATUS (V21)', u: 'https://docs.tia.siemens.cloud/r/en-us/v21/open-user-communication-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2' },
    tcon: { t: 'TIA Portal — TCON/TDISCON STATUS', u: 'https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_eses_20/communication/profinet/open-user-communication/tcon-tdiscon-tsend-and-trcv-instructions/tcon-tdiscon-tsend-and-trcv-tcp-communication-instructions' },
    mb: { t: 'TIA Portal — MB_CLIENT STATUS (V21)', u: 'https://docs.tia.siemens.cloud/r/en-us/v21/modbus-tcp-s7-1200-s7-1500-s7-1200-g2/modbus-tcp-for-the-library-versions-v4.0-and-later-of-the-s7-1200-cpus-and-as-of-v3.x-of-the-s7-1500-cpus-s7-1200-s7-1500-s7-1200-g2/mb_client-communicating-via-profinet-as-a-modbus-tcp-client-s7-1200-s7-1500-s7-1200-g2/parameter-status-s7-1200-s7-1500-s7-1200-g2' },
    mc: { t: 'S7-1500/S7-1500T Motion Control — Error IDs (V21)', u: 'https://docs.tia.siemens.cloud/r/en-us/v21/using-s7-1500-motion-control-s7-1500-s7-1500t/s7-1500/s7-1500t-motion-control-alarms-and-error-ids-s7-1500-s7-1500t/error-ids-in-motion-control-instructions-s7-1500-s7-1500t/error-ids-16-0000-16-800f-s7-1500-s7-1500t' },
    mc8400: { t: 'S7-1200 Motion Control — ErrorIDs 16#8400-16#8412 (V21)', u: 'https://docs.tia.siemens.cloud/r/en-us/v21/using-s7-1200-motion-control-s7-1200/appendix-s7-1200/list-of-errorids-and-errorinfos-technology-objects-v6...v8-s7-1200/errorids-16-8400-16-8412-s7-1200' },
    tech: { t: 'S7-1500 Motion Control — Overview of the technology alarms (V21)', u: 'https://docs.tia.siemens.cloud/r/en-us/v21/using-s7-1500-motion-control-s7-1500-s7-1500t/s7-1500/s7-1500t-motion-control-alarms-and-error-ids-s7-1500-s7-1500t/technology-alarms-s7-1500-s7-1500t/overview-of-the-technology-alarms-s7-1500-s7-1500t' },
    sina: { t: 'Siemens — Blocks for activating SINAMICS with S7-1200/1500 (07/2023)', u: 'https://cache.industry.siemens.com/dl/files/044/109475044/att_1148195/v1/SINAMICS_blocks_for_TIA_Portal_S7_1200_1500_07_2023_EN.pdf' },
    zsw: { t: 'SINAMICS G120 Fieldbusses — ZSW1/STW1 (04/2014)', u: 'https://cache.industry.siemens.com/dl/files/275/109981275/att_1314024/v1/A6V10556730.pdf' },
    cpuled: { t: 'S7-1500 Manual Collection — Status and error display of the CPU (V21)', u: 'https://docs.tia.siemens.cloud/r/simatic_s7_1500_et_200mp_manual_collection_enus_21/device-specific-information/central-processing-units/cpu-1511-1-pn-6es7511-1al03-0ab0/interrupts-error-messages-diagnostics-and-system-alarms/status-and-error-display-of-the-cpu' },
    ob: { t: 'S7-1500 — Events and OBs, default system reaction (V21)', u: 'https://docs.tia.siemens.cloud/r/en-us/v21/functional-description-of-s7-1500-cpus-s7-1500/basics-of-program-execution-s7-1500/events-and-obs-s7-1500' },
    ob86: { t: 'S7-1500 — Rack error OB (OB86) start information (V21)', u: 'https://docs.tia.siemens.cloud/r/en-us/v21/functional-description-of-s7-1500-cpus-s7-1500/organization-blocks-s7-1500/description-of-all-types-of-organization-blocks-s7-1500/rack-error-ob-s7-1500' },
    ob80: { t: 'S7-1500 — Time error OB (OB80) (V21)', u: 'https://docs.tia.siemens.cloud/r/en-us/v21/functional-description-of-s7-1500-cpus-s7-1500/organization-blocks-s7-1500/description-of-all-types-of-organization-blocks-s7-1500/time-error-ob-s7-1500' },
    diag: { t: 'SIMATIC S7-1500/ET 200 Diagnostics Function Manual', u: 'https://cache.industry.siemens.com/dl/files/926/59192926/att_98825/v1/s71500_diagnosis_function_manual_en-US_en-US.pdf' },
    bu: { t: 'ET 200SP Manual Collection — Selecting the BaseUnit (V20)', u: 'https://docs.tia.siemens.cloud/r/simatic_et_200sp_manual_collection_enus_20/basic-information/distributed-i/o-system/application-planning/selecting-the-baseunit-for-i/o-modules/digital-fail-safe-communication-technology-or-analog-modules-without-temperature-measurement' },
    groupdiag: { t: 'TIA Portal — ET 200SP Group diagnostics, missing supply voltage L+', u: 'https://docs.tia.siemens.cloud/r/en-us/v20/editing-devices-and-networks/additional-information-on-configurations/distributed-i/o/et-200sp/interface-module-parameters/group-diagnostics-missing-supply-voltage-l' },
    im155: { t: 'ET 200SP IM 155-6 PN ST Manual', u: 'https://cache.industry.siemens.com/dl/files/173/59768173/att_917983/v1/et200sp_im_155_6_pn_st_manual_en-US_en-US.pdf' },
    di8: { t: 'ET 200SP DI 8x24VDC HF Manual — DIAG LED', u: 'https://cache.industry.siemens.com/dl/files/542/66912542/att_882645/v1/et200sp_di_8x24vdc_hf_manual_en-US_en-US.pdf' },
    ai420: { t: 'ET 200SP AI 4xI 2-wire 4...20mA HART — Analog value representation', u: 'https://docs.tia.siemens.cloud/r/simatic_et_200sp_manual_collection_eses_20/device-specific-information/i/o-modules/analog-output-modules/analog-input-module-ai-4xi-2-wire-4...20ma-hart/appendix/analog-value-representation/representation-of-analog-values' },
    passiv: { t: 'Siemens — Passivation and Reintegration of F-I/O (S7-1200F/1500F/ET 200SP)', u: 'https://cache.industry.siemens.com/dl/files/119/22304119/att_1081353/v3/22304119_Passivation_Reintegration_1200F_1500F_ET200SP_V2_1_en.pdf' },
    fdi: { t: 'ET 200SP F-DI 8x24VDC HF Equipment Manual', u: 'https://support.industry.siemens.com/dl/files/402/109803402/att_1083697/v4/et200sp_f-di_8x24vdc_hf_manual_en-US_en-US.pdf' },
    sfbf: { t: 'ET 200eco PN — Diagnostics using the LED display', u: 'https://docs.tia.siemens.cloud/r/fail_safe_modules_manual_collection_enus_20/device-specific-information/et-200eco-pn-fail-safe-modules/basic-information/et-200eco-pn/interrupt-error-and-system-messages/diagnostics-by-means-of-led-display/diagnostics-using-the-led-display-on-the-i/o-devices' },
    im151: { t: 'ET 200S IM151-3 PN Manual — SF/BF LED', u: 'https://cache.industry.siemens.com/dl/files/131/30598131/att_80295/v1/et200s_im151_3_pn_manual_en-US_en-US.pdf' },
    cp1626: { t: 'SIMATIC NET CP 1626 — BF/SF LED display', u: 'https://cache.industry.siemens.com/dl/files/172/109737172/att_897136/v1/BA_CP1626_76.pdf' },
    devname: { t: 'TIA Portal — Assigning the device name and IP address', u: 'https://docs.tia.siemens.cloud/r/en-us/v20/editing-devices-and-networks/creating-configurations/configuring-profinet-io/configure-profinet-io/addressing-profinet-devices/assigning-the-device-name-and-ip-address' },
    a08526: { t: 'Siemens FAQ — A08526 PROFINET no cyclic connection, BF quick flash', u: 'https://cache.industry.siemens.com/dl/files/314/109478314/att_852126/v3/109478314_FAQ-0F72C0NM_en.pdf' },
    gsdcase: { t: 'TIA Portal GSDML 버전 불일치 사례 (IMD 기술문서)', u: 'https://industrialmonitordirect.com/blogs/knowledgebase/s7-1200-upload-error-fixing-gsdml-version-mismatch-in-tia-portal' }
  };

  var cats = [
    { id: 'all', label: '전체' },
    { id: 'drive', label: '서보·드라이브' },
    { id: 'comm', label: '통신' },
    { id: 'pc', label: 'PC 모니터링' },
    { id: 'et200', label: 'ET 200' },
    { id: 'cpu', label: 'CPU' },
    { id: 'config', label: '구성·TIA' }
  ];

  var types = [
    { id: 'all', label: '전체' },
    { id: 'fault', label: 'Fault (F)' },
    { id: 'alarm', label: 'Alarm (A)' },
    { id: 'errorid', label: 'ErrorID' },
    { id: 'tech', label: '기술 경보' },
    { id: 'status', label: 'STATUS' },
    { id: 'led', label: 'LED' },
    { id: 'param', label: '파라미터' },
    { id: 'analog', label: '아날로그' }
  ];

  var cards = [
    /* ======================= 서보·드라이브 ======================= */
    {
      id: 'drive-f30001', cat: 'drive', type: 'fault',
      codes: ['F30001', '30001'],
      title: '파워유닛: 과전류', sub: 'SINAMICS S120/S150 · G120 · S210 계열 공통 번호',
      meaning: '파워유닛의 전류 감시가 동작해 펄스를 차단했습니다(OFF2). 폴트 값 r0949에 어느 상에서 걸렸는지가 남습니다.',
      causes: ['모터·모터 케이블의 상간 단락 또는 지락', '가속 램프(p1120)가 짧거나 부하가 큼', '모터 정격·성형/델타 결선 등 모터 데이터 불일치', '모터 케이블이 허용 길이를 초과', '파워유닛 결함'],
      steps: ['전원을 차단하고 DC링크 방전을 기다립니다. 표시등이 꺼진 것을 확인한 뒤 작업합니다.', '모터 케이블과 권선의 절연·단락을 자격자와 함께 확인합니다.', '모터 명판과 p0304~p0311 등 모터 데이터, 성형/델타 결선을 대조합니다.', '가속 시간 p1120·p1130을 늘려 재시험합니다.', '케이블 길이를 하드웨어 매뉴얼 한도와 비교하고, 반복되면 파워유닛 교체를 검토합니다.'],
      tia: 'Startdrive/STARTER → Diagnostics → Alarm list에서 F30001 선택 → Fault value(r0949). TIA에서는 드라이브 진단 탭 또는 SINA_PARA로 r0949 판독.',
      params: ['r0949', 'p1120', 'p1130', 'p0640'],
      ack: 'IMMEDIATELY — 원인 제거 후 리셋',
      warn: 'DC링크는 전원 차단 후에도 충전되어 있습니다. 방전 확인 전 모터 케이블을 만지지 마세요.',
      src: [S.s120fh1, S.s120list], kw: ['과전류', 'overcurrent', 'OFF2', '모터 단락']
    },
    {
      id: 'drive-f30002', cat: 'drive', type: 'fault',
      codes: ['F30002', '30002'],
      title: '파워유닛: DC링크 과전압', sub: 'SINAMICS S120/S150 · G120',
      meaning: 'DC링크 전압이 파워유닛 한계를 넘었습니다. 감속 중인 부하가 에너지를 되돌려 주거나, 램프다운이 너무 짧을 때 자주 납니다.',
      causes: ['무거운 부하를 급히 감속해 회생 에너지가 유입', '감속 램프(p1121)가 너무 짧음', 'Vdc_max 컨트롤러가 꺼져 있음', '공급 전압이 높거나 상이 결손'],
      steps: ['r0026으로 DC링크 전압을 확인하고 p0210 설정과 비교합니다.', '감속 시간 p1121을 늘리고 Vdc_max(p1240/p1280) 설정을 확인합니다.', '계속 회생하는 부하라면 제동저항 또는 Active Line Module 구성을 검토합니다.', '공급 전원 전압·상 결손은 자격자 또는 전력품질 기록계로 확인합니다.'],
      tia: 'Startdrive → Function diagrams / Parameter r0026, r1242. TIA Watch Table에서 r0026 모니터링.',
      params: ['r0026', 'p0210', 'p1121', 'p1240', 'p1280'],
      ack: 'IMMEDIATELY', src: [S.s120fh1, S.g120list], kw: ['과전압', 'overvoltage', '회생', '제동저항']
    },
    {
      id: 'drive-f30003', cat: 'drive', type: 'fault',
      codes: ['F30003', '30003'],
      title: '파워유닛: DC링크 저전압', sub: 'SINAMICS S120/S150 · G120',
      meaning: 'DC링크 전압이 최소치 아래로 떨어졌습니다. 순간 정전, 상 결손, 인피드(Line Module) 정지가 대표 원인입니다.',
      causes: ['공급 순단 또는 낮은 전압', '메인 회로 상 결손·휴즈 단선', 'S120에서 인피드가 정지·고장', '큰 부하 투입으로 순간 전압 강하'],
      steps: ['r0026으로 DC링크 전압 추이를 먼저 봅니다.', '휴즈와 3상을 확인합니다(활선 점검은 자격자).', 'S120이면 인피드의 자체 폴트 메시지를 함께 확인합니다.', '전원 복귀 후에도 반복되면 공급 용량·케이블 전압강하를 점검합니다.'],
      tia: 'Startdrive → r0026, 인피드 진단. TIA에서는 OB82/OB86 발생 여부도 함께 확인.',
      params: ['r0026', 'p0210'], ack: 'IMMEDIATELY', src: [S.s120fh1, S.g120list], kw: ['저전압', 'undervoltage', '정전']
    },
    {
      id: 'drive-f30004', cat: 'drive', type: 'fault',
      codes: ['F30004', '30004'],
      title: '파워유닛: 방열판 과온', sub: 'SINAMICS S120/S150 · G120',
      meaning: '파워유닛 방열판 온도가 허용치를 넘었습니다. 경고 단계는 A05000입니다.',
      causes: ['팬 정지 또는 냉각 경로 막힘', '주변 온도가 높음', '과부하 또는 기준보다 높은 펄스 주파수(p1800)'],
      steps: ['팬이 도는지, 필터·방열판에 먼지가 쌓였는지 확인합니다.', '드라이브 주변 온도를 측정합니다.', '부하율과 펄스 주파수 p1800을 확인합니다.', '팬 교체 주기와 막힘 상태를 정비 이력에 남깁니다.'],
      tia: 'Startdrive → r0036, r0037(온도).',
      params: ['r0037', 'p1800'], ack: 'IMMEDIATELY', src: [S.s120fh1], kw: ['과온', '팬', '냉각', 'overtemperature']
    },
    {
      id: 'drive-f30005', cat: 'drive', type: 'fault',
      codes: ['F30005', '30005'],
      title: '파워유닛: I2t 과부하', sub: 'SINAMICS S120/S150 · G120',
      meaning: '정격 전류를 오래 넘겨 파워유닛 열부하 모델(r0036)이 100%에 도달했습니다.',
      causes: ['연속 부하가 파워유닛 정격에 비해 큼', '반복 듀티가 정격 주기를 초과', '모터와 파워유닛 정격 전류 불일치'],
      steps: ['r0036 열부하율과 실제 부하 전류를 확인합니다.', '모터·파워유닛 정격 전류를 비교합니다.', '듀티 사이클과 전류 제한 p0640을 조정합니다.', '반복되면 한 단계 큰 파워유닛을 검토합니다.'],
      tia: 'Startdrive → r0036, r0067. TIA Watch Table로 부하 전류 추이 기록.',
      params: ['r0036', 'p0640'], ack: 'IMMEDIATELY', src: [S.s120list], kw: ['과부하', 'I2t', '열부하']
    },
    {
      id: 'drive-f30011', cat: 'drive', type: 'fault',
      codes: ['F30011', '30011'],
      title: '파워유닛: 메인 회로 상 결손', sub: 'SINAMICS S120/S150 · G120',
      meaning: 'DC링크 리플이 커져 입력 상 하나가 빠졌거나 불평형이라고 판단했습니다.',
      causes: ['메인 휴즈 단선 또는 상 결손', '상간 전압 불평형', '전원과 드라이브 사이 공진', '모터 상 결손'],
      steps: ['전원 차단 후 메인 휴즈를 확인합니다.', '3상 전압을 측정합니다(활선은 자격자).', '단상 부하로 인한 불평형이 있는지 확인합니다.', '모터 케이블 상을 끝까지 점검합니다.'],
      tia: 'Startdrive → Alarm list, r0069(상 전류).',
      params: ['r0069'], ack: 'IMMEDIATELY', src: [S.s120fh1], kw: ['상결손', '휴즈', 'phase failure']
    },
    {
      id: 'drive-f30015', cat: 'drive', type: 'fault',
      codes: ['F30015', '30015'],
      title: '파워유닛: 모터 케이블 상 결손', sub: 'SINAMICS S120/S150 · G120 (섀시형은 감시 없음)',
      meaning: '드라이브와 모터 사이 케이블에서 상 하나가 끊긴 것으로 감지했습니다.',
      causes: ['케이블 도체 단선 또는 단자 풀림', 'U/f 운전에서 stall, 불안정한 속도 루프가 같은 현상을 만듦'],
      steps: ['드라이브–모터 케이블과 단자를 양끝에서 확인합니다.', 'U/f 운전이면 램프 시간을 늘려 stall을 없앱니다.', '케이블을 교체하거나 단자를 재체결합니다.'],
      tia: 'Startdrive → Alarm list, r0069.',
      params: ['r0069', 'p1120'], ack: 'IMMEDIATELY', src: [S.s120fh1], kw: ['상결손', '모터케이블', '단선']
    },
    {
      id: 'drive-f30021', cat: 'drive', type: 'fault',
      codes: ['F30021', '30021'],
      title: '파워유닛: 지락', sub: 'SINAMICS S120/S150 · G120',
      meaning: '세 상 전류의 합으로 지락을 감지했습니다. 임계값은 p0287입니다.',
      causes: ['모터 케이블 절연 손상', '모터 권선 지락', '제동저항·브레이크 배선 단락', '전류 센서 결함'],
      steps: ['전원 차단·방전 확인 후 모터와 케이블 절연을 자격자가 측정합니다.', '제동저항과 브레이크 케이블을 확인합니다.', 'p0287 임계값이 실제와 맞는지 확인합니다.', '절연 양호한데 반복되면 파워유닛 전류 센서를 의심합니다.'],
      tia: 'Startdrive → r0069[6] (상 전류 합), p0287.',
      params: ['r0069', 'p0287'], ack: 'IMMEDIATELY', src: [S.s120fh1], kw: ['지락', 'ground fault', '절연']
    },
    {
      id: 'drive-f31100', cat: 'drive', type: 'fault',
      codes: ['F31100', '31100'],
      title: '엔코더 1: 제로마크 간격 오류', sub: 'SINAMICS S120/S150',
      meaning: '측정한 제로마크 간격이 파라미터에 설정한 간격과 다릅니다. r0949에 마지막 측정 간격이 증분 단위로 남습니다(4증분 = 1펄스).',
      causes: ['엔코더 케이블 EMC 불량', '커넥터 접촉 불량', '제로마크가 등간격이 아닌 엔코더 사용', 'p0424(리니어)/p0425(로터리) 설정 불일치'],
      steps: ['엔코더 케이블을 EMC 규정대로 배선했는지 확인합니다.', '플러그 연결부를 점검합니다.', '엔코더 형식과 제로마크 간격을 확인하고 p0424/p0425를 맞춥니다.', '고속에서만 나면 p0438 필터 시간을 줄입니다.', '반복되면 엔코더 또는 케이블을 교체합니다.'],
      tia: 'Startdrive → Encoder 진단, r0949. 펄스 수 p0408도 함께 확인.',
      params: ['p0424', 'p0425', 'p0438', 'r0949'], ack: 'PULSE INHIBIT', src: [S.s120list], kw: ['엔코더', 'zeromark', '제로마크']
    },
    {
      id: 'drive-f31120', cat: 'drive', type: 'fault',
      codes: ['F31120', '31120'],
      title: '엔코더 1: 전원 공급 이상', sub: 'SINAMICS S120/S150',
      meaning: '엔코더 전원 감시가 동작했습니다. r0949을 2진수로 읽으면 원인이 비트로 나옵니다.',
      causes: ['bit0 감지선 저전압 — 케이블·커넥터 확인', 'bit1~3 엔코더 전원 과전류 — 케이블/엔코더 교체', 'bit4 PM을 통한 24V 과부하', 'bit5 EnDat 과전류, bit6/7 EnDat 과전압·HW 결함'],
      steps: ['r0949을 2진수로 읽어 어떤 비트가 켜졌는지 확인합니다.', '엔코더 케이블 품번이 맞는지 확인합니다. 6FX2002-2EQ00과 2CH00을 바꿔 끼우면 전원 핀이 반전되어 엔코더가 파손될 수 있습니다.', 'SMC30이면 bit0에서 p0404.22를 확인합니다.', '과전류 비트면 엔코더·케이블을 교체합니다.'],
      tia: 'Startdrive → r0949(2진 표시), p0404.22.',
      params: ['r0949', 'p0404'], ack: 'PULSE INHIBIT', src: [S.s120list], kw: ['엔코더 전원', 'EnDat', 'SMC30']
    },
    {
      id: 'drive-f31110', cat: 'drive', type: 'fault',
      codes: ['F31110', '31110'],
      title: '엔코더 1: 직렬 통신 오류', sub: 'SINAMICS S120/S150',
      meaning: '엔코더와 평가 모듈 사이의 직렬 통신 프로토콜 전송에 오류가 생겼습니다. r0949을 2진수로 읽으면 CRC 오류·무응답 등 원인이 비트로 나옵니다.',
      causes: ['엔코더 케이블 EMC·차폐 불량', '커넥터 접촉 불량', '엔코더 또는 Sensor Module 결함', '엔코더 형식·파라미터 불일치'],
      steps: ['엔코더 케이블 차폐와 접지를 확인합니다.', '커넥터를 재체결하고 핀 손상을 확인합니다.', 'r0949 비트로 원인을 구분합니다.', '엔코더·케이블·Sensor Module을 순서대로 교체 시험합니다.', 'Sensor Module 펌웨어와 엔코더 형식을 확인합니다.'],
      tia: 'Startdrive → r0949(2진 표시), Sensor Module 진단.',
      params: ['r0949', 'p0404', 'p0491'], ack: 'PULSE INHIBIT', src: [S.s120list], kw: ['엔코더 통신', 'CRC', 'Sensor Module']
    },
    {
      id: 'drive-f31115', cat: 'drive', type: 'fault',
      codes: ['F31115', '31115'],
      title: '엔코더 1: A/B 트랙 진폭 오류(낮음)', sub: 'SINAMICS S120/S150',
      meaning: 'A·B 트랙 합성 신호 레벨(A²+B²의 제곱근)이 허용 하한 아래로 내려갔습니다. r0949은 yyyyxxxx 16진수로, xxxx가 A트랙·yyyy가 B트랙 레벨입니다.',
      causes: ['엔코더 케이블·차폐 불량', '커넥터 접촉 불량', '엔코더 또는 케이블 손상', 'Sensor Module 접점 불량', '측정 헤드 간격·베어링 이상'],
      steps: ['r0949을 16진수로 읽어 A/B 트랙 레벨을 확인합니다(500mV ≈ 5333 hex).', '케이블 차폐·접지와 커넥터를 확인합니다.', 'Sensor Module 접점을 점검합니다.', '자체 베어링이 없는 측정기는 스캔 헤드를 조정하고, 있는 측은 축방향 힘이 걸리지 않게 합니다.', '엔코더·케이블을 교체합니다.'],
      tia: 'Startdrive → r0949, 엔코더 진단.',
      params: ['r0949', 'p0491'], ack: 'PULSE INHIBIT', src: [S.s120list], kw: ['엔코더 진폭', 'A/B 트랙', '신호 레벨']
    },
    {
      id: 'drive-f31125', cat: 'drive', type: 'fault',
      codes: ['F31125', '31125'],
      title: '엔코더 1: A/B 트랙 신호 레벨 과대', sub: 'SINAMICS S120/S150',
      meaning: 'A·B 트랙 합성 신호 레벨이 허용 상한(약 750mV)을 넘었습니다. r0949은 yyyyxxxx로 A/B 트랙 레벨을 담습니다.',
      causes: ['엔코더 신호 레벨 과대', '케이블·차폐 불량', '엔코더 또는 케이블 손상', '아날로그/디지털 변환기 과입력'],
      steps: ['r0949을 16진수로 읽어 트랙 레벨을 확인합니다.', '케이블 차폐·접지를 확인합니다.', '엔코더 또는 케이블을 교체합니다.'],
      tia: 'Startdrive → r0949, 엔코더 진단.',
      params: ['r0949', 'p0491'], ack: 'PULSE INHIBIT', src: [S.s120list], kw: ['엔코더 진폭', '과대']
    },
    {
      id: 'drive-f31150', cat: 'drive', type: 'fault',
      codes: ['F31150', '31150'],
      title: '엔코더 1: 초기화 오류', sub: 'SINAMICS S120/S150',
      meaning: 'p0404에 설정한 엔코더 기능을 실행할 수 없어 초기화에 실패했습니다. r0949을 16진수로 읽으면 p0404와 같은 비트 배열로 고장 트랙이 표시됩니다(예: bit5 = C/D 트랙 오류).',
      causes: ['p0404 엔코더 구성 오류', '엔코더 형식(증분/절대) 불일치', 'SMCxx 엔코더 케이블 불량', '엔코더 교체·파킹 후 초기화 실패'],
      steps: ['p0404 설정이 실제 엔코더와 맞는지 확인합니다.', '엔코더 형식과 SMCxx 케이블을 확인합니다.', 'r0949 비트로 어느 트랙인지 확인합니다.', '함께 발생한 다른 엔코더 폴트를 확인합니다.', '엔코더 교체 후 재 커미셔닝하고 리셋합니다.'],
      tia: 'Startdrive → p0404, r0949, 엔코더 커미셔닝.',
      params: ['p0404', 'r0949', 'p0491'], ack: 'PULSE INHIBIT', src: [S.s120list], kw: ['엔코더 초기화', 'p0404', 'C/D 트랙']
    },
    {
      id: 'drive-f07900', cat: 'drive', type: 'fault',
      codes: ['F07900', '07900'],
      title: '드라이브: 모터 블록(속도제어기 한계)', sub: 'SINAMICS S120/S150 · G120 (서보는 블록/속도제어기 포화)',
      meaning: '모터가 p2177 시간 동안 토크 한계에서 p2175 속도 임계값 아래에 머물렀습니다. 속도 실제값이 진동해 제어기 출력이 계속 한계에 닿아도 같은 감지가 됩니다.',
      causes: ['기계적 걸림·충돌·브레이크 미해제', '토크 한계(r1538/r1539)가 낮게 설정', 'p2175/p2177 감시값이 현장과 불일치', '엔코더 실제값 반전(p0410) 또는 엔코더 연결 불량'],
      steps: ['축이 손으로 돌아가는지, 브레이크가 풀리는지 확인합니다.', 'r1538/r1539 유효 토크 한계를 확인합니다.', 'p2175/p2177을 공정에 맞게 조정합니다.', 'p0410 실제값 반전과 엔코더 연결·p0408을 확인합니다.', 'EPOS 사용 중이면 모터링/회생 한계 p1528/p1529를 다시 확인합니다.'],
      tia: 'Startdrive → r1538, r1539, p2175, p2177. TIA에서는 토크 실제값 추이를 Trace로 기록.',
      params: ['p2175', 'p2177', 'r1538', 'r1539', 'p0410'], ack: 'IMMEDIATELY', src: [S.s120list, S.g120list], kw: ['모터 블록', '토크 한계', 'stall']
    },
    {
      id: 'drive-f07410', cat: 'drive', type: 'fault',
      codes: ['F07410', '07410'],
      title: '드라이브: 전류제어기 출력 한계', sub: 'SINAMICS S120/S150 · G120',
      meaning: '전류 실제값이 0인데 Uq 설정이 16ms 이상 한계에 머물렀습니다. 모터가 실제로 연결되지 않았거나 전류가 흐르지 않는 상태입니다.',
      causes: ['모터 미연결 또는 모터 접촉기 열림', '모터 데이터와 결선(성형/델타) 불일치', 'DC링크 전압 없음', '파워유닛 결함', '플라잉 리스타트 미설정'],
      steps: ['모터 연결과 접촉기를 확인합니다.', '모터 파라미터와 결선 방식을 확인합니다.', 'r0070으로 DC링크 전압을 확인합니다.', '플라잉 리스타트 p1200을 검토합니다.', '반복되면 파워유닛을 점검합니다.'],
      tia: 'Startdrive → r0070, 모터 데이터셋 p0300대, p1200.',
      params: ['r0070', 'p1200', 'p0640'], ack: 'IMMEDIATELY', src: [S.g120list], kw: ['전류제어기', 'Uq', '모터 미연결']
    },
    {
      id: 'drive-f07412', cat: 'drive', type: 'fault',
      codes: ['F07412', '07412'],
      title: '드라이브: 커뮤테이션 각도 오류(모터 모델)', sub: 'SINAMICS S120/S150 (모터 모델 기반 제어)',
      meaning: '모터 모델이 예상한 축 이동과 실제 이동이 다릅니다. 엔코더가 없거나 잘못 설정된 상태에서 자주 나타납니다.',
      causes: ['엔코더 결함 또는 미설정', '모터 파라미터 불일치', '모터·드라이브 결함', '초기 극위치 학습 실패'],
      steps: ['엔코더 형식·펄스 수·극위치 설정을 확인합니다.', '모터 데이터 식별(정지/회전 측정)을 다시 수행합니다.', '배선과 엔코더 신호를 확인합니다.', '반복되면 모터·드라이브 하드웨어를 점검합니다.'],
      tia: 'Startdrive → 모터 데이터 식별, 엔코더 설정, r0092/r0093(극위치).',
      params: ['p0408', 'p1980'], ack: 'IMMEDIATELY', src: [S.s120list], kw: ['커뮤테이션', '극위치', '엔코더 미설정']
    },
    {
      id: 'drive-f01910', cat: 'drive', type: 'fault',
      codes: ['F01910', '01910'],
      title: '필드버스 설정값 타임아웃', sub: 'SINAMICS S120/S150 · G120',
      meaning: '필드버스에서 설정값 수신이 끊겼습니다. 감시 시간 p2040 안에 설정값이 오지 않으면 설정된 정지 반응으로 폴트가 납니다.',
      causes: ['버스 연결 단선·불량', '상위 컨트롤러 전원 OFF', '컨트롤러가 STOP 상태', 'p2040 감시 시간이 너무 짧음'],
      steps: ['버스 케이블과 커넥터를 확인합니다.', '상위 PLC/마스터가 RUN인지 확인합니다.', 'p2040을 현장 스캔 주기에 맞게 조정합니다.', 'PROFIBUS면 마스터 설정과 감시 시간을 확인합니다.'],
      tia: 'Startdrive → p2040, p2047. TIA에서는 OB86/OB82와 PN 진단 동시 확인.',
      params: ['p2040', 'p2047'], ack: 'IMMEDIATELY', src: [S.s120list], kw: ['필드버스', '타임아웃', 'setpoint timeout']
    },
    {
      id: 'drive-a07400', cat: 'drive', type: 'alarm',
      codes: ['A07400', '07400'],
      title: '드라이브: DC링크 최대 전압 컨트롤러 동작', sub: 'SINAMICS S120/S150 · G120',
      meaning: 'DC링크 전압이 상한에 닿아 Vdc_max 컨트롤러가 감속 램프를 자동으로 늘렸습니다. 설정 속도와 실제 속도 사이에 편차가 생깁니다.',
      causes: ['감속 램프가 짧아 회생 에너지가 몰림', '부하가 계속 모터를 돌리는 회생 상태'],
      steps: ['감속 시간을 늘립니다.', '원하지 않으면 Vdc_max를 끕니다(p1240=0 벡터, p1280=0 U/f).', '램프를 바꿀 수 없으면 제동초퍼/회생 유닛을 검토합니다.'],
      tia: 'Startdrive → r1242, r1282, p1240/p1280.',
      params: ['r1242', 'r1282', 'p1240', 'p1280'], ack: '없음(자동 소멸)', src: [S.g120list], kw: ['Vdc_max', '회생', '경고']
    },
    {
      id: 'drive-f01600', cat: 'drive', type: 'fault',
      codes: ['F01600', '01600'],
      title: 'SI CU: STOP A 트리거됨', sub: 'SINAMICS S120 Safety Integrated (Control Unit 채널)',
      meaning: '안전 기능이 STOP A를 발생시켜 CU의 모든 드라이브 펄스를 차단했습니다. STOP F에서 p9658 경과 후 STOP A로 넘어오는 경우가 많습니다.',
      causes: ['F-DI/PROFIsafe를 통한 STO 선택', 'SI 두 채널 교차 비교 불일치(F01611 등) 후 STOP F 경과', '안전 파라미터·배선 변경'],
      steps: ['먼저 선행 SI 폴트(F01611, C01770 등)를 확인합니다.', 'F-DI 배선과 PROFIsafe 통신 상태를 확인합니다.', 'STO가 선택된 상태인지 확인하고, 해제 후 리셋합니다.', 'p9658 전환 시간과 p9650 허용 시간을 확인합니다.'],
      tia: 'Startdrive → Safety Integrated 진단, r9720~r9723, p9658.',
      params: ['p9658', 'p9650', 'p9652'], ack: 'STO 해제 후 리셋',
      warn: '안전 기능은 우회하지 않습니다. 상태 확인과 공식 절차만 따르세요.',
      src: [S.s120safe], kw: ['STO', 'Safety', 'STOP A', 'PROFIsafe']
    },
    {
      id: 'drive-f30600', cat: 'drive', type: 'fault',
      codes: ['F30600', '30600'],
      title: 'SI P2: STOP A 트리거됨 (드라이브)', sub: 'SINAMICS S120 Safety Integrated (드라이브 감시 채널)',
      meaning: '해당 드라이브 오브젝트의 안전 감시 채널이 STOP A를 발생시켰습니다. F01600과 짝으로 나타나는 경우가 많습니다.',
      causes: ['SI 채널 교차 비교 불일치 후 STOP F 경과', 'STO 선택', '안전 배선·파라미터 불일치'],
      steps: ['F01600/F01611 등 선행 폴트를 먼저 확인합니다.', '해당 축의 STO 선택 상태와 F-DI를 확인합니다.', '원인 제거 후 STO를 해제하고 리셋합니다.', '반복되면 SI 강제 점검(p9659)과 배선을 점검합니다.'],
      tia: 'Startdrive → Safety 진단, r9720~r9723.',
      params: ['p9658', 'p9659'], ack: 'STO 해제 후 리셋',
      warn: '안전 기능은 우회하지 않습니다.', src: [S.s120safe], kw: ['STO', 'Safety', 'STOP A']
    },
    {
      id: 'drive-f07452', cat: 'drive', type: 'fault',
      codes: ['F07452', '07452'],
      title: 'LR: 추종 오차 초과 (Following error)', sub: 'SINAMICS S120 EPOS / 위치 제어',
      meaning: '위치 설정값과 실제값의 차이(r2563)가 허용치 p2546을 넘었습니다.',
      causes: ['토크·가속 능력 초과', '측정 시스템 결함', '엔코더 케이블 단선', '위치 제어 방향(부호) 설정 오류', '기계적 걸림', '이송 속도·설정값 차이가 과도'],
      steps: ['r2563 현재 추종 오차와 p2546 허용치를 비교합니다.', '부하 토크와 가속도가 한계를 넘는지 확인합니다.', '엔코더·케이블과 제어 방향 부호를 확인합니다.', '기계 걸림을 확인합니다.', '이송 속도와 설정값 변화율을 낮춰 시험합니다.'],
      tia: 'Startdrive → r2563, p2546. TIA Trace로 위치 설정/실제값 동시 기록.',
      params: ['r2563', 'p2546', 'p2538'], ack: 'IMMEDIATELY', src: [S.s120drive], kw: ['추종오차', 'following error', 'EPOS']
    },
    {
      id: 'drive-params', cat: 'drive', type: 'param',
      codes: ['r0945', 'r0947', 'r0949', 'r2131', 'r2132', 'r0002', 'r0026'],
      title: '드라이브 폴트·알람 읽는 파라미터', sub: 'SINAMICS S120/S210/V90 공통 구조',
      meaning: '패널에 코드가 보여도 값까지 봐야 원인이 좁혀집니다. 폴트 버퍼는 현재 고장 8건 + 과거 7케이스(8건씩)를 보관합니다.',
      causes: [],
      steps: ['r0945: 폴트 코드 버퍼. [0]이 현재 고장 1번, [8]부터 과거 케이스입니다.', 'r0947: 폴트 번호, r0949: 폴트 값(상·비트·파라미터 번호).', 'r2131: 현재 활성 폴트 코드(0이면 없음), r2132: 마지막 알람 코드.', 'r0002: 드라이브 상태(운전/정지/폴트 등), r0026: DC링크 전압.', 'V90 등 4자리 코드 기기는 r0945/r0949, r2122(알람 코드)/r2124(알람 값)를 사용합니다.'],
      tia: 'Startdrive/STARTER → Expert list에서 직접 조회. TIA는 SINA_PARA로 r0945~r0949 판독, Watch Table로 r2131/r2132 모니터링.',
      params: ['r0945', 'r0947', 'r0949', 'r2131', 'r2132', 'r0002', 'r0026'], ack: '—', src: [S.s120list, S.v90], kw: ['폴트 버퍼', '알람 버퍼', '진단 파라미터']
    },

    /* ======================= 통신 ======================= */
    {
      id: 'comm-7000', cat: 'comm', type: 'status', codes: ['7000', '16#7000'],
      title: '7000 — 연결 없음, 작업 없음', sub: 'TCON/TSEND_C · MB_CLIENT 공통',
      meaning: '활성 작업이 없고 통신 연결도 맺어지지 않은 기본 상태입니다. 오류가 아니라 대기 상태입니다.',
      causes: ['REQ 상승 에지 전', 'DISCONNECT=1로 연결을 끊은 뒤'],
      steps: ['REQ에 상승 에지가 들어오는지 확인합니다.', '연결이 필요한데 계속 7000이면 TCON/TSEND_C 호출 자체가 실행되는지 확인합니다.'],
      tia: 'Watch Table에서 REQ, BUSY, STATUS를 같은 스캔에 기록.', params: [], ack: '—', src: [S.ouc, S.mb], kw: ['대기', '초기']
    },
    {
      id: 'comm-7001', cat: 'comm', type: 'status', codes: ['7001', '16#7001'],
      title: '7001 — 연결 설정 시작', sub: 'TSEND_C · MB_CLIENT',
      meaning: '연결 설정을 처음 시작한 상태입니다(TSEND_C). MB_CLIENT에서는 연결/해제 요청에 대한 서버 응답을 기다리는 첫 호출입니다.',
      causes: ['정상 진행 중', '상대가 응답하지 않으면 이 상태에서 오래 머묾'],
      steps: ['BUSY가 1인지 확인하고 잠시 기다립니다.', '계속 머물면 상대 IP·포트·방화벽과 케이블을 확인합니다.'],
      tia: 'STATUS와 BUSY를 함께 모니터링.', params: [], ack: '—', src: [S.ouc, S.mb], kw: ['연결중']
    },
    {
      id: 'comm-7002', cat: 'comm', type: 'status', codes: ['7002', '16#7002'],
      title: '7002 — 연결 설정 진행 중', sub: 'TSEND_C · MB_CLIENT · SINA_SPEED(정상)',
      meaning: '연결이 맺어지는 중입니다. SINA_SPEED/SINA_POS에서는 "오류 없음, 블록 처리 중"을 뜻하는 정상 값입니다.',
      causes: ['정상 진행', '상대 응답 지연'],
      steps: ['SINA 블록이면 정상입니다(다른 조치 불필요).', 'TSEND_C/MB_CLIENT에서 오래 지속되면 상대 노드 응답을 확인합니다.'],
      tia: '블록별 의미가 다르므로 FB 이름과 함께 확인.', params: [], ack: '—', src: [S.ouc, S.sina], kw: ['연결중', '정상']
    },
    {
      id: 'comm-7003', cat: 'comm', type: 'status', codes: ['7003', '16#7003'],
      title: '7003 — 연결 해제 중', sub: 'TCON/TSEND_C · MB_CLIENT',
      meaning: '통신 연결을 끊는 중입니다. ERROR는 0입니다. 이 값이 보인 직후 80C4 같은 실제 원인 코드가 따라오는 경우가 많습니다.',
      causes: ['DISCONNECT/TDISCON 호출', '통신 오류로 인한 연결 종료 절차'],
      steps: ['뒤이어 나오는 ERROR 코드(80C4/80C5/80A1)를 함께 확인합니다.', '의도한 해제인지 프로그램 흐름을 확인합니다.'],
      tia: '진단 버퍼의 연결 진단 이벤트와 시간을 맞춰 봅니다.', params: [], ack: '—', src: [S.ouc, S.mb], kw: ['해제']
    },
    {
      id: 'comm-7004', cat: 'comm', type: 'status', codes: ['7004', '16#7004'],
      title: '7004 — 연결됨, 감시 중', sub: 'TSEND_C/TRCV_C',
      meaning: '연결이 맺어져 감시 중이고, 현재 보내는 작업은 없습니다. 정상 상태입니다.',
      causes: ['정상'],
      steps: ['데이터가 안 오면 상대가 실제로 보내는지, TRCV_C의 EN/RECV 호출을 확인합니다.'],
      tia: '연결 진단에서 해당 연결 ID 상태 확인.', params: [], ack: '—', src: [S.ouc], kw: ['정상', '연결됨']
    },
    {
      id: 'comm-7005', cat: 'comm', type: 'status', codes: ['7005', '16#7005'],
      title: '7005 — 데이터 전송 중', sub: 'TSEND_C/TSEND · MB_CLIENT',
      meaning: '전송이 진행 중입니다. DONE은 아직 0입니다.',
      causes: ['정상', '상대가 느리면 오래 지속'],
      steps: ['길게 지속되면 상대 수신 처리와 네트워크 지연을 확인합니다.'],
      tia: 'BUSY/DONE/STATUS 동시 모니터링.', params: [], ack: '—', src: [S.ouc, S.mb], kw: ['전송중']
    },
    {
      id: 'comm-7006', cat: 'comm', type: 'status', codes: ['7006', '16#7006'],
      title: '7006 — 데이터 수신 중', sub: 'TRCV_C · MB_CLIENT',
      meaning: '수신 처리 중입니다. MB_CLIENT에서는 데이터를 받는 중이라는 뜻입니다.',
      causes: ['정상', '상대가 약속한 길이보다 적게 보내면 대기 지속'],
      steps: ['상대가 보내는 바이트 수와 LEN 설정을 맞춥니다.', '계속 대기하면 RCV_TIMEOUT을 확인합니다.'],
      tia: 'TRCV_C LEN, MB_CLIENT RCV_TIMEOUT.', params: [], ack: '—', src: [S.mb, S.ouc], kw: ['수신중']
    },
    {
      id: 'comm-80a1', cat: 'comm', type: 'status', codes: ['80A1', '16#80A1'],
      title: '80A1 — 연결/로컬 포트 이미 사용 중', sub: 'TCON/TSEND_C',
      meaning: '같은 연결 또는 로컬 포트를 다른 곳에서 이미 쓰고 있거나, 연결이 아직 맺어지지 않아 전송할 수 없습니다. 인터페이스 재초기화 중일 수도 있습니다.',
      causes: ['같은 connection ID/포트를 두 블록이 사용', '상대가 연결을 끊어 재설정 중', 'COM_RST로 초기화 중'],
      steps: ['프로젝트에서 TCON/TSEND_C의 연결 ID와 로컬 포트 중복을 찾습니다.', '상대 연결 상태를 확인하고 잠시 후 재시도합니다.', 'COM_RST를 남용하지 않습니다.'],
      tia: 'TIA → 온라인 진단 → 연결 진단에서 사용 중인 연결 ID/포트 확인.', params: [], ack: '—', src: [S.ouc], kw: ['포트 중복', '연결 ID']
    },
    {
      id: 'comm-80a3', cat: 'comm', type: 'status', codes: ['80A3', '16#80A3'],
      title: '80A3 — T_DIAG가 연결 종료를 보고', sub: 'TSEND_C',
      meaning: '내부 T_DIAG가 연결이 닫혔다고 보고했습니다. 상대 또는 네트워크에서 연결이 끊긴 뒤입니다.',
      causes: ['상대가 연결을 닫음', '네트워크 순단'],
      steps: ['상대 로그와 케이블·스위치를 확인합니다.', '재연결 로직(REQ 재상승)이 있는지 확인합니다.'],
      tia: '연결 진단 + 상대 측 로그 대조.', params: [], ack: '—', src: [S.ouc], kw: ['연결 종료']
    },
    {
      id: 'comm-80a4', cat: 'comm', type: 'status', codes: ['80A4', '16#80A4'],
      title: '80A4 — 상대 IP가 잘못됨', sub: 'TCON/TSEND_C',
      meaning: '상대 IP가 유효하지 않거나, 로컬 파트너의 IP와 같습니다.',
      causes: ['ADDR에 0.0.0.0 또는 잘못된 IP', '자기 자신의 IP를 상대로 지정'],
      steps: ['ADDR 구조체의 IP·포트를 확인합니다.', 'CPU 자신의 IP와 다른지 확인합니다.'],
      tia: 'Watch Table에서 ADDR 구조체 확인.', params: [], ack: '—', src: [S.ouc], kw: ['IP 오류']
    },
    {
      id: 'comm-80a7', cat: 'comm', type: 'status', codes: ['80A7', '16#80A7'],
      title: '80A7 — 전송 완료 전 COM_RST', sub: 'TSEND_C',
      meaning: '전송 작업이 끝나기 전에 COM_RST=1로 호출했습니다.',
      causes: ['초기화 로직이 매 스캔 COM_RST를 올림', '시퀀스 충돌'],
      steps: ['COM_RST는 초기화 시 한 번만 펄스로 줍니다.', '전송 중에는 0을 유지합니다.'],
      tia: 'COM_RST 신호의 상승 조건 확인.', params: [], ack: '—', src: [S.ouc], kw: ['COM_RST']
    },
    {
      id: 'comm-80aa', cat: 'comm', type: 'status', codes: ['80AA', '16#80AA'],
      title: '80AA — 같은 연결 ID를 다른 블록이 사용', sub: 'TCON/TSEND_C',
      meaning: '같은 connection ID로 다른 블록이 연결을 맺고 있습니다.',
      causes: ['프로그램 여러 곳에서 같은 ID 사용'],
      steps: ['연결 ID를 블록별로 분리합니다.', 'REQ 상승 에지로 다시 시도합니다.'],
      tia: '연결 ID 사용 위치 크로스레퍼런스.', params: [], ack: '—', src: [S.ouc], kw: ['연결 ID 중복']
    },
    {
      id: 'comm-80b3', cat: 'comm', type: 'status', codes: ['80B3', '16#80B3'],
      title: '80B3 — UDP ADDR/포트 오류', sub: 'TCON/TSEND_C (UDP)',
      meaning: 'UDP에서 ADDR에 데이터가 없거나, 로컬 포트가 다른 연결 설명에서 이미 사용 중입니다.',
      causes: ['ADDR 미설정', '로컬 포트 중복'],
      steps: ['ADDR을 채웁니다.', '로컬 포트를 연결별로 다르게 지정합니다.'],
      tia: '연결 설명과 ADDR 구조체 확인.', params: [], ack: '—', src: [S.ouc], kw: ['UDP', '포트']
    },
    {
      id: 'comm-80b5', cat: 'comm', type: 'status', codes: ['80B5', '16#80B5'],
      title: '80B5 — UDP는 수동 연결만 허용', sub: 'TCON/TSEND_C (UDP)',
      meaning: '연결 타입 13(UDP)에서는 수동 연결 설정만 허용됩니다.',
      causes: ['능동 연결로 UDP 설정'],
      steps: ['연결 설정에서 수동(passive)으로 바꿉니다.'],
      tia: 'TCON 연결 파라미터의 Active/Passive 확인.', params: [], ack: '—', src: [S.ouc], kw: ['UDP']
    },
    {
      id: 'comm-80c3', cat: 'comm', type: 'status', codes: ['80C3', '16#80C3'],
      title: '80C3 — 연결 리소스 고갈', sub: 'TCON/TSEND_C',
      meaning: '모든 연결 리소스가 사용 중이거나, 같은 ID 블록이 다른 우선순위 그룹에서 처리 중입니다.',
      causes: ['열린 연결 과다', '같은 ID를 다른 OB/우선순위에서 호출'],
      steps: ['사용하지 않는 연결을 닫습니다.', '같은 ID 블록을 한 우선순위에서만 호출합니다.', 'CPU 연결 리소스 한도를 확인합니다.'],
      tia: '온라인 진단 → 연결 리소스/연결 목록.', params: [], ack: '—', src: [S.ouc], kw: ['리소스']
    },
    {
      id: 'comm-80c4', cat: 'comm', type: 'status', codes: ['80C4', '16#80C4'],
      title: '80C4 — 일시적 통신 오류', sub: 'TCON/TSEND_C/TRCV_C · MB_CLIENT',
      meaning: '지금은 연결할 수 없습니다. 방화벽 포트 미개방, 인터페이스 재설정, 상대 수신 자원 부족, 상대가 수신 준비 안 됨 등이 원인입니다.',
      causes: ['경로상 방화벽에서 포트 차단', '상대가 연결을 정리 중(TDISCON)', 'COM_RST로 연결 종료 중', '상대 수신 리소스 부족'],
      steps: ['상대 포트가 열려 있는지 확인합니다(예: 502 Modbus, 102 ISO-on-TCP).', '상대가 연결을 받을 준비가 됐는지 확인합니다.', '재시도 로직으로 잠시 후 다시 연결합니다.', '같은 오류가 반복되면 방화벽·스위치 설정을 확인합니다.'],
      tia: 'TIA 온라인 진단 → 연결 진단, 상대 포트 확인.', params: [], ack: '—', src: [S.ouc, S.mb], kw: ['통신 오류', '방화벽', '재시도']
    },
    {
      id: 'comm-80c5', cat: 'comm', type: 'status', codes: ['80C5', '16#80C5'],
      title: '80C5 — 상대가 연결을 종료', sub: 'TCON/TSEND_C',
      meaning: '통신 파트너가 연결을 끊었거나, 연결이 없을 때 상대 LSAP이 해제되지 않았습니다.',
      causes: ['상대 프로그램이 연결을 닫음', '상대 재부팅', 'LSAP 미해제'],
      steps: ['상대 로그와 재시작 여부를 확인합니다.', '상대가 연결을 유지하도록 설정됐는지 확인합니다.', '필요하면 상대를 재시작한 뒤 재연결합니다.'],
      tia: '연결 진단 + 상대 측 진단 대조.', params: [], ack: '—', src: [S.ouc], kw: ['상대 종료']
    },
    {
      id: 'comm-80c6', cat: 'comm', type: 'status', codes: ['80C6', '16#80C6'],
      title: '80C6 — 상대 도달 불가(네트워크)', sub: 'TCON/TSEND_C/TRCV_C',
      meaning: '네트워크 오류로 상대 파트너에 도달할 수 없습니다. PROFIBUS에서는 물리적 단선을 뜻합니다.',
      causes: ['케이블 단선·커넥터 불량', '상대 전원 OFF', 'IP/서브넷 불일치', '스위치 포트 다운'],
      steps: ['ping으로 상대 IP 도달을 확인합니다.', '링크 LED와 케이블을 확인합니다.', 'IP·서브넷·게이트웨이를 확인합니다.', '스위치 포트와 VLAN을 확인합니다.'],
      tia: 'TIA 온라인 접속 진단, PROFINET 토폴로지.', params: [], ack: '—', src: [S.ouc], kw: ['도달 불가', 'ping', '단선']
    },
    {
      id: 'comm-818b', cat: 'comm', type: 'status', codes: ['818B', '16#818B'],
      title: '818B — DATA_PTR 값이 잘못됨', sub: 'MB_CLIENT/MB_SERVER',
      meaning: 'DATA_PTR에 유효하지 않은 값이 들어갔습니다.',
      causes: ['DATA_PTR 미지정', '잘못된 DB/주소'],
      steps: ['MB_DATA_PTR에 유효한 DB 주소를 지정합니다.', 'DB가 실제로 존재하고 최적화 접근이 아닌지 확인합니다.'],
      tia: '블록 파라미터 DATA_PTR 확인.', params: [], ack: '—', src: [S.mb], kw: ['DATA_PTR', 'Modbus']
    },
    {
      id: 'comm-8380', cat: 'comm', type: 'status', codes: ['8380', '16#8380'],
      title: '8380 — Modbus 프레임 형식 오류', sub: 'MB_CLIENT',
      meaning: '받은 Modbus 프레임 형식이 잘못됐거나 바이트 수가 부족합니다.',
      causes: ['상대가 Modbus TCP가 아님', '프레임 길이 불일치'],
      steps: ['상대가 Modbus TCP(502)로 응답하는지 확인합니다.', '프레임 캡처로 길이를 확인합니다.'],
      tia: 'Wireshark/PRONETA로 프레임 확인.', params: [], ack: '—', src: [S.mb], kw: ['프레임', 'Modbus']
    },
    {
      id: 'comm-8381', cat: 'comm', type: 'status', codes: ['8381', '16#8381'],
      title: '8381 — 지원하지 않는 기능 코드', sub: 'MB_CLIENT (원격 예외 01)',
      meaning: '서버가 요청한 Modbus 기능 코드를 지원하지 않습니다.',
      causes: ['서버가 해당 기능 미지원', 'MB_MODE/MB_DATA_ADDR 설정 오류'],
      steps: ['서버 문서에서 지원 기능을 확인합니다.', '클라이언트 기능 코드를 지원 범위로 바꿉니다.'],
      tia: 'MB_CLIENT MB_MODE 확인.', params: [], ack: '—', src: [S.mb], kw: ['기능코드', '예외 01']
    },
    {
      id: 'comm-8382', cat: 'comm', type: 'status', codes: ['8382', '16#8382'],
      title: '8382 — 길이·시작 주소 불일치', sub: 'MB_CLIENT',
      meaning: '프레임 헤더 길이와 실제 바이트 수가 다르거나, 응답의 시작 주소가 요청과 다릅니다.',
      causes: ['홀수 워드 요청', '서버가 다른 시작 주소로 응답'],
      steps: ['요청 워드 수와 서버 응답 길이를 맞춥니다.', '시작 주소를 서버 맵과 대조합니다.'],
      tia: 'MB_DATA_LEN, MB_DATA_ADDR 확인.', params: [], ack: '—', src: [S.mb], kw: ['길이', '주소']
    },
    {
      id: 'comm-8383', cat: 'comm', type: 'status', codes: ['8383', '16#8383'],
      title: '8383 — 데이터 영역 밖 접근', sub: 'MB_CLIENT (원격 예외 02)',
      meaning: '데이터 읽기/쓰기 오류 또는 MB_DATA_PTR/server 주소 영역 밖 접근입니다.',
      causes: ['MB_DATA_PTR 버퍼 부족', '서버 주소 맵 범위 초과'],
      steps: ['MB_DATA_PTR 버퍼 크기와 요청 길이를 확인합니다.', '서버 주소 맵에서 유효 범위를 확인합니다.'],
      tia: '블록 파라미터와 서버 맵 대조.', params: [], ack: '—', src: [S.mb], kw: ['주소 범위', '예외 02']
    },
    {
      id: 'comm-8384', cat: 'comm', type: 'status', codes: ['8384', '16#8384'],
      title: '8384 — 예외 코드/데이터 값 오류', sub: 'MB_CLIENT',
      meaning: '잘못된 예외 코드를 받았거나, 함수 5·6·8에서 보낸 값과 다른 값을 받았습니다.',
      causes: ['서버가 비정상 예외 응답', '쓰기 값 검증 실패'],
      steps: ['서버 예외 코드를 확인합니다.', '쓰기 값과 범위를 확인합니다.'],
      tia: '프레임 캡처로 예외 코드 확인.', params: [], ack: '—', src: [S.mb], kw: ['예외']
    },
    {
      id: 'comm-8387', cat: 'comm', type: 'status', codes: ['8387', '16#8387'],
      title: '8387 — 프로토콜 ID가 0이 아님', sub: 'MB_CLIENT',
      meaning: '받은 Modbus TCP 프레임의 프로토콜 ID가 0이 아닙니다.',
      causes: ['상대가 다른 프로토콜로 응답', '게이트웨이 오동작'],
      steps: ['상대 장비가 순수 Modbus TCP인지 확인합니다.', '게이트웨이 설정을 확인합니다.'],
      tia: '프레임 캡처.', params: [], ack: '—', src: [S.mb], kw: ['프로토콜 ID']
    },
    {
      id: 'comm-8388', cat: 'comm', type: 'status', codes: ['8388', '16#8388'],
      title: '8388 — 응답 길이가 요청과 다름', sub: 'MB_CLIENT (기능 5·6·15·16)',
      meaning: '서버가 요청한 것과 다른 데이터 길이를 보냈습니다.',
      causes: ['서버 구현 편차', '요청 개수와 서버 처리 불일치'],
      steps: ['요청 개수와 서버가 보낸 길이를 비교합니다.', '서버 문서의 최대 개수를 확인합니다.'],
      tia: '프레임 캡처 + 서버 맵.', params: [], ack: '—', src: [S.mb], kw: ['길이']
    },
    {
      id: 'comm-80c8', cat: 'comm', type: 'status', codes: ['80C8', '16#80C8'],
      title: '80C8 — Modbus 서버 무응답', sub: 'MB_CLIENT',
      meaning: '정해진 시간 안에 서버가 응답하지 않았습니다. 재시도(RETRIES)까지 모두 실패한 뒤 보고됩니다.',
      causes: ['서버 전원/프로그램 정지', '502 포트 차단', 'RCV_TIMEOUT이 너무 짧음', '트랜잭션 ID 불일치'],
      steps: ['ping과 포트 테스트로 서버 도달을 확인합니다.', '서버가 RUN이고 502를 listen하는지 확인합니다.', 'RCV_TIMEOUT과 RETRIES를 현장에 맞게 조정합니다.', '서버가 트랜잭션 ID를 그대로 돌려주는지 확인합니다.'],
      tia: 'MB_CLIENT RCV_TIMEOUT/RETRIES, 서버 측 로그.', params: [], ack: '—', src: [S.mb], kw: ['무응답', '502', '타임아웃']
    },
    {
      id: 'pn-bf-flash', cat: 'comm', type: 'led', codes: ['BF', 'BF 점멸', 'BUSF'],
      title: 'PROFINET BF 점멸 — 장치명·구성 불일치', sub: 'IO 디바이스 / CP · IM',
      meaning: '물리적으로는 스위치에 연결됐지만, 컨트롤러와 데이터를 교환하지 못합니다. 장치명이 틀렸거나 구성·파라미터가 맞지 않을 때 가장 흔합니다.',
      causes: ['PROFINET 장치명 미할당/오타', '오프라인 프로젝트와 장치명 불일치', '구성·파라미터 오류', 'IO 컨트롤러가 STOP/결함'],
      steps: ['TIA → 온라인 접속 → 장치명과 프로젝트 이름을 비교합니다.', '장치명을 다시 할당합니다(Assign device name).', '구성을 다시 다운로드합니다.', 'IO 컨트롤러가 RUN인지 확인합니다.', 'BF가 빠르게 점멸하면 SINAMICS는 A08526(사이클릭 연결 없음)도 함께 확인합니다.'],
      tia: 'TIA → Online & diagnostics → PROFINET 인터페이스 → 장치명/IP.', params: [], ack: '—', src: [S.im151, S.a08526], kw: ['BF', '장치명', 'PROFINET']
    },
    {
      id: 'pn-bf-on', cat: 'comm', type: 'led', codes: ['BF 점등', 'BF 고정'],
      title: 'PROFINET BF 고정 — 물리 연결 없음', sub: 'IO 디바이스 / CP · IM',
      meaning: 'IO 디바이스가 스위치에 연결되지 않았거나 버스 케이블이 끊겼습니다.',
      causes: ['케이블 미연결/단선', 'M12 커넥터 체결 불량', '스위치 포트 다운'],
      steps: ['포트 LINK LED를 확인합니다.', '케이블과 커넥터를 교체·재체결합니다.', '스위치 포트와 VLAN을 확인합니다.', '연결 후 장치명을 확인합니다.'],
      tia: 'TIA 온라인 접속, 스위치 포트 상태.', params: [], ack: '—', src: [S.sfbf, S.im151], kw: ['BF', '케이블']
    },
    {
      id: 'pn-sf', cat: 'comm', type: 'led', codes: ['SF', 'SF 점등'],
      title: 'SF 점등 — 그룹/채널 진단 있음', sub: 'ET 200 / IO 디바이스',
      meaning: '주변 회로 결함이나 진단 인터럽트가 있습니다. 채널 단선·단락·파라미터 오류 등 원인은 진단 데이터에 있습니다.',
      causes: ['채널 단선·단락', '모듈 파라미터 오류', '공급 전압 결함'],
      steps: ['TIA → 온라인 진단 → 모듈 진단 데이터를 엽니다.', '해당 채널의 배선과 센서를 확인합니다.', '파라미터를 확인하고 필요 시 OB82 처리 로직을 봅니다.'],
      tia: 'TIA → Online & diagnostics → Diagnostics status.', params: [], ack: '—', src: [S.sfbf], kw: ['SF', '진단']
    },
    {
      id: 'pn-name', cat: 'comm', type: 'config', codes: ['장치명', 'Device Name', 'PROFINET 이름'],
      title: 'PROFINET 장치명이 없거나 다름', sub: '모든 PROFINET IO 디바이스',
      meaning: 'PROFINET은 IP가 아니라 장치명으로 노드를 식별합니다. 출고 상태에는 장치명이 없어, 먼저 이름을 할당해야 컨트롤러가 IP를 줄 수 있습니다.',
      causes: ['신규 장치에 이름 미할당', '철자·대소문자·하이픈 불일치', '장치 교체 후 이름 미복사'],
      steps: ['TIA → 온라인 접속 → 해당 장치의 MAC을 확인합니다.', '프로젝트의 이름과 정확히 같게 Assign device name을 실행합니다.', '이름 할당 후 IP가 내려오는지 확인합니다.', '리무버블 매체가 없는 장치는 토폴로지 기반 이름 복사를 검토합니다.'],
      tia: 'TIA → Online access → Assign device name.', params: [], ack: '—', src: [S.devname], kw: ['장치명', '이름', '신규']
    },
    {
      id: 'pn-ip-dup', cat: 'comm', type: 'config', codes: ['IP 중복', 'IP 충돌', '중복 IP'],
      title: 'IP 주소 중복', sub: 'PROFINET / Industrial Ethernet',
      meaning: '같은 IP를 두 장치가 사용하면 BF가 느리게 점멸하며 통신이 불안정해집니다. CP1626 매뉴얼은 BF 느린 점멸의 원인으로 장치 도달 불가와 IP 중복을 함께 듭니다.',
      causes: ['수동 IP 설정 충돌', '복사한 프로젝트를 그대로 다운로드', 'DHCP/고정 IP 혼용'],
      steps: ['PRONETA 또는 TIA 접속 가능 장치 목록에서 중복 IP를 찾습니다.', '한쪽 IP를 서브넷 내 미사용 주소로 바꿉니다.', 'IP는 장치명 기반 자동 할당을 우선 사용합니다.'],
      tia: 'TIA → Accessible devices, PRONETA 스캔.', params: [], ack: '—', src: [S.cp1626], kw: ['IP', '중복']
    },
    {
      id: 'pn-topology', cat: 'comm', type: 'config', codes: ['토폴로지', 'Topology', '장치 교체'],
      title: '장치 교체 후 이름이 안 잡힘 — 토폴로지', sub: 'PROFINET',
      meaning: '리무버블 매체가 없는 장치는 컨트롤러가 토폴로지(이웃 포트)를 보고 장치명을 다시 줄 수 있습니다. 토폴로지가 설정되지 않았으면 교체 장치가 이름을 받지 못합니다.',
      causes: ['토폴로지 미구성', '포트 연결 순서가 프로젝트와 다름', '이웃 포트 정보 불일치'],
      steps: ['TIA → 토폴로지 편집기에서 실제 포트 연결과 일치시키도록 구성합니다.', '토폴로지를 CPU에 다운로드합니다.', '교체 장치를 재부팅하고 이름 수신 여부를 확인합니다.'],
      tia: 'TIA → Topology view / Topology editor.', params: [], ack: '—', src: [S.devname], kw: ['토폴로지', '교체', '이름']
    },
    {
      id: 'pn-updatetime', cat: 'comm', type: 'config', codes: ['업데이트 타임', 'Update time', 'Watchdog', 'IO 사이클'],
      title: 'IO 사이클·워치독 시간', sub: 'PROFINET IO 시스템',
      meaning: '업데이트 타임이 현장 스캔·부하에 비해 짧으면 스테이션이 끊기고 OB86이 발생할 수 있습니다. 워치독은 이 업데이트 타임을 기준으로 감시합니다.',
      causes: ['업데이트 타임 과소 설정', '스위치 부하·브로드캐스트 폭주', '긴 케이블/저품질 커넥터'],
      steps: ['TIA → IO 시스템 속성에서 Update time을 확인합니다.', '실제 부하와 네트워크 지연을 보고 여유를 둡니다.', '스위치 통계와 에러 카운터를 확인합니다.', '변경 후 OB86 발생 빈도를 재확인합니다.'],
      tia: 'TIA → device configuration → PROFINET interface → Advanced options → Real time settings.', params: [], ack: '—', src: [S.devname], kw: ['업데이트 타임', '워치독']
    },
    {
      id: 'cfg-address', cat: 'config', type: 'config', codes: ['주소 중복', 'Address overlap', 'MC-Alarm 401'],
      title: 'TO 주소 중복·논리 주소 접근 오류', sub: 'TIA Portal Motion Control',
      meaning: '기술 객체의 논리 주소가 잘못됐거나 다른 TO와 겹치면 MC-Alarm 401이 발생하고 축 Enable이 해제됩니다.',
      causes: ['입출력 주소가 유효하지 않음', '드라이브/엔코더 인터커넥션 주소 겹침', '프로젝트 구성과 실제 장치 불일치'],
      steps: ['TIA → 기술 객체 구성에서 주소를 확인합니다.', '같은 프로젝트의 TO끼리 주소가 겹치지 않게 합니다.', '장치 구성과 TO 구성을 비교합니다.', '하드웨어 한계 스위치 주소를 확인합니다.'],
      tia: 'TIA → Technology object → Configuration → Hardware interface.', params: [], ack: 'MC_Reset', src: [S.tech], kw: ['주소', '401']
    },
    {
      id: 'cfg-gsdml', cat: 'config', type: 'config', codes: ['GSDML', 'GSD', '장치 유형 다름'],
      title: 'GSDML 버전 불일치 — 장치 유형 다름', sub: 'TIA Portal · 서드파티 PROFINET 장치',
      meaning: '프로젝트에 설치된 GSDML과 실제 장치 펌웨어·GSDML 판본이 다르면 온라인/오프라인 불일치나 장치 유형 오류가 납니다.',
      causes: ['구버전 GSDML 설치', '장치 펌웨어 업데이트 후 GSDML 미갱신', '같은 장치의 PN 버전(2.1/2.2/2.3) 선택 오류'],
      steps: ['장치 명판의 주문번호와 펌웨어를 확인합니다.', '제조사에서 해당 펌웨어용 GSDML을 받습니다.', 'TIA → Options → Manage general station description files에서 교체합니다.', '카탈로그에서 장치를 다시 선택하고 컴파일·다운로드합니다.'],
      tia: 'TIA → Options → Manage GSD files / Hardware catalog.', params: [], ack: '—', src: [S.gsdcase], kw: ['GSDML', '장치 유형', '펌웨어']
    },
    {
      id: 'cfg-mlfb', cat: 'config', type: 'config', codes: ['MLFB', '주문번호', 'Incompatible device', '펌웨어 불일치'],
      title: '주문번호·펌웨어 불일치 — 다운로드 거부', sub: 'TIA Portal · S7-1200/1500',
      meaning: '프로젝트의 CPU 주문번호나 펌웨어가 실제 하드웨어보다 높거나 다르면 TIA가 Incompatible device로 다운로드를 거부합니다.',
      causes: ['프로젝트 MLFB와 실제 명판 불일치', '프로젝트가 실제보다 높은 펌웨어 기준', '다른 셀 프로젝트를 그대로 사용'],
      steps: ['CPU 명판의 MLFB와 펌웨어를 확인합니다.', 'TIA 장치 구성의 주문번호·펌웨어를 실제와 맞춥니다.', '필요하면 CPU 펌웨어를 올리거나 프로젝트를 낮춥니다.', '다운로드 전 하드웨어 컴파일을 다시 실행합니다.'],
      tia: 'TIA → Device configuration → CPU properties → Hardware catalog.', params: [], ack: '—', src: [S.devname], kw: ['MLFB', '주문번호', '다운로드']
    },

    /* ======================= ET 200 ======================= */
    {
      id: 'et-baseunit', cat: 'et200', type: 'config', codes: ['BaseUnit', 'BU...D', 'BU...B', '전위 그룹'],
      title: 'BaseUnit 색상 — 전위 그룹 시작/연장', sub: 'ET 200SP',
      meaning: '밝은색(흰색) BaseUnit BU...D는 새 전위 그룹을 열고 L+를 공급합니다. 어두운색 BU...B는 왼쪽 모듈의 전원·AUX 버스를 이어받습니다.',
      causes: ['CPU/IM 오른쪽 첫 24V 모듈을 어두운색에 장착', '밝은색 BU에 모듈 없이 커버만 장착', '전위 그룹 경계를 잘못 나눔'],
      steps: ['첫 24V DC I/O 모듈이 밝은색 BU...D에 있는지 확인합니다.', '새 그룹을 열려면 BU...D를 쓰고, 이어쓸 때만 BU...B를 씁니다.', '밝은색 BU에 모듈이 없으면 슬롯 추가 기능에 1을 넣어 IM이 그룹 시작을 알 수 있게 합니다.', '그룹 진단 누락 L+가 엉뚱한 그룹에 붙는지 확인합니다.'],
      tia: 'TIA → 장치 구성 → BaseUnit 속성, 슬롯 추가 기능.', params: [], ack: '—', src: [S.bu, S.groupdiag], kw: ['BaseUnit', '흰색', '어두운색', '전위']
    },
    {
      id: 'et-server', cat: 'et200', type: 'config', codes: ['서버모듈', 'Server Module', 'USI 0004'],
      title: '서버 모듈 누락/접촉 불량', sub: 'ET 200SP',
      meaning: '서버 모듈은 백플레인 버스를 종단합니다. 마지막 슬롯에 없거나 접촉이 나쁘면 구성 오류로 ER/MT LED가 뜨고 진단에 USI 0004가 기록됩니다.',
      causes: ['서버 모듈 미장착', '마지막 슬롯이 아닌 곳에 장착', '접촉 불량'],
      steps: ['마지막 구성 슬롯에 서버 모듈이 있는지 확인합니다(32개 I/O면 33번).', '서버 모듈을 끝까지 밀어 재장착합니다.', 'TIA 구성에서도 서버 모듈이 마지막 슬롯에 있는지 확인합니다.'],
      tia: 'TIA → 장치 구성 마지막 슬롯, 온라인 진단 USI 0004.', params: [], ack: '—', src: [S.im155], kw: ['서버모듈', '종단', '0004']
    },
    {
      id: 'et-diag-led', cat: 'et200', type: 'led', codes: ['DIAG LED', 'PWR LED'],
      title: 'ET 200SP 모듈 DIAG/PWR LED', sub: 'DI 8x24VDC HF 등',
      meaning: 'DIAG 소등은 백플레인 버스 전원이 정상이 아님, 점멸은 파라미터 미할당 또는 모듈/채널 진단 있음, 점등은 정상입니다.',
      causes: ['백플레인 전원 없음', '파라미터 미할당', '채널 진단(단선 등)'],
      steps: ['PWR LED로 모듈 공급 전압을 확인합니다.', 'DIAG 점멸이면 TIA에서 파라미터 할당 여부를 확인합니다.', '채널 진단이면 해당 채널 배선을 확인합니다.'],
      tia: 'TIA → Online & diagnostics → 채널 진단.', params: [], ack: '—', src: [S.di8], kw: ['DIAG', 'PWR', 'LED']
    },
    {
      id: 'et-usi-0003', cat: 'et200', type: 'status', codes: ['USI 0003', 'W#16#0003'],
      title: 'USI 0003 — 전위 그룹 L+ 누락', sub: 'ET 200SP IM 155-6 PN ST',
      meaning: '전위 그룹의 공급 전압 L+가 빠졌다는 그룹 진단입니다. IM 펌웨어와 GSD에 따라 파라미터를 켜야 표시됩니다.',
      causes: ['L+ 공급 단선', '밝은색 BU에 모듈 미장착', '그룹 경계 오배치'],
      steps: ['해당 그룹 첫 모듈의 L+ 단자를 확인합니다.', '밝은색 BaseUnit 위치와 슬롯 추가 기능을 확인합니다.', '그룹별 L+를 측정합니다.'],
      tia: 'TIA → 온라인 진단 → 그룹 진단.', params: [], ack: '—', src: [S.im155], kw: ['L+', 'USI', '전위']
    },
    {
      id: 'et-usi-0004', cat: 'et200', type: 'status', codes: ['USI 0004', 'W#16#0004'],
      title: 'USI 0004 — 서버 모듈 진단', sub: 'ET 200SP',
      meaning: '서버 모듈이 없거나 접촉이 불량할 때 기록되는 제조사 진단입니다.',
      causes: ['서버 모듈 미장착', '접촉 불량'],
      steps: ['마지막 슬롯 서버 모듈을 확인합니다.', '재장착 후 진단이 사라지는지 봅니다.'],
      tia: '온라인 진단 USI 0004.', params: [], ack: '—', src: [S.im155], kw: ['서버모듈']
    },
    {
      id: 'et-usi-0005', cat: 'et200', type: 'status', codes: ['USI 0005', 'W#16#0005'],
      title: 'USI 0005 — 모듈 2개 이상 탈거', sub: 'ET 200SP',
      meaning: '구성에서 I/O 모듈을 두 개 이상 뽑은 상태입니다.',
      causes: ['정비 중 모듈 2개 이상 탈거', '구성과 실제 불일치'],
      steps: ['탈거한 모듈을 원위치에 장착합니다.', '구성과 실제 슬롯을 대조합니다.'],
      tia: '온라인 진단 USI 0005.', params: [], ack: '—', src: [S.im155], kw: ['탈거']
    },
    {
      id: 'et-usi-0006', cat: 'et200', type: 'status', codes: ['USI 0006', 'W#16#0006'],
      title: 'USI 0006 — 잘못된 BaseUnit', sub: 'ET 200SP',
      meaning: '모듈에 맞지 않는 BaseUnit이 장착됐습니다. 모듈 유형·핀 수·전위 그룹이 맞지 않을 때 납니다.',
      causes: ['A0/A1/U0 등 BU 타입 오배치', '모듈과 BU 핀 구성 불일치'],
      steps: ['모듈 매뉴얼의 권장 BU 타입을 확인합니다.', '밝은색/어두운색과 BU 타입을 맞춰 교체합니다.', '전원을 재투입합니다.'],
      tia: '온라인 진단 USI 0006 + 장치 구성 BU 타입.', params: [], ack: '—', src: [S.im155], kw: ['BaseUnit', '오배치']
    },
    {
      id: 'et-usi-0007', cat: 'et200', type: 'status', codes: ['USI 0007', 'W#16#0007'],
      title: 'USI 0007 — 잘못된 버스 구성', sub: 'ET 200SP',
      meaning: '백플레인 버스 구성이 올바르지 않습니다.',
      causes: ['모듈 사이 접촉 불량', 'BU 체결 불량', '구성과 실제 불일치'],
      steps: ['모듈을 좌에서 우로 다시 체결합니다.', 'BU 접점 오염·손상을 확인합니다.', '구성을 다시 다운로드합니다.'],
      tia: '온라인 진단 USI 0007.', params: [], ack: '—', src: [S.im155], kw: ['버스', '구성']
    },
    {
      id: 'et-analog-420', cat: 'et200', type: 'analog', codes: ['32767', '7FFF', '-32768', '8000', '4-20mA'],
      title: '4–20mA 아날로그 값 — 32767 / -32768', sub: 'ET 200SP · S7-1200/1500 아날로그 입력',
      meaning: '4–20mA에서 단선은 32767(7FFF), 측정 범위 아래(1.185mA 미만)는 -32768(8000)로 들어옵니다. 20mA 정상 상한은 27648(6C00), 4mA는 0입니다.',
      causes: ['센서 단선·커넥터 풀림', '센서 미급전', '입력 범위를 0–20mA로 잘못 설정', '채널 비활성'],
      steps: ['센서 공급 전압과 루프 전류를 측정합니다.', '채널 범위가 4–20mA인지 확인합니다.', '단선 진단을 켜고 채널 값을 확인합니다.', '32767은 진단을 꺼도 반환될 수 있으니 배선을 직접 확인합니다.'],
      tia: 'TIA → 모듈 속성 → 입력 범위, 진단 활성화. Watch Table에서 채널 값 확인.',
      params: [], ack: '—', src: [S.ai420], kw: ['아날로그', '단선', '32767', '8000']
    },
    {
      id: 'et-fdi', cat: 'et200', type: 'status', codes: ['QBAD', 'PASS_ON', 'ACK_REI', '패시베이션'],
      title: 'F-DI/F-DQ 패시베이션 — QBAD=1', sub: 'ET 200SP Failsafe 모듈 · S7-1500F',
      meaning: '안전 모듈이 대체값(0)을 출력하는 상태입니다. QBAD=1이면 유효값이 아니라 대체값이 안전 프로그램에 전달됩니다.',
      causes: ['F 시스템 시작', 'PROFIsafe 통신 오류', '채널 단선·단락·불일치', 'PASS_ON=1 강제 패시베이션'],
      steps: ['QBAD와 PASS_OUT을 확인해 원인이 채널인지 통신인지 구분합니다.', '채널 진단(단선·단락)을 확인합니다.', 'ACK_NEC=1이면 ACK_REI 상승 에지로 재통합합니다.', 'RIOforFA-Safety 프로파일에서는 채널 고장 시 QBAD가 바뀌지 않을 수 있으므로 값 상태(Value status)를 함께 봅니다.'],
      tia: 'TIA → F-I/O DB의 QBAD/PASS_OUT/ACK_REQ, 안전 프로그램 모니터링.',
      params: [], ack: 'ACK_REI', src: [S.passiv, S.fdi], kw: ['Failsafe', 'QBAD', '패시베이션']
    },

    /* ======================= CPU ======================= */
    {
      id: 'cpu-led', cat: 'cpu', type: 'led', codes: ['RUN', 'STOP', 'ERROR', 'MAINT', 'S7-1500 LED'],
      title: 'S7-1500 LED 조합 판정표', sub: 'CPU 1511/1513/1516 등',
      meaning: 'RUN/STOP·ERROR·MAINT 세 LED의 조합으로 상태를 읽습니다. LED만으로 원인을 단정하지 말고 진단 버퍼를 함께 봅니다.',
      causes: [],
      steps: ['RUN 녹색·나머지 소등: 정상 RUN.', 'RUN 황색·나머지 소등: STOP. 진단 버퍼의 STOP 직전 항목을 봅니다.', 'RUN 녹색·ERROR 적색 점멸: 진단 이벤트 있음.', 'RUN 녹색·MAINT 황색 점등: 정비 요구(하드웨어 점검/교체 임박).', 'RUN 녹색·MAINT 황색 점멸: 구성 불량(Bad configuration).', 'RUN 황색·ERROR 적색 점멸·MAINT 황색 점멸: CPU 오류 상태 — 진단 버퍼 확인.', '모두 소등: CPU 전원 부족.'],
      tia: 'TIA → Online & diagnostics → Diagnostics buffer.', params: [], ack: '—', src: [S.cpuled],
      rows: [['RUN 녹색 / ERROR 소등 / MAINT 소등', '정상 RUN'], ['RUN 황색 / ERROR 소등 / MAINT 소등', 'STOP'], ['RUN 녹색 / ERROR 적색 점멸', '진단 이벤트 있음'], ['RUN 녹색 / MAINT 황색 점등', '정비 요구'], ['RUN 녹색 / MAINT 황색 점멸', '구성 불량'], ['RUN 황색 / ERROR 적색 점멸 / MAINT 황색 점멸', 'CPU 오류 — 진단 버퍼'], ['모두 소등', '전원 없음/부족']],
      kw: ['LED', 'RUN', 'STOP', 'ERROR', 'MAINT']
    },
    {
      id: 'cpu-ob80', cat: 'cpu', type: 'config', codes: ['OB80', '시간 오류', 'Time error'],
      title: 'OB80 시간 오류 — STOP으로 이어지는 경우', sub: 'S7-1500',
      meaning: '사이클 타임 위반, OB 요청 적체 경고, 시각 보정으로 건너뛴 시각 인터럽트 등에서 OB80이 호출됩니다. OB80이 없으면 기본 반응은 무시이지만, 같은 사이클에서 최대 사이클 타임을 두 번 넘기면 OB80 유무와 무관하게 STOP합니다.',
      causes: ['최대 사이클 타임 초과', '사이클릭 인터럽트 OB 처리 지연', '20초 이상 시각 앞당김 보정'],
      steps: ['진단 버퍼에서 STOP 직전 시간 오류 항목을 확인합니다.', '최대 사이클 타임과 실제 스캔 시간을 비교합니다.', '무거운 루프·통신 블록을 분리합니다.', '필요하면 RE_TRIGR로 사이클 감시를 리셋합니다.'],
      tia: 'TIA → CPU 속성 → 사이클/클록 메모리, 진단 버퍼.', params: [], ack: '—', src: [S.ob80, S.ob], kw: ['OB80', '사이클 타임', 'STOP']
    },
    {
      id: 'cpu-ob82', cat: 'cpu', type: 'config', codes: ['OB82', '진단 인터럽트'],
      title: 'OB82 진단 인터럽트 — 기본은 무시', sub: 'S7-1500',
      meaning: '진단 가능 모듈이 진단을 올리면 OB82가 호출됩니다. S7-1500은 OB82가 없어도 기본 반응이 무시라서, STOP의 직접 원인이 되지는 않습니다.',
      causes: ['채널 단선·단락', '모듈 파라미터 오류', '공급 전압 결함'],
      steps: ['STOP 원인은 OB82가 아니라 진단 버퍼의 다른 항목일 수 있으니 함께 확인합니다.', '모듈 진단 데이터에서 채널을 특정합니다.', 'OB82를 만들어 진단 시 로그/알람을 남기면 추적에 도움이 됩니다.'],
      tia: 'TIA → Online & diagnostics → Diagnostics status.', params: [], ack: '—', src: [S.ob], kw: ['OB82', '진단']
    },
    {
      id: 'cpu-ob86', cat: 'cpu', type: 'config', codes: ['OB86', '랙 오류', '스테이션 오류'],
      title: 'OB86 랙/스테이션 오류 — Fault_ID 읽기', sub: 'S7-1500',
      meaning: 'DP 마스터 시스템·PROFINET IO 시스템·IO 디바이스·일부 서브모듈의 고장/복귀에서 OB86이 호출됩니다. 시작 정보의 Event_Class와 Fault_ID로 원인을 구분합니다.',
      causes: ['IO 디바이스 전원/케이블 단선', '스테이션 이름·구성 불일치', '스위치/포트 장애'],
      steps: ['OB86 시작 정보의 LADDR로 고장 장치를 특정합니다.', 'Event_Class 39는 incoming, 38은 outgoing입니다.', 'Fault_ID로 IO 시스템/디바이스/서브모듈을 구분합니다.', '해당 장치의 전원·링크·장치명을 확인합니다.'],
      tia: 'TIA 진단 버퍼 + OB86 시작 정보 모니터링.',
      params: ['LADDR', 'Event_Class', 'Fault_ID'], ack: '—', src: [S.ob86],
      rows: [['39 / C3', 'DP 마스터 시스템 고장'], ['39·38 / C4', 'DP 슬레이브 고장/복귀'], ['39 / CA', 'PROFINET IO 시스템 고장'], ['39·38 / CB', 'PROFINET IO 디바이스 고장/복귀'], ['38 / CC', '고장·정비 상태로 IO 디바이스 복귀'], ['38 / CD', '설정/실제 구성 차이로 복귀'], ['38 / CE', '모듈 구성 오류로 복귀'], ['39·38 / F8', 'I-디바이스 서브모듈 일부 고장/복귀'], ['38 / F9', '구성 차이 있는 서브모듈 복귀']],
      kw: ['OB86', 'Fault_ID', 'C3', 'CB']
    },
    {
      id: 'cpu-ob121', cat: 'cpu', type: 'config', codes: ['OB121', '프로그래밍 오류', '배열 인덱스'],
      title: 'OB121 프로그래밍 오류 — 기본 STOP', sub: 'S7-1500',
      meaning: '존재하지 않는 DB 접근, 변수 인덱스로 배열 범위 밖 접근 같은 프로그래밍 오류에서 OB121이 호출됩니다. S7-1500은 OB121이 없으면 기본 반응이 STOP입니다.',
      causes: ['배열 인덱스 초과', 'DB 미로드', '잘못된 포인터/참조'],
      steps: ['진단 버퍼에서 STOP 직전 항목의 블록·네트워크를 확인합니다.', '해당 배열 인덱스 범위를 검사합니다.', 'DB가 다운로드됐는지 확인합니다.', 'OB121을 만들어 오류를 기록하고 안전하게 처리합니다.'],
      tia: 'TIA → 진단 버퍼 → 블록 열기, 온라인 모니터링.', params: [], ack: '—', src: [S.ob], kw: ['OB121', '배열', 'STOP']
    },
    {
      id: 'cpu-ob122', cat: 'cpu', type: 'config', codes: ['OB122', 'I/O 접근 오류'],
      title: 'OB122 I/O 접근 오류 — 기본 무시', sub: 'S7-1500',
      meaning: '없는 신호 모듈에 접근할 때 OB122가 호출됩니다. OB122가 없으면 기본 반응은 무시입니다.',
      causes: ['모듈 탈거 후 주소 접근', '주소 오타', '구성과 프로그램 불일치'],
      steps: ['접근하는 I/O 주소가 실제 모듈과 맞는지 확인합니다.', '모듈 탈거 중 프로그램이 접근하지 않게 인터록을 둡니다.', 'OB122에서 오류를 기록해 원인을 남깁니다.'],
      tia: 'TIA → 크로스레퍼런스로 주소 사용 위치 확인.', params: [], ack: '—', src: [S.ob], kw: ['OB122', 'I/O']
    },
    {
      id: 'cpu-diagbuffer', cat: 'cpu', type: 'event', codes: ['진단 버퍼', 'Diagnostic Buffer', 'Event ID'],
      title: '진단 버퍼 읽는 순서', sub: 'S7-1500/1200 · 웹서버 · CPU 디스플레이',
      meaning: '진단 버퍼에는 모듈 오류, 시스템 오류, RUN/STOP 전환, 프로그램 오류, 모듈 탈장착이 시간순으로 쌓입니다. 가장 최근 항목이 맨 위(1번)입니다.',
      causes: [],
      steps: ['TIA → CPU 선택 → Online & diagnostics → Diagnostics buffer.', '맨 위(최신)부터 읽고, STOP 전환 항목 바로 아래(이전) 항목이 원인인 경우가 많습니다.', 'incoming/outgoing 심볼을 구분합니다.', '항목을 선택해 상세(블록, 주소, Fault_ID)를 확인합니다.', 'CPU 디스플레이·웹서버에서도 같은 버퍼를 볼 수 있습니다.'],
      tia: 'Online & diagnostics → Diagnostics buffer. 필터로 CPU/연결 이벤트 분리.',
      params: [], ack: '—', src: [S.diag], kw: ['진단버퍼', 'STOP 원인', '이벤트']
    },

    /* ======================= PC 모니터링 ======================= */
    {
      id: 'mc-8001', cat: 'pc', type: 'errorid', codes: ['16#8001', '8001'],
      title: 'MC 16#8001 — 기술 경보 발생', sub: 'MC_Power · MC_MoveAbsolute 등 S7-1500',
      meaning: '명령 처리 중 기술 객체(TO) 오류, 즉 기술 경보가 발생했습니다. 실제 원인 번호는 TO 데이터 블록의 ErrorDetail.Number에 있습니다.',
      causes: ['TO의 기술 경보(401, 421, 521 등)', '드라이브/엔코더 고장', '한계 스위치 도달'],
      steps: ['TO DB의 ErrorDetail.Number를 읽습니다.', '해당 번호를 기술 경보 목록에서 찾아 원인을 확인합니다.', '원인 제거 후 MC_Reset으로 리셋합니다.'],
      tia: 'TIA → TO DB → ErrorDetail.Number, ErrorDetail.Reaction.', params: ['ErrorDetail.Number'], ack: 'MC_Reset', src: [S.mc], kw: ['기술경보', 'TO']
    },
    {
      id: 'mc-8002', cat: 'pc', type: 'errorid', codes: ['16#8002', '8002'],
      title: 'MC 16#8002 — 기술 객체 지정 오류', sub: 'MC 명령어',
      meaning: 'Axis/Master/Slave 등 파라미터에 유효하지 않은 TO가 들어갔습니다.',
      causes: ['TO가 아닌 DB를 넘김', '다른 형식의 TO를 넘김'],
      steps: ['Axis 파라미터에 올바른 TO를 지정합니다.', '명령어에 맞는 TO 형식인지 확인합니다.'],
      tia: '명령어 파라미터와 TO 형식 대조.', params: [], ack: '—', src: [S.mc], kw: ['TO 지정']
    },
    {
      id: 'mc-8003', cat: 'pc', type: 'errorid', codes: ['16#8003', '8003'],
      title: 'MC 16#8003 — 속도 지정 오류', sub: 'MC_MoveVelocity 등',
      meaning: 'Velocity 값이 유효 범위를 벗어났습니다.',
      causes: ['0 또는 음수 속도', '설정 최대 속도 초과'],
      steps: ['Velocity를 허용 범위로 고칩니다.', 'TO 구성의 최대 속도를 확인합니다.'],
      tia: 'TO 구성 → Dynamics.', params: [], ack: '—', src: [S.mc], kw: ['속도']
    },
    {
      id: 'mc-8004', cat: 'pc', type: 'errorid', codes: ['16#8004', '8004'],
      title: 'MC 16#8004 — 가속도 지정 오류', sub: 'MC_MoveAbsolute 등',
      meaning: 'Acceleration 값이 유효하지 않습니다.',
      causes: ['0 또는 음수 가속도', '범위 초과'],
      steps: ['가속도를 양수 허용 범위로 설정합니다.'],
      tia: 'TO 구성 → Dynamics.', params: [], ack: '—', src: [S.mc], kw: ['가속도']
    },
    {
      id: 'mc-8005', cat: 'pc', type: 'errorid', codes: ['16#8005', '8005'],
      title: 'MC 16#8005 — 감속도 지정 오류', sub: 'MC_MoveAbsolute 등',
      meaning: 'Deceleration 값이 유효하지 않습니다.',
      causes: ['0 또는 음수 감속도', '범위 초과'],
      steps: ['감속도를 양수 허용 범위로 설정합니다.'],
      tia: 'TO 구성 → Dynamics.', params: [], ack: '—', src: [S.mc], kw: ['감속도']
    },
    {
      id: 'mc-8006', cat: 'pc', type: 'errorid', codes: ['16#8006', '8006'],
      title: 'MC 16#8006 — 저크 지정 오류', sub: 'MC_MoveAbsolute 등',
      meaning: 'Jerk 값이 유효하지 않습니다.',
      causes: ['음수 저크', '범위 초과'],
      steps: ['저크를 허용 범위로 설정합니다.'],
      tia: 'TO 구성 → Dynamics.', params: [], ack: '—', src: [S.mc], kw: ['저크']
    },
    {
      id: 'mc-8007', cat: 'pc', type: 'errorid', codes: ['16#8007', '8007'],
      title: 'MC 16#8007 — 조그 양방향 동시 입력', sub: 'MC_MoveJog',
      meaning: 'JogForward와 JogBackward가 동시에 TRUE입니다. 축은 마지막 유효 감속도로 정지합니다.',
      causes: ['두 버튼 동시 눌림', '래더 인터록 누락'],
      steps: ['두 입력이 동시에 1이 되지 않도록 인터록합니다.', '두 신호를 리셋한 뒤 다시 명령합니다.'],
      tia: 'Watch Table에서 JogForward/JogBackward 동시 모니터링.', params: [], ack: '—', src: [S.mc], kw: ['조그']
    },
    {
      id: 'mc-8008', cat: 'pc', type: 'errorid', codes: ['16#8008', '8008'],
      title: 'MC 16#8008 — 거리 지정 오류', sub: 'MC_MoveRelative',
      meaning: 'Distance 값이 유효하지 않습니다.',
      causes: ['숫자 형식 오류', '1E12 초과'],
      steps: ['Distance를 허용 범위로 설정합니다.'],
      tia: '명령어 파라미터 확인.', params: [], ack: '—', src: [S.mc], kw: ['거리']
    },
    {
      id: 'mc-8009', cat: 'pc', type: 'errorid', codes: ['16#8009', '8009'],
      title: 'MC 16#8009 — 위치 지정 오류', sub: 'MC_MoveAbsolute',
      meaning: 'Position 값이 유효하지 않습니다.',
      causes: ['숫자 형식 오류', '소프트웨어 한계 밖 위치'],
      steps: ['Position을 허용 범위로 설정합니다.', '소프트웨어 한계를 확인합니다.'],
      tia: 'TO 구성 → Position limits.', params: [], ack: '—', src: [S.mc], kw: ['위치']
    },
    {
      id: 'mc-800a', cat: 'pc', type: 'errorid', codes: ['16#800A', '800A'],
      title: 'MC 16#800A — 운전 모드 지정 오류', sub: 'MC_Home 등',
      meaning: 'Mode 값이 해당 명령어에서 허용되지 않습니다.',
      causes: ['지원하지 않는 Mode', '엔코더 형식과 맞지 않는 홈 모드'],
      steps: ['명령어별 허용 Mode를 확인합니다.', '절대/증분 엔코더에 맞는 Mode를 선택합니다.'],
      tia: '명령어 도움말의 Mode 표.', params: [], ack: '—', src: [S.mc], kw: ['모드']
    },
    {
      id: 'mc-800b', cat: 'pc', type: 'errorid', codes: ['16#800B', '800B'],
      title: 'MC 16#800B — 정지 모드 지정 오류', sub: 'MC_Stop',
      meaning: 'StopMode 값이 유효하지 않습니다.',
      causes: ['지원하지 않는 StopMode'],
      steps: ['허용 StopMode를 선택합니다.'],
      tia: '명령어 파라미터 확인.', params: [], ack: '—', src: [S.mc], kw: ['정지모드']
    },
    {
      id: 'mc-800c', cat: 'pc', type: 'errorid', codes: ['16#800C', '800C'],
      title: 'MC 16#800C — 같은 TO에 명령어 중복 호출', sub: 'MC 명령어',
      meaning: '같은 Axis/Master/Slave/Cam 값으로 명령어가 여러 곳에서 호출됐습니다. 한 TO에는 한 인스턴스만 허용됩니다.',
      causes: ['프로그램 여러 위치에서 같은 축 호출', 'DB 스냅샷/시작값 로드 기능 사용'],
      steps: ['같은 축을 호출하는 명령어를 한 곳으로 모읍니다.', '필요하면 CPU를 STOP 후 해당 TO DB를 재컴파일·다운로드합니다.'],
      tia: '크로스레퍼런스로 같은 Axis 사용 위치 확인.', params: [], ack: 'MC_Reset', src: [S.mc], kw: ['중복 호출']
    },
    {
      id: 'mc-800d', cat: 'pc', type: 'errorid', codes: ['16#800D', '800D'],
      title: 'MC 16#800D — 현재 상태에서 명령 불가', sub: 'MC 명령어',
      meaning: 'TO 초기화(STARTUP) 또는 Restart 진행 중이라 명령을 받을 수 없습니다.',
      causes: ['STOP→RUN 직후 TO 초기화 중', 'Restart 진행 중'],
      steps: ['초기화가 끝날 때까지 기다립니다.', 'TO 수가 많으면 애플리케이션 사이클을 늘리거나 시작 시퀀스를 조정합니다.'],
      tia: 'TO 상태 모니터링.', params: [], ack: '—', src: [S.mc], kw: ['초기화', 'Restart']
    },
    {
      id: 'mc-800e', cat: 'pc', type: 'errorid', codes: ['16#800E', '800E'],
      title: 'MC 16#800E — Enable 중 Restart 불가', sub: 'MC_Reset(Restart=TRUE)',
      meaning: 'TO가 Enable 상태라 Restart가 거부됐습니다.',
      causes: ['MC_Power.Enable=TRUE 상태'],
      steps: ['MC_Power.Enable=FALSE로 축을 끕니다.', 'Status/Busy가 FALSE인 것을 확인한 뒤 Restart를 실행합니다.'],
      tia: 'MC_Power 상태 확인.', params: [], ack: '—', src: [S.mc], kw: ['Restart', 'Enable']
    },
    {
      id: 'mc-800f', cat: 'pc', type: 'errorid', codes: ['16#800F', '800F'],
      title: 'MC 16#800F — TO가 잠김', sub: 'MC 명령어',
      meaning: '축이 Enable되지 않았거나 MC_Stop이 Execute=TRUE로 활성입니다.',
      causes: ['MC_Power 미인가', 'MC_Stop 활성'],
      steps: ['MC_Power.Enable=TRUE로 축을 인가합니다.', 'MC_Stop의 Execute를 FALSE로 내린 뒤 다시 명령합니다.'],
      tia: 'MC_Power/MC_Stop 상태 확인.', params: [], ack: '—', src: [S.mc], kw: ['잠김', 'MC_Stop']
    },
    {
      id: 'mc-8200', cat: 'pc', type: 'errorid', codes: ['16#8200', '8200'],
      title: 'MC 16#8200 — 축 제어판이 마스터 제어 중', sub: 'MC 명령어 · Interpreter TO',
      meaning: '축 제어판(또는 키네마틱스 제어판)이 마스터 제어를 갖고 있어 명령을 실행할 수 없습니다.',
      causes: ['TIA 축 제어판에서 온라인 제어 중'],
      steps: ['축 제어판에서 마스터 제어를 사용자 프로그램으로 넘깁니다.', '제어판을 닫고 다시 명령합니다.'],
      tia: 'TIA → Commissioning → Axis control panel.', params: [], ack: '—', src: [S.mc], kw: ['제어판', '마스터 제어']
    },
    {
      id: 'mc-8400', cat: 'pc', type: 'errorid', codes: ['16#8400', '8400'],
      title: 'MC 16#8400 — Position 파라미터 오류', sub: 'MC 블록 파라미터 오류 (S7-1200 V6~V8 표)',
      meaning: 'Position 값이 숫자가 아니거나 1E12를 넘는 등 유효 범위를 벗어났습니다.',
      causes: ['NaN/형식 오류', '1E12 초과', '유효 숫자 범위 밖'],
      steps: ['Position 값을 유효 범위로 고칩니다.', '명령을 다시 시작합니다.'],
      tia: '명령어 파라미터와 데이터 형식 확인.', params: [], ack: '—', src: [S.mc8400], kw: ['Position']
    },
    {
      id: 'mc-8401', cat: 'pc', type: 'errorid', codes: ['16#8401', '8401'],
      title: 'MC 16#8401 — Distance 파라미터 오류', sub: 'MC 블록 파라미터 오류',
      meaning: 'Distance 값이 유효하지 않습니다. SINA_SPEED에서는 16#8401이 "드라이브 고장"이라는 전혀 다른 의미입니다.',
      causes: ['숫자 형식 오류', '1E12 초과'],
      steps: ['Distance를 유효 범위로 고칩니다.', 'SINA 블록이라면 드라이브 폴트를 확인합니다.'],
      tia: '블록 이름과 함께 의미를 구분.', params: [], ack: '—', src: [S.mc8400, S.sina], kw: ['Distance', '드라이브 고장']
    },
    {
      id: 'mc-8402', cat: 'pc', type: 'errorid', codes: ['16#8402', '8402'],
      title: 'MC 16#8402 — Velocity 파라미터 오류', sub: 'MC 블록 파라미터 오류',
      meaning: 'Velocity가 최대 속도 초과, 시작/정지 속도 미만, 음수 등입니다.',
      causes: ['최대 속도 초과', '음수 속도'],
      steps: ['Velocity를 허용 범위로 고칩니다.'],
      tia: 'TO 최대 속도와 비교.', params: [], ack: '—', src: [S.mc8400], kw: ['Velocity']
    },
    {
      id: 'mc-8403', cat: 'pc', type: 'errorid', codes: ['16#8403', '8403'],
      title: 'MC 16#8403 — Direction 파라미터 오류', sub: 'MC 블록 파라미터 오류',
      meaning: 'Direction 선택 값이 유효하지 않습니다.',
      causes: ['허용되지 않는 방향 값'],
      steps: ['허용 방향 값을 선택합니다.'],
      tia: '명령어 파라미터 확인.', params: [], ack: '—', src: [S.mc8400], kw: ['Direction']
    },
    {
      id: 'mc-8404', cat: 'pc', type: 'errorid', codes: ['16#8404', '8404'],
      title: 'MC 16#8404 — Mode 파라미터 오류', sub: 'MC_Home 등',
      meaning: 'Mode가 유효하지 않거나, 엔코더 형식과 맞지 않는 홈 모드입니다.',
      causes: ['지원하지 않는 Mode', '절대 엔코더에 Mode 2/3 사용', '증분 엔코더에 잘못된 Mode'],
      steps: ['엔코더 형식에 맞는 Mode를 선택합니다.', '홈 구성을 확인하고 다시 다운로드합니다.'],
      tia: 'TO 구성 → Homing.', params: [], ack: '—', src: [S.mc8400], kw: ['Mode', '홈']
    },
    {
      id: 'mc-8405', cat: 'pc', type: 'errorid', codes: ['16#8405', '8405'],
      title: 'MC 16#8405 — StopMode 파라미터 오류', sub: 'MC 블록 파라미터 오류',
      meaning: 'StopMode 선택 값이 유효하지 않습니다.',
      causes: ['허용되지 않는 정지 모드'],
      steps: ['허용 StopMode를 선택하고 축을 다시 인가합니다.'],
      tia: '명령어 파라미터 확인.', params: [], ack: '—', src: [S.mc8400], kw: ['StopMode']
    },
    {
      id: 'mc-8406', cat: 'pc', type: 'errorid', codes: ['16#8406', '8406'],
      title: 'MC 16#8406 — 조그 양방향 동시', sub: 'MC 블록 파라미터 오류',
      meaning: 'JogForward와 JogBackward가 동시에 TRUE입니다.',
      causes: ['두 입력 동시 활성'],
      steps: ['두 입력이 동시에 TRUE가 되지 않도록 합니다.', '명령을 다시 시작합니다.'],
      tia: '입력 인터록 확인.', params: [], ack: '—', src: [S.mc8400], kw: ['조그']
    },
    {
      id: 'mc-8407', cat: 'pc', type: 'errorid', codes: ['16#8407', '8407'],
      title: 'MC 16#8407 — Enable 중 다른 축으로 전환', sub: 'MC_Power',
      meaning: '활성 축을 끄지 않고 다른 축으로 MC_Power를 전환하려 했습니다.',
      causes: ['MC_Power Axis를 런타임에 변경'],
      steps: ['현재 축을 비활성화합니다.', '그 뒤 다른 축을 인가합니다.'],
      tia: 'MC_Power.Axis 변경 로직 확인.', params: [], ack: '—', src: [S.mc8400], kw: ['MC_Power', '축 전환']
    },
    {
      id: 'tech-401', cat: 'pc', type: 'tech', codes: ['401', 'MC-Alarm 401', '16#401'],
      title: '기술 경보 401 — 논리 주소 접근 오류', sub: 'S7-1500 TO',
      meaning: 'TO가 참조하는 논리 주소가 잘못됐거나 다른 TO와 겹칩니다. 반응은 Enable 해제입니다.',
      causes: ['주소 무효', '드라이브/엔코더 인터커넥션 주소 겹침', '하드웨어 한계 스위치 미구성'],
      steps: ['프로젝트 토폴로지와 TO 구성을 비교합니다.', '모든 TO가 서로 다른 주소를 쓰는지 확인합니다.', '유효한 하드웨어 한계 스위치를 구성합니다.'],
      tia: 'TO 구성 → Hardware interface / Addresses.', params: [], ack: 'MC_Reset', src: [S.tech], kw: ['401', '주소']
    },
    {
      id: 'tech-411', cat: 'pc', type: 'tech', codes: ['411', 'MC-Alarm 411'],
      title: '기술 경보 411 — 엔코더 논리 주소 두절', sub: 'S7-1500 TO',
      meaning: '엔코더가 논리 주소에서 끊겼습니다. 엔코더 자체 고장, 오염, 제로마크 감시 오류, Parking 상태 등이 원인입니다.',
      causes: ['엔코더 하드웨어 오류·오염', '절대값 읽기 오류(엔코더 타입/P979 불일치)', '제로마크 감시 오류(Gx_XIST2 0x0002)', '엔코더 Parking 상태'],
      steps: ['엔코더 연결과 입출력을 확인합니다.', '드라이브/엔코더의 엔코더 타입과 TO 구성을 비교합니다.', '엔코더 상태를 확인하고 재초기화합니다.'],
      tia: 'TIA → 엔코더 진단, 드라이브 p979.', params: ['p979'], ack: 'MC_Reset', src: [S.tech], kw: ['411', '엔코더']
    },
    {
      id: 'tech-412', cat: 'pc', type: 'tech', codes: ['412', 'MC-Alarm 412'],
      title: '기술 경보 412 — 실제값 범위 초과', sub: 'S7-1500 TO',
      meaning: '허용 실제값 범위를 넘었습니다. 엔코더 스케일·기어비·한계 설정을 확인합니다.',
      causes: ['엔코더 스케일 오류', '기어비 설정 오류', '한계값 초과'],
      steps: ['TO의 엔코더 스케일과 기어비를 확인합니다.', '실제값이 한계 안에 있는지 확인합니다.'],
      tia: 'TO 구성 → Mechanics.', params: [], ack: 'MC_Reset', src: [S.tech], kw: ['412', '범위']
    },
    {
      id: 'tech-421', cat: 'pc', type: 'tech', codes: ['421', 'MC-Alarm 421'],
      title: '기술 경보 421 — 드라이브 두절', sub: 'S7-1500 TO',
      meaning: '논리 주소의 드라이브가 끊겼습니다. 드라이브가 셧다운됐거나 Enable이 불가능한 상태입니다.',
      causes: ['드라이브 폴트로 셧다운', '안전 기능 미해제', '아날로그 축의 InOperation FALSE'],
      steps: ['드라이브의 폴트와 연결을 확인합니다.', '안전 기능을 해제·확인합니다.', '아날로그 축이면 StatusDrive.InOperation을 확인합니다.'],
      tia: 'Startdrive 진단 + TO StatusDrive.', params: [], ack: 'MC_Reset', src: [S.tech], kw: ['421', '드라이브']
    },
    {
      id: 'tech-431', cat: 'pc', type: 'tech', codes: ['431', 'MC-Alarm 431'],
      title: '기술 경보 431 — 통신 두절', sub: 'S7-1500 TO',
      meaning: '논리 주소의 장치와 통신이 두절됐습니다. PROFINET/PROFIBUS 연결과 장치 상태를 확인합니다.',
      causes: ['케이블/포트 장애', '장치 전원 OFF', 'OB86 랙 오류 동반'],
      steps: ['장치 링크와 전원을 확인합니다.', '진단 버퍼에서 OB86과 함께 발생했는지 봅니다.', '통신 복구 후 MC_Reset합니다.'],
      tia: 'TIA 진단 버퍼 + PN 진단.', params: [], ack: 'MC_Reset', src: [S.tech], kw: ['431', '통신']
    },
    {
      id: 'tech-501', cat: 'pc', type: 'tech', codes: ['501', 'MC-Alarm 501'],
      title: '기술 경보 501 — 속도 제한(경고)', sub: 'S7-1500 TO',
      meaning: '프로그램이 지정한 속도가 TO 최대값으로 제한됐습니다. 오류가 아니라 경고입니다.',
      causes: ['최대 속도 초과 명령'],
      steps: ['명령 속도를 최대 이하로 조정합니다.', '경고 비트를 프로그램에서 확인합니다.'],
      tia: 'TO 구성 → Dynamics.', params: [], ack: '없음', src: [S.tech], kw: ['501', '속도 제한', '경고']
    },
    {
      id: 'tech-521', cat: 'pc', type: 'tech', codes: ['521', 'MC-Alarm 521'],
      title: '기술 경보 521 — 추종 오차', sub: 'S7-1500 TO',
      meaning: '축의 추종 오차가 허용치를 넘어 Enable이 해제됩니다. 드라이브의 F07452와 같은 현상을 컨트롤러 쪽에서 본 것입니다.',
      causes: ['부하·가속도 초과', '엔코더/케이블 결함', '기계 걸림', '위치 제어 방향 오류'],
      steps: ['TO의 추종 오차 허용치와 실제 오차를 확인합니다.', '부하와 가속도를 점검합니다.', '엔코더와 기계를 확인합니다.', '드라이브 쪽 F07452도 함께 확인합니다.'],
      tia: 'TO 진단 → Following error, Trace.', params: [], ack: 'MC_Reset', src: [S.tech], kw: ['521', '추종오차']
    },
    {
      id: 'tech-522', cat: 'pc', type: 'tech', codes: ['522', 'MC-Alarm 522'],
      title: '기술 경보 522 — 추종 오차 경고', sub: 'S7-1500 TO',
      meaning: '추종 오차가 경고 허용치를 넘었지만 Enable은 유지됩니다.',
      causes: ['일시적 부하 증가', '가속 피크'],
      steps: ['경고 허용치와 실제 오차를 비교합니다.', '반복되면 기계·튜닝을 점검합니다.'],
      tia: 'TO 진단.', params: [], ack: '없음', src: [S.tech], kw: ['522', '경고']
    },
    {
      id: 'tech-531', cat: 'pc', type: 'tech', codes: ['531', 'MC-Alarm 531'],
      title: '기술 경보 531 — 하드웨어 한계 스위치', sub: 'S7-1500 TO',
      meaning: '하드웨어 한계 스위치에 닿았거나, 극성/양쪽 동시 감지/엔코더 오류로 후퇴가 불가능합니다.',
      causes: ['한계 스위치 도달', '극성 반전', '양쪽 스위치 동시 감지', '엔코더 오류 동반'],
      steps: ['스위치 배선과 극성을 확인합니다.', '축을 수동으로 한계 밖으로 이동합니다.', '엔코더 오류가 동반됐는지 확인합니다.', 'MC_Reset 후 재시도합니다.'],
      tia: 'TO 구성 → Position limits, 진단.', params: [], ack: 'MC_Reset', src: [S.tech], kw: ['531', '한계스위치']
    },
    {
      id: 'sina-speed', cat: 'pc', type: 'status', codes: ['SINA_SPEED', 'FB285', '8401', '16#8401', '8402', '16#8402', '8600', '16#8600', '8601', '16#8601'],
      title: 'SINA_SPEED Status — 7002/8401/8402/8600/8601', sub: 'SINAMICS FB285 · S7-1200/1500',
      meaning: 'SINA_SPEED는 텔레그램 1로 드라이브를 구동합니다. Status로 그룹 오류를, DiagID로 SFB 호출 오류를 구분합니다.',
      causes: ['8401 드라이브 폴트', '8402 스위치온 금지(파킹 축, 안전 활성, p10≠0)', '8600 DPRD_DAT 오류', '8601 DPWR_DAT 오류'],
      steps: ['Status 8401이면 SINA_PARA로 드라이브 활성 폴트를 읽습니다.', '8402면 파킹 축·안전·p10 상태를 확인합니다.', '8600/8601이면 DiagID와 HWIDSTW/HWIDZSW 슬롯을 확인합니다.', 'DiagID 8092(hex)면 CPU 펌웨어를 확인합니다.'],
      tia: 'TIA Watch Table에서 Status/DiagID, SINA_PARA로 폴트 조회.',
      params: ['HWIDSTW', 'HWIDZSW', 'ConfigAxis'], ack: 'AckError', src: [S.sina],
      rows: [['16#7002', '오류 없음, 블록 처리 중'], ['16#8401', '드라이브 폴트'], ['16#8402', '스위치온 금지'], ['16#8600', 'DPRD_DAT 오류'], ['16#8601', 'DPWR_DAT 오류']],
      kw: ['SINA_SPEED', 'FB285', 'DiagID']
    },
    {
      id: 'sina-pos', cat: 'pc', type: 'status', codes: ['SINA_POS', 'FB284', '8202', '16#8202', '8203', '16#8203', '8204', '16#8204'],
      title: 'SINA_POS ErrorID — 8202/8203/8204/8600', sub: 'SINAMICS EPOS FB284',
      meaning: 'SINA_POS는 EPOS 기본 위치결정을 제어합니다. 모드·오버라이드·트래버싱 블록 번호 오류와 통신 오류를 구분합니다.',
      causes: ['8202 잘못된 운전 모드', '8203 오버라이드 입력 설정 오류', '8204 잘못된 트래버싱 블록 번호', '8600/8601 통신 오류'],
      steps: ['ModePos를 1~8 범위로 설정합니다.', '오버라이드 입력 설정을 확인합니다.', '트래버싱 블록 번호가 실제 블록과 맞는지 확인합니다.', '통신 오류면 DiagID와 HWID를 확인합니다.'],
      tia: 'SINA_POS 파라미터 + EPOS 구성.', params: ['ModePos', 'OverVr'], ack: '—', src: [S.sina],
      rows: [['16#8202', '잘못된 운전 모드'], ['16#8203', '오버라이드 입력 설정 오류'], ['16#8204', '잘못된 트래버싱 블록 번호'], ['16#8600', 'DPRD_DAT 오류'], ['16#8601', 'DPWR_DAT 오류']],
      kw: ['SINA_POS', 'EPOS', 'ModePos']
    },
    {
      id: 'sina-para', cat: 'pc', type: 'param', codes: ['SINA_PARA', 'FB286', 'sxParameter'],
      title: 'SINA_PARA로 폴트 코드 읽기', sub: 'SINAMICS FB286 · 데이터세트 47',
      meaning: 'SINA_PARA는 최대 16개 파라미터를 비주기로 읽고 씁니다. 드라이브 폴트 코드(r0945~r0949)를 PLC에서 직접 읽을 때 사용합니다.',
      causes: [],
      steps: ['ReadWrite=0, ParaNo에 읽을 파라미터 수를 넣습니다.', 'AxisNo로 드라이브 오브젝트를 지정합니다.', 'Start 상승 에지로 실행하고 Done/Error를 봅니다.', 'ErrorID[1]로 오류 종류(0x001 내부, 0x002 파라미터, 0x003 SFB 호출 등)를 구분합니다.'],
      tia: 'SINA_PARA 인스턴스 DB의 sxParameter 영역 확인.',
      params: ['ParaNo', 'AxisNo', 'sxParameter'], ack: '—', src: [S.sina],
      rows: [['0x001', '내부 텔레그램 오류'], ['0x002', '파라미터 지정 오류'], ['0x003', 'SFB 호출 오류'], ['0x004', '전송 중 Start=0으로 취소'], ['0x005', '알 수 없는 데이터 형식']],
      kw: ['SINA_PARA', 'r0949', '파라미터 읽기']
    },
    {
      id: 'zsw1', cat: 'pc', type: 'param', codes: ['ZSW1', 'r0899', '상태워드'],
      title: 'ZSW1 상태워드 비트 해석', sub: 'PROFIdrive · SINAMICS 텔레그램 1',
      meaning: 'ZSW1은 드라이브가 PLC에 보내는 16비트 상태입니다. 비트 0~10은 PROFIdrive 정의, 11~15는 제조사 정의입니다.',
      causes: [],
      steps: ['ZSW1.0 준비, .1 운전 준비, .2 운전 인에이블을 확인합니다.', '.3이 1이면 폴트, .7이 1이면 경고입니다.', '.6이 1이면 스위치온 금지 — Enable이 안 되는 직접 원인입니다.', '.9는 마스터 제어 요청, .10은 비교 속도 도달입니다.', '값을 16진수로 입력하면 이 앱의 상태워드 화면에서 비트를 풀 수 있습니다.'],
      tia: 'TIA Watch Table에서 ZSW1을 HEX로 표시, Startdrive → Control/status words.',
      params: ['r0899', 'r2139'], ack: '—', src: [S.zsw],
      rows: [['0', 'Ready to switch on'], ['1', 'Ready for operation'], ['2', 'Operation enabled'], ['3', 'Fault active'], ['4', 'OFF2 inactive'], ['5', 'OFF3 inactive'], ['6', 'Switch-on inhibit'], ['7', 'Warning active'], ['8', 'Speed deviation in tolerance'], ['9', 'Master control requested'], ['10', 'Comparison speed reached']],
      kw: ['ZSW1', '상태워드', 'r0899']
    },
    {
      id: 'zsw2', cat: 'pc', type: 'param', codes: ['ZSW2', '상태워드2'],
      title: 'ZSW2 — 텔레그램별 제조사 정의', sub: 'PROFIdrive · SINAMICS',
      meaning: 'ZSW1과 달리 ZSW2는 PROFIdrive에 고정된 공통 정의가 적고 텔레그램·제조사별로 비트 의미가 달라집니다. 그래서 이 앱은 ZSW2 비트를 임의로 해석하지 않습니다.',
      causes: [],
      steps: ['사용 중인 텔레그램 번호(p0922)를 확인합니다.', '해당 텔레그램의 리스트 매뉴얼 기능도에서 ZSW2 비트 정의를 확인합니다.', 'Startdrive의 Control/status words 화면에서 실제 비트 이름을 확인합니다.', '텔레그램을 바꾸면 ZSW2 정의도 함께 바뀌므로 프로그램도 재확인합니다.'],
      tia: 'Startdrive → Communication → Telegram(p0922), Control/status words.', params: ['p0922'], ack: '—', src: [S.zsw],
      kw: ['ZSW2', '상태워드2', '텔레그램']
    },
    {
      id: 'stw1', cat: 'pc', type: 'param', codes: ['STW1', '제어워드'],
      title: 'STW1 제어워드 비트', sub: 'PROFIdrive · PLC → 드라이브',
      meaning: 'PLC가 드라이브에 보내는 16비트 제어입니다. ON/OFF 계열과 인에이블, 리셋 비트를 구분합니다.',
      causes: [],
      steps: ['bit0 ON/OFF1, bit1 OFF2, bit2 OFF3를 확인합니다.', 'bit3 Enable operation이 0이면 펄스가 나가지 않습니다.', 'bit7 0→1은 폴트 리셋입니다.', 'bit10은 PLC 마스터 제어 요청입니다.'],
      tia: 'TIA Watch Table STW1, Startdrive control word.', params: [], ack: '—', src: [S.zsw],
      rows: [['0', 'ON/OFF1'], ['1', 'OFF2 (0=coast)'], ['2', 'OFF3 (0=quick stop)'], ['3', 'Enable operation'], ['4', 'Enable ramp generator'], ['5', 'Start ramp generator'], ['6', 'Enable setpoint'], ['7', 'Acknowledge fault'], ['10', 'Master control by PLC']],
      kw: ['STW1', '제어워드']
    },
    {
      id: 'mc-reset', cat: 'pc', type: 'errorid', codes: ['MC_Reset', '16#8015', '8015'],
      title: 'MC_Reset — 경보 확인과 재시작', sub: 'S7-1500 TO',
      meaning: '확인 가능한 기술 경보를 지우고 TO를 재초기화합니다. Restart=TRUE는 TO를 껐다가 다시 초기화하므로 Enable 중에는 할 수 없습니다(16#800E).',
      causes: ['16#8015: MC_Reset으로 확인할 수 없는 오류 / TO 구성 오류'],
      steps: ['원인을 먼저 제거합니다.', 'Restart=FALSE로 Execute 상승 에지를 주어 경보를 확인합니다.', '재초기화가 필요하면 MC_Power.Enable=FALSE 후 Restart=TRUE로 실행합니다.'],
      tia: 'MC_Reset 파라미터와 TO ErrorDetail.', params: ['Execute', 'Restart'], ack: '—', src: [S.mc, S.sina], kw: ['리셋', '재시작']
    }
  ];

  /* ---------------- LED 진단 데이터 ---------------- */
  var led = {
    devices: [
      {
        id: 'cpu1500', name: 'S7-1500 CPU', sub: 'RUN/STOP · ERROR · MAINT',
        leds: [
          { id: 'run', label: 'RUN/STOP', opts: [['off', '소등'], ['green', '녹색 점등'], ['yellow', '황색 점등'], ['fy', '황색 점멸'], ['fgy', '녹/황 교대 점멸']] },
          { id: 'err', label: 'ERROR', opts: [['off', '소등'], ['red', '적색 점등'], ['fr', '적색 점멸']] },
          { id: 'maint', label: 'MAINT', opts: [['off', '소등'], ['yellow', '황색 점등'], ['fy', '황색 점멸']] }
        ],
        combos: [
          { w: { run: 'green', err: 'off', maint: 'off' }, tone: 'ok', v: '정상 RUN', d: 'CPU가 RUN이며 진단 이벤트가 없습니다.', cards: [] },
          { w: { run: 'yellow', err: 'off', maint: 'off' }, tone: 'bad', v: 'STOP 상태', d: 'STOP 버튼/소프트웨어 정지이거나 오류로 정지했습니다. 진단 버퍼의 최신 항목부터 확인하세요.', cards: ['cpu-diagbuffer', 'cpu-ob80', 'cpu-ob121'] },
          { w: { run: 'green', err: 'fr', maint: 'off' }, tone: 'warn', v: '진단 이벤트 있음', d: 'RUN은 유지되지만 진단 이벤트가 있습니다. 버퍼에서 모듈/채널을 특정하세요.', cards: ['cpu-diagbuffer', 'cpu-ob86'] },
          { w: { run: 'green', err: 'off', maint: 'yellow' }, tone: 'warn', v: '정비 요구', d: '하드웨어 점검·교체가 곧 필요합니다. Force job 활성 여부도 확인하세요.', cards: ['cpu-led'] },
          { w: { run: 'green', err: 'off', maint: 'fy' }, tone: 'warn', v: '구성 불량', d: '구성이 올바르지 않습니다. 하드웨어 구성을 다시 컴파일·다운로드하세요.', cards: ['cfg-mlfb', 'cfg-gsdml'] },
          { w: { run: 'yellow', err: 'fr', maint: 'off' }, tone: 'warn', v: 'STOP + 진단 이벤트', d: 'STOP 상태에서 진단 이벤트가 있습니다. 정지 원인 항목을 확인하세요.', cards: ['cpu-diagbuffer', 'cpu-ob86'] },
          { w: { run: 'yellow', err: 'fr', maint: 'fy' }, tone: 'bad', v: 'CPU 오류 상태', d: '메모리 카드 프로그램 오류, 펌웨어 업데이트 실패, 또는 CPU 결함 상태입니다. 진단 버퍼를 확인하세요.', cards: ['cpu-diagbuffer'] },
          { w: { run: 'off', err: 'off', maint: 'off' }, tone: 'bad', v: '전원 없음/부족', d: 'CPU 전원이 없거나 부족합니다. 24V 공급과 휴즈를 확인하세요.', cards: [] },
          { w: { run: 'fgy', err: 'off', maint: 'off' }, tone: 'ok', v: '시동 중(STOP→RUN)', d: '정상 시동 전환입니다. 잠시 기다리세요.', cards: [] }
        ]
      },
      {
        id: 'et200sp', name: 'ET 200SP IM 155-6', sub: 'RN(RUN) · ER(ERROR) · MT(MAINT)',
        leds: [
          { id: 'rn', label: 'RN (RUN)', opts: [['off', '소등'], ['green', '녹색 점등'], ['fg', '녹색 점멸']] },
          { id: 'er', label: 'ER (ERROR)', opts: [['off', '소등'], ['red', '적색 점등'], ['fr', '적색 점멸']] },
          { id: 'mt', label: 'MT (MAINT)', opts: [['off', '소등'], ['yellow', '황색 점등'], ['fy', '황색 점멸']] }
        ],
        combos: [
          { w: { rn: 'off', er: 'off', mt: 'off' }, tone: 'bad', v: 'IM 전원 없음/부족', d: '인터페이스 모듈 공급 전압을 확인하세요.', cards: [] },
          { w: { rn: 'green', er: 'off', mt: 'off' }, tone: 'ok', v: '정상 데이터 교환', d: '구성과 실제가 일치하고 진단이 없습니다.', cards: [] },
          { w: { rn: 'green', er: 'fr', mt: 'off' }, tone: 'warn', v: '그룹/채널 진단', d: '구성 오류·파라미터 오류·모듈 탈거 등이 있습니다. 진단 데이터를 확인하세요.', cards: ['et-diag-led', 'et-usi-0005'] },
          { w: { rn: 'green', er: 'red', mt: 'off' }, tone: 'bad', v: '모듈/구성 오류', d: '모듈 탈거·구성 불일치·백플레인 오류를 확인하세요.', cards: ['et-usi-0006', 'et-usi-0007'] },
          { w: { rn: 'green', er: 'fr', mt: 'fy' }, tone: 'warn', v: '정비 요구 + 진단', d: '정비 임박 부품 또는 채널 진단이 있습니다.', cards: ['et-diag-led'] },
          { w: { rn: 'fg', er: 'off', mt: 'off' }, tone: 'ok', v: '시동 중', d: '정상 시동입니다. 잠시 기다리세요.', cards: [] }
        ]
      },
      {
        id: 'v90', name: 'SINAMICS V90', sub: 'RDY · COM',
        leds: [
          { id: 'rdy', label: 'RDY', opts: [['off', '소등'], ['green', '녹색 점등'], ['red', '적색 점등'], ['f1', '1Hz 적색 점멸'], ['gy', '녹/황 2Hz 교대']] },
          { id: 'com', label: 'COM', opts: [['off', '소등'], ['green', '녹색 점등'], ['g05', '0.5Hz 녹색 점멸'], ['g2', '2Hz 녹색 점멸'], ['red', '적색 점등']] }
        ],
        combos: [
          { w: { rdy: 'off' }, tone: 'bad', v: '24V 제어전원 없음', d: '제어보드 24V 공급을 확인하세요.', cards: [] },
          { w: { rdy: 'green' }, tone: 'ok', v: '서보 ON', d: '드라이브가 서보 온 상태입니다.', cards: [] },
          { w: { rdy: 'red' }, tone: 'warn', v: '서보 OFF/시동 중', d: '서보 오프이거나 시작 중입니다. Enable 신호를 확인하세요.', cards: ['sina-speed'] },
          { w: { rdy: 'f1' }, tone: 'bad', v: '알람/폴트 발생', d: 'BOP의 F/A 코드를 읽고 해당 코드를 검색하세요.', cards: ['drive-params', 'drive-f30001', 'drive-f07900'] },
          { w: { rdy: 'gy' }, tone: 'warn', v: '드라이브 식별 중', d: '시동/식별 절차가 진행 중입니다.', cards: [] },
          { w: { com: 'green' }, tone: 'ok', v: 'PROFINET IRT 통신', d: 'IRT 통신이 정상입니다.', cards: [] },
          { w: { com: 'g05' }, tone: 'ok', v: 'PROFINET RT 통신', d: 'RT 통신이 정상입니다.', cards: [] },
          { w: { com: 'g2' }, tone: 'warn', v: 'SD 카드 동작', d: 'SD 카드 읽기/쓰기 중입니다. 전원을 끄지 마세요.', cards: [] },
          { w: { com: 'red' }, tone: 'bad', v: '통신 고장', d: 'PROFINET 통신 고장이 우선 표시됩니다. 장치명·케이블·컨트롤러를 확인하세요.', cards: ['pn-bf-flash', 'pn-name'] }
        ]
      },
      {
        id: 'pn', name: 'PROFINET IO 디바이스', sub: 'SF/MT · BF · ON',
        leds: [
          { id: 'sf', label: 'SF/MT', opts: [['off', '소등'], ['red', '적색 점등'], ['yellow', '황색 점등']] },
          { id: 'bf', label: 'BF', opts: [['off', '소등'], ['on', '적색 점등'], ['slow', '0.5Hz 점멸'], ['fast', '빠른 점멸']] },
          { id: 'on', label: 'ON (전원)', opts: [['on', '녹색 점등'], ['off', '소등']] }
        ],
        combos: [
          { w: { sf: 'off', bf: 'off', on: 'on' }, tone: 'ok', v: '정상 데이터 교환', d: 'IO 컨트롤러와 오류 없이 교환 중입니다.', cards: [] },
          { w: { bf: 'slow', on: 'on' }, tone: 'warn', v: '장치명/구성 오류', d: '물리 연결은 있으나 데이터 교환이 안 됩니다. 장치명·구성·파라미터를 확인하세요.', cards: ['pn-bf-flash', 'pn-name'] },
          { w: { bf: 'on', on: 'on' }, tone: 'bad', v: '스위치 미연결', d: 'IO 디바이스가 스위치에 연결되지 않았습니다. 케이블·포트를 확인하세요.', cards: ['pn-bf-on'] },
          { w: { bf: 'fast' }, tone: 'bad', v: '사이클릭 연결 없음', d: '장치명이 없거나 틀렸습니다. SINAMICS는 A08526도 함께 확인하세요.', cards: ['pn-bf-flash', 'pn-name'] },
          { w: { sf: 'red', on: 'on' }, tone: 'warn', v: '주변 회로 진단', d: '채널 단선·단락 등 진단이 있습니다. 모듈 진단 데이터를 여세요.', cards: ['pn-sf'] },
          { w: { sf: 'yellow' }, tone: 'warn', v: '정비 경보', d: '정비 요구가 있습니다. 진단을 확인하세요.', cards: ['pn-sf'] },
          { w: { on: 'off' }, tone: 'bad', v: '전자/센서 전원 없음', d: 'ON LED가 꺼져 있습니다. 공급 전압을 확인하세요.', cards: [] }
        ]
      }
    ],
    tables: [
      { title: 'S7-1500 CPU LED 조합', src: S.cpuled, rows: [['RUN 녹색 / ERROR 소등 / MAINT 소등', '정상 RUN'], ['RUN 황색 / ERROR 소등 / MAINT 소등', 'STOP'], ['RUN 녹색 / ERROR 적색 점멸 / MAINT 소등', '진단 이벤트 있음'], ['RUN 녹색 / ERROR 소등 / MAINT 황색 점등', '정비 요구'], ['RUN 녹색 / ERROR 소등 / MAINT 황색 점멸', '구성 불량'], ['RUN 황색 / ERROR 적색 점멸 / MAINT 황색 점멸', 'CPU 오류 — 진단 버퍼'], ['RUN 황색 / ERROR 소등 / MAINT 소등', 'STOP (STOP ACTIVE LED 별도 확인)']] },
      { title: 'ET 200SP IM 155-6 LED', src: S.im155, rows: [['RN 소등 / ER 소등 / MT 소등', 'IM 전원 없음/부족'], ['ER 점멸', '그룹 오류·구성 불일치·파라미터 오류'], ['ER 적색 점등', '모듈/구성 오류'], ['ER+MT 조합 점멸', '구성 오류 코드 표시(서버 모듈 누락 등)']] },
      { title: 'SINAMICS V90 RDY/COM', src: S.v90, rows: [['RDY 소등', '24V 제어전원 없음'], ['RDY 녹색', '서보 ON'], ['RDY 적색', '서보 OFF/시동 중'], ['RDY 1Hz 적색 점멸', '알람/폴트'], ['COM 녹색', 'PROFINET IRT'], ['COM 0.5Hz 녹색 점멸', 'PROFINET RT'], ['COM 적색', '통신 고장']] }
    ]
  };

  /* ---------------- 증상 트리아지 ---------------- */
  var triage = {
    starts: [
      { id: 'axis', icon: '⛭', title: '서보축이 안 움직인다', desc: 'Enable은 되는데 이송이 없거나, 아예 인가가 안 된다' },
      { id: 'cpu', icon: '▣', title: 'CPU가 STOP이다', desc: 'RUN으로 안 올라가거나 운전 중 멈췄다' },
      { id: 'comm', icon: '⇄', title: '통신이 끊긴다 (BF)', desc: 'PROFINET 장치가 자꾸 빠지거나 데이터가 안 온다' },
      { id: 'io', icon: '⌁', title: 'I/O 값이 이상하다', desc: '아날로그가 32767, 디지털이 안 들어온다' }
    ],
    nodes: {
      axis: { q: '드라이브 패널이나 Startdrive에 F/A 코드가 보이나요?', opts: [
        { t: 'F 코드가 보인다', next: 'axis-f' },
        { t: 'A 코드만 보인다', next: 'axis-a' },
        { t: '코드는 없는데 안 움직인다', next: 'axis-nocode' }
      ] },
      'axis-f': { q: 'F 코드의 앞자리는?', opts: [
        { t: 'F3xxxx — 전력부/DC링크', next: 'res:drive-power' },
        { t: 'F31xxx — 엔코더', next: 'res:drive-enc' },
        { t: 'F07xxx — 모터/위치 제어', next: 'res:drive-motion' },
        { t: 'F0xxxx — CU/필드버스/안전', next: 'res:drive-cu' }
      ] },
      'axis-a': { q: 'A 코드는 어떤 종류인가요?', opts: [
        { t: 'A07400 — DC링크 최대 전압', next: 'res:a07400' },
        { t: '다른 A 코드', next: 'res:drive-params' }
      ] },
      'axis-nocode': { q: 'MC_Power의 Status/Error는 어떻게 보이나요?', opts: [
        { t: 'MC_Power Error = TRUE', next: 'res:mc-error' },
        { t: 'MC_Power는 정상, 이후 명령에서 Error', next: 'res:mc-move' },
        { t: 'ZSW1.6(스위치온 금지)가 1', next: 'res:zsw-inhibit' },
        { t: 'ZSW1.3(폴트)이 1', next: 'res:zsw-fault' }
      ] },
      cpu: { q: '진단 버퍼의 최신 항목이 무엇을 가리키나요?', opts: [
        { t: '시간 오류(OB80)·사이클 타임', next: 'res:ob80' },
        { t: '프로그래밍 오류(OB121) — 배열/DB', next: 'res:ob121' },
        { t: '랙/스테이션 오류(OB86)', next: 'res:ob86' },
        { t: '진단 인터럽트(OB82)·모듈', next: 'res:ob82' },
        { t: '잘 모르겠다 — 버퍼부터', next: 'res:diag' }
      ] },
      comm: { q: 'BF LED 상태는?', opts: [
        { t: '점멸(0.5Hz 안팎)', next: 'res:bf-flash' },
        { t: '고정 점등', next: 'res:bf-on' },
        { t: '빠른 점멸', next: 'res:bf-fast' },
        { t: 'LED가 없다 / 다른 장비', next: 'res:comm-status' }
      ] },
      io: { q: '어떤 값이 이상한가요?', opts: [
        { t: '아날로그가 32767', next: 'res:analog-high' },
        { t: '아날로그가 -32768', next: 'res:analog-low' },
        { t: '디지털 입력이 안 들어옴', next: 'res:di' },
        { t: 'Failsafe 채널이 QBAD=1', next: 'res:qbad' }
      ] }
    },
    results: {
      'drive-power': { title: '전력부·DC링크 폴트', d: '전원 차단과 방전 확인이 먼저입니다. 모터·케이블 절연, 모터 데이터, 램프 시간 순으로 보세요.', cards: ['drive-f30001', 'drive-f30002', 'drive-f30003', 'drive-f30021'] },
      'drive-enc': { title: '엔코더 폴트', d: 'r0949 값(비트/간격)을 먼저 읽고, 케이블·커넥터·엔코더 타입 순으로 확인합니다.', cards: ['drive-f31100', 'drive-f31110', 'drive-f31115', 'drive-f31120', 'drive-f31125', 'drive-f31150', 'tech-411'] },
      'drive-motion': { title: '모터/위치 제어 폴트', d: '토크 한계·기계 걸림·엔코더 실제값 방향을 확인합니다.', cards: ['drive-f07900', 'drive-f07410', 'drive-f07412', 'drive-f07452'] },
      'drive-cu': { title: 'CU·필드버스·안전 폴트', d: '필드버스 타임아웃과 안전 STOP을 구분합니다. 안전 기능은 우회하지 않습니다.', cards: ['drive-f01910', 'drive-f01600', 'drive-f30600'] },
      a07400: { title: 'DC링크 최대 전압 컨트롤러', d: '감속 램프를 늘리거나 Vdc_max 설정을 확인합니다.', cards: ['drive-a07400', 'drive-f30002'] },
      'drive-params': { title: '폴트/알람 버퍼부터', d: 'r0945·r0949·r2131·r2132로 실제 코드와 값을 읽습니다.', cards: ['drive-params'] },
      'mc-error': { title: 'MC_Power 자체 오류', d: 'ErrorID를 확인하세요. 16#8001이면 TO 기술 경보 번호를 봐야 합니다.', cards: ['mc-8001', 'tech-421', 'tech-401'] },
      'mc-move': { title: '이동 명령 오류', d: 'ErrorID로 파라미터/상태 오류를 구분합니다.', cards: ['mc-800f', 'mc-800d', 'mc-8402', 'mc-8404'] },
      'zsw-inhibit': { title: '스위치온 금지 상태', d: '파킹 축, 안전 활성, p10≠0, 드라이브 폴트를 확인합니다.', cards: ['sina-speed', 'zsw1', 'tech-421'] },
      'zsw-fault': { title: '드라이브 폴트 상태', d: 'ZSW1.3=1은 드라이브 폴트입니다. 폴트 코드를 읽으세요.', cards: ['drive-params', 'sina-speed'] },
      ob80: { title: '시간 오류', d: '사이클 타임과 OB 적체를 확인합니다. 두 번 초과하면 STOP합니다.', cards: ['cpu-ob80'] },
      ob121: { title: '프로그래밍 오류', d: '배열 인덱스·DB 존재 여부를 확인합니다. OB121이 없으면 STOP합니다.', cards: ['cpu-ob121'] },
      ob86: { title: '랙/스테이션 오류', d: 'OB86의 Fault_ID로 장치를 특정합니다.', cards: ['cpu-ob86', 'pn-bf-on'] },
      ob82: { title: '진단 인터럽트', d: '모듈 진단 데이터에서 채널을 특정합니다.', cards: ['cpu-ob82', 'et-diag-led'] },
      diag: { title: '진단 버퍼부터', d: '최신 항목부터 읽고 STOP 직전 항목을 찾습니다.', cards: ['cpu-diagbuffer', 'cpu-led'] },
      'bf-flash': { title: '장치명·구성 불일치', d: '장치명과 구성을 먼저 맞춥니다.', cards: ['pn-bf-flash', 'pn-name', 'pn-ip-dup'] },
      'bf-on': { title: '물리 연결 없음', d: '케이블·포트·전원을 확인합니다.', cards: ['pn-bf-on'] },
      'bf-fast': { title: '사이클릭 연결 없음', d: '장치명 미할당이 가장 흔합니다.', cards: ['pn-bf-flash', 'pn-name'] },
      'comm-status': { title: '통신 STATUS 코드', d: 'TCON/TSEND_C/MB_CLIENT의 STATUS를 확인합니다.', cards: ['comm-7000', 'comm-80c4', 'comm-80c6', 'comm-80c8'] },
      'analog-high': { title: '32767 — 단선/오버플로우', d: '4–20mA에서 32767은 단선입니다. 센서 급전과 루프를 확인하세요.', cards: ['et-analog-420'] },
      'analog-low': { title: '-32768 — 범위 아래', d: '1.185mA 미만입니다. 범위 설정과 배선을 확인하세요.', cards: ['et-analog-420'] },
      di: { title: '디지털 입력 무신호', d: '모듈 DIAG/PWR, 전위 그룹, 채널 배선을 확인합니다.', cards: ['et-diag-led', 'et-usi-0003', 'et-baseunit'] },
      qbad: { title: 'Failsafe 패시베이션', d: 'QBAD/PASS_OUT와 채널 진단을 확인합니다.', cards: ['et-fdi'] }
    }
  };

  /* ---------------- ZSW1 / STW1 비트 ---------------- */
  var zswBits = [
    [0, 'Ready to switch on', '전원 투입·전자 초기화 완료, 펄스 잠김'],
    [1, 'Ready for operation', '운전 준비, 폴트 없음'],
    [2, 'Operation enabled', '운전 인에이블 — 설정값을 따름'],
    [3, 'Fault active', '드라이브 폴트. STW1.7로 리셋'],
    [4, 'OFF2 inactive', '1이면 코스트 정지 아님'],
    [5, 'OFF3 inactive', '1이면 급정지 아님'],
    [6, 'Switch-on inhibit', '1이면 스위치온 금지 — Enable 불가'],
    [7, 'Warning active', '경고 있음. 운전 유지, 리셋 불필요'],
    [8, 'Speed deviation in tolerance', '설정/실제 속도 편차 허용 범위'],
    [9, 'Master control requested', 'PLC가 제어권을 가져야 함'],
    [10, 'Comparison speed reached', '비교 속도 도달/초과'],
    [11, 'Current/torque limit reached', '제조사 정의 — 전류/토크 한계 도달'],
    [12, '제조사 정의', '텔레그램별 정의 확인'],
    [13, '제조사 정의', '텔레그램별 정의 확인'],
    [14, '제조사 정의', '텔레그램별 정의 확인'],
    [15, '제조사 정의', '텔레그램별 정의 확인']
  ];

  var stwBits = [
    [0, 'ON/OFF1', '0이면 OFF1 정지'],
    [1, 'OFF2', '0이면 코스트 정지'],
    [2, 'OFF3', '0이면 급정지'],
    [3, 'Enable operation', '0이면 펄스 차단'],
    [4, 'Enable ramp generator', '0이면 램프 출력 0'],
    [5, 'Start ramp generator', '0이면 현재값 유지'],
    [6, 'Enable setpoint', '0이면 설정값 차단'],
    [7, 'Acknowledge fault', '0→1 상승 에지로 폴트 리셋'],
    [8, 'Reserved', '—'],
    [9, 'Reserved', '—'],
    [10, 'Master control by PLC', 'PLC 마스터 제어'],
    [11, 'Direction reversal', '제조사 정의(텔레그램별)'],
    [12, '제조사 정의', '—'],
    [13, '제조사 정의', '—'],
    [14, '제조사 정의', '—'],
    [15, '제조사 정의', '—']
  ];

  var common = [
    ['전원 차단 후 DC링크 방전 확인', '표시등 소등·규정 시간 경과 확인. 임의 접촉 금지.'],
    ['작업 전 안전 인터록·STO 상태 확인', '안전 기능은 우회하지 않고 상태만 확인.'],
    ['고장 시각과 직전 조작 기록', '진단 버퍼·알람 이력과 대조.'],
    ['모터·케이블 절연 및 단자 체결', '자격자와 함께, 전원 차단 상태에서.'],
    ['장치명·IP·구성 일치 확인', 'TIA 온라인/오프라인 비교.'],
    ['펌웨어·GSDML 판본 기록', '현장 장비 명판 기준으로 남김.'],
    ['백업(프로젝트·드라이브 파라미터)', '변경 전 현재 상태를 보존.'],
    ['변경 후 재현 시험', '같은 조건에서 코드 재발 여부 확인.']
  ];

  window.DB = { cats: cats, types: types, cards: cards, led: led, triage: triage, zsw1: zswBits, stw1: stwBits, common: common, verified: '2026-12-05' };
})();
