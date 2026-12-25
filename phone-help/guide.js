'use strict';
const samsung = 'https://www.samsungsvc.co.kr/solution/';
const g = (id, cat, title, desc, keywords, src, note, steps) => ({ id, cat, title, desc, keywords, src, note, steps });
const guides = [
  g('alarm', 'galaxy', '알람 시계 맞추기', '아침에 일어날 알람을 새로 맞추고 싶을 때', '알람 시계 알림 소리 진동 시간', 'https://www.samsungsvc.co.kr/', '알람은 ‘시계’ 앱에서 만들어요. 소리가 안 들리면 알람 음량도 따로 확인하세요.', [
    ['시계 앱을 열어요', '홈 화면이나 앱 목록에서 초록색 시계 모양의 ‘시계’ 앱을 눌러요.', '시계', '전화|시계|카메라'],
    ['알람 탭에서 + 버튼을 눌러요', '화면 아래쪽 알람 탭에서 + 버튼을 눌러 새 알람을 만들어요.', '알람', '알람 목록|＋ 버튼|알람 추가'],
    ['시간을 정하고 저장해요', '시와 분을 고른 뒤 ‘저장’을 눌러요. 알람 소리·진동·다시 울림도 이 화면에서 정할 수 있어요.', '알람 시간 설정', '시·분 고르기|저장|취소']
  ]),
  g('sms', 'galaxy', '문자 보내기', '가족이나 지인에게 문자를 새로 보내고 싶을 때', '문자 메시지 문자보내기 메세지 보내기', 'https://www.samsungsvc.co.kr/', '받는 사람 번호를 누르기 전에 이름과 번호가 맞는지 한 번 확인하세요.', [
    ['메시지 앱을 열어요', '파란색 말풍선 모양의 메시지 앱을 눌러요.', '메시지', '전화|메시지|카메라'],
    ['새 메시지에서 받는 사람을 골라요', '＋ 버튼을 누르고 연락처에서 받는 사람을 고르거나 번호를 직접 입력해요.', '받는 사람', '받는 사람 추가|연락처에서 고르기|번호 입력'],
    ['내용을 쓰고 보내요', '보낼 내용을 쓰고 종이비행기 모양의 보내기 버튼을 눌러요.', '메시지 입력창', '메시지 입력|보내기|＋ 첨부']
  ]),
  g('sound', 'galaxy', '소리 크기 조절하기', '벨소리나 알림 소리가 너무 작거나 클 때', '소리 볼륨 음량 벨소리 알림소리 무음', 'https://www.samsungsvc.co.kr/', '전화가 와도 소리가 안 나면 ‘방해 금지’나 무음 모드가 켜져 있는지도 확인하세요.', [
    ['볼륨 버튼을 눌러요', '폰 옆면의 볼륨 버튼을 누르면 화면에 소리 크기 막대가 나타나요.', '볼륨 막대', '측면 버튼|옆면 음량 버튼|화면'],
    ['설정에서 소리를 열어요', '톱니바퀴 설정 앱을 열고 ‘소리 및 진동’을 눌러요.', '설정', '알림|소리 및 진동|방해 금지'],
    ['벨소리와 알림 소리를 맞춰요', '벨소리 볼륨과 알림 볼륨 막대를 손가락으로 끌어 알맞게 맞춰요.', '소리 및 진동', '진동 세기|벨소리 볼륨|알림 볼륨']
  ]),
  g('app', 'galaxy', '앱 삭제하기', '더 이상 쓰지 않는 앱을 지우고 싶을 때', '앱 삭제 제거 지우기 정리', 'https://www.samsungsvc.co.kr/', '기본 앱은 삭제가 안 될 수 있어요. 이때는 ‘사용 중지’를 선택할 수 있어요.', [
    ['앱 목록을 열어요', '홈 화면에서 위로 밀어 앱 목록을 열어요.', '앱 목록', '설정|홈 화면을 위로 밀기|검색'],
    ['지울 앱을 길게 눌러요', '지우고 싶은 앱 아이콘을 1~2초 길게 눌러요.', '앱 아이콘', '한 번 짧게 누르기|1~2초 길게 누르기|앱 정보'],
    ['삭제를 누르고 확인해요', '메뉴에서 ‘삭제’를 누르고, 확인 창에서 ‘확인’(기종에 따라 ‘삭제’)을 한 번 더 눌러요.', '앱 메뉴', '사용 중지|삭제 → 확인|앱 정보']
  ]),
  g('kakao-text', 'kakao', '카톡 글씨 크게 하기', '카카오톡 글씨만 따로 크게 보고 싶을 때', '카톡 글씨 글자 크기 폰트 카카오톡', 'https://www.samsungsvc.co.kr/', '카카오톡은 폰 설정과 따로 자체 글씨 크기를 조절할 수 있어요.', [
    ['카톡 설정을 열어요', '카카오톡 오른쪽 위 톱니바퀴 모양 설정을 눌러요.', '카카오톡', '친구|오른쪽 위 설정 톱니바퀴|채팅'],
    ['화면 설정을 찾아요', '설정 목록에서 ‘화면’ 또는 ‘채팅방 설정’을 눌러요.', '설정', '프로필|화면|채팅방'],
    ['글씨 크기를 키워요', '‘글자 크기’에서 ‘크게’ 또는 ‘아주 크게’를 골라요. 채팅방에 바로 적용돼요.', '화면', '보통|크게 또는 아주 크게|작게']
  ]),
  g('kakao-save', 'kakao', '카톡 사진 저장하기', '카톡으로 받은 사진을 폰 갤러리에 남기고 싶을 때', '카톡 사진 저장 다운로드 갤러리 받은사진', 'https://www.samsungsvc.co.kr/', '저장한 사진은 갤러리의 ‘다운로드’나 ‘카카오톡’ 폴더에서 볼 수 있어요.', [
    ['채팅방에서 사진을 열어요', '받은 사진을 가볍게 한 번 눌러 크게 열어요.', '채팅방', '메시지|받은 사진|입력창'],
    ['저장 버튼을 눌러요', '화면 아래쪽의 ‘저장’ 버튼을 눌러요. 사진이 폰 갤러리에 저장돼요.', '사진 보기', '공유|저장|삭제'],
    ['갤러리에서 확인해요', '갤러리 앱을 열어 ‘다운로드’ 또는 ‘카카오톡’ 폴더에서 사진을 확인해요.', '갤러리', '사진|앨범 > 다운로드·카카오톡 폴더|메뉴']
  ]),
  g('call', 'galaxy', '전화 걸기', '가족이나 지인에게 전화를 걸고 싶을 때', '전화걸기 통화 전화번호 연락처 키패드', 'https://www.samsungsvc.co.kr/', '전화번호를 누르기 전에 받는 사람이 맞는지 화면 위 이름을 확인하세요.', [
    ['전화 앱을 열어요', '초록색 전화기 모양의 전화 앱을 눌러요.', '전화', '메시지|전화|카메라'],
    ['번호를 누르거나 연락처를 골라요', '키패드에서 번호를 직접 누르거나, 연락처에서 걸고 싶은 사람을 찾아요.', '키패드 · 연락처', '최근 기록|키패드에서 번호 입력|연락처에서 찾기'],
    ['초록색 전화 버튼을 눌러요', '번호가 맞는지 한 번 보고 초록색 전화 버튼을 눌러요. 끊을 때는 빨간 버튼을 눌러요.', '통화 화면', '받는 사람 이름|초록색 통화 버튼|빨간색 종료 버튼']
  ]),
  g('camera', 'galaxy', '사진 찍기', '지금 보이는 장면을 사진으로 남기고 싶을 때', '카메라 사진찍기 촬영 사진촬영', 'https://www.samsungsvc.co.kr/', '찍은 사진은 갤러리 앱에서 바로 확인할 수 있어요.', [
    ['카메라 앱을 열어요', '카메라 모양의 앱을 눌러요. 잠금 화면에서도 카메라 아이콘을 눌러 열 수 있어요.', '카메라', '갤러리|카메라|설정'],
    ['찍고 싶은 곳을 화면에 담아요', '폰을 두 손으로 잡고 찍고 싶은 장면이 화면 안에 들어오게 해요.', '카메라 화면', '찍을 장면|화면 가운데|손가락으로 화면을 눌러 초점 맞추기'],
    ['하얀 동그라미 버튼을 눌러요', '화면 아래 가운데 하얀 동그라미를 눌러 사진을 찍어요. 찍은 사진은 왼쪽 아래 작은 사진에서 볼 수 있어요.', '촬영 버튼', '찍은 사진 미리보기|하얀 동그라미|화면 전환']
  ]),
  g('text', 'galaxy', '글씨 크게 하기', '문자와 메뉴 글씨가 작아서 보기 힘들 때', '글자 폰트 폰트크기 시력 확대 화면설정', samsung + '36557', '일부 앱은 앱 안에서 글씨 크기를 별도로 조절해요.', [
    ['설정에서 디스플레이를 열어요', '톱니바퀴 모양의 설정 앱을 열고 디스플레이를 눌러요.', '설정', '알림|디스플레이|배경화면'],
    ['글자 크기 메뉴를 열어요', '글자 크기와 스타일 또는 비슷한 이름을 찾아요.', '디스플레이', '화면 밝기|글자 크기와 스타일|화면 크게/작게'],
    ['동그라미를 오른쪽으로 옮겨요', '아래 글자 크기 막대의 동그라미를 오른쪽으로 옮겨, 예시 글씨가 편하게 보이는지 확인해요.', '글자 크기와 스타일', '미리보기|글자 크기  작게  ─●─  크게|글꼴']
  ]),
  g('wifi', 'galaxy', '와이파이 연결하기', '집이나 카페에서 와이파이를 쓰고 싶을 때', '와이파이 wifi 인터넷 무선 연결 비밀번호', samsung + '39137', '와이파이 이름이 비슷하면 관리자에게 정확한 이름을 확인하세요. 저장한 비밀번호를 다른 사람에게 보내지 않아도 돼요.', [
    ['설정에서 연결을 눌러요', '설정 앱을 열고 연결을 눌러요.', '설정', '소리 및 진동|연결|알림'],
    ['Wi-Fi를 켜요', 'Wi-Fi 메뉴에 들어가 스위치가 꺼져 있으면 켜요.', '연결', '블루투스|Wi-Fi|비행기 탑승 모드'],
    ['이름을 선택해 연결해요', '연결할 와이파이 이름을 누르고, 필요한 경우 비밀번호를 넣은 뒤 연결을 눌러요. 해당 이름 밑에 연결됨이 보이면 됐어요.', 'Wi-Fi', '주변 네트워크|원하는 Wi-Fi 이름|기타 네트워크']
  ]),
  g('capture', 'galaxy', '화면 캡처하기', '지금 보이는 화면을 사진처럼 남기고 싶을 때', '스크린샷 스샷 화면찍기 캡쳐 캡처 저장', samsung + '40583', '은행 앱 등 일부 화면은 보안 때문에 캡처할 수 없어요. 개인정보가 보이는 화면을 다른 사람에게 보내기 전에 확인하세요.', [
    ['남기고 싶은 화면을 열어요', '사진처럼 저장하고 싶은 화면을 먼저 열어두세요.', '찍을 화면', '예: 지도 화면|남기고 싶은 내용|화면 아래 메뉴'],
    ['옆면 버튼 두 개를 짧게 눌러요', '휴대전화 옆의 음량 내리기 버튼과 측면 버튼을 함께 짧게 눌렀다 떼요. 오래 누르지 않아요.', '휴대전화 옆면', '음량 올리기|음량 내리기 + 측면 버튼|손을 바로 떼기'],
    ['갤러리에서 사진을 찾아요', '갤러리 앱의 앨범에서 스크린샷을 열어요. 기종에 따라 최근 사진에서도 보여요.', '갤러리 · 앨범', '카메라|스크린샷|다운로드']
  ]),
  g('block', 'galaxy', '원하지 않는 번호 차단하기', '특정 번호의 전화를 받지 않으려 할 때', '스팸 전화번호 수신차단 통화 해제', samsung + '34480', '실수로 차단했다면 수신 차단 목록에서 해당 번호만 지우면 돼요. 중요한 전화번호인지 먼저 확인하세요.', [
    ['전화 앱의 설정으로 가요', '전화 앱 오른쪽 위 점 3개를 누르고 설정을 선택해요.', '전화 · 더보기', '최근 기록|설정|기타 메뉴'],
    ['수신 차단을 열어요', '수신 차단 또는 전화번호 차단이라고 적힌 메뉴를 눌러요.', '통화 설정', '통화 알림|수신 차단|벨소리'],
    ['차단할 번호만 추가해요', '차단할 번호를 한 번 더 확인한 뒤 입력하고 더하기 버튼을 눌러요.', '수신 차단', '차단할 전화번호 입력|＋ 추가|차단된 번호 목록']
  ]),
  g('restore', 'galaxy', '지운 사진 되살리기', '갤러리에서 방금 사진을 삭제했을 때', '사진복원 사진삭제 휴지통 잃어버린 사진', samsung + '36956', '휴지통에 사진이 없으면 이 방법으로 복원할 수 없어요. 휴지통 비우기는 누르지 마세요.', [
    ['갤러리 앱 메뉴를 열어요', '갤러리 앱에서 메뉴 버튼을 눌러요. 모델에 따라 화면 아래나 위에 있어요.', '갤러리', '사진|메뉴 ☰|앨범'],
    ['휴지통에 들어가요', '메뉴에서 휴지통을 찾고 되살릴 사진을 골라요.', '갤러리 메뉴', '설정|휴지통|기타 메뉴'],
    ['복원을 누른 뒤 갤러리를 확인해요', '선택한 사진이 맞는지 살펴보고 복원을 눌러요. 그런 다음 갤러리에서 찾아보세요.', '휴지통', '사진 선택|복원|삭제']
  ]),
  g('version', 'galaxy', '내 휴대폰 기종과 버전 보기', '가족이나 고객센터에 기종을 알려줄 때', '모델 번호 핸드폰 기종 안드로이드 oneui 버전', samsung + '39917', '도움을 받을 때는 모델명과 소프트웨어 버전만 알려줘도 충분한 경우가 많아요. IMEI나 일련번호는 공개 게시판에 올리지 마세요.', [
    ['설정 맨 아래로 내려가요', '톱니바퀴 모양의 설정 앱을 열고 아래쪽의 휴대전화 정보를 찾아요.', '설정', '접근성|휴대전화 정보|기타 정보'],
    ['모델명이나 모델 번호를 적어요', '휴대전화 정보 화면에서 모델명 또는 모델 번호를 확인해요.', '휴대전화 정보', '전화번호|모델명 · 모델 번호|소프트웨어 정보'],
    ['필요하면 소프트웨어 정보도 확인해요', '소프트웨어 정보에서 One UI 버전과 안드로이드 버전을 확인할 수 있어요.', '소프트웨어 정보', '빌드 번호|One UI 버전 · 안드로이드 버전|기타 정보']
  ]),
  g('battery', 'galaxy', '절전 모드 찾기', '배터리가 얼마 안 남았을 때', '배터리 전원 저전력 절전 모드', samsung + '1260763', '절전 모드에서는 백그라운드 앱이나 동기화가 제한될 수 있어요. 중요한 알림을 기다린다면 꺼두는 편이 좋아요.', [
    ['설정에서 배터리를 검색해요', '설정을 열고 위쪽 돋보기에서 배터리를 검색해요. 모델에 따라 디바이스 케어에 있어요.', '설정 · 검색', '검색어 입력|배터리|배터리 사용량'],
    ['절전 메뉴를 찾아요', '배터리 화면 안의 절전 모드 또는 절전을 눌러요.', '배터리', '배터리 사용량|절전 모드|충전 설정'],
    ['필요할 때 켜고, 나중에 같은 곳에서 꺼요', '스위치를 눌러 켜거나 꺼요. 화면의 설명에서 제한되는 기능도 읽어보세요.', '절전 모드', '설명|사용 스위치|제한되는 기능']
  ]),
  g('send-photo', 'kakao', '카톡으로 사진 보내기', '갤러리 사진을 가족에게 보내고 싶을 때', '카카오톡 카톡 사진 동영상 전송 첨부', 'https://talktips.kakao.com/easyread/content/40', '보내기 전에 채팅방 이름과 고른 사진을 확인하세요. 처음 사용하는 경우 앱에서 사진 접근 허용을 물어볼 수 있어요.', [
    ['보낼 사람의 채팅방을 열어요', '채팅방 이름을 확인한 뒤 글 쓰는 칸 옆의 더하기 버튼을 눌러요.', '카카오톡 채팅방', '대화 내용|＋ 입력 도구|메시지 입력'],
    ['앨범에서 사진을 골라요', '아래에 뜨는 도구에서 앨범을 누르고 보낼 사진을 선택해요.', '＋ 메뉴', '카메라|앨범|다른 도구'],
    ['보내기 또는 전송을 눌러요', '선택한 사진과 보내는 곳이 맞는지 한 번 더 본 뒤 보내요.', '사진 고르기', '선택한 사진|보내기 또는 전송|선택 다시 하기']
  ]),
  g('voice', 'kakao', '카톡으로 전화하기', '전화번호 없이 카톡 친구와 통화하고 싶을 때', '카톡 무료전화 통화 보이스톡 음성전화', 'https://talktips.kakao.com/easyread/content/51', '보이스톡은 인터넷을 이용해요. 모바일 데이터 요금제가 있다면 Wi-Fi 연결을 확인하세요.', [
    ['상대의 채팅방을 열어요', '통화할 사람이 맞는지 채팅방 이름을 먼저 확인해요.', '카카오톡 채팅방', '방 이름|＋ 입력 도구|메시지 입력'],
    ['통화하기 메뉴를 선택해요', '더하기 메뉴의 통화하기를 찾아 눌러요. 앱 버전에 따라 위쪽 전화 아이콘에 있을 수도 있어요.', '＋ 메뉴', '앨범|통화하기|다른 도구'],
    ['보이스톡을 눌러요', '영상이 필요 없으면 보이스톡을 선택해요. 처음 쓰면 마이크 접근을 물어볼 수 있어요.', '통화 방법 선택', '페이스톡 · 영상|보이스톡 · 음성|취소']
  ]),
  g('leave', 'kakao', '카톡 채팅방 나가기', '더 이상 보고 싶지 않은 채팅방을 정리할 때', '카톡 삭제 방나가기 단톡방 그룹 채팅방', 'https://talktips.kakao.com/easyread/content/55', '나가면 더는 기존 대화를 볼 수 없을 수 있어요. 알림만 불편하면 나가기 대신 방 알림을 끄는 게 좋아요.', [
    ['나갈 방을 열어요', '나가려는 방 이름을 확인한 뒤, 화면 위쪽의 채팅방 메뉴를 열어요.', '채팅방', '채팅방 이름|채팅방 메뉴 ☰|대화 내용'],
    ['나가기 메뉴를 찾아요', '메뉴 아래쪽의 나가기 아이콘이나 채팅방 나가기를 찾아요.', '채팅방 메뉴', '참여자|채팅방 나가기|채팅방 설정'],
    ['안내를 읽고 나갈지 결정해요', '나갈 방이 맞고 필요한 대화나 사진은 다른 곳에 남겼다면, 마지막으로 나가기를 눌러요.', '나가기 확인', '안내 문구|나가기|취소']
  ])
];

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const el = (tag, value, cls) => {
  const n = document.createElement(tag);
  if (value) n.textContent = value;
  if (cls) n.className = cls;
  return n;
};
let filter = 'all';
let guide = null;
let step = 0;
let completed = false;
const mark = (msg) => { $('#announce').textContent = msg; };
const norm = (v) => String(v).toLowerCase().replace(/\s+/g, '');
const catName = (c) => (c === 'galaxy' ? '갤럭시' : '카카오톡');

