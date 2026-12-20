/**
 * Shared English/Russian language detection for Mark the Day.
 * Priority: ?lang= query, saved manual choice, native shell locale, browser locale.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.HabitsLang = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const LANG_KEY = 'habitcal_lang';

  function primarySubtag(value) {
    return String(value == null ? '' : value).trim().toLowerCase().replace(/_/g, '-');
  }

  function normalizeLang(value) {
    const raw = primarySubtag(value);
    if (!raw) return null;
    if (raw === 'ru' || raw.indexOf('ru-') === 0) return 'ru';
    if (raw === 'en' || raw.indexOf('en-') === 0) return 'en';
    return null;
  }

  function queryLang(search) {
    try {
      const source = search != null
        ? String(search)
        : (typeof location !== 'undefined' ? location.search : '');
      const params = new URLSearchParams(source.charAt(0) === '?' ? source.slice(1) : source);
      let raw = null;
      params.forEach(function (value, key) {
        if (raw == null && String(key).toLowerCase() === 'lang') raw = value;
      });
      return normalizeLang(raw);
    } catch (e) {
      return null;
    }
  }

  function savedLang() {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'ru' || saved === 'en') return saved;
    } catch (e) {}
    return null;
  }

  function nativeLang() {
    try {
      const root = typeof window !== 'undefined' ? window : globalThis;
      const native = root && root.__HABITS_NATIVE_LOCALE;
      if (!native) return null;
      return primarySubtag(native).indexOf('ru') === 0 ? 'ru' : 'en';
    } catch (e) {
      return null;
    }
  }

  function browserLang() {
    let primary = 'en';
    try {
      if (typeof navigator !== 'undefined') {
        primary = (navigator.languages && navigator.languages[0]) || navigator.language || 'en';
      }
    } catch (e) {}
    return primarySubtag(primary).indexOf('ru') === 0 ? 'ru' : 'en';
  }

  function detectLang() {
    return queryLang() || savedLang() || nativeLang() || browserLang();
  }

  function syncLangQuery(next) {
    try {
      if (typeof location === 'undefined' || typeof history === 'undefined' || !history.replaceState) return;
      const url = new URL(location.href);
      let hasLang = false;
      url.searchParams.forEach(function (_value, key) {
        if (String(key).toLowerCase() === 'lang') hasLang = true;
      });
      if (!hasLang) return;
      const kept = [];
      url.searchParams.forEach(function (value, key) {
        if (String(key).toLowerCase() !== 'lang') kept.push([key, value]);
      });
      url.search = '';
      kept.forEach(function (pair) { url.searchParams.append(pair[0], pair[1]); });
      url.searchParams.set('lang', next);
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch (e) {}
  }

  function persistLang(next) {
    if (next !== 'en' && next !== 'ru') return next;
    try { localStorage.setItem(LANG_KEY, next); } catch (e) {}
    syncLangQuery(next);
    return next;
  }

  function applyDocumentLang(lang) {
    try {
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.lang = lang === 'ru' ? 'ru' : 'en';
      }
    } catch (e) {}
    return lang;
  }

  return {
    LANG_KEY: LANG_KEY,
    detectLang: detectLang,
    persistLang: persistLang,
    queryLang: queryLang,
    savedLang: savedLang,
    nativeLang: nativeLang,
    browserLang: browserLang,
    normalizeLang: normalizeLang,
    applyDocumentLang: applyDocumentLang,
  };
});
