/* STEP 7 V20/V21 참고용 한국어 기술 사전. 예시는 독립된 모의 변수용이며 현장 적용 코드가 아님. */
(() => {
  'use strict';
  const doc = 'https://docs.tia.siemens.cloud/r/en-us/v20/';
  const lad = doc + 'lad-s7-1200-s7-1500/';
  const manual = 'https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/';
  const bit = manual + 'basic-instructions/bit-logic-operations/bit-logic-instructions';
  const edge = manual + 'basic-instructions/bit-logic-operations/positive-and-negative-edge-instructions';
  const timer = manual + 'basic-instructions/timer-operations/timer-instructions-iec-timers';
  const ctu = lad + 'counter-operations-s7-1200-s7-1500/ctu-count-up-s7-1200-s7-1500';
  const ctd = lad + 'counter-operations-s7-1200-s7-1500/ctd-count-down-s7-1200-s7-1500';
  const ctud = lad + 'counter-operations-s7-1200-s7-1500/ctud-count-up-and-down-s7-1200-s7-1500';
  const math = lad + 'math-functions-s7-1200-s7-1500';
  const move = lad + 'move-operations-s7-1200-s7-1500/move-move-value-s7-1200-s7-1500';
  const compare = doc + 'fbd-s7-1200-s7-1500/comparator-operations-s7-1200-s7-1500/cmp-equal-s7-1200-s7-1500';
  const convert = lad + 'conversion-operations-s7-1200-s7-1500/convert-convert-value-s7-1200-s7-1500';
  const rounding = manual + 'basic-instructions/conversion-operations/round-round-numerical-value-and-trunc-truncate-numerical-value';
  const mb = manual + 'communication-processor-and-modbus-tcp/modbus-communication/modbus-tcp/modbus-tcp-instructions/';
  const pg = manual + 'communication/s7-communication/get-and-put-read-and-write-from-a-remote-cpu';
  const send = doc + 'open-user-communication-s7-1200-s7-1500/tsend_c-establishing-a-connection-and-sending-data-s7-1200-s7-1500/tsend_c-send-data-via-ethernet-s7-1200';
  const recv = doc + 'open-user-communication-s7-1200-s7-1500/trcv_c-establishing-a-connection-and-receiving-data-s7-1200-s7-1500/trcv_c-establishing-a-connection-and-receiving-data-s7-1200-s7-1500';
  const categories = [
    ['contact-coil','🔘','접점·코일','BOOL 논리의 읽기·기록·에지 검출.',bit],
    ['timer','⏱️','타이머','IEC 타이머의 지연·누적·펄스.',timer],
    ['counter','🔢','카운터','IEC 카운터의 상승 에지 계수.',ctu],
    ['math','🧮','연산·전송','수치 계산과 변수 대입.',math],
    ['compare','⚖️','비교','두 값으로 BOOL 조건 만들기.',compare],
    ['convert','🔄','형 변환','자료형과 수치의 표현 변경.',convert],
    ['comm','🔗','통신','통신 블록의 주요 인터페이스와 완료 상태 읽기.',send],
  ].map(([id, icon, title, description, source]) => ({id,icon,title,name:title,description,source,sources:[{title:'Siemens STEP 7 공식 도움말',url:source}]}));
  const p = (name,type,desc) => ({name,type,desc});
  const common = 'STEP 7 V20의 S7-1200/1500 기준이며, CPU·펌웨어·명령어 버전에 따라 인터페이스가 달라질 수 있습니다.';
  const inert = '예시는 전기·기계 설비 및 실제 I/O에 연결되지 않은 학습용 태그입니다. 실장 전 공식 매뉴얼과 위험성 평가가 필요합니다.';
  const items = [];
  function add(name,korean,category,description,ladSymbol,parameters,ladExample,sclExample,notes,source,keywords=[]) {
    items.push({id:name,key:name,name,korean,category,icon:categories.find(c=>c.id===category).icon,description,ladSymbol,parameters,ladExample,sclExample,notes:[...notes,common,inert],source,sourceUrl:source,sources:[{title:'Siemens STEP 7 공식 도움말',url:source}],keywords:[name,korean,...keywords]});
  }
  const operand = p('Operand','BOOL','읽거나 쓸 논리 태그');
  add('NO','정상 개방 접점','contact-coil','입력 태그가 TRUE이면 앞선 논리 결과를 통과시키는 접점입니다.','—| |—',[operand],'—| | #demoA ——( ) #demoResult','#demoResult := #demoA;',['실제 센서의 물리적 a접점 여부와 프로그램에서의 논리 해석은 구분합니다.'],bit,['Normally open','a접점','AND']);
  add('NC','정상 폐쇄 접점','contact-coil','입력 태그가 FALSE이면 앞선 논리 결과를 통과시키는 접점입니다.','—|/|—',[operand],'—|/| #demoA ——( ) #demoResult','#demoResult := NOT #demoA;',['NC라는 이름이 현장 배선의 안전성을 보장하지는 않습니다.'],bit,['Normally closed','b접점','NOT']);
  add('COIL','일반 코일(대입)','contact-coil','앞선 논리 결과를 BOOL 태그에 기록합니다. TRUE와 FALSE 모두 반영합니다.','—( )—',[operand],'—| | #demoA ——( ) #demoResult','#demoResult := #demoA;',['같은 태그를 여러 위치에서 대입하면 실행 순서에 따른 결과 차이가 생길 수 있습니다.'],bit,['Assignment','출력']);
  add('SET','세트 코일','contact-coil','앞선 논리가 TRUE인 경우만 태그를 TRUE로 기록합니다. FALSE일 때는 기존 값을 유지합니다.','—(S)—',[operand],'—| | #demoA ——(S) #demoMemory','IF #demoA THEN\n  #demoMemory := TRUE;\nEND_IF;',['RESET과 다른 기록 위치가 중복되면 우선순위를 설계해야 합니다.'],lad+'bit-logic-operations-s7-1200-s7-1500/s-set-output-s7-1200-s7-1500',['S','래치']);
  add('RESET','리셋 코일','contact-coil','앞선 논리가 TRUE인 경우만 태그를 FALSE로 기록합니다.','—(R)—',[operand],'—| | #demoClear ——(R) #demoMemory','IF #demoClear THEN\n  #demoMemory := FALSE;\nEND_IF;',['일반 코일과 달리 FALSE 논리에서는 태그 값을 바꾸지 않습니다.'],bit,['R','래치']);
  add('P_EDGE','상승 에지','contact-coil','직전 검사 FALSE에서 이번 검사 TRUE로 바뀌는 순간을 검출합니다. P_EDGE는 학습용 사전 명칭이며 STEP 7에는 P 접점, P_TRIG, R_TRIG 등 형태가 있습니다.','—|P|—',[p('검사 태그','BOOL','현재 논리 상태'),p('에지 메모리','BOOL','직전 상태; 각 검출에 독립 저장')],'#demoSignal —|P|— #demoOld ——( ) #demoPulse','#demoPulse := #demoSignal AND NOT #demoOld;\n#demoOld := #demoSignal;',['에지 메모리는 호출 사이에 유지되는 Static 등으로 선언합니다. TEMP 또는 서로 공유하는 메모리는 피합니다.'],edge,['P_TRIG','R_TRIG','positive','rising']);
  add('N_EDGE','하강 에지','contact-coil','직전 검사 TRUE에서 이번 검사 FALSE로 바뀌는 순간을 검출합니다. N_EDGE는 사전 명칭이며 N 접점, N_TRIG, F_TRIG 등이 있습니다.','—|N|—',[p('검사 태그','BOOL','현재 논리 상태'),p('에지 메모리','BOOL','직전 상태; 각 검출에 독립 저장')],'#demoSignal —|N|— #demoOld ——( ) #demoPulse','#demoPulse := NOT #demoSignal AND #demoOld;\n#demoOld := #demoSignal;',['직전 상태의 초기값과 매 주기 실행 여부를 고려합니다.'],edge,['N_TRIG','F_TRIG','negative','falling']);
  const timerParams = (reset=false) => [p('IN','BOOL','타이밍 논리 입력'),...(reset?[p('R','BOOL','누적 시간 초기화 입력')]:[]),p('PT','TIME','목표 시간(양수)'),p('Q','BOOL','타이머 논리 결과'),p('ET','TIME','기록된 경과 시간')];
  const timerNotes = ['각 타이머에 독립적인 IEC 인스턴스를 사용합니다. 예시의 Demo 이름은 TIA가 생성한 인스턴스 DB이며 태그는 별도 선언이 필요합니다.','S7-1500/G2 등 일부 기종·명령어 조합은 LTIME도 지원합니다. TONR의 누적과 전원 차단 후 보존은 서로 다른 문제입니다.'];
  function timing(name,korean,desc,reset,extra,keywords) {
    add(name,korean,'timer',desc,'['+name+']',timerParams(reset),
      '—['+name+' "Demo'+name+'" | IN=#demoIn; '+(reset?'R=#demoReset; ':'')+'PT=T#2s; Q=#demoQ; ET=#demoElapsed]—',
      '"Demo'+name+'"(IN := #demoIn, '+(reset?'R := #demoReset, ':'')+'PT := T#2s,\n  Q => #demoQ, ET => #demoElapsed);',[...timerNotes,extra],timer,keywords);
  }
  timing('TON','온 딜레이','IN이 계속 TRUE이고 설정 시간이 경과하면 Q가 TRUE가 됩니다. IN이 FALSE가 되면 지연 결과가 리셋됩니다.',false,'펄스가 PT보다 짧으면 Q가 TRUE에 도달하지 않습니다.',['ON delay','TONR','TP','타이머']);
  timing('TOF','오프 딜레이','IN이 TRUE일 때 Q가 TRUE가 됩니다. IN이 FALSE로 바뀌면 설정 시간 이후 Q가 해제됩니다.',false,'지연 중 IN이 다시 TRUE가 되면 타이밍이 초기화됩니다.',['OFF delay','타이머']);
  timing('TONR','누적 타이머','IN이 TRUE인 구간의 시간을 합산합니다. IN이 FALSE인 구간에는 누적 시간이 유지되며 R로 초기화합니다.',true,'타이머 데이터 내부를 임의 초기화하지 않습니다.',['TON','retentive','time accumulator']);
  timing('TP','펄스 타이머','입력 상승 에지에서 설정 기간 동안 Q가 TRUE가 됩니다. 입력이 먼저 FALSE가 되어도 활성 펄스의 시간은 계속 진행됩니다.',false,'펄스 실행 중의 새 에지는 활성 펄스를 재시작하지 않습니다.',['TON','pulse','펄스']);
  const countType = 'INT 등 선택된 카운터 정수형';
  const cp = (name,desc)=>p(name,'BOOL',desc);
  const pv=p('PV',countType,'설정 계수값');
  const cv=p('CV',countType,'현재 계수값');
  const counterNotes=['각 카운터 인스턴스는 한 곳에서만 실행하고 예시의 Demo 이름은 별도 인스턴스 DB로 구성합니다.','선택한 정수형의 상·하한과 R/LD 우선순위는 명령어 도움말을 확인합니다.'];
  add('CTU','업 카운터','counter','CU의 상승 에지마다 CV를 1 증가시킵니다. R은 CV를 초기화하며 Q는 CV ≥ PV를 나타냅니다.','[CTU]',[cp('CU','증가 에지'),cp('R','초기화'),pv,cp('Q','설정값 이상'),cv],'—[CTU | CU=#demoPulse; R=#demoReset; PV=5; Q=#demoQ; CV=#demoCount]—','"DemoCTU"(CU := #demoPulse, R := #demoReset, PV := 5,\n  Q => #demoQ, CV => #demoCount);',counterNotes,ctu,['count up']);
  add('CTD','다운 카운터','counter','LD가 설정값을 CV에 불러오고 CD의 상승 에지마다 CV를 1 감소시킵니다. Q는 CV ≤ 0을 나타냅니다.','[CTD]',[cp('CD','감소 에지'),cp('LD','설정값 로드'),pv,cp('Q','0 이하'),cv],'—[CTD | CD=#demoPulse; LD=#demoLoad; PV=5; Q=#demoQ; CV=#demoCount]—','"DemoCTD"(CD := #demoPulse, LD := #demoLoad, PV := 5,\n  Q => #demoQ, CV => #demoCount);',counterNotes,ctd,['count down']);
  add('CTUD','업·다운 카운터','counter','CU와 CD의 상승 에지로 CV를 증가 또는 감소시킵니다. R과 LD로 값을 초기화하거나 설정값을 로드합니다.','[CTUD]',[cp('CU','증가 에지'),cp('CD','감소 에지'),cp('R','초기화'),cp('LD','설정값 로드'),pv,cp('QU','CV ≥ PV'),cp('QD','CV ≤ 0'),cv],'—[CTUD | CU=#demoUp; CD=#demoDown; R=#demoReset; LD=#demoLoad; PV=5; QU=#demoHigh; QD=#demoLow; CV=#demoCount]—','"DemoCTUD"(CU := #demoUp, CD := #demoDown, R := #demoReset,\n  LD := #demoLoad, PV := 5, QU => #demoHigh, QD => #demoLow, CV => #demoCount);',counterNotes,ctud,['count up down']);
  add('MOVE','값 복사','math','입력값을 호환되는 목적 태그에 복사합니다.','[MOVE]',[p('IN','호환 데이터 타입','원본'),p('OUT1','호환 데이터 타입','목적 태그')],'—[MOVE | IN=42; OUT1=#demoValue]—','#demoValue := 42;',['타입이 다른 자료를 단순히 MOVE로 복사할 수 있다고 가정하지 말고 명시적 변환 규칙을 봅니다.'],move,['전송','대입']);
  const numeric = (name,kr,desc,operator,a,b,note)=>{
    const isMod = name==='MOD';
    const t = isMod?'정수형':'정수/실수형';
    add(name,kr,'math',desc,'['+name+']',[p('IN1',t,'첫 번째 값'),p('IN2',t,'두 번째 값'),p('OUT',t,'계산 결과')],
      '—['+name+' | IN1='+a+'; IN2='+b+'; OUT=#demoValue]—','#demoValue := '+a+' '+operator+' '+b+';',[note,'선택한 타입의 연산 범위와 유효성 및 ENO(해당하는 언어·명령어) 상태를 확인합니다.'],math,[operator]);
  };
  numeric('ADD','덧셈','두 수를 더합니다.','+',12,8,'정수형 결과가 허용 범위를 초과할 수 있으므로 필요한 타입을 고릅니다.');
  numeric('SUB','뺄셈','첫 번째 값에서 두 번째 값을 뺍니다.','-',12,8,'부호 없는 정수에서 음수 결과가 필요한 경우 적합한 타입을 검토합니다.');
  numeric('MUL','곱셈','두 수를 곱합니다.','*',12,8,'곱셈은 입력보다 큰 값이 생성될 수 있습니다.');
  numeric('DIV','나눗셈','첫 번째 값을 두 번째 값으로 나눕니다.','/',12,3,'0으로 나누지 않도록 입력을 검증합니다. 정수 나눗셈과 실수 나눗셈의 결과가 다릅니다.');
  numeric('MOD','나머지','정수 나눗셈의 나머지를 반환합니다.','MOD',17,5,'음수의 나머지와 0 제수 동작은 선택한 CPU 도움말을 확인합니다.');
  add('CMP','비교 연산','compare','값이 같은지, 다른지, 더 큰지·작은지 등을 판정하여 BOOL 결과를 얻습니다. CMP는 비교 명령어 그룹이며 예시는 CMP ==입니다.','[==] / [<>] / [>] / [<]',[p('IN1','비교 가능 타입','첫 번째 값'),p('IN2','호환 타입','두 번째 값')],'—[CMP == | IN1=#demoA; IN2=10]——( ) #demoEqual','#demoEqual := (#demoA = 10);',['REAL 등의 부동소수점 값은 연산 후 완전 일치보다 적절한 오차 범위 비교가 유용할 수 있습니다.'],compare,['비교','equal','==','<>','>=','<=']);
  add('CONV','데이터 형 변환','convert','값을 지정한 다른 데이터 타입 표현으로 변환합니다. TIA 명령어 표기는 CONVERT 또는 CONV입니다.','[CONV]',[p('IN','변환 가능한 타입','원본'),p('OUT','선택한 대상 타입','변환 결과')],'—[CONV INT→REAL | IN=#demoInt; OUT=#demoReal]—','#demoReal := INT_TO_REAL(#demoInt);',['SCL은 원본·대상 타입의 변환 함수로 표현합니다. 축소 변환의 유효 범위를 확인합니다.'],convert,['CONVERT','INT_TO_REAL']);
  add('ROUND','가까운 정수로 반올림','convert','실수에서 가장 가까운 정수값을 구합니다. 정확히 중간인 경우 짝수 값을 선택하는 IEEE 반올림을 사용합니다.','[ROUND]',[p('IN','REAL/LREAL','입력값'),p('OUT','선택한 지원 타입','반올림 결과')],'—[ROUND | IN=2.5; OUT=#demoInt]—','#demoDint := ROUND(REAL#2.5); // 2',['S7-1200의 기본 SCL 결과는 DINT이며 명시적 타입 접미사 및 범위를 명령어 도움말에서 확인합니다.'],rounding,['rounding','은행가 반올림']);
  add('TRUNC','소수부 절삭','convert','실수의 소수부를 제거하여 0 방향으로 정수값을 구합니다.','[TRUNC]',[p('IN','REAL/LREAL','입력값'),p('OUT','선택한 지원 타입','절삭 결과')],'—[TRUNC | IN=-2.7; OUT=#demoInt]—','#demoDint := TRUNC(REAL#-2.7); // -2',['음수에서는 FLOOR(아래 정수로 내림)과 결과가 다릅니다.'],rounding,['truncate','절사']);
  const outStatus=[p('ERROR','BOOL','오류 플래그'),p('STATUS','WORD','명령어별 상세 상태')];
  const busy=[p('DONE','BOOL','정상 작업 완료'),p('BUSY','BOOL','처리 중'),...outStatus];
  const commNotes=['아래 LAD·SCL은 네트워크를 연결하지 않은 가상의 상태 플래그 판독 예시입니다. 실제 통신 설정, 주소·접근 권한, 안전 설계는 승인된 별도 프로젝트와 해당 버전 공식 문서에 따릅니다.','같은 STATUS 값이라도 다른 블록·펌웨어에서는 뜻이 다를 수 있습니다. ERROR와 함께 판독합니다.'];
  const comm = (name,korean,desc,parameters,done,source,notes,keywords=[])=>add(name,korean,'comm',desc,'['+name+']',parameters,
    '모의 상태 태그: —| | #demo'+done+' ——|/| #demoError ——( ) #demoOk',
    '// 실제 통신 실행 없음: 상태값 학습 예시\n#demoOk := #demo'+done+' AND NOT #demoError;\n#demoStatusCopy := #demoStatus;',
    [...commNotes,...notes],source,keywords);
  comm('TSEND_C','연결·송신 블록','Open User Communication의 연결 관리와 데이터 송신을 결합한 비동기 명령어입니다.',[p('REQ','BOOL','송신 요청 에지'),p('CONT','BOOL','연결 관리'),p('LEN','UINT (S7-1200 V20)','송신 길이'),p('CONNECT','TCON_Param 등','연결 기술 정보'),p('DATA','VARIANT','송신 데이터 영역'),p('COM_RST','BOOL','연결 초기화 입력/출력(버전 확인)'),...busy],'Done',send,['S7-1200 V20 문서의 일반 TSEND_C 최대 송신 영역은 8192바이트이나 CPU·프로토콜별로 차이가 있습니다.'],['OUC','TCP','ISO-on-TCP']);
  comm('TRCV_C','연결·수신 블록','Open User Communication의 연결 관리와 수신을 결합합니다. 완료 플래그와 수신 길이를 함께 봅니다.',[p('EN_R','BOOL','수신 허용'),p('CONT','BOOL','연결 관리'),p('LEN','UINT/UDINT (CPU·버전 확인)','수신 길이'),p('CONNECT','VARIANT 등','연결 기술 정보'),p('DATA','VARIANT','수신 영역'),p('RCVD_LEN','UDINT (V20 통합 도움말)','수신된 바이트 수'),...busy],'Done',recv,['ADHOC·고정 길이·프로토콜별 데이터 전달 규칙 및 수신 버퍼 용량이 다릅니다.'],['OUC','TCP','receive']);
  comm('MB_CLIENT','Modbus TCP 클라이언트','Modbus TCP 서버에 요청하고 응답을 받는 비동기 명령어입니다.',[p('REQ','BOOL','Modbus 요청(레벨 제어)'),p('DISCONNECT','BOOL','연결 제어'),p('MB_MODE','USINT','요청 방식'),p('MB_DATA_ADDR','UDINT','요청 데이터 주소'),p('MB_DATA_LEN','UINT','비트 또는 워드 단위 길이'),p('MB_DATA_PTR','VARIANT','데이터 버퍼'),p('CONNECT','VARIANT','연결 데이터'),...busy],'Done',mb+'mb_client-communicate-using-profinet-as-modbus-tcp-client-instruction',['라이브러리 V4.0 이후 CONNECT 형태가 사용되며 구형 라이브러리의 CONNECT_ID/IP_OCTET_x와 구별합니다. 기능 23 등은 별도 입력이 있을 수 있습니다.'],['Modbus','client','모드버스']);
  comm('MB_SERVER','Modbus TCP 서버','클라이언트의 Modbus TCP 요청을 처리하고 응답하는 명령어입니다.',[p('DISCONNECT','BOOL','연결 제어'),p('CONNECT','VARIANT','연결 데이터'),p('MB_HOLD_REG','VARIANT','홀딩 레지스터 영역'),p('NDR','BOOL','클라이언트에 의해 새 데이터가 기록됨'),p('DR','BOOL','클라이언트가 데이터 읽음'),...outStatus],'Ndr',mb+'mb_server-communicate-using-profinet-as-modbus-tcp-server-instruction',['서버로 노출되는 데이터 범위는 버전에 따라 달라질 수 있습니다. 임의 네트워크에 노출하거나 실제 I/O를 예제로 연결하지 않습니다.'],['Modbus','server','모드버스']);
  const pgParams = write=>[p('REQ','BOOL','요청 상승 에지'),p('ID','CONN_PRG (WORD)','S7 연결 식별자'),p('ADDR_1','REMOTE','상대 CPU 영역 참조'),p(write?'SD_1':'RD_1','VARIANT (S7-1200)','로컬 데이터 영역'),p(write?'DONE':'NDR','BOOL','성공 결과'),...outStatus];
  comm('PUT','상대 CPU 데이터 기록','S7 연결을 통해 상대 CPU의 지정 데이터 영역에 값을 쓰는 명령어입니다.',pgParams(true),'Done',pg,['기기 접근 정책을 변경하거나 쓰기를 시도하지 않습니다. 상대 영역과 로컬 영역의 허용 타입·길이는 명령어 버전별 문서 참조.'],['S7 communication','write']);
  comm('GET','상대 CPU 데이터 읽기','S7 연결을 통해 상대 CPU의 데이터 영역에서 값을 읽는 명령어입니다.',pgParams(false),'Ndr',pg,['접근 권한이 있는 승인된 구성에서만 사용되며, 상대 영역과 로컬 영역의 길이·타입을 맞춰야 합니다. PUT의 DONE과 달리 GET의 성공은 NDR입니다.'],['S7 communication','read']);
  window.PLC_INSTRUCTIONS = {categories,items,description:'개별 PLC 및 펌웨어에서 명령어 이름·파라미터·형식이 다를 수 있습니다. 예시는 모의 데이터 학습용이며 실제 설비에 다운로드하지 않습니다.',sources:categories.flatMap(c=>c.sources)};
})();
