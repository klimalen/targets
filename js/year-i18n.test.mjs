import test from 'node:test';
import assert from 'node:assert/strict';
import YearReviewI18n from './year-i18n.js';

test('English copy has no em dash', () => {
  const values = Object.values(YearReviewI18n.EN);
  values.forEach((text) => {
    assert.equal(String(text).includes('\u2014'), false, text);
  });
});

test('Russian keys used as copy have no em dash', () => {
  Object.keys(YearReviewI18n.EN).forEach((text) => {
    assert.equal(String(text).includes('\u2014'), false, text);
  });
});

test('translator returns English for known keys', () => {
  const i18n = YearReviewI18n.createI18n('en');
  assert.equal(i18n.t('Итоги года'), 'Year Review');
  assert.equal(i18n.tf('Итоги {pastYear} года', { pastYear: 2026 }), '2026 Review');
  assert.equal(i18n.tf('Планы на {nextYear} год', { nextYear: 2027 }), 'Plans for 2027');
  assert.equal(i18n.monthName(0), 'January');
  assert.equal(i18n.t('Календарь событий'), 'Events Calendar');
  assert.equal(i18n.t('Другие события'), 'Other events');
  assert.equal(i18n.t('Основной фокус на год'), 'Main Focus for the Year');
  assert.equal(i18n.t('Фокус на год'), 'Main Focus');
  assert.equal(i18n.t('Привычки года'), 'Habits for the Year');
  assert.equal(i18n.t('Тайное желание'), 'Secret Wish');
  assert.equal(i18n.t('Мысли, события или заметки без привязки к конкретному месяцу...'), 'Memories, notes, or moments not tied to a specific month...');
});

test('translator keeps Russian keys in Russian', () => {
  const i18n = YearReviewI18n.createI18n('ru');
  assert.equal(i18n.t('Итоги года'), 'Итоги года');
  assert.equal(i18n.monthName(0), 'Январь');
  assert.equal(i18n.tf('Итоги {pastYear} года', { pastYear: 2026 }), 'Итоги 2026 года');
  assert.equal(i18n.tf('Планы на {nextYear} год', { nextYear: 2027 }), 'Планы на 2027 год');
  assert.equal(i18n.t('Календарь событий'), 'Календарь событий');
  assert.equal(i18n.t('Другие события'), 'Другие события');
  assert.equal(i18n.t('Тайное желание'), 'Тайное желание');
});
