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
  assert.equal(i18n.tf('Главная цель на {year}', { year: 2027 }), 'Main goal for 2027');
  assert.equal(i18n.monthName(0), 'January');
});

test('translator keeps Russian keys in Russian', () => {
  const i18n = YearReviewI18n.createI18n('ru');
  assert.equal(i18n.t('Итоги года'), 'Итоги года');
  assert.equal(i18n.monthName(0), 'Январь');
});
