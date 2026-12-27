/* Theme preference is independent of the measurement and history data. */
(function (global) {
  'use strict';
  var THEME_KEY = 'brain_theme';
  var THEMES = Object.freeze(['auto', 'dark', 'light', 'high-contrast']);
  var THEME_COLORS = { dark: '#070d18', light: '#FFFFFF', 'high-contrast': '#000000' };
  var localPref = null;
  var media = null;
  var bound = false;
  var OPTIONS = [
    ['auto', '◐', 'theme.auto', 'theme.autoDesc', '시스템 자동', '기기 설정에 맞춰 변경'],
    ['dark', '☾', 'theme.dark', 'theme.darkDesc', '다크', '기존 어두운 화면'],
    ['light', '☀', 'theme.light', 'theme.lightDesc', '라이트', '밝은 배경의 화면'],
    ['high-contrast', '◩', 'theme.highContrast', 'theme.highContrastDesc', '고대비', '선명한 글씨와 테두리']
  ];

  function validPreference(value) {
    return THEMES.indexOf(value) !== -1;
  }

  function loadPreference() {
    if (localPref !== null) return localPref;
    try {
      var saved = global.localStorage.getItem(THEME_KEY);
      if (validPreference(saved)) return saved;
    } catch (_) {}
    return 'auto';
  }

  function getMedia() {
    if (!media && typeof global.matchMedia === 'function') {
      try { media = global.matchMedia('(prefers-color-scheme: dark)'); } catch (_) {}
    }
    return media;
  }

  function resolveTheme(pref) {
    if (!validPreference(pref)) pref = loadPreference();
    if (pref === 'auto') {
      var mq = getMedia();
      return !mq || mq.matches ? 'dark' : 'light';
    }
    return pref;
  }

  function applyTheme(theme) {
    var resolved = resolveTheme(theme);
    var root = global.document.documentElement;
    root.setAttribute('data-theme', resolved);
    root.style.colorScheme = resolved === 'light' ? 'light' : 'dark';
    var colorMeta = global.document.querySelector('meta[name="theme-color"]');
    if (colorMeta) colorMeta.setAttribute('content', THEME_COLORS[resolved]);
    var schemeMeta = global.document.querySelector('meta[name="color-scheme"]');
    if (schemeMeta) schemeMeta.setAttribute('content', resolved === 'light' ? 'light' : 'dark');
    global.document.dispatchEvent(new global.CustomEvent('brain:theme-changed', {
      detail: { theme: resolved }
    }));
    return resolved;
  }

  function setPreference(value) {
    if (!validPreference(value)) return false;
    // Apply immediately even when private browser / quota errors prevent saving.
    localPref = value;
    try {
      global.localStorage.setItem(THEME_KEY, value);
      localPref = null;
    } catch (_) {}
    applyTheme(value);
    return true;
  }

  function onSystemChange() {
    if (loadPreference() === 'auto') applyTheme('auto');
  }

  function bindSystemPreference() {
    var mq = getMedia();
    if (!mq || bound) return;
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onSystemChange);
      bound = true;
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(onSystemChange);
      bound = true;
    }
  }

  function initTheme() {
    applyTheme(loadPreference());
    bindSystemPreference();
  }

  function translate(key, fallback, opts) {
    var t = typeof opts === 'function' ? opts : opts && opts.t;
    if (typeof t === 'function') {
      var label = t(key);
      if (typeof label === 'string' && label !== key && label.length) return label;
    }
    var dict = global.BRAIN_I18N || {};
    var lang = (global.document.documentElement.lang || 'ko').split('-')[0];
    var entry = (dict[lang] || dict.ko || {})[key] || (dict.ko || {})[key];
    return typeof entry === 'string' ? entry : fallback;
  }

  function renderThemeSettings(container, opts) {
    if (!container) return;
    var doc = global.document;
    var pref = loadPreference();
    container.textContent = '';
    container.classList.add('theme-setting');
    var fieldset = doc.createElement('fieldset');
    fieldset.className = 'theme-setting__fieldset';
    var title = doc.createElement('legend');
    title.className = 'theme-setting__title';
    title.textContent = translate('theme.title', '화면 테마', opts);
    title.setAttribute('data-i18n', 'theme.title');
    fieldset.appendChild(title);
    var grid = doc.createElement('div');
    grid.className = 'theme-setting__grid';
    OPTIONS.forEach(function (option) {
      var button = doc.createElement('button');
      button.type = 'button';
      button.className = 'theme-option' + (pref === option[0] ? ' active' : '');
      button.setAttribute('aria-pressed', String(pref === option[0]));
      button.setAttribute('data-theme-pref', option[0]);
      var icon = doc.createElement('span');
      icon.className = 'theme-option__icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = option[1];
      var label = doc.createElement('span');
      label.className = 'theme-option__label';
      label.textContent = translate(option[2], option[4], opts);
      label.setAttribute('data-i18n', option[2]);
      var desc = doc.createElement('small');
      desc.className = 'theme-option__desc';
      desc.textContent = translate(option[3], option[5], opts);
      desc.setAttribute('data-i18n', option[3]);
      var check = doc.createElement('span');
      check.className = 'theme-option__check';
      check.setAttribute('aria-hidden', 'true');
      check.textContent = pref === option[0] ? '✓' : '';
      button.append(icon, label, desc, check);
      button.addEventListener('click', function () {
        setPreference(option[0]);
        renderThemeSettings(container, opts);
        var active = container.querySelector('[data-theme-pref="' + option[0] + '"]');
        if (active) {
          try { active.focus({ preventScroll: true }); } catch (_) { active.focus(); }
        }
      });
      grid.appendChild(button);
    });
    fieldset.appendChild(grid);
    container.appendChild(fieldset);
  }

  global.BrainTheme = {
    init: initTheme, apply: applyTheme, setPreference: setPreference,
    getPreference: loadPreference, resolve: resolveTheme,
    renderSettings: renderThemeSettings, THEMES: THEMES, THEME_KEY: THEME_KEY
  };

  // Resolve before paint when loaded in the head, and finish after the document is ready.
  initTheme();
  if (global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', initTheme, { once: true });
  }
})(window);
