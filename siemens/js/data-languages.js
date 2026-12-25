/* Educational illustrations, not production/commissioning code. Siemens primary sources listed. */
(function () {
  'use strict';
  const guide = 'https://cache.industry.siemens.com/dl/files/040/90885040/att_970576/v1/81318674_Programming_guideline_DOC_v16_en.pdf';
  const manual = 'https://cache.industry.siemens.com/dl/files/829/109814829/att_1120874/v1/s71200_system_manual_en-US_en-US.pdf';
  const migration = 'https://cache.industry.siemens.com/dl/files/811/109478811/att_857724/v2/109478811_GuideForMigration_S7-300_S7-1500_en.pdf';
  const classic = 'https://sieportal.siemens.com/en-us/products-services/5000153';
  const all = {'S7-1200':true,'S7-1500':true,'S7-300':true,'S7-400':true};
  const refs = [{title:'S7-1200/1500 프로그래밍 가이드 V1.6',url:guide},{title:'S7-1200 시스템 매뉴얼 V4.6',url:manual},{title:'STEP 7 언어 도구·지원',url:classic},{title:'S7-300/400 마이그레이션 가이드',url:migration}];
  const note = '모든 예시는 내부 메모리 태그 또는 오프라인 시뮬레이션용 개념 예제입니다. 실제 I/O·모터·안전 회로에 연결하지 마세요. CPU·문법·인스턴스 DB와 프로젝트에 맞게 선언하고 검증해야 합니다.';
  window.PLC_LANGUAGES = {
    LAD:{
      name:'LAD',fullName:'Ladder Diagram',korean:'래더 다이어그램(접점·코일)',icon:'🔌',color:'#3B82F6',tagline:'전기 회로처럼 흐름을 보며 읽는 그래픽 언어',
      description:'접점과 코일을 연결해 논리 조건을 표현합니다. 네트워크 단위의 조건을 따라가기 쉬워 디지털 제어와 유지보수의 학습용으로 유용합니다. 기호는 물리 스위치 배선 자체가 아니라 PLC 프로그램의 논리 연산입니다.',
      whenToUse:['논리 조건·허가 신호의 표현','정해진 조건과 결과의 온라인 관찰','접점·타이머 개념 학습'],
      pros:['조건과 결과가 시각적으로 드러남','전기 회로 경험자가 접근하기 쉬움','작은 논리망을 분리해 읽기 유리'],
      cons:['복잡한 계산·배열 처리에서 길어질 수 있음','여러 쓰기 위치는 상태 추적을 어렵게 함','안전 회로를 일반 논리로 대체할 수 없음'],
      supportedCPU:all, syntax:'—| |— : BOOL 참 접점 / —|/|— : BOOL 거짓 접점 / —( )— : 논리 결과 코일. 실제 편집은 TIA Portal의 LAD 네트워크에서 수행합니다.',
      examples:[
        {title:'모터 기동 조건의 모의 표시(내부 태그)',description:'모의 버튼과 허가 조건이 모두 참일 때 내부 표시 비트만 참이 되는 논리 연습입니다.',diagram:'|—[ DemoStart ]—[ DemoPermission ]——( DemoIndicator )—|',explanation:'직렬 접점은 AND 조건입니다. 자기유지·실제 출력·안전 인터록을 구성하는 예가 아닙니다.'},
        {title:'TON 지연 타이머(모의 표시)',description:'모의 입력이 유지되는 동안의 IEC TON 개념입니다.',diagram:'DemoInput ──► [ TON • DemoTimer ] ── Q ──► DemoLamp\n                PT = T#2s       ET = 경과시간',explanation:'입력이 설정 시간을 충족하면 Q가 참입니다. 타이머는 해당 프로젝트의 인스턴스를 선언해야 합니다.'}
      ],tips:[note,'단일 태그의 쓰기 위치와 네트워크 실행 순서를 확인하세요.'],sources:refs
    },
    FBD:{
      name:'FBD',fullName:'Function Block Diagram',korean:'기능 블록 다이어그램',icon:'🧩',color:'#06B6D4',tagline:'연산 블록을 연결하여 데이터 흐름을 표현',
      description:'AND·OR, 비교·연산, 함수 블록을 연결해 입력에서 결과까지의 관계를 표현합니다. 데이터가 블록의 포트 사이에서 어떻게 이동하는지 확인하기 좋습니다.',
      whenToUse:['복수 조건을 조합하는 논리','함수 블록과 데이터 흐름의 시각화','신호 처리 연습'],
      pros:['논리 연산의 입력·출력 관계가 직관적','계산 및 함수 연결을 한눈에 비교','LAD와 함께 프로젝트에서 활용 가능'],
      cons:['연결 블록 수가 많으면 가독성 저하','실행 순서와 상태 보존이 별도 이해 필요','반복 처리나 복잡한 분기 표현에 불편할 수 있음'],
      supportedCPU:all,syntax:'입력 태그 → AND/OR 등의 연산 블록 → 출력 태그. 연결선과 블록 포트로 구성합니다.',
      examples:[
        {title:'AND·OR 조합',description:'모의 BOOL 세 개의 결합 결과를 내부 변수로 확인합니다.',diagram:'DemoA ─┐\n       AND ─┐\nDemoB ─┘    OR ──► DemoResult\nDemoC ──────┘',explanation:'DemoResult는 (DemoA AND DemoB) OR DemoC의 값입니다.'},
        {title:'SR 플립플롭 상태 개념',description:'모의 Set과 Reset 요청으로 기억 비트가 바뀌는 원리를 관찰합니다.',diagram:'DemoSet ──► S  [SR]\nDemoReset ► R  [  ] Q ──► DemoMemory',explanation:'선택한 CPU의 SR/RS 명령어에 따라 동시 입력 시 우선순위가 다릅니다. 해당 도움말의 진리표를 대조해야 합니다.'}
      ],tips:[note,'연결 방향·입출력 자료형·SR/RS 우선순위를 도움말에서 확인하세요.'],sources:refs
    },
    SCL:{
      name:'SCL',fullName:'Structured Control Language',korean:'구조화 제어 언어',icon:'⌨️',color:'#22C55E',tagline:'조건·반복·배열을 간결한 텍스트로 표현',
      description:'고급 언어 방식의 텍스트 문법으로 알고리즘, 계산, 데이터 가공을 구성합니다. 구조화된 블록과 명시적인 변수 선언이 유지보수에 중요합니다.',
      whenToUse:['배열·레코드의 데이터 처리','수치 계산과 단계별 분기','반복되는 연산을 함수로 분리'],
      pros:['IF/FOR/CASE 등 구조적인 문법','데이터 처리와 알고리즘 구성에 유리','이름 있는 변수로 프로그램 의도 표현 가능'],
      cons:['문법과 자료형에 대한 학습 필요','루프 크기에 따라 사이클 시간 증가','복잡한 조건은 명확한 주석·테스트 필요'],
      supportedCPU:all, syntax:':= 대입, IF … THEN … END_IF;, FOR … DO … END_FOR;, CASE … OF … END_CASE;. 예제의 # 변수는 로컬 태그이며 각 블록 인터페이스에서 사전 선언합니다.',
      examples:[
        {title:'IF — 점수 범위 분류',description:'내부 연습용 INT 점수를 BOOL 플래그로 분류합니다.',code:'IF #DemoScore >= 80 THEN\n    #DemoPass := TRUE;\nELSE\n    #DemoPass := FALSE;\nEND_IF;',explanation:'모의 변수 값에 따라 두 분기 중 하나가 실행됩니다.'},
        {title:'FOR — 배열 합계',description:'#DemoValues를 ARRAY[1..5] OF INT, #DemoSum을 DINT, #i를 INT로 선언합니다.',code:'#DemoSum := 0;\nFOR #i := 1 TO 5 DO\n    #DemoSum := #DemoSum + INT_TO_DINT(#DemoValues[#i]);\nEND_FOR;',explanation:'배열의 유효 인덱스와 자료형을 지정하고 각 호출마다 합계를 초기화합니다.'},
        {title:'CASE — 모의 선택값 분류',description:'#DemoChoice와 #DemoLabelCode는 INT로 선언합니다.',code:'CASE #DemoChoice OF\n    1: #DemoLabelCode := 10;\n    2: #DemoLabelCode := 20;\nELSE\n    #DemoLabelCode := 0;\nEND_CASE;',explanation:'정의하지 않은 값도 ELSE에서 처리합니다. 실제 장치 상태 전환 예는 아닙니다.'}
      ],tips:[note,'루프에 고정된 합리적 상한을 두고 입력 범위·형 변환을 테스트하세요.','S7-300/400의 STEP 7 Classic에서는 S7-SCL 패키지 및 문법 차이를 확인하세요.'],sources:refs
    },
    STL:{
      name:'STL',fullName:'Statement List',korean:'명령문 리스트(AWL)',icon:'📜',color:'#F59E0B',tagline:'텍스트 명령으로 논리·연산 결과를 추적하는 언어',
      description:'명령어와 피연산자를 한 줄씩 작성하는 Siemens의 기존 텍스트 언어입니다. RLO(논리 연산 결과)와 누산기 등 CPU에 따른 동작 개념이 중요합니다. S7-1200은 STL을 지원하지 않으며 S7-1500의 STL 지원과 기존 S7-300/400 명령어의 동일 동작은 별개의 문제입니다.',
      whenToUse:['기존 S7-300/400 프로젝트의 코드 해석','기존 STL 블록의 S7-1500 이전 검토','RLO·누산기 학습'],
      pros:['기존 텍스트 프로그램 비교·검토 가능','명령별 동작 흐름 분석에 유리','기존 프로젝트의 의도를 추적하는 데 도움'],
      cons:['초보자가 읽기 어려움','S7-1200 미지원','타 CPU 이전 시 명령·주소·블록 차이 검증 필요'],
      supportedCPU:{'S7-1200':false,'S7-1500':true,'S7-300':true,'S7-400':true},
      syntax:'국제 니모닉 기준 A(AND), AN(AND NOT), =(대입), L(로드), T(전송). CPU별 실제 지원 명령어와 프로젝트 설정을 확인합니다.',
      examples:[
        {title:'접점·코일 개념',description:'내부 BOOL 태그 두 개를 이용한 논리 연산 연습입니다.',code:'A     #DemoA\nAN    #DemoB\n=     #DemoResult',explanation:'DemoA가 참이고 DemoB가 거짓일 때 결과가 참입니다.'},
        {title:'정수 덧셈 개념',description:'모의 INT 연산을 국제 니모닉으로 표현합니다. 각 변수 선언 및 값 범위를 확인합니다.',code:'L     #DemoValueA\nL     #DemoValueB\n+I\nT     #DemoSum',explanation:'누산기 기반 INT 덧셈 예입니다. 범위 초과·상태 플래그 등은 CPU 도움말과 별도로 검증해야 합니다.'}
      ],tips:[note,'새 코드의 언어 선택은 가독성과 유지보수 목적을 기준으로 정하고 STL 호환성을 별도로 점검하세요.'],sources:refs
    },
    comparisons:{title:'프로그래밍 언어 선택 비교',columns:['관점','LAD','FBD','SCL','STL'],rows:[
      ['표현 방식','접점·코일','블록·연결선','구조화 텍스트','명령문 텍스트'],
      ['논리 조건','쉽게 읽기 좋음','블록 연결로 표현','BOOL식으로 표현','RLO 개념 필요'],
      ['수치 계산','블록 활용','블록 활용','식으로 간결','누산기 이해'],
      ['배열 처리','복잡하면 길어짐','연결 복잡','반복문 활용','명령·주소 확인'],
      ['반복 처리','전용 구성 검토','전용 구성 검토','FOR/WHILE 등','분기·명령 검토'],
      ['상태 표현','코일/블록','블록','변수·블록','명령·변수'],
      ['입문 난이도','전기 회로 경험 활용','논리 블록 경험 활용','문법 학습 필요','명령어·CPU 개념 필요'],
      ['유지보수','가시적인 조건 흐름','데이터 연결 확인','이름·함수 기반 구조','주석·기존 코드 해석 중요'],
      ['S7-1200','지원','지원','지원','미지원'],
      ['S7-1500','지원','지원','지원','지원(명령 차이 검증)'],
      ['S7-300/400','지원','지원','지원(도구 확인)','지원'],
      ['추천 사례','디지털 논리 관찰','신호 조합','데이터·알고리즘','기존 프로젝트 분석']
    ]},
    guide:[
      {icon:'🔌',title:'접점 조건부터 배우기',recommend:'LAD',reason:'논리 조건과 내부 결과 값을 네트워크에서 따라가기 쉽습니다.'},
      {icon:'🧩',title:'기능 블록 연결을 이해하기',recommend:'FBD',reason:'입력과 출력의 연결 관계를 시각화할 수 있습니다.'},
      {icon:'📊',title:'배열·수치 연산이 많은 경우',recommend:'SCL',reason:'반복문과 구조적인 텍스트 문법으로 표현하기 좋습니다.'},
      {icon:'🔍',title:'구형 설비의 AWL 해석',recommend:'STL',reason:'기존 코드를 읽되 CPU별 명령과 주소 차이를 확인해야 합니다.'},
      {icon:'🔄',title:'한 프로젝트에 여러 종류의 로직',recommend:'LAD/FBD + SCL',reason:'블록별 특성에 맞춰 선택하고 공통 인터페이스를 명확히 유지합니다.'}
    ]
  };
})();