const guideOrder = ['text', 'kakao-text', 'send-photo', 'call', 'sound', 'wifi', 'kakao-save', 'camera', 'sms', 'alarm', 'voice', 'capture', 'restore', 'block', 'battery', 'app', 'version', 'leave'];
const guideIcon = { alarm: 'clock', sms: 'message', sound: 'sound', app: 'trash', 'kakao-text': 'type', 'kakao-save': 'download', call: 'phone', camera: 'camera', text: 'type', wifi: 'wifi', capture: 'photo', block: 'block', restore: 'restore', version: 'info', battery: 'battery', 'send-photo': 'send', voice: 'mic', leave: 'exit' };
function guideTile(x) {
  const a = el('a', null, 'card');
  a.href = '#' + x.id;
  const ic = el('span', null, 'card-ic');
  ic.setAttribute('aria-hidden', 'true');
  // Fixed, locally authored icon markup.
  ic.innerHTML = mockIcon(guideIcon[x.id] || 'gear');
  const txt = el('span', null, 'card-txt');
  txt.append(el('b', x.title), el('span', x.desc, 'card-desc'));
  a.append(ic, txt, el('span', '›', 'card-go'));
  return a;
}
function updateList() {
  const box = $('#guides');
  if (!box.childElementCount) {
    const sorted = guideOrder.map((id) => guides.find((x) => x.id === id)).filter(Boolean).concat(guides.filter((x) => !guideOrder.includes(x.id)));
    for (const [cat, label] of [['kakao', '카카오톡에서 하는 일'], ['galaxy', '폰 설정과 기본 앱']]) {
      const group = el('section', null, 'tile-group');
      group.append(el('h3', label, 'tile-head'));
      const grid = el('div', null, 'tiles');
      sorted.filter((x) => x.cat === cat).forEach((x) => grid.append(guideTile(x)));
      group.append(grid);
      box.append(group);
    }
  }
  const raw = $('#search').value.trim();
  const q = norm(raw);
  const out = $('#search-results');
  out.replaceChildren();
  $('#clear').hidden = !q;
  if (!q) { $('#count').textContent = ''; return; }
  const found = guides.filter((x) => norm(x.title + x.desc + x.keywords + catName(x.cat)).includes(q));
  $('#count').textContent = found.length ? found.length + '가지 안내를 찾았어요' : '찾은 안내가 없어요';
  found.forEach((x) => out.append(guideTile(x)));
  if (!found.length) out.append(el('p', '“사진”, “글씨”, “전화”처럼 짧게 적어 보세요.', 'no-result'));
}


