/* 검수 요청에서 검토용 패치만 만듭니다. 외부 지시를 실행하거나 GitHub에 쓰지 않습니다. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RankingKingReviewPatch = api;
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';
  var repo = 'sw391011-png/sw391011-png.github.io';
  var owner = 'sw391011-png';
  var before = '예산별 오늘 1등 (1만 / 3만 / 7만)</h2>';
  var after = '예산별 오늘 1등 (1만 원 이하 / 3만 원대 / 7만 원대)</h2>';
  var targets = [
    ['rankingking/widget/daiso-top5.html', "var href = SITE + '#m=daiso&t='", "var href = SITE + utm + '#m=daiso&t='"],
    ['rankingking/tools/build_static.py', before, after],
    ['rankingking/season/christmas.html', before, after]
  ];

  function supports(room, message) {
    // 댓글 본문의 역할 말머리는 인증에 쓰지 않습니다.
    if (!room || room.number !== 1 || room.title !== '랭킹킹방' || !message || !message.mine || message.login !== owner) return false;
    var text = String(message.text || '').trim();
    return /^\[검수 요청\]\s+@제미나이\s+(?:https:\/\/github\.com\/sw391011-png\/sw391011-png\.github\.io\/pull\/25|sw391011-png\/sw391011-png\.github\.io#25)\/?$/.test(text);
  }

  function patchFile(target, input) {
    var name = target[0], old = target[1], replacement = target[2];
    if (input.indexOf('\r') !== -1 || input.slice(-1) !== '\n') throw new Error(name + ': 줄바꿈 형식이 달라졌어요.');
    var lines = input.slice(0, -1).split('\n');
    var count = input.split(old).length - 1, replaced = input.split(replacement).length - 1;
    if (count === 0 && replaced === 1) return '';
    if (count !== 1 || replaced !== 0) throw new Error(name + ': 최신 코드가 예상과 달라서 건너뛰지 않고 중단했어요.');
    var index = lines.findIndex(function (line) { return line.indexOf(old) !== -1; });
    var lo = Math.max(0, index - 3), hi = Math.min(lines.length, index + 4);
    var range = (lo + 1) + ',' + (hi - lo);
    return ['diff --git a/' + name + ' b/' + name, '--- a/' + name, '+++ b/' + name,
      '@@ -' + range + ' +' + range + ' @@']
      .concat(lines.slice(lo, index).map(function (line) { return ' ' + line; }),
        ['-' + lines[index], '+' + lines[index].replace(old, replacement)],
        lines.slice(index + 1, hi).map(function (line) { return ' ' + line; })).join('\n') + '\n';
  }

  function build(request) {
    var opts = { method: 'GET', credentials: 'omit', cache: 'no-store' };
    function checked(response) {
      if (!response.ok) throw new Error('공개 원본을 읽지 못했어요 (HTTP ' + response.status + ').');
      return response;
    }
    return request('https://api.github.com/repos/' + repo + '/git/ref/heads/main', opts)
      .then(checked).then(function (r) { return r.json(); }).then(function (ref) {
        var sha = ref && ref.object && ref.object.sha;
        if (!/^[a-f0-9]{40}$/.test(sha || '')) throw new Error('기준 커밋을 확인하지 못했어요.');
        var root = 'https://raw.githubusercontent.com/' + repo + '/' + sha + '/';
        return Promise.all(targets.map(function (target) {
          return request(root + target[0], opts).then(checked).then(function (r) { return r.text(); })
            .then(function (input) { return patchFile(target, input); });
        })).then(function (files) { return { base: sha, patch: files.join('') }; });
      });
  }

  return { supports: supports, build: build };
});
