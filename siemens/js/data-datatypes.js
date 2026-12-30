/* STEP 7 V20/V21 공식 기술 문서 기반의 한국어 데이터 타입 사전 */
(() => {
  'use strict';
  const doc = 'https://docs.tia.siemens.cloud/r/en-us/v20/data-types/';
  const overview = doc + 'overview-of-the-valid-data-types';
  const overview21 = 'https://docs.tia.siemens.cloud/r/en-us/v21/data-types/overview-of-the-valid-data-types';
  const comparison = 'https://support.industry.siemens.com/cs/attachments/109797648/s71500_compare_table_en.pdf';
  const time1200 = 'https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/plc-concepts/data-types/time-and-date-data-types';
  const categories = [
    ['bit','🔵','비트','참과 거짓을 다루는 논리 값.',overview],
    ['integer','🔢','정수형·비트열','부호 있는 정수, 부호 없는 정수 및 비트 패턴.',overview],
    ['float','📐','실수형','IEEE 754 부동소수점 수의 표현.',doc+'floating-point-numbers/real'],
    ['string','🔤','문자·문자열','문자와 가변 길이 문자열의 표현.',doc+'character-strings/character-strings/string'],
    ['time','⏱️','시간·날짜','경과 시간, 날짜와 시각을 표현하는 타입.',time1200],
    ['composite','📦','복합 타입','여러 데이터를 하나로 묶는 자료형.',overview]
  ].map(([id,icon,title,description,source]) => ({id,icon,title,name:title,description,source,sources:[{title:'Siemens STEP 7 공식 도움말',url:source}]}));
  const cpus = (modernOnly=false,legacyAnd1500=false) => ({
    'S7-1200':!legacyAnd1500,
    'S7-1200 G2':!legacyAnd1500,
    'S7-1500':true,
    'S7-300':!modernOnly,
    'S7-400':!modernOnly
  });
  const items=[];
  const versionNote='STEP 7 V20/V21 지원 표 기준이며 실제 CPU·펌웨어·사용 영역별 제한은 해당 기종 공식 문서로 확인합니다.';
  const typeNotes = {
    all: cpus(),
    modern:cpus(true),
    legacyDt:cpus(false,true)
  };
  function add(name,category,korean,size,sizeBytes,range,description,example,notes,supportedCPU=typeNotes.all,source=overview,keywords=[]) {
    items.push({id:name,key:name,name,category,korean,size,sizeBytes,range,description,example,notes:[...notes,versionNote],supportedCPU:{...supportedCPU},source,sourceUrl:source,sources:[{title:'Siemens STEP 7 공식 도움말',url:source},{title:'STEP 7 V21 CPU별 지원 표',url:overview21}],keywords:[name,korean,...keywords]});
  }
  add('BOOL','bit','논리형','1비트(논리 크기)',0.125,'FALSE / TRUE','두 상태를 표현하며 논리 연산이나 비교 결과에 사용합니다.',
    '// 모의 BOOL 태그 예시\n#demoReady := TRUE;\n#demoResult := NOT #demoReady;',
    ['1비트는 논리값 폭입니다. 실제 메모리 배치·정렬에 따라 BOOL 하나가 차지하는 영역은 달라질 수 있습니다.'],typeNotes.all,overview,['bit','불리언']);
  add('SINT','integer','8비트 부호 정수','1바이트',1,'-128 ~ 127','작은 범위의 음수와 양수 정수를 다룹니다.',
    '// SINT 선언 태그\n#demoSmall := SINT#-12;',
    ['값의 허용 범위를 넘는 대입·연산을 피합니다. S7-300/400에서는 직접 지원되지 않는 타입입니다.'],typeNotes.modern,overview,['signed','정수']);
  add('INT','integer','16비트 부호 정수','2바이트',2,'-32,768 ~ 32,767','작업용 수치나 작은 정수 계산에 사용하는 일반 정수형입니다.',
    '#demoValue := INT#123;',
    ['음수도 저장할 수 있습니다. 계산 결과가 범위를 넘을 수 있으면 DINT 등을 고려합니다.'],typeNotes.all,overview,['signed','정수']);
  add('DINT','integer','32비트 부호 정수','4바이트',4,'-2,147,483,648 ~ 2,147,483,647','INT보다 넓은 범위의 정수값을 저장합니다.',
    '#demoValue := DINT#100000;',
    ['통신에서 4바이트 값의 워드·바이트 순서는 상대 기기의 규격으로 확인합니다.'],typeNotes.all,overview,['double integer','정수']);
  add('USINT','integer','8비트 부호 없는 정수','1바이트',1,'0 ~ 255','음수를 표현하지 않는 한 바이트 정수입니다.',
    '#demoValue := USINT#200;',
    ['음수는 저장할 수 없고 BYTE와는 의미가 구분됩니다.'],typeNotes.modern,overview,['unsigned']);
  add('UINT','integer','16비트 부호 없는 정수','2바이트',2,'0 ~ 65,535','음수 없이 16비트 범위를 사용하는 정수입니다.',
    '#demoValue := UINT#50000;',
    ['INT로 표현 가능한 양수 범위는 UINT보다 작습니다.'],typeNotes.modern,overview,['unsigned']);
  add('UDINT','integer','32비트 부호 없는 정수','4바이트',4,'0 ~ 4,294,967,295','큰 양수 범위의 카운트나 길이 값에 적합한 타입입니다.',
    '#demoValue := UDINT#3000000000;',
    ['DINT 등으로 좁혀 옮길 때 범위 초과에 유의합니다.'],typeNotes.modern,overview,['unsigned']);
  add('BYTE','integer','8비트 비트열','1바이트',1,'16#00 ~ 16#FF (0 ~ 255의 비트 패턴)','8개의 비트로 구성된 패턴을 저장합니다.',
    '#demoMask := B#16#0F;',
    ['BYTE는 산술용 부호 없는 정수 USINT와 구분되는 비트열입니다.'],typeNotes.all,overview,['bit string','byte','hex']);
  add('WORD','integer','16비트 비트열','2바이트',2,'16#0000 ~ 16#FFFF (0 ~ 65,535의 비트 패턴)','16비트 상태 코드 및 비트 마스크에 쓰입니다.',
    '#demoStatus := W#16#7000;',
    ['WORD를 INT와 숫자로 동일하게 해석하면 상위 비트에 따라 의미가 달라질 수 있습니다.'],typeNotes.all,overview,['status','hex','비트']);
  add('DWORD','integer','32비트 비트열','4바이트',4,'16#00000000 ~ 16#FFFFFFFF (0 ~ 4,294,967,295)','32비트 상태 또는 비트값의 표현에 사용합니다.',
    '#demoMask := DW#16#0000FFFF;',
    ['DWORD와 DINT·REAL은 크기가 같지만 자료형 해석이 다릅니다.'],typeNotes.all,overview,['double word','비트']);
  add('REAL','float','단정밀도 실수형','4바이트',4,'정규 유한값: ±(1.175495E-38 ~ 3.402823E+38), 0 포함','IEEE 754 단정밀도 표현이며 STEP 7 도움말은 약 6자리 정밀도로 설명합니다.',
    '#demoReal := REAL#12.345;',
    ['소수의 이진 표현 오차가 존재합니다. 반올림 오차·비정상 수치·오버플로 가능성을 확인합니다.','표시한 범위는 정규 유한값 중심이며 비정규값 처리 방식은 CPU별로 확인합니다.'],typeNotes.all,doc+'floating-point-numbers/real',['float','single','실수']);
  add('LREAL','float','배정밀도 실수형','8바이트',8,'정규 유한값: ±(2.2250738585E-308 ~ 1.7976931349E+308), 0 포함','IEEE 754 배정밀도이며 STEP 7 도움말은 약 15자리 정밀도로 설명합니다.',
    '#demoDouble := LREAL#12.3456789012345;',
    ['S7-1200/1500 및 S7-1200 G2의 지원 여부는 공식 표를 참고합니다. S7-300/400의 일반 데이터 타입 표에서는 미지원입니다.','반올림 오차가 완전히 사라지는 것은 아닙니다.'],typeNotes.modern,doc+'floating-point-numbers/lreal-s7-1200-s7-1500',['double','float','REAL']);
  add('CHAR','string','한 글자','1바이트',1,'8비트 문자 코드(0 ~ 255)','문자 코드 한 개를 저장하는 타입입니다. 화면에 표시되는 글자는 문자 코드 체계에 영향을 받습니다.',
    "#demoChar := 'A';",
    ['모든 언어의 문자를 CHAR 한 개로 저장할 수 있는 것은 아닙니다. 다국어 표시는 WCHAR/WSTRING 등의 지원 여부를 확인합니다.'],typeNotes.all,overview,['character','ascii']);
  add('STRING','string','문자열','최대 길이 n + 2바이트',null,'0 ~ 254자(선언 길이 이내)','여러 CHAR를 순서대로 저장합니다. 선언 최대 길이와 실제 글자 수를 표현하는 헤더가 존재합니다.',
    "// 인터페이스에서 demoText : STRING[20] 선언\n#demoText := 'HELLO';",
    ['STRING은 최대 길이와 현재 길이용 2바이트 헤더가 있습니다.','통신에서 일반적인 널 종료 문자열과 같은 배치로 가정하지 않습니다.'],typeNotes.all,doc+'character-strings/character-strings/string',['text','문자']);
  add('WSTRING','string','유니코드 문자열','2n + 4바이트',null,'기본 최대 254자, 명시적 최대 16,382자(사용 영역별 별도 제한)','WCHAR의 연속값을 저장하며 일반 STRING과 다른 폭과 헤더를 사용합니다.',
    "// 인터페이스에서 demoWide : WSTRING[20] 선언\n#demoWide := WSTRING#'안녕하세요';",
    ['헤더는 2워드이며, n은 선언된 최대 길이입니다.','문자 수는 WCHAR 단위로 이해하고, 모든 Unicode 코드포인트나 표시 글자가 동일한 단위라고 가정하지 않습니다. 일부 인터페이스는 별도 길이 한도가 있습니다.'],typeNotes.modern,doc+'character-strings/character-strings/wstring-s7-1200-s7-1500',['unicode','한글','wide']);
  add('TIME','time','경과 시간','4바이트',4,'-2,147,483,648 ~ 2,147,483,647 ms','밀리초 단위의 부호 있는 시간 길이입니다. 날짜나 시각은 저장하지 않습니다.',
    '#demoDelay := T#2s500ms;',
    ['약 ±24.85일 범위이며 타이머 PT의 허용 범위는 데이터 자체의 범위와 다를 수 있습니다.'],typeNotes.all,time1200,['timer','duration','밀리초']);
  add('DATE','time','날짜','2바이트',2,'1990-01-01 ~ 2169-06-06 (STEP 7 일반 자료형 표)','기준일 1990-01-01부터의 날짜를 표현하는 부호 없는 일수입니다.',
    '#demoDate := D#2025-12-25;',
    ['S7-1200 V20 CPU 매뉴얼에는 상한이 2168-12-31로 명시된 판본도 있습니다. 모든 CPU에서 동일 상한을 보장하지 않으므로 모델별 문서를 우선 확인합니다.'],typeNotes.all,doc+'date-and-time/date',['calendar','일자']);
  add('TOD','time','하루 시각(TIME_OF_DAY)','4바이트',4,'00:00:00.000 ~ 23:59:59.999','자정 이후 경과한 밀리초로 하루 중 시각만 나타냅니다.',
    '#demoTimeOfDay := TOD#12:30:00.000;',
    ['TOD에 날짜나 시간대 정보는 포함되지 않습니다. 일자 경계 계산은 별도로 처리합니다.'],typeNotes.all,time1200,['TIME_OF_DAY','시각','time of day']);
  add('DT','time','날짜와 시각(DATE_AND_TIME)','8바이트',8,'1990-01-01 00:00:00.000 ~ 2089-12-31 23:59:59.999','BCD 형식으로 날짜와 시각을 묶은 자료형입니다.',
    '#demoDateTime := DT#2025-12-25-12:30:00.000;',
    ['STEP 7 V21 지원 표에서 S7-1200 및 S7-1200 G2는 DT 미지원입니다. 해당 기종은 지원되는 DTL 등을 사용합니다.','8바이트 정수로 단순 해석하거나 DTL과 메모리 배치가 같다고 가정하지 않습니다.'],typeNotes.legacyDt,doc+'date-and-time/date_and_time-date-and-time-of-day',['DATE_AND_TIME','BCD']);
  add('DTL','time','날짜와 시각 구조체(Date and Time Long)','12바이트',12,'1970-01-01 00:00:00.0 ~ 2262-04-11 23:47:16.854775807','연·월·일·요일 및 시각의 구성 요소를 포함한 구조체 타입입니다.',
    '#demoDateTimeLong := DTL#2025-12-25-12:30:00.0;',
    ['나노초 필드를 지원하더라도 실제 CPU 시계의 분해능이 반드시 나노초인 것은 아닙니다.','시간대와 UTC 변환은 시계 읽기 함수 및 설정에 따라 확인합니다.'],typeNotes.modern,doc+'date-and-time/dtl-s7-1200-s7-1500',['Date and Time Long','타임스탬프']);
  add('ARRAY','composite','배열','원소 수 × 원소 크기 기준(배치 확인)',null,'선언한 인덱스 구간','동일한 자료형을 여러 개 묶고 인덱스로 원소를 참조합니다.',
    '// demoValues : ARRAY[0..4] OF INT;\n#demoValues[2] := INT#42;',
    ['배열의 첫 인덱스가 항상 0은 아닙니다. 실제 메모리 크기는 BOOL 포장 및 접근 모드 등의 영향을 받습니다.','변수 인덱스를 사용할 때는 선언한 경계를 먼저 검증합니다.'],typeNotes.all,overview,['배열','index']);
  add('STRUCT','composite','구조체','멤버 크기 합 기준(패딩 포함 가능)',null,'멤버의 자료형에 따름','서로 다른 타입의 변수들을 이름 있는 필드로 묶습니다.',
    '// demoSample : STRUCT\n//   Code : INT;\n//   Value : REAL;\n// END_STRUCT;\n#demoSample.Code := INT#1;',
    ['멤버의 정렬·패딩과 블록 접근 방식에 따라 실제 오프셋이 달라질 수 있습니다.'],typeNotes.all,overview,['structure','record']);
  add('UDT','composite','사용자 정의 PLC 데이터 타입','구조체 정의·정렬에 따라 다름',null,'정의된 멤버의 자료형에 따름','공통 데이터 구조를 PLC data type으로 정의해 여러 태그나 데이터 블록에서 재사용합니다.',
    '// TIA PLC data types에서 DemoRecord 정의\n// 멤버: Code : INT; Value : REAL;\n// 해당 타입으로 demoRecord를 선언한 뒤\n#demoRecord.Code := INT#3;',
    ['프로젝트에서 타입을 변경하면 이를 참조하는 블록·시각화·통신 상대 자료형의 영향도 검토합니다.'],typeNotes.all,overview,['PLC data type','user defined type']);
  const bitsLabel = items.find(x=>x.name==='BYTE');
  const comparisons = {
    title:'주요 데이터 타입 표현·저장 비교 (18행)',
    columns:['자료형','논리 크기/기본 크기','허용 범위 또는 표현','선택 기준'],
    rows:[
      ['BOOL','1비트','FALSE / TRUE','논리 상태'],
      ['SINT','1바이트','−128 ~ 127','작은 부호 정수'],
      ['INT','2바이트','−32,768 ~ 32,767','일반 정수'],
      ['DINT','4바이트','−2,147,483,648 ~ 2,147,483,647','넓은 범위 정수'],
      ['USINT','1바이트','0 ~ 255','양수 정수'],
      ['UINT','2바이트','0 ~ 65,535','양수 정수'],
      ['UDINT','4바이트','0 ~ 4,294,967,295','큰 양수 정수'],
      ['BYTE / WORD / DWORD','1 / 2 / 4바이트','8 / 16 / 32비트 패턴','비트 마스크 및 상태 코드'],
      ['REAL','4바이트','정규 유한값 최대 약 ±3.40E+38','약 6자리 정밀도'],
      ['LREAL','8바이트','정규 유한값 최대 약 ±1.79E+308','약 15자리 정밀도'],
      ['CHAR','1바이트','한 문자 코드','문자 하나'],
      ['STRING','n + 2바이트','최대 254자','문자열'],
      ['WSTRING','2n + 4바이트','기본 254 / 명시적 최대 16,382자','유니코드 문자열'],
      ['TIME','4바이트','INT32 밀리초','경과 시간'],
      ['DATE','2바이트','1990-01-01 이후 일수(기종별 상한 확인)','날짜'],
      ['TOD','4바이트','00:00:00.000 ~ 23:59:59.999','하루 중 시각'],
      ['DT','8바이트','1990 ~ 2089, BCD 날짜·시각','S7-300/400 및 S7-1500'],
      ['DTL','12바이트','1970 ~ 2262, 구조체','S7-1200/G2 및 S7-1500']
    ],
    note:'복합 타입의 크기는 정의·정렬에 의존하므로 카드에서 따로 비교합니다. BYTE/WORD/DWORD는 하나로 묶었습니다. 표는 논리 폭 기준이며 실제 PLC 메모리 오프셋을 뜻하지 않습니다.'
  };
  const tips = [
    {icon:'🔎',title:'정수 범위를 먼저 설계',desc:'원본뿐 아니라 중간 계산값이 데이터 타입의 범위를 넘지 않는지 확인합니다.'},
    {icon:'🧮',title:'실수 비교에 오차 고려',desc:'소수 연산의 반올림 오차를 이해하고 비교 허용오차는 업무 조건에 맞춰 정의합니다.'},
    {icon:'📐',title:'자료형과 바이트 배치 구분',desc:'BYTE, INT, REAL은 크기가 같아도 의미가 다를 수 있습니다. 통신에서는 상대 기기 표현과 데이터 맵을 확인합니다.'},
    {icon:'🗂️',title:'구조체를 공통 정의',desc:'UDT로 공통 데이터 스키마를 관리하면 개별 태그의 중복 선언을 줄일 수 있습니다.'},
    {icon:'⏱️',title:'기간과 시각을 분리',desc:'TIME은 기간이며 TOD·DATE·DTL은 다른 개념입니다. 날짜 경계와 시간대 처리도 별도로 확인합니다.'},
    {icon:'🔄',title:'CPU 세대와 인터페이스 확인',desc:'S7-300/400과 1200/1500의 지원 타입은 달라질 수 있고, 기본/최적화 블록의 메모리 정렬도 다릅니다.'}
  ];
  window.PLC_DATATYPES={categories,items,comparisons,tips,description:'요청 목록의 23종을 모두 제공하며, 지원 표는 V20/V21 기준입니다. 실제 메모리 배치는 CPU별 공식 문서를 우선 확인합니다.',sources:[{title:'STEP 7 V20 유효 데이터 타입 표',url:overview},{title:'STEP 7 V21 유효 데이터 타입 표',url:overview21},{title:'SIMATIC S7 공식 비교표',url:comparison}]};
})();
