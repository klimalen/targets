import test from 'node:test';
import assert from 'node:assert/strict';
import HabitsPush from './push-reminders.js';

const {
  TITLE_MAX,
  SUBTITLE_MAX,
  COPY,
  clip,
  defaultSlots,
  normalizeSlots,
  displayTitle,
  daysLabel,
  expandSchedule,
  mergeStores,
  shouldAskPreprompt,
} = HabitsPush;

test('default titles fit the iOS one-line caps', () => {
  for (const lang of ['en', 'ru']) {
    for (const key of ['morningTitle', 'ownTitle', 'eveningTitle']) {
      assert.ok(COPY[lang][key].length <= TITLE_MAX, lang + ' ' + key + ' is ' + COPY[lang][key].length);
    }
  }
  assert.equal(COPY.en.promptTitle, 'In your own words');
  assert.equal(COPY.en.promptBody, 'You set the time and the text. A note of support, or a reminder to log the day.');
  assert.equal(COPY.ru.promptTitle, 'Своими словами');
  assert.equal(COPY.en.eveningTitle, "Don't forget to log what you managed today");
  assert.equal(COPY.en.morningTitle, "Hi! Have a good day, you've got this");
  assert.equal(SUBTITLE_MAX, 50);
});

test('defaults: two on, three off, every day selected', () => {
  const slots = defaultSlots();
  assert.deepEqual(slots.map((slot) => [slot.id, slot.enabled, slot.hour, slot.minute]), [
    ['morning', true, 8, 0],
    ['midday', false, 12, 0],
    ['afternoon', false, 15, 0],
    ['early', false, 18, 0],
    ['evening', true, 21, 0],
  ]);
  assert.deepEqual(slots[0].days, [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(COPY.en.benefit2, 'Up to five times a day');
  assert.equal(COPY.ru.benefit2, 'До пяти раз в день');
});

test('day labels and the weekly schedule stay within the iOS pending cap', () => {
  assert.equal(daysLabel([1, 2, 3, 4, 5, 6, 7], 'en'), 'Every day');
  assert.equal(daysLabel([1, 2, 3, 4, 5], 'en'), 'Weekdays');
  assert.equal(daysLabel([1, 3, 5], 'en'), 'Mon, Wed, Fri');
  assert.equal(daysLabel([1, 3, 5], 'ru'), 'Пн, Ср, Пт');
  assert.equal(daysLabel([], 'en'), 'Every day');
  const plan = expandSchedule(defaultSlots(), 'en');
  assert.equal(plan.length, 14);
  assert.deepEqual(plan.filter((item) => item.slot === 'morning').map((item) => item.weekday), [2, 3, 4, 5, 6, 7, 1]);
  const allOn = defaultSlots().map((slot) => ({ ...slot, enabled: true }));
  assert.equal(expandSchedule(allOn, 'en').length, 35);
});

test('unedited text follows language and an edit sticks', () => {
  const [morning] = defaultSlots();
  assert.equal(displayTitle(morning, 'en'), COPY.en.morningTitle);
  assert.equal(displayTitle(morning, 'ru'), COPY.ru.morningTitle);
  morning.titleEdited = true;
  morning.title = 'My line';
  assert.equal(displayTitle(morning, 'ru'), 'My line');
});

test('turning a slot off keeps its text and time', () => {
  const slots = normalizeSlots([
    { id: 'evening', enabled: false, hour: 22, minute: 15, title: 'Still here', titleEdited: true, subtitle: 'Extra', subtitleEdited: true },
  ]);
  const evening = slots.find((slot) => slot.id === 'evening');
  assert.equal(evening.enabled, false);
  assert.equal(evening.hour, 22);
  assert.equal(evening.minute, 15);
  assert.equal(evening.title, 'Still here');
  assert.equal(evening.subtitle, 'Extra');
  assert.deepEqual(evening.days, [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(slots[0].enabled, true);
  const legacy = normalizeSlots([{ id: 'day', enabled: false, hour: 14, minute: 30, days: [1, 3, 5] }]);
  const afternoon = legacy.find((slot) => slot.id === 'afternoon');
  assert.equal(afternoon.hour, 14);
  assert.equal(afternoon.minute, 30);
  assert.deepEqual(afternoon.days, [1, 3, 5]);
});

test('clip stops at the truncation cap', () => {
  assert.equal(clip('a'.repeat(50), TITLE_MAX).length, TITLE_MAX);
  assert.equal(clip('line\nbreak', 20), 'line break');
});

test('remote settings win only when they are newer', () => {
  const local = { updatedAt: '2026-12-10T12:00:00.000Z', slots: defaultSlots() };
  const remote = { updatedAt: '2026-12-10T13:00:00.000Z', slots: [{ id: 'morning', enabled: false, hour: 9, minute: 30 }] };
  assert.equal(mergeStores(local, remote).source, 'remote');
  assert.equal(mergeStores(local, remote).store.slots[0].hour, 9);
  assert.equal(mergeStores(local, { updatedAt: '2026-12-10T11:00:00.000Z', slots: [] }).source, 'local');
});

test('pre-prompt waits until a later signed-in launch and stops after the system answer', () => {
  const base = { native: true, loggedIn: true, launchCount: 2, systemAnswered: false, status: 'undetermined', dismissedUntil: 0, now: 100 };
  assert.equal(shouldAskPreprompt(base), true);
  assert.equal(shouldAskPreprompt({ ...base, launchCount: 1 }), false);
  assert.equal(shouldAskPreprompt({ ...base, loggedIn: false }), false);
  assert.equal(shouldAskPreprompt({ ...base, native: false }), false);
  assert.equal(shouldAskPreprompt({ ...base, systemAnswered: true }), false);
  assert.equal(shouldAskPreprompt({ ...base, status: 'denied' }), false);
  assert.equal(shouldAskPreprompt({ ...base, status: 'granted' }), false);
  assert.equal(shouldAskPreprompt({ ...base, dismissedUntil: 200, now: 150 }), false);
  assert.equal(shouldAskPreprompt({ ...base, dismissedUntil: 200, now: 200 }), true);
});
