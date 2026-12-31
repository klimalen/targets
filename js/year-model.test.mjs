import test from 'node:test';
import assert from 'node:assert/strict';
import YearReviewModel from './year-model.js';

test('empty review has twelve months, six areas, and one habit slot', () => {
  const review = YearReviewModel.emptyReview();
  assert.equal(Object.keys(review.highlights).length, 12);
  assert.deepEqual(YearReviewModel.AREA_IDS, ['family', 'career', 'health', 'friends', 'rest', 'mind']);
  assert.equal(review.habits.length, 1);
  assert.equal(review.areas.family.rating, null);
  assert.equal(review.planRatings.family, null);
  assert.equal(review.highlightNotes, '');
});

test('normalizeReview drops invalid ratings and keeps saved habit rows', () => {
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
  assert.equal(review.habits.length, 6);
  assert.equal(review.habits[0].linkedHabitId, 'habit-1');
  assert.equal(review.wish, 'A quiet summer');
  assert.equal(review.highlightNotes, 'A year of small ordinary joys.\nAnd one long train ride.');
});

test('legacy reviews without plan ratings stay readable', () => {
  const review = YearReviewModel.normalizeReview({
    plans: { family: 'Call home more often', career: 'Ship the side project' },
    habits: [{ id: 'keep', text: 'Walk' }, { id: 'keep-2', text: 'Read' }, { id: 'keep-3', text: 'Sleep' }],
  });
  assert.equal(review.plans.family, 'Call home more often');
  assert.equal(review.plans.career, 'Ship the side project');
  assert.equal(review.planRatings.family, null);
  assert.equal(review.planRatings.mind, null);
  assert.equal(review.habits.length, 3);
  assert.equal(review.habits[0].id, 'keep');
});

test('plan ratings persist and drop invalid values', () => {
  const review = YearReviewModel.normalizeReview({
    plans: { family: 'More dinners together' },
    planRatings: { family: 5, career: 9, health: 0, friends: 3 },
  });
  assert.equal(review.plans.family, 'More dinners together');
  assert.equal(review.planRatings.family, 5);
  assert.equal(review.planRatings.career, null);
  assert.equal(review.planRatings.health, null);
  assert.equal(review.planRatings.friends, 3);
  assert.equal(YearReviewModel.planRatedCount(review), 2);
});

test('plan objects with text and rating stay backward compatible', () => {
  const review = YearReviewModel.normalizeReview({
    plans: { rest: { text: 'Take a real weekend', rating: 4 } },
  });
  assert.equal(review.plans.rest, 'Take a real weekend');
  assert.equal(review.planRatings.rest, 4);
});

test('habit slots start at one and can grow without a max cap', () => {
  let review = YearReviewModel.emptyReview();
  assert.equal(review.habits.length, 1);
  for (let i = 0; i < 7; i++) review = YearReviewModel.addHabitSlot(review);
  assert.equal(review.habits.length, 8);
  const id = review.habits[0].id;
  review = YearReviewModel.removeHabitSlot(review, id);
  assert.equal(review.habits.length, 7);
  while (review.habits.length > 1) {
    review = YearReviewModel.removeHabitSlot(review, review.habits[0].id);
  }
  review = YearReviewModel.removeHabitSlot(review, review.habits[0].id);
  assert.equal(review.habits.length, 1);
});

test('empty saved habits become one blank row', () => {
  const review = YearReviewModel.normalizeReview({ habits: [] });
  assert.equal(review.habits.length, 1);
  assert.equal(review.habits[0].text, '');
});

test('default review year is the current calendar year outside January', () => {
  assert.equal(YearReviewModel.defaultReviewYear(new Date('2026-12-20T12:00:00Z')), 2026);
  assert.equal(YearReviewModel.defaultReviewYear(new Date(2027, 1, 1)), 2027);
  assert.equal(YearReviewModel.defaultReviewYear(new Date(2027, 11, 31)), 2027);
  assert.equal(YearReviewModel.clampYear(2025), 2025);
  assert.equal(YearReviewModel.clampYear(1999), null);
  assert.ok(YearReviewModel.yearChoices(new Date('2026-06-01')).includes(2025));
});

