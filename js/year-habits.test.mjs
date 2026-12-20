import test from 'node:test';
import assert from 'node:assert/strict';
import YearReviewHabits from './year-habits.js';

test('year habit names skip blanks and collapse duplicates', () => {
  const names = YearReviewHabits.yearHabitNames({
    habits: [
      { text: '  Walk after lunch  ' },
      { text: '' },
      { text: 'walk after lunch' },
      { text: 'Read 20 pages' },
      { text: '   ' },
    ],
  });
  assert.deepEqual(names, ['Walk after lunch', 'Read 20 pages']);
});

test('calendar names are trimmed and capped at 40 characters', () => {
  assert.equal(YearReviewHabits.calendarName('  Evening stretch  '), 'Evening stretch');
  assert.equal(YearReviewHabits.calendarName('x'.repeat(50)).length, 40);
});

test('namesToCreate skips existing habits case-insensitively', () => {
  const created = YearReviewHabits.namesToCreate({
    habits: [
      { text: 'Walk after lunch' },
      { text: 'READ 20 pages' },
      { text: 'Call parents' },
    ],
  }, [
    { name: 'walk after lunch' },
    { name: 'Read 20 pages', is_archived: false },
    { name: 'Old archived habit', is_archived: true },
  ]);
  assert.deepEqual(created, ['Call parents']);
});

test('archived habits do not block creating the same name again', () => {
  const created = YearReviewHabits.namesToCreate({
    habits: [{ text: 'Old archived habit' }],
  }, [
    { name: 'Old archived habit', is_archived: true },
  ]);
  assert.deepEqual(created, ['Old archived habit']);
});

test('buildLocalHabit uses Mark the Day defaults', () => {
  const habit = YearReviewHabits.buildLocalHabit('  Morning water  ', {
    now: 1700000000000,
    rand: 'abc12',
  });
  assert.equal(habit.id, 'h_1700000000000_abc12');
  assert.equal(habit.name, 'Morning water');
  assert.equal(habit.emoji, '⭐');
  assert.equal(habit.color, '#7c6af7');
  assert.equal(habit.goal, null);
  assert.equal(habit.createdAt, 1700000000000);
});

test('buildBackendRow matches the calendar upsert shape', () => {
  const habit = YearReviewHabits.buildLocalHabit('Morning water', {
    now: 1700000000000,
    rand: 'abc12',
  });
  assert.deepEqual(YearReviewHabits.buildBackendRow(habit, 'user-1', 4), {
    user_id: 'user-1',
    local_id: 'h_1700000000000_abc12',
    name: 'Morning water',
    emoji: '⭐',
    color: '#7c6af7',
    goal_type: null,
    goal_value: null,
    sort_order: 4,
    is_archived: false,
  });
});

test('mergeLocalHabits appends only new names', () => {
  const state = YearReviewHabits.mergeLocalHabits({
    habits: [{ id: 'h1', name: 'Walk after lunch', emoji: '🏃', color: '#7c6af7', goal: null }],
    completions: {},
    celebrations: {},
    plans: {},
  }, [
    YearReviewHabits.buildLocalHabit('walk after lunch', { now: 1, rand: 'aaaaa' }),
    YearReviewHabits.buildLocalHabit('Call parents', { now: 2, rand: 'bbbbb' }),
  ]);
  assert.equal(state.habits.length, 2);
  assert.equal(state.habits[1].name, 'Call parents');
  assert.equal(state.habits[1].emoji, '⭐');
});

test('nextSortOrder continues after the current highest value', () => {
  assert.equal(YearReviewHabits.nextSortOrder([]), 0);
  assert.equal(YearReviewHabits.nextSortOrder([{ sort_order: 1 }, { sort_order: 4 }]), 5);
});
