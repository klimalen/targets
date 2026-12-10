/**
 * Daily reminders for a site that also runs inside an Expo WebView.
 *
 * Copy this file into another app, then:
 * 1. HabitsPush.install(host) once the page can read language, auth, and Supabase.
 * 2. HabitsPush.onSession(user) after a signed-in session is known.
 * 3. Drop HabitsPush.settingsEntryHtml() into settings. It opens the reminders page.
 * 4. Teach the shell the bridge messages push-status, request-push,
 *    open-settings, and schedule-reminders (see mobile/App.js).
 * 5. Ship a new native build. The phone schedules one local weekly notification
 *    per selected weekday. A server push is not used, so no APNs key is required.
 *
 * Permission follows GAME. (klimalen/tennis): a soft in-app sheet first, and
 * the iOS system dialog only if the person agrees. GAME. then sends remote
 * pushes for invites and messages. A fixed time of day is more reliable as a
 * local weekly trigger, which fires from the phone clock while the app is closed.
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
  const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];
  const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const SLOTS = [
    { id: 'morning', hour: 8, minute: 0, enabled: true, titleKey: 'morningTitle' },
    { id: 'midday', hour: 12, minute: 0, enabled: false, titleKey: 'ownTitle' },
    { id: 'afternoon', hour: 15, minute: 0, enabled: false, titleKey: 'ownTitle' },
    { id: 'early', hour: 18, minute: 0, enabled: false, titleKey: 'ownTitle' },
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
      nav: 'Notifications',
      edit: 'Edit',
      back: 'Back',
      backSettings: 'Settings',
      timeLabel: 'Time',
      titleLabel: 'Title',
      subtitleLabel: 'Subtitle, optional',
      daysLabel: 'Days',
      morningTitle: "Hi! Have a good day, you've got this",
      ownTitle: 'Write your own reminder',
      eveningTitle: "Don't forget to log what you managed today",
      everyDay: 'Every day',
      weekdays: 'Weekdays',
      mon: 'Mon',
      tue: 'Tue',
      wed: 'Wed',
      thu: 'Thu',
      fri: 'Fri',
      sat: 'Sat',
      sun: 'Sun',
      needDay: 'Pick at least one day',
      grantedNote: 'Each one that is on arrives at its time, on the days you picked.',
      deniedNote: 'Notifications are off for Daily Habit. Open Settings, tap Notifications, then Daily Habit, and turn on Allow Notifications.',
      unsupportedNote: 'This installed app cannot schedule reminders yet. A newer build is needed.',
      openSettings: 'Open Settings',
      promptTitle: 'In your own words',
      promptBody: 'You set the time and the text. A note of support, or a reminder to log the day.',
      benefit1: 'Write anything you like',
      benefit2: 'Up to five times a day',
      benefit3: 'Change them in Settings → Notifications',
      turnOn: 'Turn on notifications',
      notNow: 'Not now',
      deniedTitle: 'Notifications are off',
      close: 'Close',
      toggleOn: 'On',
      toggleOff: 'Off',
    },
    ru: {
      nav: 'Уведомления',
      edit: 'Изменить',
      back: 'Назад',
      backSettings: 'Настройки',
      timeLabel: 'Время',
      titleLabel: 'Заголовок',
      subtitleLabel: 'Подзаголовок, можно пустым',
      daysLabel: 'Дни',
      morningTitle: 'Привет! Хорошего дня, ты справишься',
      ownTitle: 'Напиши своё напоминание',
      eveningTitle: 'Не забудь записать, что получилось',
      everyDay: 'Каждый день',
      weekdays: 'По будням',
      mon: 'Пн',
      tue: 'Вт',
      wed: 'Ср',
      thu: 'Чт',
      fri: 'Пт',
      sat: 'Сб',
      sun: 'Вс',
      needDay: 'Выберите хотя бы один день',
      grantedNote: 'Включённые приходят в своё время, в выбранные дни.',
      deniedNote: 'Уведомления для Daily Habit выключены. Откройте Настройки → Уведомления → Daily Habit и включите «Допуск уведомлений».',
      unsupportedNote: 'Эта сборка приложения ещё не умеет ставить напоминания. Нужна новая версия.',
      openSettings: 'Открыть Настройки',
      promptTitle: 'Своими словами',
      promptBody: 'Время и текст задаёте вы. Поддержка себе или напоминание отметить день.',
      benefit1: 'Можно написать что угодно',
      benefit2: 'До пяти раз в день',
      benefit3: 'Меняется в Настройках → Уведомления',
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
  let screen = { name: 'closed' };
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

  function normalizeDays(value) {
    const source = Array.isArray(value) ? value : WEEKDAYS;
    const seen = {};
    const days = [];
    source.forEach(function (day) {
      const n = Number(day);
      if (n >= 1 && n <= 7 && !seen[n]) {
        seen[n] = true;
        days.push(n);
      }
    });
    days.sort(function (a, b) { return a - b; });
    return days.length ? days : WEEKDAYS.slice();
  }

  function defaultSlots() {
    return SLOTS.map(function (slot) {
      return {
        id: slot.id,
        enabled: slot.enabled,
        hour: slot.hour,
        minute: slot.minute,
        days: WEEKDAYS.slice(),
        title: '',
        subtitle: '',
        titleEdited: false,
        subtitleEdited: false,
      };
    });
  }

  function normalizeSlots(input) {
    const list = Array.isArray(input) ? input.slice() : [];
    const hasAfternoon = list.some(function (item) { return item && item.id === 'afternoon'; });
    if (!hasAfternoon) {
      const legacy = list.filter(function (item) { return item && item.id === 'day'; })[0];
      if (legacy) list.push(Object.assign({}, legacy, { id: 'afternoon' }));
    }
    const byId = {};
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
        days: normalizeDays(item.days),
        title: clip(item.title, TITLE_MAX),
        subtitle: clip(item.subtitle, SUBTITLE_MAX),
        titleEdited: item.titleEdited === true,
        subtitleEdited: item.subtitleEdited === true,
      };
    });
  }

  function slotSpec(id) {
    for (let i = 0; i < SLOTS.length; i++) if (SLOTS[i].id === id) return SLOTS[i];
    return null;
  }

  function displayTitle(slot, language) {
    if (slot.titleEdited) return clip(slot.title, TITLE_MAX).trim();
    const spec = slotSpec(slot.id);
    return copy(language, spec ? spec.titleKey : 'ownTitle');
  }

  function daysLabel(days, language) {
    const selected = normalizeDays(days);
    if (selected.length === 7) return copy(language, 'everyDay');
    if (selected.length === 5 && selected[0] === 1 && selected[4] === 5) return copy(language, 'weekdays');
    return selected.map(function (day) { return copy(language, DAY_KEYS[day - 1]); }).join(', ');
  }

  function expoWeekday(isoDay) {
    return isoDay === 7 ? 1 : isoDay + 1;
  }

  function expandSchedule(slots, language) {
    const plan = [];
    normalizeSlots(slots).forEach(function (slot) {
      if (slot.enabled !== true) return;
      const title = displayTitle(slot, language).trim();
      if (!title) return;
      normalizeDays(slot.days).forEach(function (isoDay) {
        plan.push({
          id: slot.id + '-' + isoDay,
          slot: slot.id,
          weekday: expoWeekday(isoDay),
          hour: slot.hour,
          minute: slot.minute,
          title: title,
          subtitle: displaySubtitle(slot),
        });
      });
    });
    return plan.slice(0, 60);
  }

  function dayButtons(days) {
    const selected = normalizeDays(days);
    return WEEKDAYS.map(function (day) {
      const on = selected.indexOf(day) !== -1;
      return '<button type="button" class="reminder-day" data-push-action="day" data-day="' + day + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(tr(DAY_KEYS[day - 1])) + '</button>';
    }).join('');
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
    return expandSchedule(slots || readStore().slots, lang());
  }

  function shouldAskPreprompt(ctx) {
    if (!ctx || !ctx.native) return false;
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
    if (device.status === 'denied') {
      return '<div class="push-note push-note-warn"><p>' + esc(tr('deniedNote')) + '</p><button type="button" class="push-settings-btn" data-push-action="open-settings">' + esc(tr('openSettings')) + '</button></div>';
    }
    if (device.status === 'unsupported') return '<p class="push-note">' + esc(tr('unsupportedNote')) + '</p>';
    return '';
  }

  function formatClock(hour, minute) {
    const locale = lang() === 'ru' ? 'ru-RU' : 'en-US';
    try {
      return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, hour, minute));
    } catch (e) {
      return pad(hour) + ':' + pad(minute);
    }
  }

  function orderedSlots(slots) {
    return slots.slice().sort(function (a, b) {
      const delta = (a.hour * 60 + a.minute) - (b.hour * 60 + b.minute);
      if (delta) return delta;
      return String(a.id).localeCompare(String(b.id));
    });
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

  function settingsEntryHtml() {
    if (!(host.isNative && host.isNative())) return '';
    return '<div class="settings-section"><button type="button" class="settings-nav-row" id="openRemindersBtn"><span>' + esc(tr('nav')) + '</span><span class="settings-nav-chevron" aria-hidden="true">›</span></button></div>';
  }

  function listHtml() {
    const rows = orderedSlots(readStore().slots).map(function (slot) {
      const title = displayTitle(slot, lang());
      return (
        '<div class="reminder-row' + (slot.enabled ? '' : ' is-muted') + '" data-slot="' + slot.id + '">' +
          '<button type="button" class="reminder-open" data-push-action="edit">' +
            '<span class="reminder-when">' + esc(formatClock(slot.hour, slot.minute)) + '</span>' +
            '<span class="reminder-main">' +
              '<span class="reminder-copy">' + esc(title) + '</span>' +
              '<span class="reminder-days">' + esc(daysLabel(slot.days, lang())) + '</span>' +
            '</span>' +
            '<span class="reminder-chevron" aria-hidden="true">›</span>' +
          '</button>' +
          '<button type="button" class="reminder-switch" data-push-action="toggle" role="switch" aria-checked="' + (slot.enabled ? 'true' : 'false') + '" aria-label="' + esc(slot.enabled ? tr('toggleOn') : tr('toggleOff')) + '">' +
            '<span class="reminder-switch-knob"></span>' +
          '</button>' +
        '</div>'
      );
    }).join('');
    const note = permissionHtml();
    return (
      '<div id="push-reminders" class="reminder-page">' +
        '<button type="button" class="reminder-back" data-push-action="back">‹ ' + esc(tr('backSettings')) + '</button>' +
        '<div class="modal-title">' + esc(tr('nav')) + '</div>' +
        (note ? '<div id="push-permission-note">' + note + '</div>' : '') +
        '<div class="reminder-list">' + rows + '</div>' +
      '</div>'
    );
  }

  function editHtml(id) {
    const slot = readStore().slots.filter(function (item) { return item.id === id; })[0];
    if (!slot) return listHtml();
    const title = fieldValue(slot, 'title');
    const subtitle = fieldValue(slot, 'subtitle');
    const time = pad(slot.hour) + ':' + pad(slot.minute);
    return (
      '<div id="push-reminders" class="reminder-page" data-editing="' + slot.id + '">' +
        '<button type="button" class="reminder-back" data-push-action="back">‹ ' + esc(tr('nav')) + '</button>' +
        '<div class="modal-title">' + esc(tr('edit')) + '</div>' +
        '<div class="reminder-edit" data-slot="' + slot.id + '">' +
          '<label class="reminder-field"><span>' + esc(tr('timeLabel')) + '</span>' +
            '<input class="reminder-input reminder-time" data-field="time" type="time" step="60" value="' + time + '">' +
          '</label>' +
          '<label class="reminder-field"><span>' + esc(tr('titleLabel')) + '</span>' +
            '<textarea class="reminder-input" data-field="title" rows="2" maxlength="' + TITLE_MAX + '">' + esc(title) + '</textarea>' +
            '<i data-count="title">' + title.length + '/' + TITLE_MAX + '</i>' +
          '</label>' +
          '<label class="reminder-field"><span>' + esc(tr('subtitleLabel')) + '</span>' +
            '<input class="reminder-input" data-field="subtitle" type="text" maxlength="' + SUBTITLE_MAX + '" value="' + esc(subtitle) + '" autocomplete="off">' +
            '<i data-count="subtitle">' + subtitle.length + '/' + SUBTITLE_MAX + '</i>' +
          '</label>' +
          '<div class="reminder-field"><span>' + esc(tr('daysLabel')) + '</span>' +
            '<div class="reminder-day-pills">' + dayButtons(slot.days) + '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderSettingsIfOpen() {
    if (screen.name === 'edit') showEdit(screen.id);
    else if (screen.name === 'list') showList();
  }

  function updateCardMute(card, slot) {
    card.classList.toggle('is-muted', !slot.enabled);
    const button = card.querySelector('[data-push-action="toggle"]');
    if (!button) return;
    button.setAttribute('aria-checked', slot.enabled ? 'true' : 'false');
    button.setAttribute('aria-label', slot.enabled ? tr('toggleOn') : tr('toggleOff'));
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

  function toggleDay(button) {
    const card = button.closest ? button.closest('[data-slot]') : null;
    if (!card) return;
    const day = Number(button.getAttribute('data-day'));
    if (day < 1 || day > 7) return;
    const id = card.getAttribute('data-slot');
    const slots = readStore().slots;
    const slot = slots.filter(function (item) { return item.id === id; })[0];
    if (!slot) return;
    const days = normalizeDays(slot.days).slice();
    const index = days.indexOf(day);
    if (index === -1) days.push(day);
    else if (days.length === 1) {
      try { host.toast(tr('needDay'), 'info'); } catch (e) {}
      return;
    } else days.splice(index, 1);
    days.sort(function (a, b) { return a - b; });
    slot.days = days;
    button.setAttribute('aria-pressed', days.indexOf(day) === -1 ? 'false' : 'true');
    persistEdit(slots);
  }

  function bindPage(scope) {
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
      if (action === 'back') {
        goBack();
        return;
      }
      if (action === 'edit') {
        const card = button.closest('[data-slot]');
        if (card) showEdit(card.getAttribute('data-slot'));
        return;
      }
      if (action === 'day') {
        toggleDay(button);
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

  function paint(html, title) {
    const body = typeof document !== 'undefined' ? document.getElementById('modalBody') : null;
    if (!body) return;
    body.innerHTML = html;
    body.scrollTop = 0;
    const header = document.getElementById('modalFormHeader');
    const heading = document.getElementById('modalFormTitle');
    if (heading) heading.textContent = title;
    setSubpageChrome(true);
    let back = document.getElementById('modalFormBackBtn');
    if (!back && header) {
      back = document.createElement('button');
      back.id = 'modalFormBackBtn';
      back.type = 'button';
      back.className = 'modal-form-back';
      header.insertBefore(back, header.firstChild);
    }
    if (back) {
      back.textContent = '‹';
      back.setAttribute('aria-label', tr('back'));
      back.onclick = goBack;
    }
    bindPage(document.getElementById('push-reminders'));
  }

  function showList() {
    screen = { name: 'list' };
    paint(listHtml(), tr('nav'));
  }

  function showEdit(id) {
    screen = { name: 'edit', id: id };
    paint(editHtml(id), tr('edit'));
  }

  function goBack() {
    if (screen.name === 'edit') {
      showList();
      return;
    }
    screen = { name: 'closed' };
    setSubpageChrome(false);
    if (host.reopenSettings) host.reopenSettings();
  }

  function setSubpageChrome(active) {
    const header = typeof document !== 'undefined' ? document.getElementById('modalFormHeader') : null;
    const closeBtn = typeof document !== 'undefined' ? document.getElementById('modalFormCloseBtn') : null;
    if (header) {
      header.classList.toggle('has-back', active);
      header.classList.toggle('no-close', active);
    }
    if (closeBtn) {
      if (active) {
        closeBtn.setAttribute('aria-hidden', 'true');
        closeBtn.tabIndex = -1;
      } else {
        closeBtn.removeAttribute('aria-hidden');
        closeBtn.tabIndex = 0;
      }
    }
  }

  function openReminders() {
    ensureStyle();
    showList();
  }

  function closePage() {
    screen = { name: 'closed' };
    setSubpageChrome(false);
  }

  function bindSettingsEntry() {
    const button = typeof document !== 'undefined' ? document.getElementById('openRemindersBtn') : null;
    if (!button || button.dataset.bound === '1') return;
    button.dataset.bound = '1';
    button.addEventListener('click', openReminders);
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

  // install and onSession both enter here. The flag is set before any await,
  // so a signed-in launch cannot open the sheet from both paths.
  function startPrompt() {
    if (promptStarted) return;
    promptStarted = true;
    void refreshDevice().then(function () {
      if (!shouldAskPreprompt(currentCtx())) return;
      void considerPrompt();
    });
  }

  function ensureStyle() {
    if (typeof document === 'undefined' || document.getElementById('habits-push-style')) return;
    const style = document.createElement('style');
    style.id = 'habits-push-style';
    style.textContent = [
      '.settings-nav-row{width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 14px;border-radius:12px;border:1px solid var(--border,#2e2e3e);background:var(--bg3,#1e1e28);color:var(--text,#e8e8f0);font-family:inherit;font-size:.9rem;font-weight:600;cursor:pointer;text-align:left}',
      '.settings-nav-row:active{border-color:var(--accent,#7c6af7)}',
      '.settings-nav-chevron{color:var(--text3,#8a8aa3);font-size:1.25rem;font-weight:400;line-height:1}',
      '.push-note{font-size:.78rem;line-height:1.4;color:var(--text2,#b7b7c9);margin:0 0 8px}',
      '.push-note-warn{background:rgba(247,95,107,.08);border:1px solid rgba(247,95,107,.28);border-radius:12px;padding:8px 10px}',
      '.push-note-warn p{margin:0}',
      '.push-settings-btn,.push-primary,.push-secondary{font-family:inherit;cursor:pointer}',
      '.push-settings-btn{margin-top:8px;border:none;background:var(--accent,#7c6af7);color:#fff;border-radius:10px;padding:8px 12px;font-size:.78rem;font-weight:650}',
      '.reminder-page{display:flex;flex-direction:column}',
      '.reminder-back{align-self:flex-start;margin:0 0 8px;padding:0;border:none;background:none;color:var(--accent,#7c6af7);font-family:inherit;font-size:.88rem;font-weight:600;cursor:pointer}',
      '.reminder-list{background:var(--bg3,#1e1e28);border:1px solid var(--border,#2e2e3e);border-radius:14px;overflow:hidden}',
      '.reminder-row{display:flex;align-items:center;gap:6px;padding:0 10px 0 0;border-bottom:1px solid var(--border,#2e2e3e)}',
      '.reminder-row:last-child{border-bottom:none}',
      '.reminder-row.is-muted .reminder-open{opacity:.45}',
      '.reminder-open{flex:1;min-width:0;display:flex;align-items:center;gap:10px;padding:7px 2px 7px 14px;border:none;background:transparent;color:inherit;font-family:inherit;text-align:left;cursor:pointer}',
      '.reminder-when{flex:none;font-variant-numeric:tabular-nums;font-weight:650;font-size:.88rem;min-width:5.2rem;white-space:nowrap}',
      '.reminder-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}',
      '.reminder-copy{min-width:0;font-size:.84rem;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--text2,#b7b7c9)}',
      '.reminder-days{font-size:.68rem;line-height:1.2;color:var(--text3,#8a8aa3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.reminder-day-pills{display:flex;gap:4px;margin-top:4px}',
      '.reminder-day{flex:1;height:30px;border-radius:8px;border:1px solid var(--border,#2e2e3e);background:transparent;color:var(--text2,#b7b7c9);font-family:inherit;font-size:.68rem;font-weight:650;padding:0;cursor:pointer}',
      '.reminder-day[aria-pressed="true"]{background:var(--accent,#7c6af7);border-color:transparent;color:#fff}',
      '.reminder-chevron{flex:none;color:var(--text3,#8a8aa3);font-size:1.15rem;line-height:1}',
      '.reminder-switch{position:relative;width:46px;height:28px;border-radius:14px;border:1px solid var(--border,#2e2e3e);background:#2a2a36;padding:0;flex:none;cursor:pointer}',
      '.reminder-switch[aria-checked="true"]{background:var(--accent,#7c6af7);border-color:transparent}',
      '.reminder-switch-knob{position:absolute;top:2px;left:2px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .16s ease}',
      '.reminder-switch[aria-checked="true"] .reminder-switch-knob{transform:translateX(18px)}',
      '.reminder-edit{background:var(--bg3,#1e1e28);border:1px solid var(--border,#2e2e3e);border-radius:14px;padding:2px 14px 8px}',
      '.reminder-field{display:block;padding:8px 0;border-bottom:1px solid var(--border,#2e2e3e)}',
      '.reminder-field:last-of-type{border-bottom:none}',
      '.reminder-field span{display:block;font-size:.68rem;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--text3,#8a8aa3);margin:0 0 2px}',
      '.reminder-field i{display:block;text-align:right;font-style:normal;font-size:.68rem;color:var(--text3,#8a8aa3);margin-top:2px}',
      '.reminder-input{width:100%;background:transparent;color:var(--text,#e8e8f0);border:none;padding:2px 0;font-family:inherit;font-size:16px;line-height:1.35}',
      'textarea.reminder-input{display:block;resize:none;min-height:44px}',
      '.reminder-input:focus{outline:none}',
      '.reminder-time{color-scheme:dark}',
      '.modal-form-back{width:32px;height:32px;border:none;background:transparent;color:var(--accent,#7c6af7);font-size:1.6rem;line-height:1;display:none;align-items:center;justify-content:center;cursor:pointer;font-family:inherit;flex:none;padding:0 0 2px}',
      '.modal-form-header.has-back .modal-form-back{display:flex}',
      '.modal-form-header.has-back .modal-form-title{flex:1;text-align:center}',
      '.modal-form-header.no-close .modal-form-close{visibility:hidden;pointer-events:none}',
      '@media(max-width:768px){.modal-overlay.form-mode .reminder-back{display:none}}',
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
    startPrompt();
  }

  function onSession(user) {
    if (!user) return;
    void pullRemote();
    startPrompt();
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
    daysLabel: daysLabel,
    expandSchedule: expandSchedule,
    mergeStores: mergeStores,
    shouldAskPreprompt: shouldAskPreprompt,
    install: install,
    onSession: onSession,
    settingsEntryHtml: settingsEntryHtml,
    bindSettingsEntry: bindSettingsEntry,
    openReminders: openReminders,
    closePage: closePage,
    openPreprompt: openPreprompt,
    closePreprompt: closePreprompt,
    silence: silence,
  };
});