/* Original example screens, not screenshots. Practice uses the controls below. */
const mockIcons = {
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10l2 2m0-14-2 2M7 17l-2 2"/><circle cx="12" cy="12" r="7"/>',
  wifi: '<path d="M2 9a16 16 0 0 1 20 0M5 13a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0"/><circle cx="12" cy="21" r="1"/>',
  display: '<rect x="4" y="4" width="16" height="12" rx="2"/><path d="M12 16v4m-4 0h8"/>',
  type: '<path d="M3 19 9 5l6 14M5 15h8m3 4 3-7 3 7m-5-2h4"/>',
  bell: '<path d="M6 10a6 6 0 0 1 12 0v5l2 2H4l2-2Zm4 10h4"/>',
  photo: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="15" cy="9" r="2"/><path d="m4 17 5-5 4 4 2-2 5 4"/>',
  camera: '<path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  network: '<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M9 11V8a3 3 0 1 1 6 0v3"/>'
};
function mockIcon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + mockIcons[name] + '</svg>';
}
const mockPin = '<i class="mock-pin">여기</i>';
function mockLine(icon, title, active = false, extra = '<span class="mock-chevron">›</span>') {
  return '<div class="mock-line' + (active ? ' mock-target' : '') + '">' + mockIcon(icon) + '<strong>' + title + '</strong>' + extra + (active ? mockPin : '') + '</div>';
}
function mockHead(title, right = '') {
  return '<div class="mock-head"><span>‹</span><strong>' + title + '</strong>' + right + '</div>';
}
function mockChatComposer(target) {
  return '<div class="mock-compose"><span class="mock-plus' + (target ? ' mock-target' : '') + '">' + mockIcon('plus') + (target ? mockPin : '') + '</span><span class="mock-input">메시지 입력</span></div>';
}
const mockChat = '<div class="mock-chat"><b>가족 채팅방</b><span>사진 보내줄래요?</span></div>';
const mockToggle = '<span class="mock-switch"><span></span></span>';
const mockShots = [
  '<svg class="mock-thumb" viewBox="0 0 72 58"><rect width="72" height="58" fill="#97c6e2"/><circle cx="52" cy="15" r="6" fill="#ffe28e"/><path d="M0 48 24 21 53 48 65 31 72 40v18H0z" fill="#547b63"/><path d="M0 49 24 38 49 57H0z" fill="#8ca76a"/></svg>',
  '<svg class="mock-thumb" viewBox="0 0 72 58"><rect width="72" height="58" fill="#f6d8c9"/><path d="M31 44V25m11 21V22m-11 20-7-7" stroke="#457953" stroke-width="3"/><circle cx="31" cy="22" r="10" fill="#f0938c"/><circle cx="45" cy="20" r="9" fill="#bd7084"/><path d="M22 43h30l-4 14H26z" fill="#a96d51"/></svg>',
  '<svg class="mock-thumb" viewBox="0 0 72 58"><rect width="72" height="58" fill="#d9e5dc"/><path d="M0 44h72v14H0z" fill="#abc197"/><path d="M19 41V26l17-13 17 13v15z" fill="#eead77"/><path d="m14 27 22-18 22 18" fill="none" stroke="#764b42" stroke-width="4"/><rect x="31" y="28" width="10" height="13" rx="1" fill="#825950"/></svg>'
].join('');
const phoneExamples = {
  text: [
    ['설정에서 디스플레이를 누르는 자리', mockHead('설정') + mockLine('wifi', '연결') + mockLine('bell', '알림') + mockLine('display', '디스플레이', true)],
    ['디스플레이 설정에서 글자 크기와 스타일을 누르는 자리', mockHead('디스플레이') + mockLine('display', '밝기') + mockLine('type', '글자 크기와 스타일', true) + mockLine('display', '화면 크게/작게')],
    ['글자 크기 막대의 동그라미를 오른쪽으로 움직이는 자리', mockHead('글자 크기와 스타일') + '<div class="mock-font-example">이렇게 보여요</div><div class="mock-slider mock-target"><strong>글자 크기</strong><div class="mock-track"><i></i></div><div class="mock-scale"><span>작게</span><span>크게 →</span></div>' + mockPin + '</div>']
  ],
  wifi: [
    ['설정에서 연결을 누르는 자리', mockHead('설정') + mockLine('wifi', '연결', true) + mockLine('bell', '알림') + mockLine('display', '디스플레이')],
    ['연결에서 Wi-Fi 메뉴와 스위치가 있는 자리', mockHead('연결') + mockLine('wifi', 'Wi-Fi', true, mockToggle) + mockLine('network', '블루투스') + mockLine('gear', '비행기 탑승 모드')],
    ['Wi-Fi 목록에서 연결하려는 이름을 누르는 자리', mockHead('Wi-Fi', mockToggle) + '<div class="mock-subhead">사용 가능한 네트워크</div>' + mockLine('network', '우리집 Wi-Fi (예시)', true) + mockLine('network', '다른 Wi-Fi')]
  ],
  'send-photo': [
    ['카카오톡 채팅방 입력창 왼쪽 더하기 버튼 자리', mockHead('가족 채팅방') + mockChat + mockChatComposer(true)],
    ['더하기 메뉴가 열렸을 때 앨범 버튼 자리', mockHead('가족 채팅방') + mockChat + mockChatComposer(false) + '<div class="mock-grid"><div class="mock-tool mock-target">' + mockIcon('photo') + '앨범' + mockPin + '</div><div class="mock-tool">' + mockIcon('camera') + '카메라</div></div>'],
    ['고른 사진을 확인한 뒤 보내기 버튼을 누르는 자리', mockHead('사진 선택', '<span class="mock-send mock-target">보내기' + mockPin + '</span>') + '<div class="mock-photo-grid">' + mockShots + '<span class="mock-count">1</span></div><div class="mock-subhead">사진 1장 선택됨</div>']
  ]
};
/* More original example screens (drawn here, not screenshots; no app logos). */
Object.assign(mockIcons, {
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  message: '<path d="M4 5h16v11H9l-5 4Z"/>',
  phone: '<path d="M5 3h4l2 5-3 2a11 11 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2Z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13"/>',
  download: '<path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8 11 8-4M8 13l8 4"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
  battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4M6 10h6v4H6z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.5"/>',
  block: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  dots: '<circle cx="12" cy="5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="19" r="1.3"/>',
  exit: '<path d="M14 4H5v16h9M10 12h10m-3-3 3 3-3 3"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4Z"/><path d="M16 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
  send: '<path d="m3 11 18-8-7 18-3-7Z"/><path d="m11 14 10-11"/>',
  folder: '<path d="M3 6h7l2 2h9v11H3Z"/>',
  apps: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  restore: '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4"/>'
});
const ex = {
  head: (title, right) => mockHead(title, right ? '<span class="mock-head-right">' + right + '</span>' : ''),
  apps(list, target) {
    return '<div class="mock-apps">' + list.map(([icon, label], i) => '<div class="mock-app' + (i === target ? ' mock-target' : '') + '"><span class="mock-app-ic">' + mockIcon(icon) + '</span><b>' + label + '</b>' + (i === target ? mockPin : '') + '</div>').join('') + '</div>';
  },
  tabs(list, active, target = -1) {
    return '<div class="mock-tabs">' + list.map((label, i) => '<span class="' + (i === active ? 'on' : '') + (i === target ? ' mock-target' : '') + '">' + label + (i === target ? mockPin : '') + '</span>').join('') + '</div>';
  },
  menu(list, target) {
    return '<div class="mock-menu">' + list.map((label, i) => '<div class="' + (i === target ? 'mock-target' : '') + '">' + label + (i === target ? mockPin : '') + '</div>').join('') + '</div>';
  },
  dialog(title, msg, btns, target) {
    return '<div class="mock-dialog"><strong>' + title + '</strong>' + (msg ? '<p>' + msg + '</p>' : '') + '<div class="mock-dialog-btns">' + btns.map((label, i) => '<span class="' + (i === target ? 'mock-target' : '') + '">' + label + (i === target ? mockPin : '') + '</span>').join('') + '</div></div>';
  },
  iconBtn(icon, label, target) {
    return '<span class="mock-ibtn' + (target ? ' mock-target' : '') + '">' + mockIcon(icon) + (label ? '<b>' + label + '</b>' : '') + (target ? mockPin : '') + '</span>';
  },
  fab(label) {
    return '<div class="mock-fab-row"><span class="mock-fab mock-target">' + mockIcon('plus') + '<b>' + label + '</b>' + mockPin + '</span></div>';
  },
  list(rows) {
    return rows.map(([icon, label, target, extra]) => mockLine(icon, label, Boolean(target), extra === undefined ? '<span class="mock-chevron">›</span>' : extra)).join('');
  },
  slider(label, pos, target) {
    return '<div class="mock-slider' + (target ? ' mock-target' : '') + '"><strong>' + label + '</strong><div class="mock-track" style="--p:' + pos + '%"><i></i></div>' + (target ? mockPin : '') + '</div>';
  },
  field(label, value, target, right = '') {
    return '<div class="mock-field' + (target ? ' mock-target' : '') + '"><span>' + label + '</span><b>' + value + '</b>' + right + (target ? mockPin : '') + '</div>';
  },
  note: (text) => '<div class="mock-subhead">' + text + '</div>',
  side(hi, screenBar, tip) {
    const key = (y, h, on, label) => '<rect x="182" y="' + y + '" width="11" height="' + h + '" rx="4" fill="' + (on ? '#ffd76a' : '#8a978f') + '" stroke="' + (on ? '#71400a' : '#4b5a52') + '" stroke-width="2"/>' +
      '<text x="200" y="' + (y + h / 2 + 5) + '" font-size="14" font-weight="' + (on ? '800' : '500') + '" fill="' + (on ? '#5a3205' : '#3a4a42') + '">' + label + '</text>';
    return '<svg class="mock-side" viewBox="0 0 300 252" role="presentation"><rect x="72" y="10" width="110" height="210" rx="18" fill="#26342d"/><rect x="79" y="22" width="96" height="186" rx="10" fill="#f1f4f6"/>' +
      (screenBar ? '<rect x="156" y="40" width="12" height="86" rx="6" fill="#fff" stroke="#71400a" stroke-width="2"/><rect x="158" y="80" width="8" height="44" rx="4" fill="#235d8f"/><path d="M162 132l0 0" stroke="#000"/>' : '<rect x="92" y="48" width="70" height="9" rx="4" fill="#cfd8dc"/><rect x="92" y="66" width="52" height="9" rx="4" fill="#cfd8dc"/><rect x="92" y="84" width="62" height="9" rx="4" fill="#cfd8dc"/>') +
      key(46, 34, hi.includes('up'), '음량 올리기') + key(84, 34, hi.includes('down'), '음량 내리기') + key(136, 42, hi.includes('side'), '측면 버튼') +
      (tip ? '<text x="150" y="244" text-anchor="middle" font-size="15" font-weight="800" fill="#5a3205">' + tip + '</text>' : '') + '</svg>';
  },
  photoGrid: () => '<div class="mock-photo-grid mock-photo-plain">' + mockShots + '</div>'
};
const phoneTabs = ['키패드', '최근 기록', '연락처'];
const galleryTabs = ['사진', '앨범', '메뉴 ☰'];
const kakaoChat = (title, line) => ex.head(title || '가족 채팅방', mockIcon('search') + mockIcon('menu')) + (line ? '<div class="mock-chat"><b>' + title + '</b><span>' + line + '</span></div>' : mockChat);
Object.assign(phoneExamples, {
  alarm: [
    ['앱 목록에서 시계 앱을 누르는 자리', ex.apps([['phone', '전화'], ['message', '메시지'], ['camera', '카메라'], ['clock', '시계'], ['photo', '갤러리'], ['gear', '설정']], 3)],
    ['알람 탭에서 오른쪽 위 + 버튼을 누르는 자리', ex.head('알람', ex.iconBtn('plus', '', true) + mockIcon('dots')) + ex.field('오전 7:00', '매일', false, mockToggle) + ex.note('기기에 따라 + 버튼이 아래쪽에 있을 수 있어요') + ex.tabs(['알람', '세계 시각', '스톱워치', '타이머'], 0)],
    ['시간을 고른 뒤 저장을 누르는 자리', '<div class="mock-wheel"><span>오전</span><b>7</b><i>:</i><b>30</b></div>' + ex.field('알람음', '기본 알람음') + ex.field('다시 울림', '5분, 3회') + '<div class="mock-dialog-btns mock-bottom-btns"><span>취소</span><span class="mock-target">저장' + mockPin + '</span></div>']
  ],
  sms: [
    ['앱 목록에서 메시지 앱을 누르는 자리', ex.apps([['phone', '전화'], ['message', '메시지'], ['camera', '카메라'], ['clock', '시계'], ['photo', '갤러리'], ['gear', '설정']], 1)],
    ['대화 목록 오른쪽 아래 새 메시지 버튼을 누르는 자리', ex.head('메시지', mockIcon('search') + mockIcon('dots')) + ex.field('딸', '저녁 같이 먹어요') + ex.field('병원', '예약 안내') + ex.fab('새 메시지')],
    ['받는 사람을 확인하고 내용을 쓴 뒤 보내기 버튼을 누르는 자리', ex.head('새 메시지') + ex.field('받는 사람', '딸 (예시)', false, mockIcon('user')) + '<div class="mock-chat"><span>지금 출발해요</span></div><div class="mock-compose"><span class="mock-input">메시지 입력</span>' + ex.iconBtn('send', '보내기', true) + '</div>']
  ],
  sound: [
    ['폰 오른쪽 옆면의 음량 버튼 자리', ex.side(['up', 'down'], true, '누르면 화면에 소리 막대가 떠요')],
    ['설정에서 소리 및 진동을 누르는 자리', ex.head('설정', mockIcon('search')) + ex.list([['wifi', '연결'], ['sound', '소리 및 진동', true], ['bell', '알림'], ['display', '디스플레이']])],
    ['소리 및 진동 > 음량에서 막대를 끌어 맞추는 자리', ex.head('음량') + ex.slider('벨소리', 75, true) + ex.slider('미디어', 50) + ex.slider('알림', 60) + ex.slider('시스템', 40)]
  ],
  app: [
    ['홈 화면을 위로 밀어 앱 목록을 여는 자리', ex.head('홈 화면') + ex.apps([['phone', '전화'], ['message', '메시지'], ['camera', '카메라']], -1) + '<div class="mock-swipe mock-target">↑ 화면 아래에서 위로 밀기' + mockPin + '</div>'],
    ['지울 앱 아이콘을 1~2초 길게 누르는 자리', ex.head('앱 목록', mockIcon('search')) + ex.apps([['phone', '전화'], ['message', '메시지'], ['camera', '카메라'], ['photo', '갤러리'], ['apps', '지울 앱(예시)'], ['gear', '설정']], 4) + '<div class="mock-swipe">길게 꾹 누르면 메뉴가 떠요</div>'],
    ['메뉴에서 삭제를 누르고, 확인 창에서 확인을 누르는 자리', ex.note('① 메뉴에서 삭제') + ex.menu(['선택', '앱 정보', '삭제'], 2) + ex.note('② 확인 창에서 확인') + ex.dialog('지울 앱(예시)', '이 앱을 삭제할까요?', ['취소', '확인'], 1)]
  ],
  'kakao-text': [
    ['카카오톡 오른쪽 위 톱니바퀴(설정)를 누르는 자리', ex.head('친구', mockIcon('search') + ex.iconBtn('gear', '', true)) + ex.field('내 프로필', '상태메시지') + ex.field('가족', '친구') + ex.note('톱니바퀴가 안 보이면 더보기 탭 오른쪽 위를 보세요')],
    ['설정 목록에서 화면을 누르는 자리', ex.head('설정') + ex.list([['user', '프로필 관리'], ['bell', '알림'], ['display', '화면', true], ['message', '채팅']])],
    ['글자 크기에서 크게 또는 아주 크게를 고르는 자리', ex.head('글자 크기') + '<div class="mock-font-example">이렇게 보여요</div>' + ex.list([['type', '보통', false, ''], ['type', '크게', true, '<span class="mock-check">✓</span>'], ['type', '아주 크게', false, '']]) + ex.note('버전에 따라 막대를 옮기는 방식일 수 있어요')]
  ],
  'kakao-save': [
    ['채팅방에서 받은 사진을 한 번 누르는 자리', kakaoChat() + '<div class="mock-chat-photo mock-target">' + mockShots.split('</svg>')[0] + '</svg>' + mockPin + '</div>' + mockChatComposer(false)],
    ['사진을 크게 연 화면 아래쪽 저장 버튼 자리', '<div class="mock-viewer">' + mockShots.split('</svg>')[0] + '</svg></div><div class="mock-bar">' + ex.iconBtn('share', '공유') + ex.iconBtn('download', '저장', true) + '</div>'],
    ['갤러리 앨범에서 다운로드 또는 카카오톡 폴더 자리', ex.head('앨범') + '<div class="mock-albums"><span>' + mockIcon('camera') + '카메라</span><span class="mock-target">' + mockIcon('folder') + '다운로드' + mockPin + '</span><span>' + mockIcon('folder') + '카카오톡</span><span>' + mockIcon('folder') + '스크린샷</span></div>' + ex.tabs(galleryTabs, 1)]
  ],
  call: [
    ['앱 목록에서 전화 앱을 누르는 자리', ex.apps([['phone', '전화'], ['message', '메시지'], ['camera', '카메라'], ['clock', '시계'], ['photo', '갤러리'], ['gear', '설정']], 0)],
    ['키패드에서 번호를 누르는 자리', '<div class="mock-number">010-1234-5678</div><div class="mock-keypad mock-target">' + '123456789*0#'.split('').map((k) => '<span>' + k + '</span>').join('') + '</div>' + ex.tabs(phoneTabs, 0)],
    ['번호를 확인한 뒤 초록색 통화 버튼을 누르는 자리', '<div class="mock-number">010-1234-5678</div><div class="mock-callrow"><span class="mock-call mock-target">' + mockIcon('phone') + '<b>통화</b>' + mockPin + '</span></div>' + ex.note('통화 중에는 빨간 버튼을 누르면 끊겨요') + ex.tabs(phoneTabs, 0)]
  ],
  camera: [
    ['앱 목록에서 카메라 앱을 누르는 자리', ex.apps([['phone', '전화'], ['message', '메시지'], ['camera', '카메라'], ['clock', '시계'], ['photo', '갤러리'], ['gear', '설정']], 2)],
    ['찍을 장면이 화면 안에 들어오게 맞추는 자리', '<div class="mock-finder mock-target">' + mockShots.split('</svg>')[2] + '</svg><i class="mock-focus"></i>' + mockPin + '</div>' + ex.tabs(['사진', '동영상', '더보기'], 0)],
    ['화면 아래 가운데 하얀 동그라미 버튼 자리', '<div class="mock-finder">' + mockShots.split('</svg>')[2] + '</svg></div><div class="mock-shutter-row"><span class="mock-mini">' + mockShots.split('</svg>')[0] + '</svg></span><span class="mock-shutter mock-target"><i></i>' + mockPin + '</span><span class="mock-mini mock-flip">⟲</span></div>']
  ],
  capture: [
    ['남기고 싶은 화면을 먼저 열어 둔 모습', ex.head('예: 지도 화면') + '<div class="mock-map"><span>병원</span><i></i></div>' + ex.note('이 화면이 그대로 사진처럼 저장돼요')],
    ['음량 내리기 버튼과 측면 버튼을 함께 짧게 누르는 자리', ex.side(['down', 'side'], false, '두 버튼을 함께 짧게 눌렀다 떼요')],
    ['갤러리 앨범에서 스크린샷 폴더를 여는 자리', ex.head('앨범') + '<div class="mock-albums"><span>' + mockIcon('camera') + '카메라</span><span class="mock-target">' + mockIcon('folder') + '스크린샷' + mockPin + '</span><span>' + mockIcon('folder') + '다운로드</span></div>' + ex.tabs(galleryTabs, 1)]
  ],
  block: [
    ['전화 앱 오른쪽 위 점 3개 메뉴에서 설정을 누르는 자리', ex.head('전화', mockIcon('search') + mockIcon('dots')) + ex.menu(['기록 삭제', '설정'], 1) + ex.tabs(phoneTabs, 1)],
    ['통화 설정에서 전화번호 차단(수신 차단)을 누르는 자리', ex.head('통화 설정') + ex.list([['bell', '통화 알림'], ['block', '전화번호 차단', true], ['sound', '벨소리']])],
    ['차단할 번호를 입력하고 + 추가 버튼을 누르는 자리', ex.head('전화번호 차단') + '<div class="mock-compose"><span class="mock-input">전화번호 추가</span>' + ex.iconBtn('plus', '추가', true) + '</div>' + ex.note('차단된 번호') + ex.field('02-000-0000', '(예시)')]
  ],
  restore: [
    ['갤러리 아래쪽 메뉴(☰) 버튼 자리', ex.head('사진') + ex.photoGrid() + ex.tabs(galleryTabs, 0, 2)],
    ['메뉴에서 휴지통을 누르는 자리', ex.head('메뉴') + ex.list([['photo', '동영상'], ['photo', '즐겨찾기'], ['trash', '휴지통', true], ['gear', '설정']])],
    ['휴지통에서 사진을 고른 뒤 복원을 누르는 자리', ex.head('휴지통') + '<div class="mock-photo-grid">' + mockShots + '<span class="mock-count">1</span></div><div class="mock-bar">' + ex.iconBtn('restore', '복원', true) + ex.iconBtn('trash', '삭제') + '</div>']
  ],
  version: [
    ['설정 맨 아래쪽 휴대전화 정보 자리', ex.head('설정', mockIcon('search')) + ex.list([['info', '일반'], ['user', '접근성'], ['gear', '소프트웨어 업데이트'], ['info', '휴대전화 정보', true]]) + '<div class="mock-swipe">↑ 맨 아래까지 밀기</div>'],
    ['휴대전화 정보에서 모델명과 모델 번호를 보는 자리', ex.head('휴대전화 정보') + ex.field('모델명', 'Galaxy ○○ (예시)', true) + ex.field('모델 번호', 'SM-○○○○ (예시)') + mockLine('info', '소프트웨어 정보')],
    ['소프트웨어 정보에서 One UI 버전을 보는 자리', ex.head('소프트웨어 정보') + ex.field('One UI 버전', '○.○ (예시)', true) + ex.field('Android 버전', '○○ (예시)') + ex.field('빌드 번호', '…')]
  ],
  battery: [
    ['설정 위쪽 돋보기에 배터리를 입력하는 자리', ex.head('설정', ex.iconBtn('search', '', true)) + '<div class="mock-compose"><span class="mock-input">배터리</span></div>' + ex.list([['battery', '배터리', true]])],
    ['배터리 화면에서 절전 모드를 누르는 자리', ex.head('배터리') + '<div class="mock-battery"><i></i><b>18%</b></div>' + ex.list([['battery', '절전 모드', true, mockToggle], ['info', '배터리 사용량']])],
    ['절전 모드 스위치를 켜거나 끄는 자리', ex.head('절전 모드') + ex.note('일부 기능이 제한돼요. 같은 곳에서 끌 수 있어요') + ex.field('절전 모드 켜기', '켜짐', true, mockToggle)]
  ],
  voice: [
    ['통화할 사람의 채팅방 입력창 왼쪽 더하기 버튼 자리', kakaoChat('딸 (예시)', '시간 될 때 통화해요') + mockChatComposer(true)],
    ['더하기 메뉴에서 통화하기를 누르는 자리', kakaoChat('딸 (예시)', '시간 될 때 통화해요') + mockChatComposer(false) + '<div class="mock-grid"><div class="mock-tool">' + mockIcon('photo') + '앨범</div><div class="mock-tool">' + mockIcon('camera') + '카메라</div><div class="mock-tool mock-target">' + mockIcon('phone') + '통화하기' + mockPin + '</div></div>'],
    ['통화 방법에서 보이스톡을 누르는 자리', kakaoChat('딸 (예시)', '시간 될 때 통화해요') + ex.menu([mockIcon('mic') + ' 보이스톡 (음성)', mockIcon('video') + ' 페이스톡 (영상)', '취소'], 0)]
  ],
  leave: [
    ['채팅방 오른쪽 위 메뉴(☰) 버튼 자리', ex.head('동창 모임 (예시)', mockIcon('search') + ex.iconBtn('menu', '', true)) + '<div class="mock-chat"><b>동창 모임 (예시)</b><span>다음 달 모임 공지예요</span></div>' + mockChatComposer(false)],
    ['채팅방 메뉴 맨 아래 나가기 버튼 자리', ex.head('채팅방 서랍') + ex.field('대화상대', '12명') + ex.field('사진·동영상', '') + '<div class="mock-bar mock-bar-start">' + ex.iconBtn('exit', '나가기', true) + ex.iconBtn('bell', '알림') + '</div>'],
    ['안내를 읽고 나가기를 누르는 자리', ex.head('동창 모임 (예시)') + ex.dialog('채팅방 나가기', '나가면 대화 내용이 모두 사라져요.', ['취소', '나가기'], 1)]
  ]
});

