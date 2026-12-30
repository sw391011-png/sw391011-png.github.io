/* Siemens PLC reference, original explanatory summaries. Sources are official Siemens documents. */
(function () {
  'use strict';
  const g1 = 'https://sieportal.siemens.com/en-gb/products-services/10045649';
  const g1f = 'https://sieportal.siemens.com/en-eg/products-services/10045648';
  const g2 = 'https://sieportal.siemens.com/en-ww/products-services/10593999';
  const g2f = 'https://sieportal.siemens.com/en-gb/products-services/10594001';
  const migration = 'https://support.industry.siemens.com/cs/attachments/109986503/109986503_S7-1200G2_MigrationGuideline_DOC_V10_en.pdf';
  const n1500 = 'https://sieportal.siemens.com/en-ww/products-services/10204208';
  const f1500 = 'https://sieportal.siemens.com/en-ae/products-services/10215993';
  const s300 = 'https://support.industry.siemens.com/cs/attachments/44370501/New_Modules_in_STEP7_V55.pdf';
  const s400 = 'https://sieportal.siemens.com/en-gb/products-services/10044654';
  const migration300 = 'https://cache.industry.siemens.com/dl/files/811/109478811/att_857724/v2/109478811_GuideForMigration_S7-300_S7-1500_en.pdf';
  const ref = (title,url) => ({title,url});
  const m = (name, workMemory, io, ports, features, useCase, mlfb, loadMemory, source) =>
    ({name,workMemory,io,ports,features,useCase,mlfb:mlfb||'',loadMemory:loadMemory||'개별 구성 확인',source});
  const noIO = '표준 비컴팩트형: 별도 I/O 모듈';
  const pn1 = 'PROFINET IRT 인터페이스 1개(2포트 스위치)';
  const pn2 = pn1+' + PROFINET RT 인터페이스 1개';
  const pn3 = pn2+' + PROFIBUS DP 인터페이스 1개';
  window.PLC_MODELS = {
    's7-1200': {
      family:'S7-1200', series:'SIMATIC S7-1200 (G1·G2)', tagline:'소형 설비와 독립 장치에 적합한 컴팩트 컨트롤러', color:'#06B6D4',
      overview:'G1은 본체에 디지털·아날로그 I/O가 포함된 소형 PLC 계열입니다. G2는 별도 세대이며 프로그램·데이터 작업 메모리 분리, PROFINET 확장 및 새로운 모듈 체계가 특징입니다. 아래 8개 항목은 G1 모델명 기준으로 정리하고 G2 동명 기종의 사양을 구분해 병기했습니다. 모델명만으로 선정하지 말고 MLFB·펌웨어·전원·출력 형태를 대조하세요.',
      pros:['작은 설치 면적과 내장 I/O','LAD·FBD·SCL로 구성 가능한 STEP 7 Basic','소형 장치의 통신·계측·기본 모션 기능을 한 CPU에서 구성 가능'],
      cons:['모델별 확장·통신·메모리 자원이 다름','G1과 G2 하드웨어 호환 여부를 반드시 별도로 확인','신규 G2는 기존 G1과 같은 아날로그 I/O를 가정하면 안 됨'],
      languages:['LAD','FBD','SCL'], communication:['PROFINET','Modbus TCP','S7 통신','OPC UA(펌웨어·라이선스 확인)','PROFIBUS(해당 통신 모듈)'],
      models:[
        m('CPU 1211C','G1: 75 KB','G1: DI 6 / DO 4 / AI 2','G1: PROFINET 1포트','G1 소형 기본형; G2 동명 모델은 이 자료에서 확인되지 않음','독립 장치, 소규모 I/O', '', 'G1: 1 MB',g1),
        m('CPU 1212C','G1: 100 KB / G2: 프로그램 150 KB·데이터 500 KB','G1: DI 8 / DO 6 / AI 2; G2: DI 8 / DO 6','G1 1포트 / G2 PROFINET 2포트','G2 20 KB 리텐티브, 8 MB 로드','소형 장치의 기본 제어','G2 DC/DC/DC: 6ES7212-1AG50-0XB0','G1 2 MB / G2 8 MB',g2),
        m('CPU 1214C','G1: 150 KB / G2: 프로그램 250 KB·데이터 750 KB','G1: DI 14 / DO 10 / AI 2; G2: DI 14 / DO 10','G1 1포트 / G2 PROFINET 2포트','G2 20 KB 리텐티브; 확장 I/O가 많은 소형 설비','여러 센서와 장치의 통합 제어','G2 DC/DC/DC: 6ES7214-1AH50-0XB0','G1 4 MB / G2 8 MB',g2),
        m('CPU 1215C','G1: 200 KB','G1: DI 14 / DO 10 / AI 2 / AO 2','G1: PROFINET 2포트','추가 내장 아날로그 출력; G2 동명 모델은 확인되지 않음','아날로그 신호가 필요한 설비','','G1: 4 MB',g1),
        m('CPU 1217C','G1: 250 KB','G1: DI 14 / DO 10 / AI 2 / AO 2','G1: PROFINET 2포트','G1 상위 표준 컴팩트 CPU; 세부 I/O 전기 사양 대조 필요','상대적으로 복잡한 소형 장비','','G1: 4 MB',g1),
        m('CPU 1212FC','G1: 150 KB / G2: 프로그램 200 KB·데이터 500 KB','G1: 표준 DI 8 / DO 6 / AI 2; G2: 표준 DI 8 / DO 6','G1 1포트 / G2 PROFINET 2포트','F-CPU; 내장 표준 I/O를 안전 I/O로 간주하지 않음','안전 관련 시스템 설계(인증·F-I/O 별도 확인)','','G1·G2 개별 자료 확인',g2f),
        m('CPU 1214FC','G1: 200 KB / G2: 프로그램 300 KB·데이터 750 KB','G1: 표준 DI 14 / DO 10 / AI 2; G2: 표준 DI 14 / DO 10','G1 1포트 / G2 PROFINET 2포트','F-CPU; 안전 프로그램·F-I/O 적합성 검증 필요','안전 관련 시스템 설계','G2 DC/DC/DC: 6ES7214-1AF50-0XB0','G2 8 MB; G1 개별 자료 확인',g2f),
        m('CPU 1215FC','G1: 250 KB','G1: 표준 DI 14 / DO 10 / AI 2 / AO 2','G1: PROFINET 2포트','F-CPU; G2 동명 모델은 이 자료에서 확인되지 않음','통신·아날로그 신호와 안전 시스템을 함께 설계','','G1 개별 자료 확인',g1f)
      ],
      specs:{'작업 메모리':'G1 표준 75~250 KB(현행 카탈로그 기준); G2 표준 프로그램 150~250 KB·데이터 500~750 KB','로드 메모리':'G1 모델별 1~4 MB, G2 8 MB(대표 기종)','통신':'G1 PROFINET, 모델별 포트; G2 PROFINET IRT 등 세대별 상세 사양 확인','OPC UA':'G1 서버 FW V4.4 이상·라이선스; G2는 TIA V20/FW V1에서 미지원, 후속 버전은 개별 확인','엔지니어링':'STEP 7 Basic/Professional, G2는 V20 이상 및 개별 FW 요구 버전 확인','안전':'FC 모델만 F-CPU; 안전 성능은 설계 전체의 인증·검증 필요'},
      migration:'G1 → G2는 단순 교체가 아닙니다. 원본 프로젝트를 보존하고 Siemens 마이그레이션 지침으로 모듈·입출력·통신·펌웨어·라이선스 차이와 테스트 계획을 확인하세요.',
      sources:[ref('S7-1200 G1 표준 CPU',g1),ref('G1 F-CPU 포함 카탈로그',g1f),ref('S7-1200 G2 CPU',g2),ref('G2 F-CPU',g2f),ref('G2 공식 마이그레이션',migration),ref('S7-1200/1500 통신 매뉴얼','https://support.industry.siemens.com/cs/attachments/59192925/s71500_communication_function_manual_en-US_en-US.pdf')]
    },
    's7-1500': {
      family:'S7-1500', series:'SIMATIC S7-1500', tagline:'확장성·진단·산업 네트워크 중심의 중대형 컨트롤러', color:'#3B82F6',
      overview:'분리형 I/O와 SIMATIC Memory Card를 사용하는 대표 표준/F-CPU 8종입니다. 작업 메모리 용량은 동일 모델명이라도 주문번호·펌웨어에 따라 다릅니다. 제시 값은 명시된 MLFB의 Siemens 카탈로그 기술 사양 기준입니다. 표준 CPU와 F-CPU의 프로그램 메모리가 다르며 과거 CPU의 사양과도 다를 수 있습니다.',
      pros:['프로그램·데이터 작업 메모리 분리, 모듈형 확장','PROFINET 및 통합 시스템 진단','표준·F·T/TF 등 목적별 CPU 선택 가능'],
      cons:['CPU 외에 메모리 카드·I/O·필요 라이선스 선정 필요','FW 및 TIA Portal 호환성에 따라 기능 범위 차이','대규모 프로젝트일수록 자원·통신 부하 검증 필요'],
      languages:['LAD','FBD','SCL','STL'],communication:['PROFINET','PROFIBUS(모델·모듈별)','Modbus TCP','S7 통신','OPC UA(라이선스·FW 확인)'],
      models:[
        m('CPU 1511-1 PN','프로그램 300 KB / 데이터 1.5 MB',noIO,pn1,'FW V4.1 기술 사양 기준','표준 소·중규모 제어','6ES7511-1AL03-0AB0','SIMATIC Memory Card',n1500),
        m('CPU 1513-1 PN','프로그램 600 KB / 데이터 2.5 MB',noIO,pn1,'FW V4.1 기술 사양 기준','중규모 자동화','6ES7513-1AM03-0AB0','SIMATIC Memory Card',n1500),
        m('CPU 1515-2 PN','프로그램 1 MB / 데이터 4.5 MB',noIO,pn2,'FW V4.1 기술 사양 기준','네트워크 구성이 필요한 중대형 설비','6ES7515-2AN03-0AB0','SIMATIC Memory Card',n1500),
        m('CPU 1516-3 PN/DP','프로그램 2 MB / 데이터 7.5 MB',noIO,pn3,'FW V4.1 기술 사양 기준','복합 네트워크·데이터 처리','6ES7516-3AP03-0AB0','SIMATIC Memory Card',n1500),
        m('CPU 1511F-1 PN','프로그램 450 KB / 데이터 1.5 MB',noIO,pn1,'F-CPU; 안전 설계·검증 별도','표준과 안전 프로그램의 분리 설계','6ES7511-1FL03-0AB0','SIMATIC Memory Card',f1500),
        m('CPU 1513F-1 PN','프로그램 900 KB / 데이터 2.5 MB',noIO,pn1,'F-CPU; 안전 설계·검증 별도','중규모 안전 관련 시스템','6ES7513-1FM03-0AB0','SIMATIC Memory Card',f1500),
        m('CPU 1515F-2 PN','프로그램 1.5 MB / 데이터 4.5 MB',noIO,pn2,'F-CPU; 안전 설계·검증 별도','중대형 안전 관련 시스템','6ES7515-2FN03-0AB0','SIMATIC Memory Card',f1500),
        m('CPU 1516F-3 PN/DP','프로그램 3 MB / 데이터 7.5 MB',noIO,pn3,'F-CPU; 안전 설계·검증 별도','대형 네트워크와 안전 관련 시스템','6ES7516-3FP03-0AB0','SIMATIC Memory Card',f1500)
      ],
      specs:{'작업 메모리':'표의 대표 8종 기준 프로그램 300 KB~3 MB, 데이터 1.5~7.5 MB(기술 표·FW 확인)','로드 메모리':'SIMATIC Memory Card 필요','통신':'PROFINET IRT/RT, 모델별 PROFIBUS, CMs/CPs','OPC UA':'서버 FW V2.0 이상 및 클라이언트 FW V2.6 이상 해당 기종·런타임 라이선스 확인','엔지니어링':'STEP 7 Professional; FW V4.1은 TIA V21 지원 여부 확인','모션':'기본 Motion Control 지원; T/TF는 확장 기능(모델별)','안전':'F-CPU와 F-I/O 및 적법한 안전 설계가 필요한 별도 영역'},
      sources:[ref('표준 CPU 공식 기술 사양',n1500),ref('F-CPU 공식 기술 사양',f1500),ref('통신 기능 매뉴얼','https://support.industry.siemens.com/cs/attachments/59192925/s71500_communication_function_manual_en-US_en-US.pdf'),ref('2023 카탈로그(초기 사양 비교)','https://cache.industry.siemens.com/dl/files/167/109744167/att_1145924/v1/simatic-st70-complete-english-2023.pdf')]
    },
    's7-300': {
      family:'S7-300',series:'SIMATIC S7-300',tagline:'기존 설비 유지보수와 시스템 이전을 위한 레거시 사전',color:'#8B5CF6',
      overview:'모듈형 PLC로 기존 설치 기반이 넓습니다. 대표 4개는 STEP 7 V5.5 지원 모듈 문서의 특정 주문번호 기준입니다. 생산·부품·소프트웨어 지원 단계는 제품별 Siemens 수명주기를 조회하세요.',
      pros:['기존 설치 기반 및 유지보수 경험','MPI·PROFIBUS 등 기존 필드버스 활용','기존 STEP 7 프로젝트 복구 자료 풍부'],
      cons:['구형 프로젝트·하드웨어의 호환성 확인 비용','교체 부품 및 라이프사이클 확인 필요','최신 보안·OPC UA는 후속 장비 또는 별도 게이트웨이 검토'],
      languages:['LAD','FBD','SCL','STL'],communication:['MPI','PROFIBUS DP(모델별)','PROFINET(모델별)','S7 통신'],
      models:[
        m('CPU 314','128 KB',noIO,'MPI','대표 MLFB 기준','기존 기본 모듈형 설비','6ES7314-1AG14-0AB0','Micro Memory Card(모델별 확인)',s300),
        m('CPU 315-2 DP','256 KB',noIO,'MPI + PROFIBUS DP','대표 MLFB 기준','기존 DP 네트워크','6ES7315-2AH14-0AB0','Micro Memory Card(모델별 확인)',s300),
        m('CPU 317-2 PN/DP','1,024 KB',noIO,'PROFINET + MPI/DP','대표 MLFB 기준','PN/DP 병행 현장','6ES7317-2EK14-0AB0','Micro Memory Card(모델별 확인)',s300),
        m('CPU 319-3 PN/DP','2,048 KB',noIO,'PROFINET + MPI/DP + DP','대표 MLFB 기준(319 모델의 품번은 318로 시작)','대규모 레거시 설비','6ES7318-3EL01-0AB0','Micro Memory Card(모델별 확인)',s300)
      ],
      specs:{'작업 메모리':'선정한 4종 기준 128 KB~2,048 KB','통신':'MPI/PROFIBUS, PN형은 PROFINET','엔지니어링':'STEP 7 V5.x 또는 TIA STEP 7 Professional의 해당 하드웨어·FW 지원 확인','OPC UA':'기본 CPU 통합 기능으로 일반화 금지; 별도 솔루션 검토','안전':'별도 F-CPU 모델의 지원 범위 확인'},
      migration:'S7-1500 이전 시 하드웨어 매핑, 블록·타입·통신 차이 및 주소 지정 방식 검토. 원본과 테스트 환경을 보존하고 실제 치환은 설비 안전 절차·승인 후 진행하세요.',
      sources:[ref('STEP 7 V5.5 모듈 지원 자료',s300),ref('S7-300/400 → S7-1500 이전 가이드',migration300)]
    },
    's7-400': {
      family:'S7-400',series:'SIMATIC S7-400',tagline:'대규모 공정·기존 플랜트 시스템용 랙 기반 컨트롤러',color:'#F59E0B',
      overview:'랙 구조의 대형 PLC 계열입니다. 아래는 표준 CPU 네 종류의 예이며 H/F/FH 등 별도 계열의 예비·고가용성·안전 기능과 혼동하지 마세요. 현장 유지보수 및 신규 선정은 해당 품번 라이프사이클을 확인합니다.',
      pros:['대형 기존 공정 제어의 확장 가능한 랙','기존 네트워크·대규모 I/O 구성','별도 H/F 계열을 통한 용도별 아키텍처 선택 가능'],
      cons:['교체·이전 시 기존 프로젝트·CPU·랙 및 모듈 대조 필요','전력·설치·라이프사이클 비용이 큼','표준 CPU 자체가 이중화·기능 안전을 보장하지 않음'],
      languages:['LAD','FBD','SCL','STL'],communication:['MPI','PROFIBUS','PROFINET(일부 모델/CP)','S7 통신'],
      models:[
        m('CPU 412-2 PN','1 MB (프로그램 0.5 MB / 데이터 0.5 MB)',noIO,'MPI/DP + PROFINET','표준 CPU','기존 랙 시스템','6ES7412-2EK06-0AB0','메모리 카드 구성 확인','https://sieportal.siemens.com/en-ww/products-services/5000069'),
        m('CPU 414-3 PN/DP','4 MB (프로그램 2 MB / 데이터 2 MB)',noIO,'MPI/DP + PROFINET + IF 모듈 슬롯','특정 06 버전 사양','복합 공정 네트워크','6ES7414-3EM06-0AB0','메모리 카드 구성 확인','https://cache.industry.siemens.com/dl/files/563/109973563/att_1294240/v1/S7pcshwb_en-US.pdf'),
        m('CPU 416-3 PN/DP','16 MB (프로그램 8 MB / 데이터 8 MB)',noIO,'MPI/DP + PROFINET + IF 모듈 슬롯','특정 06 버전 사양','대규모 기존 공정','6ES7416-3ES06-0AB0','메모리 카드 구성 확인','https://cache.industry.siemens.com/dl/files/563/109973563/att_1294240/v1/S7pcshwb_en-US.pdf'),
        m('CPU 417-4','32 MB (프로그램 16 MB / 데이터 16 MB)',noIO,'MPI + DP + IF 모듈 슬롯 2개','PROFINET은 이 표준형의 내장 인터페이스 아님','대형 레거시 시스템','','메모리 카드 구성 확인','https://sieportal.siemens.com/en-gb/products-services/5000585')
      ],
      specs:{'작업 메모리':'선정 표준 4종 1~32 MB, 프로그램·데이터 구분','통신':'MPI/PROFIBUS; 일부 PN형·CP 구성','고가용성':'H/F/FH와 표준 CPU 구분','엔지니어링':'STEP 7 V5.x 및 해당 TIA Portal 지원 확인','OPC UA':'기본 CPU 기능으로 단정하지 않음'},
      migration:'기존 플랜트 이전은 공정 요구·가용성·안전 인증·네트워크·운영 정지 계획을 포함한 설계 검토가 필요합니다.',
      sources:[ref('S7-400 표준 CPU',s400),ref('PCS 7 모듈 지원 문서 V10','https://cache.industry.siemens.com/dl/files/563/109973563/att_1294240/v1/S7pcshwb_en-US.pdf'),ref('S7-300/400 이전 가이드',migration300)]
    },
    comparisons:{title:'CPU 계열 비교 (선정 대표 모델·공식 기술 사양 참조)',columns:['항목','S7-1200','S7-1500','S7-300','S7-400'],rows:[
      ['분류','컴팩트 소형(G1/G2)','모듈형 중·대형','레거시 모듈형','대형 랙형'],
      ['작업 메모리','G1 표준 75~250 KB; G2 표준 프로그램 150~250 KB / 데이터 500~750 KB','표의 8종: 300 KB~3 MB 프로그램 / 1.5~7.5 MB 데이터','표의 4종: 128~2,048 KB','표의 4종: 1~32 MB'],
      ['통신 포트','G1 모델별 1~2 PN, G2 2 PN','PN IRT·RT/DP 모델별','MPI/DP, PN형','MPI/DP, 일부 PN형'],
      ['보안','FW·설정별 접근 보호','FW·설정별 접근 보호','구형 환경 별도 보완','구형 환경 별도 보완'],
      ['OPC UA','G1 서버 FW V4.4+, G2 FW/TIA별 확인','서버 FW V2.0+, 클라이언트 V2.6+; 라이선스','별도 게이트웨이 검토','별도 게이트웨이 검토'],
      ['Motion','기본 모션; G2 기능 차이','기본 모션, T/TF 확장','특수 기종·모듈별','프로젝트·별도 모듈별'],
      ['F-CPU','FC 별도 모델','F/TF 별도 모델','F 별도 모델','F/FH 별도 모델'],
      ['언어','LAD/FBD/SCL','LAD/FBD/SCL/STL','LAD/FBD/SCL/STL','LAD/FBD/SCL/STL'],
      ['가격','견적·확장·라이선스 종합','견적·확장·라이선스 종합','부품 공급·유지비 확인','부품 공급·유지비 확인'],
      ['용도','소형 독립 장치','중대형 자동화 설비','기존 모듈형 유지보수','기존 대형 공정'],
      ['기타','G1/G2 모듈 호환성 검토','SMC 필요(대표 비컴팩트형)','정확한 MLFB/FW 대조','H/F 계열 별도 검토']
    ]}
  };
})();
