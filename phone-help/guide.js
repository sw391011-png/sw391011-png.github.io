'use strict';
const samsung = 'https://www.samsungsvc.co.kr/solution/';
const g = (id, cat, title, desc, keywords, src, note, steps) => ({ id, cat, title, desc, keywords, src, note, steps });
const guides = [
  g('call', 'galaxy', '전화 걸기', '가족이나 지인에게 전화를 걸고 싶을 때', '전화걸기 통화 전화번호 연락처 키패드', 'https://www.samsungsvc.co.kr/', '전화번호를 누르기 전에 받는 사람이 맞는지 화면 위 이름을 확인하세요.', [
    ['전화 앱을 열어요', '초록색 전화기 모양의 전화 앱을 눌러요.', '전화', '키패드|최근 기록|연락처'],
    ['번호를 누르거나 연락처를 골라요', '키패드에서 번호를 직접 누르거나, 연락처에서 걸고 싶은 사람을 찾아요.', '키패드 · 연락처', '번호 입력|찾는 사람|자주 연락하는 사람'],
    ['초록색 전화 버튼을 눌러요', '번호가 맞는지 한 번 보고 초록색 전화 버튼을 눌러요. 끊을 때는 빨간 버튼을 눌러요.', '통화 화면', '받는 사람 이름|초록색 통화 버튼|빨간색 종료 버튼']
  ]),
  g('camera', 'galaxy', '사진 찍기', '지금 보이는 장면을 사진으로 남기고 싶을 때', '카메라 사진찍기 촬영 사진촬영', 'https://www.samsungsvc.co.kr/', '찍은 사진은 갤러리 앱에서 바로 확인할 수 있어요.', [
    ['카메라 앱을 열어요', '카메라 모양의 앱을 눌러요. 잠금 화면에서도 카메라 아이콘을 눌러 열 수 있어요.', '카메라', '사진|동영상|기타 모드'],
    ['찍고 싶은 곳을 화면에 담아요', '폰을 두 손으로 잡고 찍고 싶은 장면이 화면 안에 들어오게 해요.', '카메라 화면', '찍을 장면|화면 가운데|손가락으로 화면을 눌러 초점 맞추기'],
    ['하얀 동그라미 버튼을 눌러요', '화면 아래 가운데 하얀 동그라미를 눌러 사진을 찍어요. 찍은 사진은 왼쪽 아래 작은 사진에서 볼 수 있어요.', '촬영 버튼', '하얀 동그라미|찍은 사진 미리보기|갤러리']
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

function updateList() {
  const q = norm($('#search').value);
  const found = guides.filter((x) => (filter === 'all' || x.cat === filter) && norm(x.title + x.desc + x.keywords + catName(x.cat)).includes(q));
  const box = $('#guides');
  box.replaceChildren();
  $('#count').textContent = found.length + '가지 안내';
  $('#clear').hidden = !q;
  for (const x of found) {
    const a = el('a', null, 'card');
    a.href = '#' + x.id;
    a.append(el('span', catName(x.cat), 'tag'), el('b', x.title), el('span', x.desc));
    box.append(a);
  }
  if (!found.length) {
    const p = el('p', '같은 이름이 안 보이면 “사진”, “글씨”처럼 짧게 입력해보세요.', 'no-result');
    box.append(p);
  }
}

function renderStep() {
  const total = guide.steps.length;
  const [t, b, target, rows] = guide.steps[step];
  $('#step-no').textContent = completed ? '따라하기 완료' : `단계 ${step + 1} / ${total}`;
  $('#progress').max = total;
  $('#progress').value = completed ? total : step + 1;
  $('#step-title').textContent = completed ? '잘 따라오셨어요!' : t;
  $('#step-body').textContent = completed ? '진행한 내용을 다시 보거나, 다른 안내를 골라보세요.' : b;
  $('.screen').hidden = completed;
  $('#done-box').hidden = !completed;
  $('#screen-title').textContent = target;
  $('#screen-rows').replaceChildren(...rows.split('|').map((label, i) => {
    const n = el('div', label, i === 1 ? 'screen-row target' : 'screen-row');
    if (i === 1) n.append(el('b', '여기'));
    return n;
  }));
  $('#prev').disabled = step === 0 && !completed;
  $('#next').textContent = completed ? '전체 설명서 보기' : step === total - 1 ? '완료' : '다음 단계';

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
  for (const [t, b, target, rows] of guide.steps) {
    const li = el('li');
    li.append(el('b', t), el('p', b), el('p', '지금 누를 곳: ' + target, 'print-target'), el('p', '화면 예시: ' + rows.split('|').join(' / '), 'print-rows'));
    ol.append(li);
  }
  const note = el('p', guide.note, 'print-note');
  const src = el('p', '공식 도움말: ' + guide.src, 'print-src');
  box.append(h1, desc, ol, note, src);
}

function show() {
  const was = guide;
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
    b.addEventListener('click', () => { step = i; completed = false; renderStep(); });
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
  if (completed) completed = false;
  else if (step > 0) step--;
  renderStep();
});
$('#next').addEventListener('click', () => {
  if (completed) { location.hash = '#/'; return; }
  if (step < guide.steps.length - 1) step++;
  else completed = true;
  renderStep();
});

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

window.addEventListener('hashchange', show);
updateList();
show();
