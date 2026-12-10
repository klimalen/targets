/**
 * Daily reminders for a site that also runs inside an Expo WebView.
 *
 * Copy this file into another app, then:
 * 1. HabitsPush.install(host) once the page can read language, auth, and Supabase.
 * 2. HabitsPush.onSession(user) after a signed-in session is known.
 * 3. Drop HabitsPush.settingsHtml() into settings and call bindSettings().
 * 4. Teach the shell the bridge messages push-status, request-push,
 *    open-settings, and schedule-reminders (see mobile/App.js).
 * 5. Ship a new native build. The phone schedules local daily notifications.
 *    A server push is not used, so no APNs key is required for this feature.
 *
 * Permission follows GAME. (klimalen/tennis): a soft in-app sheet first, and
 * the iOS system dialog only if the person agrees. GAME. then sends remote
 * pushes for invites and messages. A fixed time of day is more reliable as a
 * local daily trigger, which fires from the phone clock while the app is closed.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.HabitsPush = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const TITLE_MAX = 42;
  const SUBTITLE_MAX = 50;
  const STORE_KEY = 'habitcal_reminders_v1';
  const LAUNCH_KEY = 'habitcal_launches';
  const SYSTEM_KEY = 'habitcal_push_system';
  const DISMISS_KEY = 'habitcal_push_dismissed_until';
  const LOG_KEY = 'habitcal_push_log';
  const DELAY_MS = 12000;
  const DISMISS_MS = 24 * 60 * 60 * 1000;
  const BRIDGE_MS = 4000;
  const SLOTS = [
    { id: 'morning', hour: 8, minute: 0, enabled: true, titleKey: 'morningTitle' },
    { id: 'day', hour: 14, minute: 0, enabled: false, titleKey: 'dayTitle' },
    { id: 'evening', hour: 21, minute: 0, enabled: true, titleKey: 'eveningTitle' },
  ];

  /**
   * iOS shows the notification title on one line and the subtitle on the next.
   * On a 390pt iPhone at the default text size the title ellipsizes at about
   * 42 Latin characters. The cap is that line, so saved text is the text that
   * shows. Cyrillic defaults stay shorter because the letters are wider.
   */
  const COPY = {
    en: {
      section: 'Reminders',
      hint: 'Up to three a day. Turning one off keeps the text and the time.',
      limit: 'iPhone shows one line: 42 characters in the title, 50 in the subtitle.',
      titleLabel: 'Title',
      subtitleLabel: 'Subtitle, optional',
      morning: 'Morning',
      day: 'Day',
      evening: 'Evening',
      morningTitle: "Hi! Have a good day, you've got this",
      dayTitle: 'Write your own reminder',
      eveningTitle: "Don't forget to log what you managed today",
      webNote: 'These reminders are delivered in the iOS app.',
      grantedNote: 'Each one that is on arrives every day at its time.',
      askNote: 'The iPhone will ask permission the first time you turn one on.',
      deniedNote: 'Notifications are off for Daily Habit. Open Settings, tap Notifications, then Daily Habit, and turn on Allow Notifications.',
      unsupportedNote: 'This installed app cannot schedule reminders yet. A newer build is needed.',
      openSettings: 'Open Settings',
      promptTitle: "Don't forget to log your day",
      promptBody: 'A short reminder at a time you choose, so the day does not slip by unmarked.',
      benefit1: 'Morning and evening are already on, and you can rewrite them',
      benefit2: 'A third reminder is off, ready for your own words',
      benefit3: 'They still arrive when the app is closed',
      turnOn: 'Turn on notifications',
      notNow: 'Not now',
      deniedTitle: 'Notifications are off',
      close: 'Close',
      toggleOn: 'On',
      toggleOff: 'Off',
    },
    ru: {
      section: 'Напоминания',
      hint: 'До трёх в день. Выключенное хранит текст и время.',
      limit: 'На iPhone видна одна строка: 42 знака в заголовке, 50 в подзаголовке.',
      titleLabel: 'Заголовок',
      subtitleLabel: 'Подзаголовок, можно пустым',
      morning: 'Утро',
      day: 'День',
      evening: 'Вечер',
      morningTitle: 'Привет! Хорошего дня, ты справишься',
      dayTitle: 'Напиши своё напоминание',
      eveningTitle: 'Не забудь записать, что получилось',
      webNote: 'Эти напоминания приходят в приложении для iPhone.',
      grantedNote: 'Включённые приходят каждый день в своё время.',
      askNote: 'iPhone спросит разрешение, когда впервые включите напоминание.',
      deniedNote: 'Уведомления для Daily Habit выключены. Откройте Настройки → Уведомления → Daily Habit и включите «Допуск уведомлений».',
      unsupportedNote: 'Эта сборка приложения ещё не умеет ставить напоминания. Нужна новая версия.',
      openSettings: 'Открыть Настройки',
      promptTitle: 'Не забудь отметить день',
      promptBody: 'Короткое напоминание в выбранное время, чтобы день не прошёл без отметки.',
      benefit1: 'Утро и вечер уже включены, текст можно заменить',
      benefit2: 'Третье выключено: его можно включить и написать своё',
      benefit3: 'Приходят, даже когда приложение закрыто',
      turnOn: 'Включить уведомления',
      notNow: 'Не сейчас',
      deniedTitle: 'Уведомления выключены',
      close: 'Закрыть',
      toggleOn: 'Вкл',
      toggleOff: 'Выкл',
    },
  };

  let host = {
    getLang: function () { return 'en'; },
    getUser: function () { return null; },
    getSupabase: function () { return null; },
    isNative: function () { return false; },
    reachGoal: function () {},
    toast: function () {},
    onboardingOpen: function () { return false; },
    modalOpen: function () { return false; },
  };
  let launchCount = 0;
  let device = { status: 'unavailable', canAskAgain: false };
  let promptStarted = false;
  const bridgePending = new Map();

  function lang() {
    return host.getLang && host.getLang() === 'ru' ? 'ru' : 'en';
  }
  function copy(language, key) {
    const table = language === 'ru' ? COPY.ru : COPY.en;
    return table[key] != null ? table[key] : COPY.en[key];
  }
  function tr(key) { return copy(lang(), key); }

  function clip(value, max) {
    const text = String(value == null ? '' : value).replace(/[\r\n]+/g, ' ');
    return text.length <= max ? text : text.slice(0, max);
  }
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function pad(n) { return String(n).padStart(2, '0'); }

  function defaultSlots() {
    return SLOTS.map(function (slot) {
      return {
        id: slot.id,
        enabled: slot.enabled,
        hour: slot.hour,
        minute: slot.minute,
        title: '',
        subtitle: '',
        titleEdited: false,
        subtitleEdited: false,
      };
    });
  }

  function normalizeSlots(input) {
    const byId = {};
    const list = Array.isArray(input) ? input : [];
    list.forEach(function (item) {
      if (item && SLOTS.some(function (slot) { return slot.id === item.id; })) byId[item.id] = item;
    });
    return SLOTS.map(function (slot) {
      const item = byId[slot.id] || {};
      let hour = Number(item.hour);
      let minute = Number(item.minute);
      if (!Number.isInteger(hour) || hour < 0 || hour > 23) hour = slot.hour;
      if (!Number.isInteger(minute) || minute < 0 || minute > 59) minute = slot.minute;
      return {
        id: slot.id,
        enabled: item.enabled === true || item.enabled === false ? item.enabled : slot.enabled,
        hour: hour,
        minute: minute,
        title: clip(item.title, TITLE_MAX),
        subtitle: clip(item.subtitle, SUBTITLE_MAX),
        titleEdited: item.titleEdited === true,
        subtitleEdited: item.subtitleEdited === true,
      };
    });
  }

  function displayTitle(slot, language) {
    if (slot.titleEdited) return clip(slot.title, TITLE_MAX).trim();
    return copy(language, slot.id === 'morning' ? 'morningTitle' : slot.id === 'day' ? 'dayTitle' : 'eveningTitle');
  }
  function displaySubtitle(slot) {
    if (!slot.subtitleEdited) return '';
    return clip(slot.subtitle, SUBTITLE_MAX).trim();
  }

  function readStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return { updatedAt: null, slots: defaultSlots() };
      const parsed = JSON.parse(raw);
      return { updatedAt: parsed && parsed.updatedAt || null, slots: normalizeSlots(parsed && parsed.slots) };
    } catch (e) {
      return { updatedAt: null, slots: defaultSlots() };
    }
  }

  function mergeStores(local, remote) {
    const remoteAt = Date.parse(remote && remote.updatedAt || '') || 0;
    const localAt = Date.parse(local && local.updatedAt || '') || 0;
    if (remote && remoteAt > localAt) {
      return {
        source: 'remote',
        store: { updatedAt: remote.updatedAt, slots: normalizeSlots(remote.slots) },
      };
    }
    return { source: 'local', store: local || { updatedAt: null, slots: defaultSlots() } };
  }

  function resolvedForNative(slots) {
    const language = lang();
    return slots.map(function (slot) {
      return {
        id: slot.id,
        enabled: slot.enabled === true,
        hour: slot.hour,
        minute: slot.minute,
        title: displayTitle(slot, language),
        subtitle: displaySubtitle(slot),
      };
    });
  }

  function shouldAskPreprompt(ctx) {
    if (!ctx || !ctx.native || !ctx.loggedIn) return false;
    if ((ctx.launchCount || 0) < 2) return false;
    if (ctx.systemAnswered) return false;
    if (ctx.status !== 'undetermined') return false;
    if (ctx.dismissedUntil && ctx.now < ctx.dismissedUntil) return false;
    return true;
  }

  function storageGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function storageSet(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
  }

  function systemAnswered() {
    const value = storageGet(SYSTEM_KEY);
    return value === 'granted' || value === 'denied';
  }
  function markSystem(status) {
    if (status === 'granted' || status === 'denied') storageSet(SYSTEM_KEY, status);
  }

  function bumpLaunch() {
    try {
      const next = (parseInt(localStorage.getItem(LAUNCH_KEY) || '0', 10) || 0) + 1;
      localStorage.setItem(LAUNCH_KEY, String(next));
      return next;
    } catch (e) {
      return 1;
    }
  }

  function currentCtx() {
    return {
      native: !!(host.isNative && host.isNative()),
      loggedIn: !!(host.getUser && host.getUser()),
      launchCount: launchCount,
      systemAnswered: systemAnswered() || device.status === 'granted' || device.status === 'denied',
      status: device.status,
      dismissedUntil: parseInt(storageGet(DISMISS_KEY) || '0', 10) || 0,
      now: Date.now(),
      onboardingOpen: !!(host.onboardingOpen && host.onboardingOpen()),
      modalOpen: !!(host.modalOpen && host.modalOpen()),
    };
  }

  function callNative(type, extra, timeoutMs) {
    return new Promise(function (resolve) {
      const bridge = typeof window !== 'undefined' ? window.ReactNativeWebView : null;
      if (!bridge || !(host.isNative && host.isNative())) {
        resolve(null);
        return;
      }
      const id = type + '-' + Date.now() + '-' + Math.random().toString(36).slice(2);
      const timer = setTimeout(function () {
        bridgePending.delete(id);
        resolve({ status: 'unsupported', canAskAgain: false });
      }, timeoutMs);
      bridgePending.set(id, function (result) {
        clearTimeout(timer);
        bridgePending.delete(id);
        resolve(result && typeof result === 'object' ? result : { status: 'unsupported', canAskAgain: false });
      });
      try {
        bridge.postMessage(JSON.stringify(Object.assign({ type: type, id: id }, extra || {})));
      } catch (e) {
        clearTimeout(timer);
        bridgePending.delete(id);
        resolve({ status: 'unsupported', canAskAgain: false });
      }
    });
  }

  async function readDevice() {
    if (!(host.isNative && host.isNative())) return { status: 'unavailable', canAskAgain: false };
    const result = await callNative('push-status', null, BRIDGE_MS);
    if (!result || result.status === 'unsupported') return { status: 'unsupported', canAskAgain: false };
    if (result.status === 'granted' || result.status === 'denied' || result.status === 'undetermined') {
      return { status: result.status, canAskAgain: result.canAskAgain !== false };
    }
    return { status: 'unavailable', canAskAgain: false };
  }

  function logPrompt(kind) {
    const row = { kind: kind, at: new Date().toISOString() };
    try {
      const prev = JSON.parse(storageGet(LOG_KEY) || '[]');
      const next = Array.isArray(prev) ? prev : [];
      next.push(row);
      storageSet(LOG_KEY, JSON.stringify(next.slice(-50)));
    } catch (e) {}
    try { host.reachGoal('push_preprompt', { kind: kind }); } catch (e) {}
    const user = host.getUser && host.getUser();
    const supabase = host.getSupabase && host.getSupabase();
    if (!user || !supabase) return;
    let deviceId = null;
    try { deviceId = localStorage.getItem('anon_device_id'); } catch (e) {}
    supabase.from('push_prompt_events').insert({
      user_id: user.id,
      kind: kind,
      device_id: deviceId && deviceId.length <= 64 ? deviceId : null,
    }).then(function () {}, function () {});
  }

  function writeStore(store, options) {
    const opts = options || {};
    const next = { updatedAt: store.updatedAt || null, slots: normalizeSlots(store.slots) };
    try { localStorage.setItem(STORE_KEY, JSON.stringify(next)); } catch (e) {}
    if (opts.schedule !== false) void syncNative(next.slots);
    if (opts.push !== false && next.updatedAt) void pushRemote(next);
    return next;
  }

  let editTimer = null;
  function persistEdit(slots) {
    const next = writeStore({ updatedAt: new Date().toISOString(), slots: slots }, { push: false, schedule: false });
    clearTimeout(editTimer);
    editTimer = setTimeout(function () {
      void syncNative(next.slots);
      void pushRemote(readStore());
    }, 300);
    return next;
  }

  async function pushRemote(store) {
    const user = host.getUser && host.getUser();
    const supabase = host.getSupabase && host.getSupabase();
    if (!user || !supabase || !store.updatedAt) return;
    try {
      await supabase.from('reminder_prefs').upsert({
        user_id: user.id,
        slots: store.slots,
        updated_at: store.updatedAt,
      }, { onConflict: 'user_id' });
    } catch (e) {}
  }

  async function pullRemote() {
    const user = host.getUser && host.getUser();
    const supabase = host.getSupabase && host.getSupabase();
    if (!user || !supabase) return;
    let data = null;
    let error = null;
    try {
      const result = await supabase.from('reminder_prefs').select('slots, updated_at').eq('user_id', user.id).maybeSingle();
      data = result.data;
      error = result.error;
    } catch (e) {
      return;
    }
    if (error || !data) return;
    const merged = mergeStores(readStore(), { updatedAt: data.updated_at, slots: data.slots });
    if (merged.source === 'remote') {
      writeStore(merged.store, { push: false, schedule: true });
      renderSettingsIfOpen();
    } else if ((Date.parse(readStore().updatedAt || '') || 0) > (Date.parse(data.updated_at || '') || 0)) {
      void pushRemote(readStore());
    }
  }

  async function syncNative(slots) {
    if (!(host.isNative && host.isNative())) return;
    await callNative('schedule-reminders', { reminders: resolvedForNative(slots || readStore().slots) }, BRIDGE_MS);
  }

  async function refreshDevice() {
    const prev = device.status;
    device = await readDevice();
    if (device.status === 'granted' || device.status === 'denied') markSystem(device.status);
    renderPermissionNote();
    if (device.status === 'granted' && prev !== 'granted') void syncNative();
  }

  function permissionHtml() {
    if (!(host.isNative && host.isNative())) {
      return '<p class="push-note">' + esc(tr('webNote')) + '</p>';
    }
    if (device.status === 'denied') {
      return '<div class="push-note push-note-warn"><p>' + esc(tr('deniedNote')) + '</p><button type="button" class="push-settings-btn" data-push-action="open-settings">' + esc(tr('openSettings')) + '</button></div>';
    }
    if (device.status === 'unsupported') return '<p class="push-note">' + esc(tr('unsupportedNote')) + '</p>';
    if (device.status === 'granted') return '<p class="push-note">' + esc(tr('grantedNote')) + '</p>';
    if (device.status === 'undetermined') return '<p class="push-note">' + esc(tr('askNote')) + '</p>';
    return '';
  }

  function renderPermissionNote() {
    const note = typeof document !== 'undefined' ? document.getElementById('push-permission-note') : null;
    if (note) note.innerHTML = permissionHtml();
  }

  function fieldValue(slot, field) {
    if (field === 'title') {
      return slot.titleEdited ? clip(slot.title, TITLE_MAX) : displayTitle(slot, lang());
    }
    return slot.subtitleEdited ? clip(slot.subtitle, SUBTITLE_MAX) : '';
  }

  function settingsHtml() {
    const slots = readStore().slots;
    const cards = slots.map(function (slot) {
      const title = fieldValue(slot, 'title');
      const subtitle = fieldValue(slot, 'subtitle');
      const time = pad(slot.hour) + ':' + pad(slot.minute);
      return (
        '<article class="reminder-card' + (slot.enabled ? '' : ' is-muted') + '" data-slot="' + slot.id + '">' +
          '<div class="reminder-top">' +
            '<div class="reminder-name">' + esc(tr(slot.id)) + '</div>' +
            '<input class="reminder-time" data-field="time" type="time" step="60" value="' + time + '" aria-label="' + esc(tr(slot.id)) + '">' +
            '<button type="button" class="reminder-switch" data-push-action="toggle" role="switch" aria-checked="' + (slot.enabled ? 'true' : 'false') + '" aria-label="' + esc(tr(slot.id) + ', ' + (slot.enabled ? tr('toggleOn') : tr('toggleOff'))) + '">' +
              '<span class="reminder-switch-knob"></span>' +
            '</button>' +
          '</div>' +
          '<label class="reminder-field"><span>' + esc(tr('titleLabel')) + '</span>' +
            '<textarea class="reminder-input" data-field="title" rows="2" maxlength="' + TITLE_MAX + '" autocomplete="off">' + esc(title) + '</textarea>' +
            '<i data-count="title">' + title.length + '/' + TITLE_MAX + '</i>' +
          '</label>' +
          '<label class="reminder-field"><span>' + esc(tr('subtitleLabel')) + '</span>' +
            '<input class="reminder-input" data-field="subtitle" type="text" maxlength="' + SUBTITLE_MAX + '" value="' + esc(subtitle) + '" autocomplete="off">' +
            '<i data-count="subtitle">' + subtitle.length + '/' + SUBTITLE_MAX + '</i>' +
          '</label>' +
        '</article>'
      );
    }).join('');
    return (
      '<section class="settings-section" id="push-reminders">' +
        '<div class="settings-section-title">' + esc(tr('section')) + '</div>' +
        '<p class="push-hint">' + esc(tr('hint')) + '</p>' +
        '<p class="push-limit">' + esc(tr('limit')) + '</p>' +
        '<div id="push-permission-note">' + permissionHtml() + '</div>' +
        '<div class="reminder-list">' + cards + '</div>' +
      '</section>'
    );
  }

  function renderSettingsIfOpen() {
    const rootEl = typeof document !== 'undefined' ? document.getElementById('push-reminders') : null;
    if (!rootEl || !rootEl.parentNode) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = settingsHtml();
    const next = wrap.firstElementChild;
    rootEl.replaceWith(next);
    bindSettings(next);
  }

  function updateCardMute(card, slot) {
    card.classList.toggle('is-muted', !slot.enabled);
    const button = card.querySelector('[data-push-action="toggle"]');
    if (!button) return;
    button.setAttribute('aria-checked', slot.enabled ? 'true' : 'false');
    button.setAttribute('aria-label', tr(slot.id) + ', ' + (slot.enabled ? tr('toggleOn') : tr('toggleOff')));
  }

  function slotsFromDom() {
    return readStore().slots;
  }

  function onSettingsInput(event) {
    const input = event.target;
    if (!input || !input.getAttribute) return;
    const field = input.getAttribute('data-field');
    const card = input.closest ? input.closest('[data-slot]') : null;
    if (!field || !card) return;
    const id = card.getAttribute('data-slot');
    const slots = slotsFromDom();
    const slot = slots.filter(function (item) { return item.id === id; })[0];
    if (!slot) return;
    if (field === 'time') {
      const parts = String(input.value || '').split(':');
      const hour = parseInt(parts[0], 10);
      const minute = parseInt(parts[1], 10);
      if (Number.isInteger(hour) && hour >= 0 && hour <= 23) slot.hour = hour;
      if (Number.isInteger(minute) && minute >= 0 && minute <= 59) slot.minute = minute;
    } else if (field === 'title' || field === 'subtitle') {
      const max = field === 'title' ? TITLE_MAX : SUBTITLE_MAX;
      const clipped = clip(input.value, max);
      if (clipped !== input.value) input.value = clipped;
      slot[field] = clipped;
      slot[field === 'title' ? 'titleEdited' : 'subtitleEdited'] = true;
      const count = card.querySelector('[data-count="' + field + '"]');
      if (count) count.textContent = clipped.length + '/' + max;
    }
    persistEdit(slots);
  }

  async function turnOn(slot, card) {
    slot.enabled = true;
    updateCardMute(card, slot);
    persistEdit(readStore().slots.map(function (item) { return item.id === slot.id ? slot : item; }));
    if (!(host.isNative && host.isNative())) return;
    if (device.status === 'denied' || device.status === 'unsupported') {
      renderPermissionNote();
      return;
    }
    if (device.status === 'granted') return;
    const result = await callNative('request-push', null, 60000);
    const status = result && result.status === 'granted' ? 'granted' : 'denied';
    device = { status: status, canAskAgain: !!(result && result.canAskAgain) };
    markSystem(status);
    logPrompt(status === 'granted' ? 'system_granted' : 'system_denied');
    renderPermissionNote();
    if (status === 'granted') void syncNative();
  }

  function bindSettings(rootEl) {
    const scope = rootEl || (typeof document !== 'undefined' ? document.getElementById('push-reminders') : null);
    if (!scope || scope.dataset.bound === '1') return;
    scope.dataset.bound = '1';
    scope.addEventListener('input', onSettingsInput);
    scope.addEventListener('change', onSettingsInput);
    scope.addEventListener('click', function (event) {
      const button = event.target.closest ? event.target.closest('[data-push-action]') : null;
      if (!button || !scope.contains(button)) return;
      const action = button.getAttribute('data-push-action');
      if (action === 'open-settings') {
        void callNative('open-settings', null, 1000);
        return;
      }
      if (action !== 'toggle') return;
      const card = button.closest('[data-slot]');
      if (!card) return;
      const id = card.getAttribute('data-slot');
      const slots = readStore().slots;
      const slot = slots.filter(function (item) { return item.id === id; })[0];
      if (!slot) return;
      if (slot.enabled) {
        slot.enabled = false;
        updateCardMute(card, slot);
        persistEdit(slots);
        return;
      }
      void turnOn(slot, card);
    });
  }

  function closePreprompt() {
    const el = typeof document !== 'undefined' ? document.getElementById('push-preprompt') : null;
    if (el) el.remove();
  }

  function sheetHtml(mode) {
    if (mode === 'denied') {
      return (
        '<div class="push-sheet" role="document">' +
          '<div class="push-mark" aria-hidden="true">🔔</div>' +
          '<h2 id="push-preprompt-title">' + esc(tr('deniedTitle')) + '</h2>' +
          '<p>' + esc(tr('deniedNote')) + '</p>' +
          '<button type="button" class="push-primary" data-push-choice="settings">' + esc(tr('openSettings')) + '</button>' +
          '<button type="button" class="push-secondary" data-push-choice="close">' + esc(tr('close')) + '</button>' +
        '</div>'
      );
    }
    return (
      '<div class="push-sheet" role="document">' +
        '<div class="push-mark" aria-hidden="true">🔔</div>' +
        '<h2 id="push-preprompt-title">' + esc(tr('promptTitle')) + '</h2>' +
        '<p>' + esc(tr('promptBody')) + '</p>' +
        '<ul class="push-benefits"><li>' + esc(tr('benefit1')) + '</li><li>' + esc(tr('benefit2')) + '</li><li>' + esc(tr('benefit3')) + '</li></ul>' +
        '<button type="button" class="push-primary" data-push-choice="accept">' + esc(tr('turnOn')) + '</button>' +
        '<button type="button" class="push-secondary" data-push-choice="dismiss">' + esc(tr('notNow')) + '</button>' +
      '</div>'
    );
  }

  function openPreprompt(options) {
    const opts = options || {};
    if (typeof document === 'undefined') return;
    closePreprompt();
    ensureStyle();
    const layer = document.createElement('div');
    layer.id = 'push-preprompt';
    layer.className = 'push-preprompt';
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-modal', 'true');
    layer.setAttribute('aria-labelledby', 'push-preprompt-title');
    layer.innerHTML = sheetHtml('ask');
    document.body.appendChild(layer);
    if (opts.log !== false) logPrompt('impression');
    const primary = layer.querySelector('.push-primary');
    if (primary) primary.focus();
    layer.addEventListener('click', function (event) {
      const button = event.target.closest ? event.target.closest('[data-push-choice]') : null;
      if (!button) return;
      const choice = button.getAttribute('data-push-choice');
      if (choice === 'dismiss') {
        if (opts.log !== false) logPrompt('dismiss');
        storageSet(DISMISS_KEY, String(Date.now() + DISMISS_MS));
        closePreprompt();
        return;
      }
      if (choice === 'close') {
        closePreprompt();
        return;
      }
      if (choice === 'settings') {
        void callNative('open-settings', null, 1000);
        closePreprompt();
        return;
      }
      if (choice !== 'accept' || button.disabled) return;
      button.disabled = true;
      if (opts.log !== false) logPrompt('accept');
      void callNative('request-push', null, 60000).then(function (result) {
        const status = result && result.status === 'granted' ? 'granted' : 'denied';
        device = { status: status, canAskAgain: !!(result && result.canAskAgain) };
        markSystem(status);
        if (opts.log !== false) logPrompt(status === 'granted' ? 'system_granted' : 'system_denied');
        if (status === 'granted') {
          void syncNative();
          closePreprompt();
          try { host.toast(tr('grantedNote'), 'success'); } catch (e) {}
          return;
        }
        layer.innerHTML = sheetHtml('denied');
        renderPermissionNote();
      });
    });
  }

  function delay(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  async function considerPrompt() {
    await delay(DELAY_MS);
    for (let i = 0; i < 40; i++) {
      const ctx = currentCtx();
      if (!shouldAskPreprompt(ctx)) return;
      if (ctx.onboardingOpen || ctx.modalOpen) {
        await delay(3000);
        continue;
      }
      openPreprompt({ log: true });
      return;
    }
  }

  function ensureStyle() {
    if (typeof document === 'undefined' || document.getElementById('habits-push-style')) return;
    const style = document.createElement('style');
    style.id = 'habits-push-style';
    style.textContent = [
      '.push-hint,.push-limit{font-size:.75rem;line-height:1.4;color:var(--text2,#b7b7c9);margin:0 0 6px}',
      '.push-limit{color:var(--text3,#8a8aa3);margin-bottom:8px}',
      '.push-note{font-size:.75rem;line-height:1.45;color:var(--text2,#b7b7c9);margin:0 0 10px}',
      '.push-note-warn{background:rgba(247,95,107,.08);border:1px solid rgba(247,95,107,.28);border-radius:12px;padding:10px 12px}',
      '.push-note-warn p{margin:0}',
      '.push-settings-btn,.push-primary,.push-secondary{font-family:inherit;cursor:pointer}',
      '.push-settings-btn{margin-top:8px;border:none;background:var(--accent,#7c6af7);color:#fff;border-radius:10px;padding:8px 12px;font-size:.78rem;font-weight:650}',
      '.reminder-list{display:flex;flex-direction:column;gap:8px}',
      '.reminder-card{background:var(--bg3,#1e1e28);border:1px solid var(--border,#2e2e3e);border-radius:14px;padding:10px 12px}',
      '.reminder-card.is-muted .reminder-name,.reminder-card.is-muted .reminder-field{opacity:.45}',
      '.reminder-top{display:flex;align-items:center;gap:8px;margin-bottom:8px}',
      '.reminder-name{font-size:.84rem;font-weight:700;flex:1}',
      '.reminder-time{background:var(--bg,#0f0f13);color:var(--text,#e8e8f0);border:1px solid var(--border,#2e2e3e);border-radius:8px;padding:6px 8px;font-family:inherit;font-size:16px}',
      '.reminder-switch{position:relative;width:52px;height:32px;border-radius:16px;border:1px solid var(--border,#2e2e3e);background:#2a2a36;padding:0;flex:none}',
      '.reminder-switch[aria-checked="true"]{background:var(--accent,#7c6af7);border-color:transparent}',
      '.reminder-switch-knob{position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .16s ease}',
      '.reminder-switch[aria-checked="true"] .reminder-switch-knob{transform:translateX(20px)}',
      '.reminder-field{display:block;margin-top:6px}',
      '.reminder-field span,.reminder-field i{display:block;font-style:normal;font-size:.68rem;color:var(--text3,#8a8aa3)}',
      '.reminder-field i{text-align:right;margin-top:2px}',
      '.reminder-input{width:100%;margin-top:4px;background:var(--bg,#0f0f13);color:var(--text,#e8e8f0);border:1px solid var(--border,#2e2e3e);border-radius:10px;padding:8px 10px;font-family:inherit;font-size:16px;line-height:1.35}',
      'textarea.reminder-input{display:block;resize:none;min-height:52px}',
      '.reminder-input:focus{outline:none;border-color:var(--accent,#7c6af7)}',
      '.push-preprompt{position:fixed;inset:0;z-index:4200;background:rgba(0,0,0,.72);display:flex;align-items:flex-end;justify-content:center}',
      '.push-sheet{width:100%;max-width:480px;background:var(--bg2,#16161d);border:1px solid var(--border,#2e2e3e);border-radius:24px 24px 0 0;padding:22px 20px calc(22px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)));box-shadow:0 24px 64px rgba(0,0,0,.45)}',
      '.push-mark{width:48px;height:48px;border-radius:16px;display:flex;align-items:center;justify-content:center;background:rgba(124,106,247,.16);font-size:1.3rem;margin-bottom:12px}',
      '.push-sheet h2{font-size:1.25rem;line-height:1.2;margin:0 0 8px}',
      '.push-sheet p{margin:0;color:var(--text2,#b7b7c9);font-size:.9rem;line-height:1.45}',
      '.push-benefits{margin:14px 0 18px;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px}',
      '.push-benefits li{font-size:.84rem;line-height:1.35;padding-left:18px;position:relative}',
      '.push-benefits li:before{content:"";position:absolute;left:0;top:.45em;width:8px;height:8px;border-radius:50%;background:var(--accent,#7c6af7)}',
      '.push-primary,.push-secondary{width:100%;border-radius:12px;padding:12px 14px;font-size:.92rem;font-weight:650}',
      '.push-primary{border:none;background:var(--accent,#7c6af7);color:#fff}',
      '.push-primary:disabled{opacity:.55}',
      '.push-secondary{margin-top:8px;background:transparent;color:var(--text,#e8e8f0);border:1px solid var(--border,#2e2e3e)}',
      '@media(min-width:769px){.push-preprompt{align-items:center;padding:20px}.push-sheet{border-radius:24px}}'
    ].join('');
    document.head.appendChild(style);
  }

  function install(next) {
    host = Object.assign(host, next || {});
    if (typeof window === 'undefined') return;
    ensureStyle();
    launchCount = bumpLaunch();
    window.__habitsBridgeReply = function (id, result) {
      const pending = bridgePending.get(id);
      if (pending) pending(result);
    };
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') void refreshDevice();
    });
    window.addEventListener('habits-app-active', function () { void refreshDevice(); });
    void refreshDevice();
  }

  function onSession(user) {
    if (!user) return;
    void pullRemote();
    if (promptStarted) return;
    promptStarted = true;
    void refreshDevice().then(function () {
      if (!shouldAskPreprompt(currentCtx())) return;
      void considerPrompt();
    });
  }

  function silence() {
    const store = readStore();
    store.updatedAt = new Date().toISOString();
    store.slots = store.slots.map(function (slot) {
      return Object.assign({}, slot, { enabled: false });
    });
    writeStore(store, { push: true, schedule: true });
    renderSettingsIfOpen();
  }

  return {
    TITLE_MAX: TITLE_MAX,
    SUBTITLE_MAX: SUBTITLE_MAX,
    COPY: COPY,
    DELAY_MS: DELAY_MS,
    clip: clip,
    defaultSlots: defaultSlots,
    normalizeSlots: normalizeSlots,
    displayTitle: displayTitle,
    displaySubtitle: displaySubtitle,
    mergeStores: mergeStores,
    shouldAskPreprompt: shouldAskPreprompt,
    install: install,
    onSession: onSession,
    settingsHtml: settingsHtml,
    bindSettings: bindSettings,
    openPreprompt: openPreprompt,
    closePreprompt: closePreprompt,
    silence: silence,
  };
});
