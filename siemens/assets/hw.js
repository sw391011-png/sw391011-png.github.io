/* PLC 닥터 — 하드웨어 가이드 탭 · 체크리스트 복사 */
(function () {
  'use strict';

  var TABS = { plc: 'hwPlc', drive: 'hwDrive', comm: 'hwComm' };

  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.hidden = true; }, 2200);
  }

  function showTab(name) {
    if (!TABS[name]) return;
    Object.keys(TABS).forEach(function (k) {
      var el = document.getElementById(TABS[k]);
      if (el) el.hidden = k !== name;
    });
    Array.prototype.forEach.call(document.querySelectorAll('#hwTabs [data-hwtab]'), function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-hwtab') === name);
    });
  }

  function copy(text, btn) {
    function done() {
      btn.classList.add('is-done');
      btn.textContent = '복사됨';
      setTimeout(function () { btn.classList.remove('is-done'); btn.textContent = '복사'; }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { toast('복사에 실패했습니다 — 목록을 직접 선택해 복사하세요'); });
    } else {
      toast('이 브라우저에서는 자동 복사를 지원하지 않습니다');
    }
  }

  function tabFromHash() {
    var h = location.hash || '';
    var i = h.indexOf('hw=');
    if (i < 0) return;
    var name = h.slice(i + 3).split(/[&#]/)[0];
    showTab(name);
  }

  function bind() {
    var tabs = document.getElementById('hwTabs');
    if (tabs && !tabs.getAttribute('data-bound')) {
      tabs.setAttribute('data-bound', '1');
      tabs.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-hwtab]') : null;
        if (!b) return;
        showTab(b.getAttribute('data-hwtab'));
        if (history.replaceState) history.replaceState(null, '', location.pathname + location.search + '#view=hw&hw=' + b.getAttribute('data-hwtab'));
      });
    }
    var host = document.getElementById('view-hw');
    if (host && !host.getAttribute('data-copy-bound')) {
      host.setAttribute('data-copy-bound', '1');
      host.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-hwcopy]') : null;
        if (!btn) return;
        var snip = btn.closest('.hw-snip');
        var code = snip && snip.querySelector('code');
        if (code) copy(code.textContent, btn);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    bind();
    tabFromHash();
  });
  window.addEventListener('hashchange', tabFromHash);
  window.PDHW = { show: showTab };
})();
