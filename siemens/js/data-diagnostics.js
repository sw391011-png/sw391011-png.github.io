// Siemens primary manuals; safe read-only diagnostics and simulated educational examples.
window.PLC_DIAGNOSTICS = {
  "categories": [
    {
      "id": "led",
      "icon": "🚦",
      "name": "CPU LED 상태",
      "title": "CPU LED 상태"
    },
    {
      "id": "ob",
      "icon": "🛑",
      "name": "오류 OB",
      "title": "오류 OB"
    },
    {
      "id": "error",
      "icon": "⚠️",
      "name": "흔한 오류",
      "title": "흔한 오류"
    },
    {
      "id": "diag",
      "icon": "🔍",
      "name": "진단 방법",
      "title": "진단 방법"
    }
  ],
  "description": "LED·OB의 의미는 CPU 기종·펌웨어 및 프로그램 구성에 따라 달라집니다. 실제 PLC의 RUN은 설비 안전과 동의어가 아닙니다. 이 사전은 공식 매뉴얼을 참고한 학습/조회 자료이고 운전 변경·리셋·강제출력·안전 우회를 안내하지 않습니다.",
  "leds": {
    "RUN_STOP": {
      "name": "RUN/STOP",
      "korean": "운전 및 정지 상태",
      "description": "S7-1200 G1/G2의 상태 LED 기준. 실제 설비가 안전하다는 인증은 아니며 장비별 사용설명서를 확인해야 합니다.",
      "positions": [
        {
          "state": "녹색 점등",
          "color": "green",
          "meaning": "CPU RUN: 사용자 프로그램을 처리하는 모드",
          "isNormal": true,
          "action": "다른 LED와 공식 진단 기록도 확인하세요."
        },
        {
          "state": "황색 점등",
          "color": "yellow",
          "meaning": "CPU STOP: 사용자 프로그램 정상 순환 실행이 정지된 모드",
          "isNormal": false,
          "action": "진단 버퍼에서 모드 전환 원인과 시각을 먼저 확인하세요."
        },
        {
          "state": "녹색/황색 교대 점멸",
          "color": "yellow",
          "meaning": "STARTUP 또는 시작·자체 검사·갱신 관련 상태일 수 있음",
          "isNormal": false,
          "action": "전체 LED 조합·발생 시각·작업 이력과 대조하세요."
        },
        {
          "state": "꺼짐",
          "color": "gray",
          "meaning": "전원 OFF 등 가능성. 해당 상태만으로 전기적 안전 여부는 확정할 수 없음",
          "isNormal": false,
          "action": "설비의 전원 상태는 유자격자가 공식 안전 절차에 따라 확인하세요."
        }
      ],
      "sources": [
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_frfr_20/online-and-diagnostic-tools/status-leds?contentId=fxlKXNIOh6VhhghhxvU_9Q",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/online-and-diagnostic-tools/status-leds"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_frfr_20/online-and-diagnostic-tools/status-leds?contentId=fxlKXNIOh6VhhghhxvU_9Q"
    },
    "ERROR": {
      "name": "ERROR",
      "korean": "오류 표시",
      "description": "S7-1200 G1/G2: 적색으로 오류 상황을 알립니다.",
      "positions": [
        {
          "state": "꺼짐",
          "color": "gray",
          "meaning": "ERROR LED 미표시. 다른 진단과 함께 판단해야 함",
          "isNormal": true,
          "action": "다른 LED 및 진단 기록을 확인하세요."
        },
        {
          "state": "적색 점멸",
          "color": "red",
          "meaning": "CPU 내부·메모리카드·구성 오류 등 여러 원인 가능",
          "isNormal": false,
          "action": "진단 버퍼에서 사건의 세부 정보와 발생 시각 확인."
        },
        {
          "state": "적색 3초 점멸",
          "color": "red",
          "meaning": "현재 지속되지 않는 일시적인 오류 발생 가능",
          "isNormal": false,
          "action": "이전 기록 및 기기 세대별 진단 메뉴의 이벤트 확인."
        },
        {
          "state": "적색 점등",
          "color": "red",
          "meaning": "STOP 황색 점등과 동반할 때 하드웨어 결함을 나타내는 조합일 수 있음",
          "isNormal": false,
          "action": "전체 LED 조합 및 모델번호를 기록하고 유자격자/공식 서비스에 문의."
        }
      ],
      "sources": [
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_frfr_20/online-and-diagnostic-tools/status-leds?contentId=fxlKXNIOh6VhhghhxvU_9Q",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/online-and-diagnostic-tools/status-leds"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_frfr_20/online-and-diagnostic-tools/status-leds?contentId=fxlKXNIOh6VhhghhxvU_9Q"
    },
    "MAINT": {
      "name": "MAINT",
      "korean": "유지보수 요청",
      "description": "S7-1200 G1/G2의 MAINT는 강제 I/O 활성, 카드 또는 유지보수 상태를 포함하며 세대별 의미에 차이가 있습니다.",
      "positions": [
        {
          "state": "꺼짐",
          "color": "gray",
          "meaning": "MAINT LED 미표시",
          "isNormal": true,
          "action": "다른 LED 및 진단 기록을 확인하세요."
        },
        {
          "state": "황색 점등",
          "color": "yellow",
          "meaning": "유지보수/강제 I/O 표시 가능. G2는 활성화된 NFC 결함도 해당",
          "isNormal": false,
          "action": "유자격 담당자와 진단 버퍼·유지보수 이력을 확인. 강제 상태를 임의 변경하지 마세요."
        },
        {
          "state": "황색 점멸",
          "color": "yellow",
          "meaning": "G1 카드 관련 상태, G2 구성/메모리 관련 조합 등 기종 및 전체 LED 패턴에 따라 다름",
          "isNormal": false,
          "action": "CPU 형식·FW·전체 LED 조합과 공식표를 비교하세요."
        }
      ],
      "sources": [
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_frfr_20/online-and-diagnostic-tools/status-leds?contentId=fxlKXNIOh6VhhghhxvU_9Q",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/online-and-diagnostic-tools/status-leds"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_frfr_20/online-and-diagnostic-tools/status-leds?contentId=fxlKXNIOh6VhhghhxvU_9Q"
    },
    "SF (S7-300/400)": {
      "name": "SF / INTF·EXTF",
      "korean": "레거시 시스템 오류",
      "description": "S7-300 CPU는 SF(System Fault)가 대표적입니다. S7-400 CPU는 모델에 따라 SF 대신 INTF·EXTF 등이 있으므로 동일 명칭으로 단정하지 않습니다.",
      "positions": [
        {
          "state": "SF 적색 점등 (S7-300)",
          "color": "red",
          "meaning": "하드웨어·소프트웨어·I/O 오류 등 시스템 결함 표시",
          "isNormal": false,
          "action": "CPU 진단 버퍼 및 관련 모듈의 오류 이력을 확인하세요."
        },
        {
          "state": "INTF 적색 (S7-400)",
          "color": "red",
          "meaning": "내부 결함 표시(해당 LED 탑재 CPU)",
          "isNormal": false,
          "action": "정확한 CPU 사양과 진단 버퍼를 확인하세요."
        },
        {
          "state": "EXTF 적색 (S7-400)",
          "color": "red",
          "meaning": "외부 결함 표시(해당 LED 탑재 CPU)",
          "isNormal": false,
          "action": "관련 모듈/스테이션 진단 기록과 구성도 비교."
        },
        {
          "state": "꺼짐",
          "color": "gray",
          "meaning": "해당 LED 미표시",
          "isNormal": true,
          "action": "전체 램프 상태와 진단을 종합하세요."
        }
      ],
      "sources": [
        "https://cache.industry.siemens.com/dl/files/591/8860591/att_105766/v1/HB_CPU312IFM_bis_318-2DP_e.pdf",
        "https://cache.industry.siemens.com/dl/files/001/19538001/att_52037/v1/CPU-Daten_e.pdf"
      ],
      "sourceUrl": "https://cache.industry.siemens.com/dl/files/591/8860591/att_105766/v1/HB_CPU312IFM_bis_318-2DP_e.pdf"
    }
  },
  "obs": [
    {
      "id": "OB82",
      "name": "Diagnostic interrupt",
      "korean": "진단 인터럽트 OB",
      "icon": "🩺",
      "priority": "S7-1200 기본 5 / G2 기본 5 / S7-1500 기본 5(범위·조정 가능 여부는 기종별)",
      "trigger": "지원 모듈의 오류 발생/해소나 CPU 진단 이벤트에 의해 호출됩니다.",
      "behavior": [
        "S7-1200 G1/G2는 OB82를 통해 진단 이벤트를 처리합니다.",
        "표준 S7-1500은 OB82 미등록 시 기본적으로 진단 이벤트로 STOP 하지 않습니다. 레거시 CPU 반응은 CPU별 참조가 필요합니다.",
        "작업 중 상태가 정상 RUN이어도 관련 장치의 상태가 안전하다는 의미는 아닙니다."
      ],
      "useCase": [
        "진단 발생 시각 기록",
        "모듈·채널 식별",
        "진단 버퍼의 이벤트와 일치 여부 확인"
      ],
      "example": "// 교육용 SCL 예시 — 모의 BOOL 입력을 표시 태그로 복사합니다.\n// 로컬 모의 변수만 사용하며 실제 OB/현장 I/O 제어 코드가 아닙니다.\n#demoAlarmShown := #demoDiagnosticEvent;\n",
      "notes": [
        "OB82 시작 정보는 세대·CPU·프로젝트에 따라 확인해야 합니다.",
        "진단 인터럽트가 활성화된 지원 모듈에서 발생합니다.",
        "기존 오류를 숨기거나 보호·정지 동작을 대체하지 마세요."
      ],
      "supportedCPU": {
        "S7-1200": "G1 및 G2 지원",
        "S7-1500": "지원",
        "S7-300": "지원 CPU에서 확인",
        "S7-400": "지원 CPU에서 확인"
      },
      "sources": [
        "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1200-cpus-s7-1200/organization-blocks-s7-1200/organization-blocks-for-interrupt-driven-program-execution-s7-1200/diagnostic-interrupt-ob-s7-1200?contentId=~tJJJ22A3o1KPt~Vc7SOXw",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/plc-concepts-configuration-and-programming/program-structure/organization-blocks-obs/diagnostic-error-interrupt-ob",
        "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/organization-blocks-s7-1500/description-of-all-types-of-organization-blocks-s7-1500/diagnostic-interrupt-ob-s7-1500",
        "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/basics-of-program-execution-s7-1500/events-and-obs-s7-1500?contentId=nVxFpYOK7~rWgvXEUdU1VA",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_zhcn_20/plc-concepts-configuration-and-programming/program-structure/organization-blocks-obs/event-execution-priorities-and-queuing"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1200-cpus-s7-1200/organization-blocks-s7-1200/organization-blocks-for-interrupt-driven-program-execution-s7-1200/diagnostic-interrupt-ob-s7-1200?contentId=~tJJJ22A3o1KPt~Vc7SOXw"
    },
    {
      "id": "OB121",
      "name": "Programming error",
      "korean": "프로그래밍 오류 OB",
      "icon": "🧩",
      "priority": "S7-1500 기본 7(2~26); G2 기본 7; S7-300/400 CPU별",
      "trigger": "사용자 명령 실행 중 배열 범위·잘못된 파라미터/접근 등 프로그래밍 오류가 발생했을 때 전역 오류 처리의 일환으로 호출됩니다.",
      "behavior": [
        "S7-300/400 및 S7-1500는 전역 처리에서 OB121 미사용 시 기본 STOP 반응과 진단 버퍼 기록이 발생할 수 있습니다.",
        "S7-1200 G1은 OB121 미지원이며 CPU 자체 오류 처리 및 로컬 오류 처리 사용 여부에 따라 반응합니다.",
        "S7-1200 G2는 OB121을 지원합니다. 로컬 GET_ERROR/GET_ERR_ID를 쓰는 블록에서는 전역 처리와 차이가 있습니다."
      ],
      "useCase": [
        "오류가 발생한 블록·오류 ID 기록",
        "오프라인 코드에서 원인 검토",
        "안전한 모의 환경에서 재현 자료 작성"
      ],
      "example": "// 교육용 SCL — 정상/범위 밖 값 판정만 수행합니다.\n// demoIndex: INT, demoOutOfRange: BOOL, 모의 값입니다.\n#demoOutOfRange := (#demoIndex < 0) OR (#demoIndex > 9);\n",
      "notes": [
        "빈 OB를 추가해 STOP 원인을 숨기는 방식은 금지합니다.",
        "로컬·전역 처리 및 기본 CPU 반응을 모델·FW별 공식 매뉴얼에서 확인하세요.",
        "설비 재기동이나 안전 동작 변경 대신 원인 기록이 우선입니다."
      ],
      "supportedCPU": {
        "S7-1200": "G1 미지원 / G2 지원",
        "S7-1500": "지원",
        "S7-300": "지원 CPU에서 확인",
        "S7-400": "지원 CPU에서 확인"
      },
      "sources": [
        "https://docs.tia.siemens.cloud/r/en-us/v21/programming-basics/handling-program-execution-errors/overview-of-mechanisms-for-error-handling?contentId=xD546HyUpnsN9RwMXe2wSQ",
        "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/organization-blocks-s7-1500/description-of-all-types-of-organization-blocks-s7-1500/programming-error-ob-s7-1500",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/plc-concepts-configuration-and-programming/program-structure/organization-blocks-obs/programming-error-ob?section=Xc27e13c27104a23b315123c3ba22c9f2",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/comparison-to-s7-1200/comparison-to-s7-1200",
        "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/basics-of-program-execution-s7-1500/events-and-obs-s7-1500?contentId=nVxFpYOK7~rWgvXEUdU1VA",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_zhcn_20/plc-concepts-configuration-and-programming/program-structure/organization-blocks-obs/event-execution-priorities-and-queuing"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v21/programming-basics/handling-program-execution-errors/overview-of-mechanisms-for-error-handling?contentId=xD546HyUpnsN9RwMXe2wSQ"
    },
    {
      "id": "OB122",
      "name": "I/O access error",
      "korean": "I/O 접근 오류 OB",
      "icon": "⚠️",
      "priority": "S7-1500 기본 7(2~26); G2 기본 7; 레거시 CPU별",
      "trigger": "설정되지 않은 I/O 주소나 이용 불가능한 직접 I/O에 접근할 때 전역 오류 처리 조건에 따라 호출됩니다.",
      "behavior": [
        "S7-300/400은 OB122 미사용 시 해당 접근 오류로 STOP 할 수 있습니다.",
        "S7-1500 및 S7-1200 G2는 진단 버퍼 기록/기본 RUN 유지 동작을 가질 수 있습니다. 이는 공정 안전을 보장하지 않습니다.",
        "S7-1200 G1은 OB122 미지원이며 로컬 오류 처리 또는 CPU 자체 반응을 확인합니다."
      ],
      "useCase": [
        "오류 주소·블록·Fault_ID 기록",
        "모듈의 상태와 I/O 주소 계획 비교",
        "네트워크 진단 기록 검토"
      ],
      "example": "// 교육용 SCL — 실제 I/O 접근 없이 모의 상태값만 확인합니다.\n// demoAvailable: BOOL, demoAccessWarning: BOOL, 외부 출력 없음.\n#demoAccessWarning := NOT #demoAvailable;\n",
      "notes": [
        "전기적·기계적 안전 확보 및 유자격자 승인 없이 배선/모듈/CPU 상태를 변경하지 마세요.",
        "실제 I/O 읽기·쓰기 오류 및 대체 값의 의미는 모델별 매뉴얼에서 확인해야 합니다.",
        "OB가 없다고 무조건 STOP 또는 RUN이라고 일반화하지 마세요."
      ],
      "supportedCPU": {
        "S7-1200": "G1 미지원 / G2 지원",
        "S7-1500": "지원",
        "S7-300": "지원 CPU에서 확인",
        "S7-400": "지원 CPU에서 확인"
      },
      "sources": [
        "https://docs.tia.siemens.cloud/r/en-us/v21/programming-basics/handling-program-execution-errors/overview-of-mechanisms-for-error-handling?contentId=xD546HyUpnsN9RwMXe2wSQ",
        "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/organization-blocks-s7-1500/description-of-all-types-of-organization-blocks-s7-1500/i/o-access-error-ob-s7-1500",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_eses_20/plc-concepts-configuration-and-programming/program-structure/organization-blocks-obs/i/o-access-error-ob?contentId=PhKBfklDfuH5NpKIz8XcXg",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/comparison-to-s7-1200/comparison-to-s7-1200",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_zhcn_20/plc-concepts-configuration-and-programming/program-structure/organization-blocks-obs/event-execution-priorities-and-queuing",
        "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/basics-of-program-execution-s7-1500/events-and-obs-s7-1500?contentId=nVxFpYOK7~rWgvXEUdU1VA"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v21/programming-basics/handling-program-execution-errors/overview-of-mechanisms-for-error-handling?contentId=xD546HyUpnsN9RwMXe2wSQ"
    }
  ],
  "commonErrors": [
    {
      "id": "io-access",
      "icon": "⚡",
      "title": "I/O 접근 오류",
      "symptom": "CPU 진단에 I/O 읽기/쓰기 오류가 기록되거나 예상 데이터가 유효하지 않음.",
      "causes": [
        "실제 모듈/주소가 프로젝트와 다름",
        "직접 접근 대상이 일시적으로 이용 불가",
        "구성되지 않은 I/O 주소"
      ],
      "solutions": [
        "오류 발생 블록·주소·Fault_ID를 기록",
        "오프라인 I/O 주소표와 실제 설치 기기 식별 정보 비교",
        "현장 전기적 검사는 유자격자에게 맡기기"
      ],
      "relatedOB": "OB122 (G1 미지원/G2 지원) · OB82 등 이벤트별",
      "sources": [
        "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/organization-blocks-s7-1500/description-of-all-types-of-organization-blocks-s7-1500/i/o-access-error-ob-s7-1500",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_eses_20/plc-concepts-configuration-and-programming/program-structure/organization-blocks-obs/i/o-access-error-ob?contentId=PhKBfklDfuH5NpKIz8XcXg",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/comparison-to-s7-1200/comparison-to-s7-1200"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/organization-blocks-s7-1500/description-of-all-types-of-organization-blocks-s7-1500/i/o-access-error-ob-s7-1500"
    },
    {
      "id": "area-length",
      "icon": "📏",
      "title": "영역 길이 오류",
      "symptom": "사용자 프로그램의 주소/길이/배열 범위 관련 오류.",
      "causes": [
        "배열 인덱스 범위 초과",
        "DB 영역 정의와 접근 크기 불일치",
        "포인터·자료형 오류"
      ],
      "solutions": [
        "진단 버퍼에서 오류 위치 및 코드 확인",
        "오프라인 소스와 변수 선언 비교",
        "모의 데이터로 범위 검사를 검토"
      ],
      "relatedOB": "OB121 (G1 미지원/G2 지원)",
      "sources": [
        "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/organization-blocks-s7-1500/description-of-all-types-of-organization-blocks-s7-1500/programming-error-ob-s7-1500",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/plc-concepts-configuration-and-programming/program-structure/organization-blocks-obs/programming-error-ob?section=Xc27e13c27104a23b315123c3ba22c9f2",
        "https://docs.tia.siemens.cloud/r/en-us/v21/programming-basics/handling-program-execution-errors/overview-of-mechanisms-for-error-handling?contentId=xD546HyUpnsN9RwMXe2wSQ"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/organization-blocks-s7-1500/description-of-all-types-of-organization-blocks-s7-1500/programming-error-ob-s7-1500"
    },
    {
      "id": "hw-mismatch",
      "icon": "🧱",
      "title": "하드웨어 구성 불일치",
      "symptom": "ERROR/SF 또는 모듈 진단에서 구성과 실제 기기 차이가 나타남.",
      "causes": [
        "CPU/모듈 MLFB나 버전 불일치",
        "프로젝트 장치 구성과 실제 장치 차이",
        "연결 장치의 구성 변경 또는 결함"
      ],
      "solutions": [
        "진단 버퍼와 모듈/슬롯 식별 정보 확인",
        "승인된 프로젝트의 MLFB·FW와 장비 기록 비교",
        "변경은 정지·검증 계획에 따라 담당자가 수행"
      ],
      "relatedOB": "OB82, OB83, OB86 (모델·이벤트별)",
      "sources": [
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_frfr_20/online-and-diagnostic-tools/status-leds?contentId=fxlKXNIOh6VhhghhxvU_9Q",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/online-and-diagnostic-tools/status-leds",
        "https://docs.tia.siemens.cloud/r/en-us/v21/extended-instructions-s7-1200-s7-1500-s7-1200-g2/diagnostics-s7-1200-s7-1500-s7-1200-g2/modulestates-read-module-status-information-of-a-module-s7-1200-s7-1500-s7-1200-g2?contentId=DygyngEexXcQzypVmzkl7w",
        "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/organization-blocks-s7-1500/description-of-all-types-of-organization-blocks-s7-1500/diagnostic-interrupt-ob-s7-1500"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_frfr_20/online-and-diagnostic-tools/status-leds?contentId=fxlKXNIOh6VhhghhxvU_9Q"
    },
    {
      "id": "parameter",
      "icon": "🔧",
      "title": "파라미터 오류",
      "symptom": "명령 실행 시 ERROR/STATUS/RET_VAL 또는 ENO 오류로 나타남.",
      "causes": [
        "허용되지 않은 입력값",
        "호출 형식/데이터 타입 불일치",
        "블록 버전별 파라미터 제한 차이"
      ],
      "solutions": [
        "블록명·버전·출력 상태를 함께 기록",
        "정확한 블록 도움말과 오프라인 파라미터 값 비교",
        "공식 입력 조건 및 자료형 검토"
      ],
      "relatedOB": "조건에 따라 로컬 오류 처리 / OB121",
      "sources": [
        "https://docs.tia.siemens.cloud/r/en-us/v21/programming-basics/handling-program-execution-errors/overview-of-mechanisms-for-error-handling?contentId=xD546HyUpnsN9RwMXe2wSQ",
        "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/organization-blocks-s7-1500/description-of-all-types-of-organization-blocks-s7-1500/programming-error-ob-s7-1500"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v21/programming-basics/handling-program-execution-errors/overview-of-mechanisms-for-error-handling?contentId=xD546HyUpnsN9RwMXe2wSQ"
    },
    {
      "id": "comm-timeout",
      "icon": "📡",
      "title": "통신 응답 지연/시간 초과",
      "symptom": "응답이 예정 시간 안에 오지 않거나 작업 실패 기록이 남음.",
      "causes": [
        "상대 장치 상태 또는 연결 자원 문제",
        "네트워크 장애 또는 지연",
        "통신 조건/파라미터 불일치"
      ],
      "solutions": [
        "ERROR·STATUS·블록명·발생 시각 기록",
        "승인된 진단 화면에서 파트너 연결 상태 확인",
        "네트워크 도면 및 통신 구성 비교; 임의 포트 개방 금지"
      ],
      "relatedOB": "통신 블록별 STATUS / 네트워크 이벤트별 OB",
      "sources": [
        "https://docs.tia.siemens.cloud/r/en-us/v21/open-user-communication-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2",
        "https://docs.tia.siemens.cloud/r/en-us/v21/programming-basics/handling-program-execution-errors/overview-of-mechanisms-for-error-handling?contentId=xD546HyUpnsN9RwMXe2wSQ"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v21/open-user-communication-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2"
    },
    {
      "id": "memory",
      "icon": "💾",
      "title": "메모리 부족",
      "symptom": "컴파일/다운로드 준비 중 용량 부족 안내, 메모리 리소스 경고.",
      "causes": [
        "프로그램·DB 데이터가 모델 용량을 초과",
        "로드/작업 메모리를 혼동",
        "데이터 로그 등 저장 공간 사용"
      ],
      "solutions": [
        "오프라인 컴파일 결과와 Online & Diagnostics 메모리 사용 기록 확인",
        "CPU 모델별 로드/작업 메모리 용량 확인",
        "자료 삭제나 메모리 초기화 없이 설계 검토 우선"
      ],
      "relatedOB": "메모리 오류는 사건에 따라 달라짐",
      "sources": [
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/plc-concepts/execution-of-the-user-program/cpu-memory/memory-management",
        "https://docs.tia.siemens.cloud/r/en-us/v20/device-and-network-diagnostics/hardware-diagnostics/checking-a-module-for-defects/reading-out-the-diagnostics-buffer-of-a-cpu"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/plc-concepts/execution-of-the-user-program/cpu-memory/memory-management"
    },
    {
      "id": "user-stop",
      "icon": "🛑",
      "title": "사용자/시스템 정지",
      "symptom": "RUN/STOP 황색 점등 또는 진단 버퍼의 STOP 전환 기록.",
      "causes": [
        "승인된 모드 전환·유지보수",
        "프로그램/시스템 오류에 따른 STOP",
        "전환 원인이 복수일 수 있음"
      ],
      "solutions": [
        "작업 이력 및 진단 버퍼의 최초 정상→STOP 이벤트 확인",
        "정지 원인을 담당자와 검토",
        "임의 RUN 전환·리셋·강제 출력 금지"
      ],
      "relatedOB": "OB121/기타 시스템 이벤트 등 원인에 따라 다름",
      "sources": [
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_frfr_20/online-and-diagnostic-tools/status-leds?contentId=fxlKXNIOh6VhhghhxvU_9Q",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/online-and-diagnostic-tools/status-leds",
        "https://docs.tia.siemens.cloud/r/en-us/v21/programming-basics/handling-program-execution-errors/overview-of-mechanisms-for-error-handling?contentId=xD546HyUpnsN9RwMXe2wSQ",
        "https://docs.tia.siemens.cloud/r/en-us/v20/device-and-network-diagnostics/hardware-diagnostics/checking-a-module-for-defects/reading-out-the-diagnostics-buffer-of-a-cpu"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_frfr_20/online-and-diagnostic-tools/status-leds?contentId=fxlKXNIOh6VhhghhxvU_9Q"
    }
  ],
  "diagnosticMethods": [
    {
      "icon": "🖥️",
      "title": "TIA Portal 온라인 진단",
      "steps": [
        "승인된 담당자가 대상 CPU의 정확한 장치 식별 정보 확인",
        "Online & Diagnostics에서 현재 표시 및 모듈 상태 확인",
        "기록을 내보내거나 시각·오류 문구를 저장"
      ],
      "bestFor": "CPU/모듈의 종합 진단",
      "sources": [
        "https://docs.tia.siemens.cloud/r/en-us/v20/device-and-network-diagnostics/hardware-diagnostics/checking-a-module-for-defects/reading-out-the-diagnostics-buffer-of-a-cpu",
        "https://docs.tia.siemens.cloud/r/en-us/v21/extended-instructions-s7-1200-s7-1500-s7-1200-g2/diagnostics-s7-1200-s7-1500-s7-1200-g2/modulestates-read-module-status-information-of-a-module-s7-1200-s7-1500-s7-1200-g2?contentId=DygyngEexXcQzypVmzkl7w"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v20/device-and-network-diagnostics/hardware-diagnostics/checking-a-module-for-defects/reading-out-the-diagnostics-buffer-of-a-cpu"
    },
    {
      "icon": "🗒️",
      "title": "진단 버퍼",
      "steps": [
        "읽기 전용 권한으로 진단 이벤트 목록 확인",
        "시간 순서대로 최초 오류·후속 오류·운전모드 전환 구분",
        "오류 위치 및 명령어를 공식 문서와 비교"
      ],
      "bestFor": "STOP 전환 및 일시 오류 원인 추적",
      "sources": [
        "https://docs.tia.siemens.cloud/r/en-us/v20/device-and-network-diagnostics/hardware-diagnostics/checking-a-module-for-defects/reading-out-the-diagnostics-buffer-of-a-cpu"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v20/device-and-network-diagnostics/hardware-diagnostics/checking-a-module-for-defects/reading-out-the-diagnostics-buffer-of-a-cpu"
    },
    {
      "icon": "🧱",
      "title": "모듈 진단",
      "steps": [
        "CPU 및 모듈의 MLFB·슬롯·채널 정보 확인",
        "LED와 지원 기기 진단 정보 대조",
        "프로젝트 구성도와 실제 기기를 비교하되 실제 배선 검사는 유자격자에게 맡기기"
      ],
      "bestFor": "Remote I/O 및 구성 오류",
      "sources": [
        "https://docs.tia.siemens.cloud/r/en-us/v21/extended-instructions-s7-1200-s7-1500-s7-1200-g2/diagnostics-s7-1200-s7-1500-s7-1200-g2/modulestates-read-module-status-information-of-a-module-s7-1200-s7-1500-s7-1200-g2?contentId=DygyngEexXcQzypVmzkl7w",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_frfr_20/online-and-diagnostic-tools/status-leds?contentId=fxlKXNIOh6VhhghhxvU_9Q",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/online-and-diagnostic-tools/status-leds"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v21/extended-instructions-s7-1200-s7-1500-s7-1200-g2/diagnostics-s7-1200-s7-1500-s7-1200-g2/modulestates-read-module-status-information-of-a-module-s7-1200-s7-1500-s7-1200-g2?contentId=DygyngEexXcQzypVmzkl7w"
    },
    {
      "icon": "📱",
      "title": "HMI·웹 서버 진단",
      "steps": [
        "이미 승인·구성된 진단 화면을 읽기 전용으로 조회",
        "시간과 모듈 상태를 수집해 진단 기록과 비교",
        "권한 없는 접속·외부 공개·보호 설정 변경은 하지 않기"
      ],
      "bestFor": "지원 기기의 현장 상태 기록",
      "sources": [
        "https://docs.tia.siemens.cloud/r/simatic_s7_1500_et_200mp_manual_collection_enus_21/comprehensive-information/cpu-function-manuals/web-server/system-web-pages/diagnostics/diagnostics-buffer",
        "https://docs.tia.siemens.cloud/r/en-us/v20/device-and-network-diagnostics/hardware-diagnostics/checking-a-module-for-defects/reading-out-the-diagnostics-buffer-of-a-cpu"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1500_et_200mp_manual_collection_enus_21/comprehensive-information/cpu-function-manuals/web-server/system-web-pages/diagnostics/diagnostics-buffer"
    }
  ],
  "ledCombinations": [
    {
      "state": "RUN 표시",
      "runStop": "녹색 점등",
      "error": "꺼짐",
      "maint": "꺼짐",
      "tone": "success",
      "meaning": "기본 RUN 표시의 예; 실제 기계 안전 확인은 별도",
      "action": "공정 상태·진단 기록 함께 확인",
      "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_frfr_20/online-and-diagnostic-tools/status-leds?contentId=fxlKXNIOh6VhhghhxvU_9Q"
    },
    {
      "state": "STOP 표시",
      "runStop": "황색 점등",
      "error": "꺼짐",
      "maint": "꺼짐",
      "tone": "warning",
      "meaning": "CPU STOP 모드의 예",
      "action": "정지 원인 및 시각 기록",
      "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_frfr_20/online-and-diagnostic-tools/status-leds?contentId=fxlKXNIOh6VhhghhxvU_9Q"
    },
    {
      "state": "오류 표시",
      "runStop": "녹색 또는 황색 점등",
      "error": "적색 점멸",
      "maint": "기타 상태 확인",
      "tone": "error",
      "meaning": "오류 이벤트 표시 가능",
      "action": "진단 버퍼의 세부 이벤트를 확인",
      "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/online-and-diagnostic-tools/status-leds"
    },
    {
      "state": "유지보수 요청",
      "runStop": "녹색 또는 황색 점등",
      "error": "별도 오류 없으면 꺼짐",
      "maint": "황색 점등",
      "tone": "warning",
      "meaning": "강제 I/O/유지보수 요구 등 모델별 사유 존재",
      "action": "담당자의 승인된 유지보수 이력 확인",
      "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/online-and-diagnostic-tools/status-leds"
    },
    {
      "state": "하드웨어 결함 가능",
      "runStop": "황색 점등",
      "error": "적색 점등",
      "maint": "꺼짐",
      "tone": "error",
      "meaning": "S7-1200 문서상 하드웨어 결함 조합",
      "action": "상태·MLFB·FW 기록 후 공식 서비스/유자격자 검토",
      "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/online-and-diagnostic-tools/status-leds"
    }
  ],
  "sources": [
    "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_frfr_20/online-and-diagnostic-tools/status-leds?contentId=fxlKXNIOh6VhhghhxvU_9Q",
    "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/online-and-diagnostic-tools/status-leds",
    "https://cache.industry.siemens.com/dl/files/591/8860591/att_105766/v1/HB_CPU312IFM_bis_318-2DP_e.pdf",
    "https://cache.industry.siemens.com/dl/files/001/19538001/att_52037/v1/CPU-Daten_e.pdf",
    "https://docs.tia.siemens.cloud/r/en-us/v21/programming-basics/handling-program-execution-errors/overview-of-mechanisms-for-error-handling?contentId=xD546HyUpnsN9RwMXe2wSQ",
    "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1200-cpus-s7-1200/organization-blocks-s7-1200/organization-blocks-for-interrupt-driven-program-execution-s7-1200/diagnostic-interrupt-ob-s7-1200?contentId=~tJJJ22A3o1KPt~Vc7SOXw",
    "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/plc-concepts-configuration-and-programming/program-structure/organization-blocks-obs/diagnostic-error-interrupt-ob",
    "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/organization-blocks-s7-1500/description-of-all-types-of-organization-blocks-s7-1500/diagnostic-interrupt-ob-s7-1500",
    "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/organization-blocks-s7-1500/description-of-all-types-of-organization-blocks-s7-1500/programming-error-ob-s7-1500",
    "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/organization-blocks-s7-1500/description-of-all-types-of-organization-blocks-s7-1500/i/o-access-error-ob-s7-1500",
    "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/plc-concepts-configuration-and-programming/program-structure/organization-blocks-obs/programming-error-ob?section=Xc27e13c27104a23b315123c3ba22c9f2",
    "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_eses_20/plc-concepts-configuration-and-programming/program-structure/organization-blocks-obs/i/o-access-error-ob?contentId=PhKBfklDfuH5NpKIz8XcXg",
    "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/comparison-to-s7-1200/comparison-to-s7-1200",
    "https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_zhcn_20/plc-concepts-configuration-and-programming/program-structure/organization-blocks-obs/event-execution-priorities-and-queuing",
    "https://docs.tia.siemens.cloud/r/en-us/v20/functional-description-of-s7-1500-cpus-s7-1500/basics-of-program-execution-s7-1500/events-and-obs-s7-1500?contentId=nVxFpYOK7~rWgvXEUdU1VA",
    "https://docs.tia.siemens.cloud/r/en-us/v21/functional-description-of-s7-1200-cpus-s7-1200/basics-of-program-execution-s7-1200/events-and-obs-s7-1200",
    "https://docs.tia.siemens.cloud/r/en-us/v20/device-and-network-diagnostics/hardware-diagnostics/checking-a-module-for-defects/reading-out-the-diagnostics-buffer-of-a-cpu",
    "https://docs.tia.siemens.cloud/r/en-us/v21/extended-instructions-s7-1200-s7-1500-s7-1200-g2/diagnostics-s7-1200-s7-1500-s7-1200-g2/modulestates-read-module-status-information-of-a-module-s7-1200-s7-1500-s7-1200-g2?contentId=DygyngEexXcQzypVmzkl7w",
    "https://docs.tia.siemens.cloud/r/simatic_s7_1500_et_200mp_manual_collection_enus_21/comprehensive-information/cpu-function-manuals/web-server/system-web-pages/diagnostics/diagnostics-buffer",
    "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/plc-concepts/execution-of-the-user-program/cpu-memory/memory-management",
    "https://docs.tia.siemens.cloud/r/en-us/v21/open-user-communication-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2"
  ]
};