function renderPhoneExample() {
  const box = $('#phone-example');
  const scene = !completed && phoneExamples[guide.id]?.[step];
  box.hidden = !scene;
  if (!scene) {
    $('#example-screen').replaceChildren();
    $('#example-caption').textContent = '';
    return;
  }
  $('#example-caption').textContent = '👆 ' + scene[0];
  $('#example-screen').classList.toggle('mock-kakao', guide.cat === 'kakao');
  // All markup is locally authored and selected from the fixed table above.
  $('#phone-example').classList.toggle('is-practice', practice);
  $('#example-screen').setAttribute('aria-hidden', 'true');
  $('#example-screen').innerHTML = '<div class="mock-status"><span>9:41</span><span>' + mockIcon('wifi') + ' ▰</span></div>' + scene[1] + '<div class="mock-home"></div>';
}

function renderStep() {
  const total = guide.steps.length;
  const [t, b, target, rows] = guide.steps[step];
  $('#step-no').textContent = completed ? '모두 끝났어요' : `${total}단계 중 ${step + 1}단계`;
  $('#progress').max = total;
  $('#progress').value = completed ? total : step + 1;
  $('#step-title').textContent = completed ? '잘 따라 하셨어요!' : t;
  $('#step-body').textContent = completed ? '처음부터 다시 보려면 ‘다시 보기’를, 다른 일을 하려면 아래 안내를 누르세요.' : b;
  $('.screen').hidden = completed;
  renderPhoneExample();
  const hasScene = !completed && Boolean(phoneExamples[guide.id]?.[step]);
  $('#screen-rows').hidden = hasScene;
  $('.screen .target').hidden = hasScene;
  if ($('.help-row')) $('.help-row').hidden = completed;
  $('#done-box').hidden = !completed;
  $('#screen-title').textContent = target;
  const rowEls = rows.split('|').map((label, i) => {
    const n = el('div', label, i === 1 ? 'screen-row target' : 'screen-row');
    if (i === 1) n.append(el('b', '여기'));
    return n;
  });
  if (practice && !completed && !hasScene) {
    rowEls.forEach((n, i) => {
      n.setAttribute('role', 'button'); n.tabIndex = 0;
      n.setAttribute('aria-label', '연습: ' + n.textContent + ' 누르기');
      const hit = () => {
        const fb = $('#practice-feedback');
        if (i === 1) {
          if (fb) { fb.className = 'practice-fb'; fb.textContent = '👍 맞아요! 다음 단계로 넘어가요.'; }
          mark('정답이에요. 다음 단계로 넘어가요.');
          setTimeout(() => { if (practice) advanceStep(); }, 650);
        } else {
          n.classList.add('wrong'); setTimeout(() => n.classList.remove('wrong'), 400);
          if (fb) { fb.className = 'practice-fb bad'; fb.textContent = '괜찮아요. 노란색 ‘여기’ 칸을 한 번 더 눌러 보세요.'; }
          mark('여기가 아니에요. 여기 표시가 있는 곳을 눌러 보세요.');
        }
      };
      n.addEventListener('click', hit);
      n.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit(); } });
    });
  }
  $('#screen-rows').replaceChildren(...rowEls);
  if ($('#practice-feedback')) { if ($('#practice-feedback').textContent && practice) { /* keep message until next step */ } else $('#practice-feedback').textContent = ''; }
  if ($('#practice-banner')) $('#practice-banner').hidden = !(practice && !completed);
  $('#prev').disabled = step === 0 && !completed;
  $('#next').textContent = completed ? '처음 화면으로' : step === total - 1 ? '다 했어요 ✓' : '다음 단계 ›';
  $('#prev').textContent = completed ? '‹ 다시 보기' : '‹ 이전';
  if (practice && !completed && hasScene) armPracticeTarget();

  if (completed) {
    const nexts = guides.filter((x) => x.id !== guide.id && x.cat === guide.cat).slice(0, 2);
    const more = nexts.length ? nexts : guides.filter((x) => x.id !== guide.id).slice(0, 2);
    $('#done-links').replaceChildren(...more.map((x) => {
      const a = el('a', null, 'done-link');
      a.href = '#' + x.id;
      a.append(el('span', catName(x.cat) + ' · 다음 안내'), el('b', x.title));
      return a;
    }));
  }

  $$('#toc button').forEach((x, i) => {
    if (i === step && !completed) x.setAttribute('aria-current', 'step');
    else x.removeAttribute('aria-current');
  });
}

