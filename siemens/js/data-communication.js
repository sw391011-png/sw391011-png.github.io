// Siemens primary manuals; contextual status values, not a universal alarm table.
window.PLC_COMMUNICATION = {
  "protocols": {
    "PROFINET": {
      "id": "PROFINET",
      "name": "PROFINET",
      "fullName": "Process Field Network",
      "icon": "🌐",
      "color": "#06B6D4",
      "tagline": "이더넷 기반 분산 I/O",
      "category": "산업용 이더넷",
      "description": "산업용 이더넷을 기반으로 IO Controller와 IO Device 사이에서 주기 데이터 및 진단 데이터를 교환합니다. RT·IRT·MRP 사용 가능 여부는 CPU와 인터페이스, 기기 구성에 따라 다릅니다.",
      "speed": "일반 100 Mbit/s 전이중(100BASE-TX 예)",
      "distance": "동선 100m/기기간 세그먼트; 광은 매체별 상이",
      "topology": [
        "라인",
        "스타",
        "링(지원 기기의 MRP)"
      ],
      "cable": "차폐된 산업용 Ethernet CAT5 이상, RJ45/광 커넥터",
      "pros": [
        "분산 I/O와 진단의 통합",
        "IP 기반 상위 통신과 병행 가능",
        "IRT 지원 구성에서 동기 기능"
      ],
      "cons": [
        "실시간 성능은 토폴로지·부하·기기 기능에 의존",
        "장치명/IP 중복과 케이블 문제 확인 필요"
      ],
      "supportedCPU": {
        "S7-1200": "내장 PN; G1/G2·CPU별 지원 확인",
        "S7-1500": "내장 PN; RT/IRT 지원은 인터페이스별",
        "S7-300": "PN CPU 또는 지원 CP",
        "S7-400": "PN CPU 또는 지원 CP"
      },
      "useCases": [
        "ET 200 계열 분산 I/O",
        "지원 드라이브와 주기 데이터",
        "장치 진단"
      ],
      "configuration": [
        "설계 프로젝트에서 CPU 및 IO Device 지원 기능·GSDML 확인",
        "네트워크 도면과 장치명/IP 할당 계획 검토",
        "공통 네트워크의 RT/IRT 및 토폴로지 요구 검토",
        "격리된 시험 환경에서 오프라인 컴파일과 승인된 통합 검수"
      ],
      "sources": [
        "https://docs.tia.siemens.cloud/r/simatic_et_200clean_manual_collection_enus_21/function-manuals/communication-function-manuals/profinet-with-step-7/description/setting-up-profinet/cabling-technology",
        "https://docs.tia.siemens.cloud/r/simatic_et_200al_manual_collection_enus_20/function-manuals/communication/profinet-with-step-7/functions/real-time-communication/setup-recommendations-for-optimizing-profinet",
        "https://cache.industry.siemens.com/dl/files/302/109977302/att_1307432/v1/s71200_system_manual_en-US.pdf"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_et_200clean_manual_collection_enus_21/function-manuals/communication-function-manuals/profinet-with-step-7/description/setting-up-profinet/cabling-technology"
    },
    "PROFIBUS": {
      "id": "PROFIBUS",
      "name": "PROFIBUS DP",
      "fullName": "Process Field Bus – Decentralized Peripherals",
      "icon": "🔌",
      "color": "#8B5CF6",
      "tagline": "레거시 RS-485 분산 I/O",
      "category": "필드버스 (RS-485)",
      "description": "지원 DP Master와 Slave 간의 필드버스 통신입니다. 기존 설비에서 널리 쓰이며, 장치 주소와 전송속도·종단 설계의 일관성이 중요합니다.",
      "speed": "9.6 kbit/s~12 Mbit/s (DP RS-485)",
      "distance": "9.6–187.5 kbit/s: 1,000m; 500 kbit/s: 400m; 1.5 Mbit/s: 200m; 3–12 Mbit/s: 100m/세그먼트",
      "topology": [
        "버스",
        "리피터를 사용한 확장",
        "매체별 광 연결"
      ],
      "cable": "PROFIBUS RS-485 전용 차폐 케이블 및 정격 커넥터",
      "pros": [
        "레거시 설비와 호환",
        "속도에 따른 거리 설계",
        "DP 진단 지원"
      ],
      "cons": [
        "속도와 동선 길이 관계 고려 필요",
        "종단·주소·구성 문제 및 노이즈 영향"
      ],
      "supportedCPU": {
        "S7-1200": "지원 CM과 해당 CPU/세대 조합 확인",
        "S7-1500": "지원 DP 인터페이스 또는 CM",
        "S7-300": "DP CPU/지원 CP",
        "S7-400": "DP CPU/지원 CP"
      },
      "useCases": [
        "기존 DP 드라이브 및 Remote I/O",
        "이더넷 전환 전 레거시 설비 유지"
      ],
      "configuration": [
        "정확한 DP Master/Slave 지원 및 GSD 확인",
        "설계 도면상 주소·속도·거리·종단 검토",
        "실제 배선과 상태는 안전 확보된 정지 환경에서 유자격자가 확인",
        "프로젝트 구성과 진단 기록 비교"
      ],
      "sources": [
        "https://docs.tia.siemens.cloud/r/simatic_et_200sp_manual_collection_enus_20/general-information/communication-function-manuals/profibus-with-step-7-v13/description/structure-of-profibus-networks/passive-network-components-for-rs-485-networks/rs-485-cables",
        "https://cache.industry.siemens.com/dl/files/302/109977302/att_1307432/v1/s71200_system_manual_en-US.pdf"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_et_200sp_manual_collection_enus_20/general-information/communication-function-manuals/profibus-with-step-7-v13/description/structure-of-profibus-networks/passive-network-components-for-rs-485-networks/rs-485-cables"
    },
    "MODBUS_TCP": {
      "id": "MODBUS_TCP",
      "name": "Modbus TCP",
      "fullName": "Modbus over TCP/IP",
      "icon": "🔄",
      "color": "#F59E0B",
      "tagline": "이기종 기기의 레지스터 통신",
      "category": "응용 계층 프로토콜",
      "description": "TCP/IP 위의 클라이언트·서버 요청/응답 방식입니다. Siemens의 MB_CLIENT/MB_SERVER는 지원 CPU 및 라이브러리 버전에서 사용할 수 있으며, 기기마다 레지스터 주소와 값의 해석이 다릅니다.",
      "speed": "하부 Ethernet 링크에 의존; 처리시간·응답시간은 별도",
      "distance": "하부 네트워크·매체 기준",
      "topology": [
        "스타",
        "스위치 기반 Ethernet 망"
      ],
      "cable": "Ethernet 매체 규격에 따름",
      "pros": [
        "다양한 제조사 기기와 연동",
        "비트·16비트 레지스터 구조",
        "일반적인 레지스터 맵 문서화"
      ],
      "cons": [
        "Modbus TCP 자체는 보안·실시간성을 보장하지 않음",
        "주소 오프셋 및 바이트/워드 순서 불일치 가능"
      ],
      "supportedCPU": {
        "S7-1200": "MB_CLIENT/MB_SERVER, FW·라이브러리 확인",
        "S7-1500": "지원 라이브러리 버전 확인",
        "S7-300": "지원 CP/라이브러리·필요 라이선스 확인",
        "S7-400": "지원 CP/라이브러리·필요 라이선스 확인"
      },
      "useCases": [
        "에너지 미터 데이터 수집",
        "타사 계측기 읽기",
        "상태 감시"
      ],
      "configuration": [
        "상대 기기 공식 레지스터 맵과 단위 확인",
        "설계 프로젝트의 라이브러리 버전 및 데이터 형식 확인",
        "읽기 전용으로 승인된 시험 환경에서 알려진 값과 비교",
        "운영망 보안·접근권한 검토"
      ],
      "sources": [
        "https://docs.tia.siemens.cloud/r/en-us/v21/modbus-tcp-s7-1200-s7-1500-s7-1200-g2/modbus-tcp-for-the-library-versions-v4.0-and-later-of-the-s7-1200-cpus-and-as-of-v3.x-of-the-s7-1500-cpus-s7-1200-s7-1500-s7-1200-g2/mb_client-communicating-via-profinet-as-a-modbus-tcp-client-s7-1200-s7-1500-s7-1200-g2/mb_mode-mb_data_addr-and-mb_data_len-parameters-s7-1200-s7-1500-s7-1200-g2?contentId=v8H9nFbgCa3~O4d5LlzO4Q",
        "https://docs.tia.siemens.cloud/r/en-us/v21/modbus-tcp-s7-1200-s7-1500-s7-1200-g2/modbus-tcp-for-the-library-versions-v2.1-and-v3.x-of-the-s7-1200-cpus-s7-1200/mb_client-communicating-via-profinet-as-a-modbus-tcp-client-s7-1200/mb_mode-mb_data_addr-and-data_len-parameters-s7-1200",
        "https://docs.tia.siemens.cloud/r/en-us/v21/modbus-tcp-s7-1200-s7-1500-s7-1200-g2/modbus-tcp-for-the-library-versions-v4.0-and-later-of-the-s7-1200-cpus-and-as-of-v3.x-of-the-s7-1500-cpus-s7-1200-s7-1500-s7-1200-g2/mb_client-communicating-via-profinet-as-a-modbus-tcp-client-s7-1200-s7-1500-s7-1200-g2/description-of-mb_client-s7-1200-s7-1500-s7-1200-g2?contentId=Fd394nYGAqbrGiE8x9MMJw"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v21/modbus-tcp-s7-1200-s7-1500-s7-1200-g2/modbus-tcp-for-the-library-versions-v4.0-and-later-of-the-s7-1200-cpus-and-as-of-v3.x-of-the-s7-1500-cpus-s7-1200-s7-1500-s7-1200-g2/mb_client-communicating-via-profinet-as-a-modbus-tcp-client-s7-1200-s7-1500-s7-1200-g2/mb_mode-mb_data_addr-and-mb_data_len-parameters-s7-1200-s7-1500-s7-1200-g2?contentId=v8H9nFbgCa3~O4d5LlzO4Q",
      "addressMap": [
        {
          "type": "Coil",
          "name": "Coil (출력 비트)",
          "address": "00001~09999",
          "range": "00001~09999",
          "offset": "0~9998",
          "size": "1 bit",
          "dataType": "BOOL",
          "access": "읽기/쓰기(기기별 제한)",
          "function": "01 / 05 / 15",
          "functionCode": "01 / 05 / 15",
          "desc": "대표 논리 주소. 쓰기 서비스는 별도의 승인과 설계 검증 필요."
        },
        {
          "type": "Discrete Input",
          "name": "Discrete Input (입력 비트)",
          "address": "10001~19999",
          "range": "10001~19999",
          "offset": "0~9998",
          "size": "1 bit",
          "dataType": "BOOL",
          "access": "읽기",
          "function": "02",
          "functionCode": "02",
          "desc": "입력 상태의 읽기 서비스."
        },
        {
          "type": "Input Register",
          "name": "Input Register (입력 레지스터)",
          "address": "30001~39999",
          "range": "30001~39999",
          "offset": "0~9998",
          "size": "16 bit",
          "dataType": "WORD",
          "access": "읽기",
          "function": "04",
          "functionCode": "04",
          "desc": "계측값/상태 데이터의 읽기 서비스."
        },
        {
          "type": "Holding Register",
          "name": "Holding Register (홀딩 레지스터)",
          "address": "40001~49999",
          "range": "40001~49999",
          "offset": "0~9998",
          "size": "16 bit",
          "dataType": "WORD",
          "access": "읽기/쓰기(기기별 제한)",
          "function": "03 / 06 / 16",
          "functionCode": "03 / 06 / 16",
          "desc": "32비트 값은 보통 복수 레지스터. 워드 순서·스케일 확인."
        }
      ]
    },
    "S7_COMM": {
      "id": "S7_COMM",
      "name": "S7 통신",
      "fullName": "SIMATIC S7 Communication",
      "icon": "🔗",
      "color": "#22C55E",
      "tagline": "SIMATIC CPU 간 데이터 교환",
      "category": "SIMATIC 응용 통신",
      "description": "SIMATIC CPU 사이의 연결을 사용하는 데이터 교환 방식입니다. GET/PUT 등 지원 서비스는 CPU·펌웨어별로 다르며, 기존 GET/PUT에서는 상대 주소·길이·데이터형과 CPU 보호 설정에 제약이 있습니다. 운영망에 임의로 원격 쓰기 접근을 허용하면 안 됩니다.",
      "speed": "하부 네트워크 및 CPU/연결 자원에 의존",
      "distance": "전송 매체 및 네트워크 설계에 의존",
      "topology": [
        "Ethernet/IP 기반 네트워크",
        "레거시 MPI/DP 연결(지원 장치)"
      ],
      "cable": "전송 매체에 따라 산업용 Ethernet/필드버스",
      "pros": [
        "SIMATIC 시스템 간 친숙한 데이터 교환",
        "설계 도구에서 연결 관리"
      ],
      "cons": [
        "전용 연결 및 자원 확인 필요",
        "GET/PUT는 보안상 주의, 노출·권한 변경 금지",
        "원격 데이터 구조 호환 필요"
      ],
      "supportedCPU": {
        "S7-1200": "지원 CPU·FW에서 GET/PUT; 보호 정책 적용",
        "S7-1500": "지원 CPU·FW에서 GET/PUT; 보호 정책 적용",
        "S7-300": "지원 S7 서비스·인터페이스 확인",
        "S7-400": "지원 S7 서비스·인터페이스 확인"
      },
      "useCases": [
        "SIMATIC PLC 상태 데이터 교환",
        "레거시 CPU와 연동"
      ],
      "configuration": [
        "연결 자원과 지원 서비스 공식 문서 확인",
        "양측 데이터 길이·형식 및 주소 설계 검토",
        "정보보안 담당자와 승인된 권한 정책 검토",
        "격리된 시험 환경의 읽기 전용 데이터 검수"
      ],
      "sources": [
        "https://docs.tia.siemens.cloud/r/en-us/v21/s7-communication-s7-1200-s7-1500-s7-1200-g2/get-read-data-from-a-remote-cpu-s7-1200-s7-1500-s7-1200-g2",
        "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/device-configuration/protection-security/configuring-connection-mechanisms/setting-access-mechanism-for-remote-partners?contentId=x8PnigmECHkEoK8bwFzUFQ",
        "https://docs.tia.siemens.cloud/r/en-us/v21/communication-s7-300-s7-400/common-parameter-and-error-information-s7-300-s7-400/error-information-of-communication-instructions-for-non-configured-s7-connections-s7-300-s7-400?contentId=Z_WM~rZTsHJXJ6MT_v0wsw"
      ],
      "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v21/s7-communication-s7-1200-s7-1500-s7-1200-g2/get-read-data-from-a-remote-cpu-s7-1200-s7-1500-s7-1200-g2"
    }
  },
  "comparisons": {
    "title": "통신 방식 비교 (기기별 차이 있음)",
    "columns": [
      "항목",
      "PROFINET",
      "PROFIBUS DP",
      "Modbus TCP",
      "S7 통신"
    ],
    "rows": [
      [
        "계층/방식",
        "산업용 Ethernet",
        "RS-485 필드버스",
        "TCP/IP 응용",
        "SIMATIC 서비스"
      ],
      [
        "주요 관계",
        "IO Controller/Device",
        "DP Master/Slave",
        "Client/Server",
        "CPU/통신 파트너"
      ],
      [
        "대표 속도",
        "100 Mbit/s",
        "9.6 kbit/s~12 Mbit/s",
        "Ethernet 링크 의존",
        "하부 네트워크 의존"
      ],
      [
        "동선 거리",
        "100m/세그먼트",
        "속도별 100~1000m",
        "Ethernet 매체 기준",
        "하부 매체 기준"
      ],
      [
        "주소/식별",
        "장치명/IP",
        "스테이션 주소",
        "IP·레지스터 주소",
        "연결 ID·데이터 주소"
      ],
      [
        "데이터 교환",
        "주기 I/O·진단",
        "주기 I/O·진단",
        "요청/응답",
        "지원 서비스별"
      ],
      [
        "동기/실시간",
        "RT/IRT 지원 구성",
        "DP 기능·구성별",
        "보장 없음",
        "지원 서비스별"
      ],
      [
        "설계 자료",
        "GSDML",
        "GSD",
        "레지스터 맵",
        "CPU/블록 공식 매뉴얼"
      ],
      [
        "기기 호환",
        "지원 PN 기기",
        "지원 DP 기기",
        "이기종 기기",
        "SIMATIC 및 지원 제품"
      ],
      [
        "보안",
        "망 분리·접근 제어",
        "물리·망 보호",
        "망 분리·접근 제어",
        "망 분리·CPU 접근 정책"
      ]
    ]
  },
  "statusCodes": {
    "title": "STATUS 코드 비교 사전 (블록별 참고)",
    "description": "STATUS/ErrorID는 코드만으로 보편 해석할 수 없습니다. 아래 카드는 각각 적힌 명령어·CPU 문맥에서만 해석하며, 기존 알람 해석을 대체하지 않습니다. 숫자 범위 요청은 실제 24개입니다. 80A6는 확인되지 않은 항목으로 표시했습니다. 코드 출처: STEP 7/S7-1200 V20/V21, S7-300/400 비설정 연결. 모든 조치는 기록·문서 검토 기준이며 실기 변경이나 재기동은 현장 안전 절차 및 유자격자 승인 없이는 하지 마세요.",
    "codes": [
      {
        "code": "0000",
        "hex": "16#0000",
        "category": "정상",
        "tone": "success",
        "title": "오류 없이 완료",
        "desc": "송신 또는 수신 작업이 오류 없이 완료된 상태입니다.",
        "action": "DONE/수신 완료 신호와 기록된 결과를 함께 확인하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "7000",
        "hex": "16#7000",
        "category": "진행",
        "tone": "info",
        "title": "작업 대기",
        "desc": "활성 작업이 없고 연결이 수립되지 않은 상태입니다.",
        "action": "ERROR·BUSY·요청 기록을 함께 확인하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "7001",
        "hex": "16#7001",
        "category": "진행",
        "tone": "info",
        "title": "작업 시작",
        "desc": "연결 수립 또는 송수신 작업 초기 단계입니다.",
        "action": "블록의 진행 여부와 진단 기록을 확인하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "7002",
        "hex": "16#7002",
        "category": "진행",
        "tone": "info",
        "title": "작업 처리 중",
        "desc": "송수신·연결 작업이 진행 중입니다. 오류 상태 자체는 아닙니다.",
        "action": "일시적인지 지속적인지, BUSY 상태와 작업 기록을 대조하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "7003",
        "hex": "16#7003",
        "category": "진행",
        "tone": "info",
        "title": "연결 종료 중",
        "desc": "통신 연결을 정리하는 단계입니다.",
        "action": "예상된 연결 종료인지 작업 이력에서 확인하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "7004",
        "hex": "16#7004",
        "category": "진행",
        "tone": "info",
        "title": "연결 감시 중",
        "desc": "연결 수립 후 감시 중이며 현재 송수신 작업은 수행 중이지 않습니다.",
        "action": "연결 상태와 요청 기록을 함께 확인하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "7005",
        "hex": "16#7005",
        "category": "진행",
        "tone": "info",
        "title": "송신 진행 중",
        "desc": "TSEND_C가 데이터를 전송하는 단계입니다.",
        "action": "송신 완료 신호와 처리 시간을 확인하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "7006",
        "hex": "16#7006",
        "category": "진행",
        "tone": "info",
        "title": "수신 진행 중",
        "desc": "TRCV_C가 데이터를 수신하는 단계입니다.",
        "action": "수신 완료 신호와 수신 길이 기록을 확인하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "8085",
        "hex": "16#8085",
        "category": "파라미터",
        "tone": "warning",
        "title": "전송 길이/파라미터 오류",
        "desc": "지정한 LEN이 허용 범위를 벗어났거나 첫 호출 이후 LEN/DATA 변경이 발생한 경우입니다. TCON에서는 다른 의미일 수 있습니다.",
        "action": "사용 블록과 버전의 공식 길이 제한 및 프로젝트의 파라미터 정의를 비교하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "8086",
        "hex": "16#8086",
        "category": "파라미터",
        "tone": "warning",
        "title": "연결 ID 범위 오류",
        "desc": "CONNECT 내 연결 ID가 허용 범위 밖입니다.",
        "action": "오프라인 구성에서 연결 ID 범위를 확인하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "8087",
        "hex": "16#8087",
        "category": "파라미터",
        "tone": "warning",
        "title": "연결 자원 한도",
        "desc": "지원 가능한 연결 수를 초과한 상태입니다.",
        "action": "CPU별 연결 자원과 할당 현황을 확인하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "8088",
        "hex": "16#8088",
        "category": "파라미터",
        "tone": "warning",
        "title": "LEN과 DATA 영역 불일치",
        "desc": "수신 길이와 DATA에 정의된 영역 사이에 불일치가 있습니다.",
        "action": "오프라인 데이터 타입과 길이 정의를 대조하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "8089",
        "hex": "16#8089",
        "category": "파라미터",
        "tone": "warning",
        "title": "연결 설명 불일치",
        "desc": "CONNECT 참조 또는 연결 정보 구조가 선택한 연결 방식에 맞지 않습니다.",
        "action": "프로젝트에서 해당 참조와 공식 구조 정의를 비교하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "80A1",
        "hex": "16#80A1",
        "category": "연결",
        "tone": "error",
        "title": "사용 중 또는 연결 불가",
        "desc": "포트/연결 사용 중, 연결 미수립·종료 과정·인터페이스 초기화 등 여러 원인이 가능합니다.",
        "action": "연결 상태, 포트 할당, 진단 버퍼와 발생 시점을 확인하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "80A2",
        "hex": "16#80A2",
        "category": "연결",
        "tone": "error",
        "title": "시스템 사용 포트",
        "desc": "시스템에서 로컬 또는 원격 포트를 사용 중인 경우입니다.",
        "action": "지원 포트와 기존 연결 할당을 문서에서 확인하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "80A3",
        "hex": "16#80A3",
        "category": "연결",
        "tone": "error",
        "title": "연결 상태 불일치",
        "desc": "기존 연결 재수립 시도, 존재하지 않는 연결의 종료, 내부 T_DIAG의 종료 보고 등 블록/버전별 상황이 있습니다.",
        "action": "같은 시각의 연결 상태 및 블록 진단 기록을 확인하세요.",
        "context": "S7-1200 TSEND_C/TRCV_C (V20 시스템 매뉴얼)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet"
        ],
        "verified": true
      },
      {
        "code": "80A4",
        "hex": "16#80A4",
        "category": "연결",
        "tone": "error",
        "title": "상대 IP 오류",
        "desc": "상대 종단의 IP 주소가 유효하지 않거나 로컬 주소와 같은 경우입니다.",
        "action": "승인된 네트워크 도면과 오프라인 주소 설정을 비교하세요.",
        "context": "STEP 7 V21 TSEND_C",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v21/open-user-communication-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2",
        "sources": [
          "https://docs.tia.siemens.cloud/r/en-us/v21/open-user-communication-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2"
        ],
        "verified": true
      },
      {
        "code": "80A5",
        "hex": "16#80A5",
        "category": "연결",
        "tone": "error",
        "title": "연결 ID 중복(레거시)",
        "desc": "레거시 S7-1200 TCON 문서에서 이미 쓰고 있는 연결 ID를 의미합니다. 다른 블록에 일반화할 수 없습니다.",
        "action": "해당 레거시 블록 버전과 ID 할당표를 확인하세요.",
        "context": "S7-1200 레거시 TCON",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_dede_20/kommunikation/profinet/offene-benutzerkommunikation/altere-anweisungen-tcon-tdiscon-tsend-und-trcv/alte-anweisungen-tcon-tdiscon-tsend-und-trcv-tcp-kommunikation",
        "sources": [
          "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_dede_20/kommunikation/profinet/offene-benutzerkommunikation/altere-anweisungen-tcon-tdiscon-tsend-und-trcv/alte-anweisungen-tcon-tdiscon-tsend-und-trcv-tcp-kommunikation"
        ],
        "verified": true
      },
      {
        "code": "80A6",
        "hex": "16#80A6",
        "category": "연결",
        "tone": "warning",
        "title": "블록별 확인 필요",
        "desc": "위 TSEND_C/TRCV_C와 TCON 공식표에서 이 코드의 공통 의미를 확인하지 못했습니다. 숫자만으로 오류 원인을 단정할 수 없습니다.",
        "action": "CPU MLFB·FW·명령어와 인스턴스 버전·ERROR/STATUS를 기록하고 해당 블록 공식 도움말에서 확인하세요.",
        "context": "OUC 공식표에서 미확인",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v21/open-user-communication-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2",
        "sources": [
          "https://docs.tia.siemens.cloud/r/en-us/v21/open-user-communication-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2"
        ],
        "verified": false
      },
      {
        "code": "80B0",
        "hex": "16#80B0",
        "category": "데이터",
        "tone": "error",
        "title": "상대 객체 접근 불가(레거시)",
        "desc": "상대 DB 미존재 등 참조 객체에 도달할 수 없는 경우입니다. X_GET/X_PUT/I_GET/I_PUT 문맥입니다.",
        "action": "양측 오프라인 DB 존재 여부와 접근 정책을 확인하세요.",
        "context": "S7-300/400 비설정 S7 연결(X_SEND/X_GET/X_PUT/I_GET/I_PUT 등)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v21/communication-s7-300-s7-400/common-parameter-and-error-information-s7-300-s7-400/error-information-of-communication-instructions-for-non-configured-s7-connections-s7-300-s7-400?contentId=Z_WM~rZTsHJXJ6MT_v0wsw",
        "sources": [
          "https://docs.tia.siemens.cloud/r/en-us/v21/communication-s7-300-s7-400/common-parameter-and-error-information-s7-300-s7-400/error-information-of-communication-instructions-for-non-configured-s7-connections-s7-300-s7-400?contentId=Z_WM~rZTsHJXJ6MT_v0wsw"
        ],
        "verified": true
      },
      {
        "code": "80B1",
        "hex": "16#80B1",
        "category": "데이터",
        "tone": "error",
        "title": "ANY 길이 불일치(레거시)",
        "desc": "해당 비설정 S7 통신의 ANY 포인터 길이 정의가 올바르지 않습니다.",
        "action": "공식 블록 매뉴얼과 설계 데이터 영역의 크기를 대조하세요.",
        "context": "S7-300/400 비설정 S7 연결(X_SEND/X_GET/X_PUT/I_GET/I_PUT 등)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v21/communication-s7-300-s7-400/common-parameter-and-error-information-s7-300-s7-400/error-information-of-communication-instructions-for-non-configured-s7-connections-s7-300-s7-400?contentId=Z_WM~rZTsHJXJ6MT_v0wsw",
        "sources": [
          "https://docs.tia.siemens.cloud/r/en-us/v21/communication-s7-300-s7-400/common-parameter-and-error-information-s7-300-s7-400/error-information-of-communication-instructions-for-non-configured-s7-connections-s7-300-s7-400?contentId=Z_WM~rZTsHJXJ6MT_v0wsw"
        ],
        "verified": true
      },
      {
        "code": "80C0",
        "hex": "16#80C0",
        "category": "프로토콜",
        "tone": "warning",
        "title": "다른 작업이 연결 사용(레거시)",
        "desc": "지정 연결이 다른 작업에 사용되고 있는 경우입니다.",
        "action": "동일 시점 작업/연결 기록을 검토하세요.",
        "context": "S7-300/400 비설정 S7 연결(X_SEND/X_GET/X_PUT/I_GET/I_PUT 등)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v21/communication-s7-300-s7-400/common-parameter-and-error-information-s7-300-s7-400/error-information-of-communication-instructions-for-non-configured-s7-connections-s7-300-s7-400?contentId=Z_WM~rZTsHJXJ6MT_v0wsw",
        "sources": [
          "https://docs.tia.siemens.cloud/r/en-us/v21/communication-s7-300-s7-400/common-parameter-and-error-information-s7-300-s7-400/error-information-of-communication-instructions-for-non-configured-s7-connections-s7-300-s7-400?contentId=Z_WM~rZTsHJXJ6MT_v0wsw"
        ],
        "verified": true
      },
      {
        "code": "80C1",
        "hex": "16#80C1",
        "category": "프로토콜",
        "tone": "warning",
        "title": "로컬 자원 부족(레거시)",
        "desc": "송신 작업 수 또는 연결 자원 등의 로컬 자원이 부족합니다.",
        "action": "CPU 자원과 실행 이력에서 중복 작업을 확인하세요.",
        "context": "S7-300/400 비설정 S7 연결(X_SEND/X_GET/X_PUT/I_GET/I_PUT 등)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v21/communication-s7-300-s7-400/common-parameter-and-error-information-s7-300-s7-400/error-information-of-communication-instructions-for-non-configured-s7-connections-s7-300-s7-400?contentId=Z_WM~rZTsHJXJ6MT_v0wsw",
        "sources": [
          "https://docs.tia.siemens.cloud/r/en-us/v21/communication-s7-300-s7-400/common-parameter-and-error-information-s7-300-s7-400/error-information-of-communication-instructions-for-non-configured-s7-connections-s7-300-s7-400?contentId=Z_WM~rZTsHJXJ6MT_v0wsw"
        ],
        "verified": true
      },
      {
        "code": "80C2",
        "hex": "16#80C2",
        "category": "프로토콜",
        "tone": "warning",
        "title": "상대 자원 부족(레거시)",
        "desc": "상대 통신 장치가 작업 또는 메모리 자원을 일시적으로 확보하지 못한 경우입니다.",
        "action": "상대 기기의 승인된 진단 기록과 연결 자원을 확인하세요.",
        "context": "S7-300/400 비설정 S7 연결(X_SEND/X_GET/X_PUT/I_GET/I_PUT 등)",
        "sourceUrl": "https://docs.tia.siemens.cloud/r/en-us/v21/communication-s7-300-s7-400/common-parameter-and-error-information-s7-300-s7-400/error-information-of-communication-instructions-for-non-configured-s7-connections-s7-300-s7-400?contentId=Z_WM~rZTsHJXJ6MT_v0wsw",
        "sources": [
          "https://docs.tia.siemens.cloud/r/en-us/v21/communication-s7-300-s7-400/common-parameter-and-error-information-s7-300-s7-400/error-information-of-communication-instructions-for-non-configured-s7-connections-s7-300-s7-400?contentId=Z_WM~rZTsHJXJ6MT_v0wsw"
        ],
        "verified": true
      }
    ]
  },
  "guide": [
    {
      "icon": "🏭",
      "title": "새 분산 I/O 설계",
      "recommend": "PROFINET",
      "reason": "지원 장비에서 I/O와 진단을 함께 설계할 수 있습니다."
    },
    {
      "icon": "🛠️",
      "title": "기존 DP 설비 유지보수",
      "recommend": "PROFIBUS DP",
      "reason": "설치된 CPU/장비와 호환되는 필드버스 확인이 우선입니다."
    },
    {
      "icon": "📊",
      "title": "타사 계측기 상태 수집",
      "recommend": "Modbus TCP",
      "reason": "공식 레지스터 맵·주소·바이트 순서 확인 후 읽기 전용 수집을 설계합니다."
    },
    {
      "icon": "🧩",
      "title": "SIMATIC CPU 간 데이터 교환",
      "recommend": "S7 통신",
      "reason": "지원 서비스, 연결 자원 및 보호 정책을 먼저 검토해야 합니다."
    },
    {
      "icon": "🕒",
      "title": "동기·고속 제어 요구",
      "recommend": "PROFINET IRT 지원 구성",
      "reason": "CPU·장치·포트의 IRT 지원 및 타이밍/토폴로지를 공식 사양에서 확인합니다."
    }
  ],
  "sources": [
    "https://docs.tia.siemens.cloud/r/simatic_et_200clean_manual_collection_enus_21/function-manuals/communication-function-manuals/profinet-with-step-7/description/setting-up-profinet/cabling-technology",
    "https://docs.tia.siemens.cloud/r/simatic_et_200al_manual_collection_enus_20/function-manuals/communication/profinet-with-step-7/functions/real-time-communication/setup-recommendations-for-optimizing-profinet",
    "https://docs.tia.siemens.cloud/r/simatic_et_200sp_manual_collection_enus_20/general-information/communication-function-manuals/profibus-with-step-7-v13/description/structure-of-profibus-networks/passive-network-components-for-rs-485-networks/rs-485-cables",
    "https://cache.industry.siemens.com/dl/files/302/109977302/att_1307432/v1/s71200_system_manual_en-US.pdf",
    "https://docs.tia.siemens.cloud/r/en-us/v21/modbus-tcp-s7-1200-s7-1500-s7-1200-g2/modbus-tcp-for-the-library-versions-v4.0-and-later-of-the-s7-1200-cpus-and-as-of-v3.x-of-the-s7-1500-cpus-s7-1200-s7-1500-s7-1200-g2/mb_client-communicating-via-profinet-as-a-modbus-tcp-client-s7-1200-s7-1500-s7-1200-g2/mb_mode-mb_data_addr-and-mb_data_len-parameters-s7-1200-s7-1500-s7-1200-g2?contentId=v8H9nFbgCa3~O4d5LlzO4Q",
    "https://docs.tia.siemens.cloud/r/en-us/v21/modbus-tcp-s7-1200-s7-1500-s7-1200-g2/modbus-tcp-for-the-library-versions-v2.1-and-v3.x-of-the-s7-1200-cpus-s7-1200/mb_client-communicating-via-profinet-as-a-modbus-tcp-client-s7-1200/mb_mode-mb_data_addr-and-data_len-parameters-s7-1200",
    "https://docs.tia.siemens.cloud/r/en-us/v21/modbus-tcp-s7-1200-s7-1500-s7-1200-g2/modbus-tcp-for-the-library-versions-v4.0-and-later-of-the-s7-1200-cpus-and-as-of-v3.x-of-the-s7-1500-cpus-s7-1200-s7-1500-s7-1200-g2/mb_client-communicating-via-profinet-as-a-modbus-tcp-client-s7-1200-s7-1500-s7-1200-g2/description-of-mb_client-s7-1200-s7-1500-s7-1200-g2?contentId=Fd394nYGAqbrGiE8x9MMJw",
    "https://docs.tia.siemens.cloud/r/en-us/v21/s7-communication-s7-1200-s7-1500-s7-1200-g2/get-read-data-from-a-remote-cpu-s7-1200-s7-1500-s7-1200-g2",
    "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/device-configuration/protection-security/configuring-connection-mechanisms/setting-access-mechanism-for-remote-partners?contentId=x8PnigmECHkEoK8bwFzUFQ",
    "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/profinet/open-user-communication/tsend_c-and-trcv_c-instructions/tsend_c-and-trcv_c-send-and-receive-data-using-ethernet",
    "https://docs.tia.siemens.cloud/r/en-us/v21/open-user-communication-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500-s7-1200-g2",
    "https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_dede_20/kommunikation/profinet/offene-benutzerkommunikation/altere-anweisungen-tcon-tdiscon-tsend-und-trcv/alte-anweisungen-tcon-tdiscon-tsend-und-trcv-tcp-kommunikation",
    "https://docs.tia.siemens.cloud/r/en-us/v21/communication-s7-300-s7-400/common-parameter-and-error-information-s7-300-s7-400/error-information-of-communication-instructions-for-non-configured-s7-connections-s7-300-s7-400?contentId=Z_WM~rZTsHJXJ6MT_v0wsw"
  ]
};
