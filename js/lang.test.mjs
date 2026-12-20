import test from 'node:test';
import assert from 'node:assert/strict';
import HabitsLang from './lang.js';

function setGlobal(name, value) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    writable: true,
    enumerable: true,
    value: value,
  });
}

function withEnv(setup, fn) {
  const previous = {
    localStorage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage'),
    location: Object.getOwnPropertyDescriptor(globalThis, 'location'),
    history: Object.getOwnPropertyDescriptor(globalThis, 'history'),
    navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
    native: globalThis.__HABITS_NATIVE_LOCALE,
  };
  const store = {};
  const location = { href: 'https://example.test/', search: '', pathname: '/', hash: '' };
  setGlobal('localStorage', {
    getItem(key) { return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null; },
    setItem(key, value) { store[key] = String(value); },
  });
  setGlobal('location', location);
  setGlobal('history', {
    replaceState(_state, _title, url) {
      const next = new URL(url, 'https://example.test');
      location.href = next.href;
      location.search = next.search;
      location.pathname = next.pathname;
      location.hash = next.hash;
    },
  });
  setGlobal('navigator', { language: 'en-US', languages: ['en-US'] });
  delete globalThis.__HABITS_NATIVE_LOCALE;
  try {
    setup(store);
    fn(store);
  } finally {
    if (previous.localStorage) Object.defineProperty(globalThis, 'localStorage', previous.localStorage);
    else delete globalThis.localStorage;
    if (previous.location) Object.defineProperty(globalThis, 'location', previous.location);
    else delete globalThis.location;
    if (previous.history) Object.defineProperty(globalThis, 'history', previous.history);
    else delete globalThis.history;
    if (previous.navigator) Object.defineProperty(globalThis, 'navigator', previous.navigator);
    else delete globalThis.navigator;
    if (previous.native === undefined) delete globalThis.__HABITS_NATIVE_LOCALE;
    else globalThis.__HABITS_NATIVE_LOCALE = previous.native;
  }
}

test('query lang wins over saved choice and browser locale', () => {
  withEnv((store) => {
    store.habitcal_lang = 'en';
    globalThis.location.search = '?lang=RU';
    globalThis.navigator = { language: 'en-US', languages: ['en-US'] };
  }, () => {
    assert.equal(HabitsLang.detectLang(), 'ru');
  });

  withEnv((store) => {
    store.habitcal_lang = 'ru';
    globalThis.location.search = '?LANG=en';
    globalThis.navigator = { language: 'ru-RU', languages: ['ru-RU'] };
  }, () => {
    assert.equal(HabitsLang.detectLang(), 'en');
  });
});

test('query lang accepts locale-style values and ignores unknown ones', () => {
  withEnv(() => {
    globalThis.location.search = '?lang=ru-KZ';
  }, () => {
    assert.equal(HabitsLang.queryLang(), 'ru');
    assert.equal(HabitsLang.detectLang(), 'ru');
  });

  withEnv((store) => {
    store.habitcal_lang = 'ru';
    globalThis.location.search = '?lang=de';
  }, () => {
    assert.equal(HabitsLang.queryLang(), null);
    assert.equal(HabitsLang.detectLang(), 'ru');
  });
});

test('saved manual choice wins over browser locale when query is absent', () => {
  withEnv((store) => {
    store.habitcal_lang = 'en';
    globalThis.navigator = { language: 'ru-RU', languages: ['ru-RU', 'en-US'] };
  }, () => {
    assert.equal(HabitsLang.detectLang(), 'en');
  });

  withEnv((store) => {
    store.habitcal_lang = 'ru';
    globalThis.navigator = { language: 'en-US', languages: ['en-US'] };
  }, () => {
    assert.equal(HabitsLang.detectLang(), 'ru');
  });
});

test('browser detection uses the top preferred language', () => {
  withEnv(() => {
    globalThis.navigator = { language: 'en-US', languages: ['ru-RS', 'en-US'] };
  }, () => {
    assert.equal(HabitsLang.detectLang(), 'ru');
  });

  withEnv(() => {
    globalThis.navigator = { language: 'ru-RU', languages: ['en-GB', 'ru-RU'] };
  }, () => {
    assert.equal(HabitsLang.detectLang(), 'en');
  });

  withEnv(() => {
    globalThis.navigator = { language: 'ru-KZ', languages: [] };
  }, () => {
    assert.equal(HabitsLang.detectLang(), 'ru');
  });
});

test('native shell locale is used only after query and saved choice', () => {
  withEnv(() => {
    globalThis.__HABITS_NATIVE_LOCALE = 'ru-RU';
    globalThis.navigator = { language: 'en-US', languages: ['en-US'] };
  }, () => {
    assert.equal(HabitsLang.detectLang(), 'ru');
  });

  withEnv((store) => {
    store.habitcal_lang = 'en';
    globalThis.__HABITS_NATIVE_LOCALE = 'ru-RU';
  }, () => {
    assert.equal(HabitsLang.detectLang(), 'en');
  });
});

test('manual persist updates storage and an existing lang query', () => {
  withEnv(() => {
    globalThis.location.href = 'https://example.test/?lang=ru&y=2026';
    globalThis.location.search = '?lang=ru&y=2026';
  }, (store) => {
    HabitsLang.persistLang('en');
    assert.equal(store.habitcal_lang, 'en');
    assert.equal(globalThis.location.search, '?y=2026&lang=en');
  });
});