test('default review year is the previous year throughout January', () => {
  assert.equal(YearReviewModel.defaultReviewYear(new Date(2027, 0, 1)), 2026);
  assert.equal(YearReviewModel.defaultReviewYear(new Date(2027, 0, 15)), 2026);
  assert.equal(YearReviewModel.defaultReviewYear(new Date(2027, 0, 31, 23, 59, 59)), 2026);
});

test('year choices in January still include the previous year and the current year', () => {
  const january = new Date(2027, 0, 10);
  const choices = YearReviewModel.yearChoices(january);
  assert.deepEqual(choices, [2022, 2023, 2024, 2025, 2026, 2027, 2028]);
  assert.ok(choices.includes(YearReviewModel.defaultReviewYear(january)));
  assert.ok(choices.includes(2027));
});

test('legacy reviews without completedAt stay readable', () => {
  const review = YearReviewModel.normalizeReview({ wish: 'A quiet summer' });
  assert.equal(review.completedAt, null);
  assert.equal(review.wish, 'A quiet summer');
});

test('completeReview stores an ISO timestamp and keeps notes', () => {
  const review = YearReviewModel.completeReview({ mainGoal: 'Stay close to family' }, new Date('2026-12-20T15:00:00.000Z'));
  assert.equal(review.completedAt, '2026-12-20T15:00:00.000Z');
  assert.equal(review.mainGoal, 'Stay close to family');
  assert.equal(YearReviewModel.isListedReview(review), true);
});

test('empty reviews are not listed, content or completedAt are', () => {
  assert.equal(YearReviewModel.reviewHasContent(YearReviewModel.emptyReview()), false);
  assert.equal(YearReviewModel.isListedReview(YearReviewModel.emptyReview()), false);
  assert.equal(YearReviewModel.reviewHasContent(YearReviewModel.normalizeReview({
    highlights: { 1: ['Wedding'] },
  })), true);
  assert.equal(YearReviewModel.isListedReview({ completedAt: '2026-12-20T15:00:00.000Z' }), true);
});

test('landing view opens the editor only when nothing is saved', () => {
  assert.equal(YearReviewModel.landingView(0), 'editor');
  assert.equal(YearReviewModel.landingView(1), 'list');
  assert.equal(YearReviewModel.landingView(3), 'list');
});

test('year list keeps saved reviews newest first', () => {
  const list = YearReviewModel.buildYearList([
    { review_year: 2026, data: { mainGoal: 'Family first' }, updated_at: '2026-12-01T10:00:00.000Z' },
    { review_year: 2028, data: { wish: 'See the ocean' }, updated_at: '2028-01-02T10:00:00.000Z' },
    { review_year: 2027, data: {}, updated_at: '2027-01-02T10:00:00.000Z' },
  ], [
    { year: 2025, data: { highlights: { 3: ['Move'] } } },
  ]);
  assert.deepEqual(list.map((item) => item.year), [2028, 2026, 2025]);
  assert.equal(list[1].data.mainGoal, 'Family first');
});

test('next uncreated year prefers the current year, then a free later year', () => {
  const now = new Date('2026-12-20T12:00:00Z');
  assert.equal(YearReviewModel.nextUncreatedYear([], now), 2026);
  assert.equal(YearReviewModel.nextUncreatedYear([2026], now), 2027);
  assert.equal(YearReviewModel.nextUncreatedYear([2026, 2027], now), 2025);
});

test('next uncreated year in January prefers the previous review year', () => {
  const now = new Date(2027, 0, 8);
  assert.equal(YearReviewModel.nextUncreatedYear([], now), 2026);
  assert.equal(YearReviewModel.nextUncreatedYear([2026], now), 2028);
  assert.equal(YearReviewModel.nextUncreatedYear([2026, 2028], now), 2027);
});
