/* MEDCHECK accessibility: display settings only; no medication data access. */
(function (global) {
  'use strict';
  var doc = global.document;
  var root = doc.documentElement;
  var FONTSIZE_KEY = 'medcheck_fontsize';
  var THEME_KEY = 'medcheck_theme';
  var SIMPLE_KEY = 'medcheck_simple_mode';
  var SUGGESTED_KEY = 'medcheck_a11y_suggested';
  var PREVIOUS_KEY = 'medcheck_theme_previous';
  var LEGACY_BIG_KEY = 'medcheck_big';
  var FONTSIZES = ['normal', 'large', 'xlarge'];
  var THEMES = ['auto', 'light', 'dark', 'high-contrast'];
  var pending = Object.create(null);
  var knownTheme = null;
  var initialized = false;
  var options = {};
  var settings = null;
  var banner = null;
  var darkMQ = null, contrastMQ = null, forceMQ = null;
  var lastTheme;
  var TEXT = {
    ko: {
      'a11y.title': '화면 접근성 설정', 'a11y.fontsize': '글자 크기', 'a11y.normal': '보통', 'a11y.large': '크게', 'a11y.xlarge': '아주 크게',
      'a11y.contrast': '화면 대비', 'a11y.defaultTheme': '기본', 'a11y.highContrast': '고대비', 'a11y.simple': '화면 간단하게',
      'a11y.simpleDesc': '선택적인 통계와 보조 화면을 줄입니다. 복용 안내, 중요한 주의사항과 설정은 그대로 유지됩니다.',
      'a11y.on': '켜기', 'a11y.off': '끄기', 'a11y.banner': '글씨가 작다고 느끼시나요?', 'a11y.dismiss': '괜찮아요',
      'a11y.enlarge': '큰 글씨 켜기', 'a11y.restoreTheme': '기본 화면으로 돌아가기', 'a11y.bigToggle': '글자 크기: {size}',
      'a11y.darkToggle': '다크 모드', 'a11y.lightToggle': '라이트 모드'
    },
    en: {
      'a11y.title': 'Display accessibility settings', 'a11y.fontsize': 'Text size', 'a11y.normal': 'Normal', 'a11y.large': 'Large', 'a11y.xlarge': 'Extra large',
      'a11y.contrast': 'Display contrast', 'a11y.defaultTheme': 'Standard', 'a11y.highContrast': 'High contrast', 'a11y.simple': 'Simplify the screen',
      'a11y.simpleDesc': 'Hides optional statistics and secondary content. Medication information, important warnings and settings stay visible.',
      'a11y.on': 'On', 'a11y.off': 'Off', 'a11y.banner': 'Does the text feel too small?', 'a11y.dismiss': 'Looks fine',
      'a11y.enlarge': 'Turn on large text', 'a11y.restoreTheme': 'Return to standard theme', 'a11y.bigToggle': 'Text size: {size}',
      'a11y.darkToggle': 'Dark mode', 'a11y.lightToggle': 'Light mode'
    }
  };

  function read(key) {
    if (Object.prototype.hasOwnProperty.call(pending, key)) return pending[key];
    try { return global.localStorage.getItem(key); } catch (_) { return null; }
  }
  function save(key, value) {
    try { global.localStorage.setItem(key, value); delete pending[key]; }
    catch (_) { pending[key] = value; }
  }
  function valid(value, values) { return values.indexOf(value) !== -1; }
  function media(query) {
    try { return typeof global.matchMedia === 'function' ? global.matchMedia(query) : null; }
    catch (_) { return null; }
  }
  function mediaSetup() {
    if (!darkMQ) darkMQ = media('(prefers-color-scheme: dark)');
    if (!contrastMQ) contrastMQ = media('(prefers-contrast: more)');
    if (!forceMQ) forceMQ = media('(forced-colors: active)');
  }
  function nativeSystem() {
    mediaSetup();
    return darkMQ && darkMQ.matches ? 'dark' : 'light';
  }
  function systemContrast() {
    mediaSetup();
    return !!((contrastMQ && contrastMQ.matches) || (forceMQ && forceMQ.matches));
  }
  function nativeBefore() {
    var v = read(PREVIOUS_KEY);
    if (v === 'dark' || v === 'light') return v;
    if (knownTheme === 'dark' || knownTheme === 'light') return knownTheme;
    return nativeSystem();
  }
  function getFontsize() {
    var value = read(FONTSIZE_KEY);
    // Preserve v2's big-text preference for returning visitors (no medicine data touched).
    return valid(value, FONTSIZES) ? value : (read(LEGACY_BIG_KEY) === '1' ? 'large' : 'normal');
  }
  function getTheme() {
    var preference = read(THEME_KEY);
    if (preference === 'light' || preference === 'dark' || preference === 'high-contrast') return preference;
    return systemContrast() ? 'high-contrast' : nativeSystem();
  }
  function getSimple() { var value = read(SIMPLE_KEY); return value === 'true' || value === '1'; }
  function emit(key, value) {
    doc.dispatchEvent(new global.CustomEvent('medcheck:a11y-changed', { detail: { key: key, value: value } }));
  }
  function localLang() { return (root.getAttribute('lang') || 'ko').toLowerCase().split('-')[0] === 'ko' ? 'ko' : 'en'; }
  function mergeI18n() {
    var dict = global.MEDCHECK_I18N;
    if (!dict) return;
    Object.keys(dict).forEach(function (lang) {
      if (!dict[lang] || typeof dict[lang] !== 'object') return;
      Object.keys(TEXT[lang === 'ko' ? 'ko' : 'en']).forEach(function (key) {
        // Don't override a translation explicitly supplied by the app.
        if (dict[lang][key] == null) dict[lang][key] = TEXT[lang === 'ko' ? 'ko' : 'en'][key];
      });
    });
  }
  function t(key, vars) {
    var lang = localLang();
    var dict = global.MEDCHECK_I18N || {};
    var text = options.t && options.t(key, vars);
    // Existing translator uses its selected locale; fallback follows the current document.
    if (typeof text !== 'string' || text === key) {
      text = ((dict[lang] || {})[key]) || TEXT[lang][key] || TEXT.en[key] || key;
    }
    if (vars) Object.keys(vars).forEach(function (k) { text = text.split('{' + k + '}').join(String(vars[k])); });
    return text;
  }

  function applyFontsize() {
    var value = getFontsize();
    root.setAttribute('data-fontsize', value);
    if (doc.body) doc.body.classList.toggle('bigtext', value !== 'normal');
    var b = doc.getElementById('bigBtn');
    if (b) {
      b.setAttribute('aria-pressed', String(value !== 'normal'));
      b.setAttribute('aria-label', t('a11y.bigToggle', { size: t('a11y.' + value) }));
      b.title = t('a11y.bigToggle', { size: t('a11y.' + value) });
    }
  }

  function applyTheme() {
    var theme = getTheme();
    if (theme !== 'high-contrast') knownTheme = theme;
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme === 'light' ? 'light' : 'dark';
    var color = theme === 'high-contrast' ? '#000000' : theme === 'dark' ? '#0B1220' : '#F5F8FC';
    // Existing theme-color metas have media selectors. An unconditional meta follows explicit choice.
    var metas = doc.querySelectorAll('meta[name="theme-color"]');
    Array.prototype.forEach.call(metas, function (meta) { meta.content = color; });
    var b = doc.getElementById('themeBtn');
    if (b) {
      var hc = theme === 'high-contrast';
      b.setAttribute('aria-pressed', String(theme !== 'light'));
      b.textContent = hc ? '◩' : theme === 'dark' ? '☀️' : '🌙';
      var label = t(hc ? 'a11y.restoreTheme' : theme === 'dark' ? 'a11y.lightToggle' : 'a11y.darkToggle');
      b.setAttribute('aria-label', label); b.title = label;
    }
    lastTheme = theme;
  }

  function applySimple() { root.setAttribute('data-simple', String(getSimple())); }

  function setFontsize(value) {
    if (!valid(value, FONTSIZES)) return false;
    save(FONTSIZE_KEY, value);
    save(LEGACY_BIG_KEY, value === 'normal' ? '0' : '1');
    applyFontsize(); updateSettings(); renderBanner(); emit('fontsize', value);
    return true;
  }

  function setTheme(value) {
    if (value === 'default' || value === 'normal') {
      // Explicitly disabling contrast must not re-enable it immediately due to a system preference.
      value = nativeBefore();
    }
    if (!valid(value, THEMES)) return false;
    if (value === 'high-contrast' && getTheme() !== 'high-contrast') save(PREVIOUS_KEY, getTheme());
    else if (value === 'high-contrast') {
      // Auto contrast may already be active; remember the native display theme for a manual exit.
      save(PREVIOUS_KEY, nativeBefore());
    }
    save(THEME_KEY, value);
    applyTheme(); updateSettings(); renderBanner(); emit('theme', getTheme());
    return true;
  }

  function setSimple(value) {
    if (typeof value === 'string') {
      if (value === 'true' || value === '1') value = true;
      else if (value === 'false' || value === '0') value = false;
      else return false;
    }
    if (typeof value !== 'boolean') return false;
    save(SIMPLE_KEY, String(value)); applySimple(); updateSettings(); emit('simple', value);
    return true;
  }

  function el(tag, className, text) {
    var node = doc.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function makeChoice(field, value, text, cb) {
    var b = el('button', 'medcheck-a11y-option', text);
    b.type = 'button';
    b.setAttribute('data-a11y-field', field);
    b.setAttribute('data-a11y-value', String(value));
    b.addEventListener('click', cb);
    return b;
  }
  function row(title, choices, desc) {
    var set = el('fieldset', 'medcheck-a11y-row');
    var legend = el('legend', 'medcheck-a11y-label', title);
    set.appendChild(legend);
    var group = el('div', 'medcheck-a11y-choices');
    choices.forEach(function (choice) { group.appendChild(choice); });
    set.appendChild(group);
    if (desc) set.appendChild(el('p', 'medcheck-a11y-description', desc));
    return set;
  }
  function updateSettings() {
    if (!settings) return;
    var v = { fontsize: getFontsize(), theme: getTheme() === 'high-contrast' ? 'high-contrast' : 'default', simple: String(getSimple()) };
    Array.prototype.forEach.call(settings.querySelectorAll('[data-a11y-field]'), function (b) {
      var active = v[b.dataset.a11yField] === b.dataset.a11yValue;
      b.setAttribute('aria-pressed', String(active)); b.classList.toggle('active', active);
    });
  }
  function renderSettings(container, opts) {
    if (opts) options = Object.assign({}, options, typeof opts === 'function' ? { t: opts } : opts);
    if (!container) container = settings || doc.getElementById('a11y-settings');
    if (!container) return;
    settings = container;
    var focused = doc.activeElement;
    var field = settings.contains(focused) && focused && focused.getAttribute('data-a11y-field');
    var value = field && focused.getAttribute('data-a11y-value');
    var mount = el('div', 'medcheck-a11y-panel');
    mount.appendChild(el('h2', 'medcheck-a11y-title', t('a11y.title')));
    mount.appendChild(row(t('a11y.fontsize'), FONTSIZES.map(function (size) {
      return makeChoice('fontsize', size, t('a11y.' + size), function () { setFontsize(size); });
    })));
    mount.appendChild(row(t('a11y.contrast'), [
      makeChoice('theme', 'default', t('a11y.defaultTheme'), function () { setTheme('default'); }),
      makeChoice('theme', 'high-contrast', t('a11y.highContrast'), function () { setTheme('high-contrast'); })
    ]));
    mount.appendChild(row(t('a11y.simple'), [
      makeChoice('simple', 'false', t('a11y.off'), function () { setSimple(false); }),
      makeChoice('simple', 'true', t('a11y.on'), function () { setSimple(true); })
    ], t('a11y.simpleDesc')));
    settings.textContent = '';
    settings.appendChild(mount);
    updateSettings();
    if (field) {
      var b = settings.querySelector('[data-a11y-field="' + field + '"][data-a11y-value="' + value + '"]');
      if (b) b.focus();
    }
    return settings;
  }

  function renderBanner() {
    if (!banner) return;
    var saved = read(SUGGESTED_KEY);
    banner.hidden = saved === '1' || saved === 'true' || getFontsize() !== 'normal' || getTheme() === 'high-contrast';
    banner.textContent = '';
    if (banner.hidden) return;
    var text = el('p', 'medcheck-a11y-banner__text', t('a11y.banner'));
    banner.appendChild(text);
    var actions = el('div', 'medcheck-a11y-banner__actions');
    var dismiss = el('button', 'medcheck-a11y-banner__button', t('a11y.dismiss'));
    var enlarge = el('button', 'medcheck-a11y-banner__button medcheck-a11y-banner__button--primary', t('a11y.enlarge'));
    dismiss.type = enlarge.type = 'button';
    function decide(enlargeText) {
      if (enlargeText && getFontsize() === 'normal') setFontsize('large');
      save(SUGGESTED_KEY, '1');
      banner.hidden = true;
      var target = settings && settings.querySelector('[data-a11y-field="fontsize"][aria-pressed="true"]');
      // If the disappearing control had focus, return it to the permanent setting.
      if (!target) target = doc.getElementById('bigBtn');
      if (target) try { target.focus({ preventScroll: true }); } catch (_) { target.focus(); }
    }
    dismiss.addEventListener('click', function () { decide(false); });
    enlarge.addEventListener('click', function () { decide(true); });
    actions.appendChild(dismiss); actions.appendChild(enlarge); banner.appendChild(actions);
  }
  function ensureContainers() {
    var anchor = doc.getElementById('guide') || doc.querySelector('main');
    settings = options.container || doc.getElementById('a11y-settings') || doc.getElementById('a11ySettings');
    if (!settings && anchor) {
      settings = el('section', 'card');
      settings.id = 'a11y-settings';
      anchor.insertAdjacentElement(anchor === doc.querySelector('main') ? 'afterbegin' : 'afterend', settings);
    }
    banner = options.banner || doc.getElementById('a11y-banner') || doc.getElementById('a11yBanner');
    if (!banner && anchor) {
      banner = el('section', 'medcheck-a11y-banner');
      banner.id = 'a11y-banner';
      anchor.insertAdjacentElement(anchor === doc.querySelector('main') ? 'afterbegin' : 'afterend', banner);
    }
    if (banner) {
      banner.classList.add('medcheck-a11y-banner');
      banner.setAttribute('aria-live', 'polite');
    }
  }
  function onSystemChange() {
    var saved = read(THEME_KEY);
    if (saved && saved !== 'auto') return;
    var before = lastTheme;
    applyTheme(); updateSettings(); renderBanner();
    if (before !== lastTheme) emit('theme', lastTheme);
  }
  function listenMedia(mq) {
    if (!mq) return;
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onSystemChange);
    else if (typeof mq.addListener === 'function') mq.addListener(onSystemChange);
  }
  function manageHeights() {
    var top = doc.querySelector('.topbar'), tray = doc.getElementById('tray');
    function update() {
      if (top) root.style.setProperty('--medcheck-a11y-topbar-height', top.getBoundingClientRect().height + 'px');
      if (tray) root.style.setProperty('--medcheck-a11y-tray-height', tray.getBoundingClientRect().height + 'px');
    }
    update();
    if (typeof global.ResizeObserver === 'function') {
      var observer = new global.ResizeObserver(update);
      if (top) observer.observe(top);
      if (tray) observer.observe(tray);
    } else global.addEventListener('resize', update);
  }
  function init(opts) {
    if (opts) options = Object.assign({}, options, typeof opts === 'function' ? { t: opts } : opts);
    if (!doc.body) return;
    mediaSetup(); mergeI18n();
    ensureContainers();
    applyFontsize(); applyTheme(); applySimple();
    renderSettings(settings); renderBanner();
    if (initialized) return;
    initialized = true;
    var big = doc.getElementById('bigBtn');
    if (big) big.addEventListener('click', function () { setFontsize(getFontsize() === 'normal' ? 'large' : 'normal'); });
    var theme = doc.getElementById('themeBtn');
    if (theme) theme.addEventListener('click', function () {
      var current = getTheme();
      setTheme(current === 'high-contrast' ? 'default' : current === 'dark' ? 'light' : 'dark');
    });
    listenMedia(darkMQ); listenMedia(contrastMQ); listenMedia(forceMQ);
    // Existing app updates the document language when the locale changes.
    if (typeof global.MutationObserver === 'function') {
      new global.MutationObserver(function () {
        mergeI18n(); renderSettings(settings); renderBanner(); applyFontsize(); applyTheme();
      }).observe(root, { attributes: true, attributeFilter: ['lang'] });
    }
    manageHeights();
  }

  global.MedcheckA11y = {
    getFontsize: getFontsize, setFontsize: setFontsize,
    getTheme: getTheme, setTheme: setTheme, getSimple: getSimple, setSimple: setSimple,
    renderSettings: renderSettings, init: init,
    FONTSIZE_KEY: FONTSIZE_KEY, THEME_KEY: THEME_KEY, SIMPLE_KEY: SIMPLE_KEY
  };

  // Initial tokens are safe to apply in the head before boot; full binding is done by app's init.
  root.setAttribute('data-fontsize', getFontsize());
  root.setAttribute('data-theme', getTheme());
  root.setAttribute('data-simple', String(getSimple()));
  root.style.colorScheme = getTheme() === 'light' ? 'light' : 'dark';
})(window);
