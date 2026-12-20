import test from 'node:test';
import assert from 'node:assert/strict';
import YearReviewModel from './year-model.js';

test('empty review has twelve months, six areas, and three habit slots', () => {
  const review = YearReviewModel.emptyReview();
  assert.equal(Object.keys(review.highlights).length, 12);
  assert.deepEqual(YearReviewModel.AREA_IDS, ['family', 'career', 'health', 'friends', 'rest', 'mind']);
  assert.equal(review.habits.length, 3);
  assert.equal(review.areas.family.rating, null);
  assert.equal(review.highlightNotes, '');
});

test('normalizeReview drops invalid ratings and extra habit rows', () => {
  const review = YearReviewModel.normalizeReview({
    highlights: { 1: ['  11 Jan - Wedding  ', '', 'x'.repeat(200)] },
    areas: { family: { note: 'Close year', rating: 9 }, career: { rating: 4 } },
    habits: [
      { id: 'a', text: 'Walk', linkedHabitId: 'habit-1' },
      { text: 'Read' },
      { text: 'Sleep' },
      { text: 'Water' },
      { text: 'Stretch' },
      { text: 'Too many' },
    ],
    wish: 'A quiet summer',
    highlightNotes: 'A year of small ordinary joys.\nAnd one long train ride.',
  });
  assert.deepEqual(review.highlights['1'][0], '11 Jan - Wedding');
  assert.equal(review.highlights['1'][1].length, 180);
  assert.equal(review.areas.family.rating, null);
  assert.equal(review.areas.career.rating, 4);
  assert.equal(review.habits.length, 5);
  assert.equal(review.habits[0].linkedHabitId, 'habit-1');
  assert.equal(review.wish, 'A quiet summer');
  assert.equal(review.highlightNotes, 'A year of small ordinary joys.\nAnd one long train ride.');
});

test('habit slots stay between three and five', () => {
  let review = YearReviewModel.emptyReview();
  review = YearReviewModel.addHabitSlot(review);
  review = YearReviewModel.addHabitSlot(review);
  review = YearReviewModel.addHabitSlot(review);
  assert.equal(review.habits.length, 5);
  const id = review.habits[0].id;
  review = YearReviewModel.removeHabitSlot(review, id);
  review = YearReviewModel.removeHabitSlot(review, review.habits[0].id);
  review = YearReviewModel.removeHabitSlot(review, review.habits[0].id);
  assert.equal(review.habits.length, 3);
});

test('default review year is the current calendar year', () => {
  assert.equal(YearReviewModel.defaultReviewYear(new Date('2026-12-20T12:00:00Z')), 2026);
  assert.equal(YearReviewModel.clampYear(2025), 2025);
  assert.equal(YearReviewModel.clampYear(1999), null);
  assert.ok(YearReviewModel.yearChoices(new Date('2026-06-01')).includes(2025));
});
