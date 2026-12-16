/* PLC 닥터 — HMI 가이드 탭 · 코드 복사 */
(function () {
  'use strict';

  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.hidden = true; }, 2200);
  }

  function showTab(name) {
    var win = document.getElementById('hmiWincc');
    var ktp = document.getElementById('hmiKtp');
    if (!win || !ktp) return;
    win.hidden = name !== 'wincc';
    ktp.hidden = name !== 'ktp';
    Array.prototype.forEach.call(document.querySelectorAll('#hmiTabs [data-hmitab]'), function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-hmitab') === name);
    });
  }

  function copy(text, btn) {
    function done() {
      btn.classList.add('is-done');
      btn.textContent = '복사됨';
      setTimeout(function () { btn.classList.remove('is-done'); btn.textContent = '복사'; }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { toast('복사에 실패했습니다 — 코드를 직접 선택해 복사하세요'); });
    } else {
      toast('이 브라우저에서는 자동 복사를 지원하지 않습니다');
    }
  }

  function bind() {
    var tabs = document.getElementById('hmiTabs');
    if (tabs && !tabs.getAttribute('data-bound')) {
      tabs.setAttribute('data-bound', '1');
      tabs.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-hmitab]') : null;
        if (!b) return;
        showTab(b.getAttribute('data-hmitab'));
        if (history.replaceState) history.replaceState(null, '', location.pathname + location.search + '#view=hmi');
      });
    }
    var host = document.getElementById('view-hmi');
    if (host && !host.getAttribute('data-copy-bound')) {
      host.setAttribute('data-copy-bound', '1');
      host.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-copy]') : null;
        if (!btn) return;
        var snip = btn.closest('.hmi-snip');
        var code = snip && snip.querySelector('code');
        if (code) copy(code.textContent, btn);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    bind();
    if ((location.hash || '').indexOf('#view=hmi') === 0) showTab('wincc');
  });
  window.PDHMI = { show: showTab };
})();