function fillPrint() {
  const box = $('#print-guide');
  box.replaceChildren();
  const h1 = el('h1', guide.title);
  const desc = el('p', guide.desc, 'print-desc');
  const ol = el('ol');
  guide.steps.forEach(([t, b, target, rows], i) => {
    const li = el('li');
    li.append(el('b', t), el('p', b), el('p', '지금 보는 화면: ' + target, 'print-target'), el('p', '화면 예시: ' + rows.split('|').join(' / '), 'print-rows'));
    const scene = phoneExamples[guide.id]?.[i];
    if (scene) {
      const fig = el('figure', null, 'print-shot');
      const scr = el('div', null, 'example-screen' + (guide.cat === 'kakao' ? ' mock-kakao' : ''));
      // Locally authored markup from the fixed phoneExamples table.
      scr.innerHTML = scene[1];
      fig.append(scr, el('figcaption', '예시 그림 · ' + scene[0]));
      li.append(fig);
    }
    ol.append(li);
  });
  const note = el('p', guide.note, 'print-note');
  const src = el('p', '공식 도움말: ' + guide.src, 'print-src');
  box.append(h1, desc, ol, note, src);
}

function show() {
  const was = guide;
  try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch {}
  if (typeof updateSpeakBtns === 'function') updateSpeakBtns(false);
  const hash = decodeURIComponent(location.hash.replace(/^#/, ''));
  guide = guides.find((x) => x.id === hash) || null;
  $('#start').hidden = Boolean(guide);
  $('#viewer').hidden = !guide;
  if (!guide) {
    document.title = '부모님 폰 설명서 | 한 번에 한 단계';
    if (was) $('#search').focus();
    return;
  }
  step = 0;
  completed = false;
  document.title = guide.title + ' | 부모님 폰 설명서';
  $('#guide-title').textContent = guide.title;
  $('#guide-category').textContent = catName(guide.cat) + ' 따라하기';
  $('#guide-desc').textContent = guide.desc;
  $('#guide-note').textContent = guide.note;
  $('#source').href = guide.src;
  $('#toc').replaceChildren(...guide.steps.map((s, i) => {
    const li = el('li');
    const b = el('button', s[0]);
    b.type = 'button';
    b.addEventListener('click', () => { step = i; completed = false; renderStep(); revealStep(); });
    li.append(b);
    return li;
  }));
  renderStep();
  $('#guide-title').focus({ preventScroll: true });
}

function setZoom(on) {
  document.documentElement.classList.toggle('large', on);
  const btn = $('#zoom');
  btn.setAttribute('aria-pressed', String(on));
  btn.textContent = on ? '기본 글씨' : '더 큰 글씨';
}

$('#prev').addEventListener('click', () => {
  if (completed) { completed = false; step = 0; }
  else if (step > 0) step--;
  renderStep();
  revealStep();
});
$('#next').addEventListener('click', advanceStep);

$('#share').addEventListener('click', async () => {
  const url = location.href;
  if (navigator.share) {
    try {
      await navigator.share({ title: guide.title + ' | 부모님 폰 설명서', text: guide.desc, url });
      mark('공유 창을 열었어요.');
      return;
    } catch {}
  }
  try {
    await navigator.clipboard.writeText(url);
    mark('설명 링크를 복사했어요.');
    $('#share').textContent = '복사했어요';
    setTimeout(() => { $('#share').textContent = '설명 링크 복사'; }, 1700);
  } catch {
    window.prompt('이 주소를 복사하세요.', url);
  }
});

$('#print').addEventListener('click', () => {
  fillPrint();
  window.print();
});

$('#search').addEventListener('input', updateList);
$('#clear').addEventListener('click', () => {
  $('#search').value = '';
  updateList();
  $('#search').focus();
});
$$('[data-filter]').forEach((b) => b.addEventListener('click', () => {
  filter = b.dataset.filter;
  $$('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  updateList();
}));

let saved = '';
try { saved = localStorage.getItem('parentphone-text') || ''; } catch {}
setZoom(saved !== 'normal');
$('#zoom').addEventListener('click', () => {
  const on = !document.documentElement.classList.contains('large');
  setZoom(on);
  try { localStorage.setItem('parentphone-text', on ? 'large' : 'normal'); } catch {}
  mark(on ? '글씨를 크게 했어요.' : '글씨를 기본 크기로 돌렸어요.');
});



/* ================= 증상으로 찾기 · 연습 모드 · 읽어주기 ================= */
const SYMPTOMS = [
  { q: '소리가 안 들려요', ids: ['sound', 'alarm', 'voice'] },
  { q: '글씨가 작아요', ids: ['text', 'kakao-text'] },
  { q: '와이파이가 안 돼요', ids: ['wifi'] },
  { q: '사진을 지웠어요', ids: ['restore'] },
  { q: '전화가 안 돼요', ids: ['call', 'block'] },
  { q: '배터리가 빨리 줄어요', ids: ['battery'] },
  { q: '화면 캡처가 안 돼요', ids: ['capture'] },
  { q: '원하지 않는 번호를 막고 싶어요', ids: ['block'] },
  { q: '카톡 사진이 안 보내져요', ids: ['send-photo', 'kakao-save'] },
  { q: '문자를 보내고 싶어요', ids: ['sms'] }
];
const SYM_STOP = ['안', '돼요', '해요', '하고', '싶어요', '어떻게', '어떡해요', '때', '진짜', '이', '가', '을', '를', '은', '는', '요', '좀', '너무', '자꾸'];
guides.forEach((gx) => {
  gx._sym = SYMPTOMS.filter((s) => s.ids.includes(gx.id)).map((s) => s.q).join(' ');
});
const symText = (gx) => norm([gx.title, gx.desc, gx.keywords, catName(gx.cat), gx._sym].join(' '));
let symActive = '';
function updateSymptoms() {
  const input = $('#symptom-search');
  const q = input ? input.value.trim() : '';
  if ($('#symptom-clear')) $('#symptom-clear').hidden = !q;
  $$('#symptom-chips button').forEach((b) => b.setAttribute('aria-pressed', String(norm(b.dataset.sym) === norm(q) && !!q)));
  const box = $('#symptom-results');
  if (!box) return;
  box.replaceChildren();
  if (!q) { if ($('#symptom-count')) $('#symptom-count').textContent = '증상 1개를 고르거나 직접 적어 보세요'; return; }
  const nq = norm(q);
  const tokens = q.split(/\s+/).map((t) => norm(t)).filter((t) => t && t.length >= 2 && !SYM_STOP.includes(t));
  const scored = guides.map((gx) => {
    const hay = symText(gx);
    let sc = 0;
    if (nq && hay.includes(nq)) sc += 20;
    if (gx._sym && nq && norm(gx._sym).includes(nq)) sc += 15;
    tokens.forEach((t) => { if (hay.includes(t)) sc += 4; });
    return { gx, sc };
  }).filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 6);
  if ($('#symptom-count')) $('#symptom-count').textContent = scored.length ? scored.length + '가지 안내를 찾았어요' : '찾은 안내가 없어요';
  if (!scored.length) {
    box.append(el('p', '비슷한 안내를 찾지 못했어요. “소리”, “사진”, “글씨”, “와이파이”처럼 짧게 적어 보세요.', 'no-result'));
    return;
  }
  for (const { gx } of scored) {
    const a = el('a', null, 'card');
    a.href = '#' + gx.id;
    a.append(el('span', catName(gx.cat), 'tag'), el('b', gx.title), el('span', gx.desc));
    box.append(a);
  }
}

let practice = false;
function setPractice(on) {
  practice = on;
  if ($('#practice')) { $('#practice').setAttribute('aria-pressed', String(on)); $('#practice').textContent = on ? '✋ 연습 그만하기' : '✋ 직접 눌러 연습'; }
  if ($('#practice-banner')) $('#practice-banner').hidden = !on;
  if (guide) renderStep();
  if ($('#practice-feedback')) $('#practice-feedback').textContent = '';
  mark(on ? '연습을 시작했어요. 그림에서 여기 표시를 눌러 보세요.' : '연습을 마쳤어요.');
}
function advanceStep() {
  if (!guide) return;
  if (completed) { location.hash = '#/'; return; }
  if (step < guide.steps.length - 1) step++;
  else completed = true;
  renderStep();
  revealStep();
}
function revealStep() {
  const top = $('#step-panel').getBoundingClientRect().top;
  if (top < 0 || top > window.innerHeight * 0.4) $('#step-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function practiceHit(ok) {
  const fb = $('#practice-feedback');
  if (ok) {
    fb.className = 'practice-fb';
    fb.textContent = '👍 잘하셨어요! 다음 단계로 넘어가요.';
    mark('잘하셨어요. 다음 단계로 넘어가요.');
    setTimeout(() => { if (practice) { advanceStep(); fb.textContent = ''; } }, 900);
  } else {
    fb.className = 'practice-fb bad';
    fb.textContent = '괜찮아요. 노란색 ‘여기’ 표시를 한 번 더 눌러 보세요.';
    mark('노란색 여기 표시를 눌러 보세요.');
  }
}
function armPracticeTarget() {
  const t = $('#example-screen .mock-target');
  if (!t) return;
  t.setAttribute('role', 'button');
  t.tabIndex = 0;
  t.setAttribute('aria-label', '연습: 노란 여기 표시 누르기');
  $('#example-screen').removeAttribute('aria-hidden');
}
function updateSpeakBtns(on) {
  [['#speak', ''], ['#speak-step', '']].forEach(([sel, label]) => {
    const b = $(sel); if (b) { b.textContent = on ? '⏹ 그만 듣기' : '🔊 소리로 듣기'; b.setAttribute('aria-pressed', String(on)); }
  });
}
function speakStep() {
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    mark('이 브라우저는 읽어주기 기능을 지원하지 않아요.');
    if ($('#practice-feedback')) $('#practice-feedback').textContent = '이 브라우저는 읽어주기를 지원하지 않아요.';
    return;
  }
  if (speechSynthesis.speaking) { speechSynthesis.cancel(); updateSpeakBtns(false); mark('읽어주기를 멈췄어요.'); return; }
  if (!guide) return;
  const text = completed ? '잘 따라오셨어요. 다음에 해볼 안내를 골라보세요.' : ($('#step-title').textContent + '. ' + $('#step-body').textContent + '. 지금 보는 화면은 ' + $('#screen-title').textContent + ' 이에요. 그림에서 노란색 여기 표시를 누르세요.');
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ko-KR'; u.rate = 0.9; u.pitch = 1;
  u.onend = () => updateSpeakBtns(false);
  u.onerror = () => updateSpeakBtns(false);
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
  updateSpeakBtns(true);
  mark('현재 단계를 읽어드려요.');
}
function initAssistUi() {
  const chips = $('#symptom-chips');
  if (chips) {
    chips.innerHTML = SYMPTOMS.map((s) => '<button type="button" data-sym="' + s.q.replace(/"/g, '&quot;') + '" aria-pressed="false">' + s.q + '</button>').join('');
    chips.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-sym]'); if (!b) return;
      const inp = $('#symptom-search');
      inp.value = inp.value.trim() === b.dataset.sym ? '' : b.dataset.sym;
      updateSymptoms();
    });
  }
  if ($('#symptom-search')) {
    $('#symptom-search').addEventListener('input', updateSymptoms);
    $('#symptom-clear').addEventListener('click', () => { $('#symptom-search').value = ''; updateSymptoms(); $('#symptom-search').focus(); });
  }
  if ($('#practice')) $('#practice').addEventListener('click', () => setPractice(!practice));
  const scr = $('#example-screen');
  if (scr) {
    scr.addEventListener('click', (e) => { if (practice && !completed) practiceHit(Boolean(e.target.closest('.mock-target'))); });
    scr.addEventListener('keydown', (e) => { if (practice && (e.key === 'Enter' || e.key === ' ') && e.target.closest('.mock-target')) { e.preventDefault(); practiceHit(true); } });
  }
  if ($('#speak')) $('#speak').addEventListener('click', speakStep);
  if ($('#speak-step')) $('#speak-step').addEventListener('click', speakStep);
  updateSymptoms();
}

window.addEventListener('hashchange', show);
updateList();
show();
initAssistUi();
