/**
 * Turn Year Review habit lines into Mark the Day calendar habits.
 * Dedupes by trimmed case-insensitive name and uses the calendar defaults.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.YearReviewHabits = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const LOCAL_KEY = 'habitcal_v4';
  const DEFAULT_EMOJI = '⭐';
  const DEFAULT_COLOR = '#7c6af7';
  const NAME_MAX = 40;

  function normalizeName(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  }

  function calendarName(value) {
    return normalizeName(value).slice(0, NAME_MAX);
  }

  function nameKey(value) {
    return calendarName(value).toLowerCase();
  }

  function yearHabitNames(review) {
    const habits = review && Array.isArray(review.habits) ? review.habits : [];
    const seen = {};
    const names = [];
    habits.forEach((habit) => {
      const name = calendarName(habit && (habit.text != null ? habit.text : habit.name));
      if (!name) return;
      const key = name.toLowerCase();
      if (seen[key]) return;
      seen[key] = true;
      names.push(name);
    });
    return names;
  }

  function existingNameKeys(habits) {
    const keys = {};
    (Array.isArray(habits) ? habits : []).forEach((habit) => {
      if (!habit || habit.is_archived) return;
      const key = nameKey(habit.name || habit.text);
      if (key) keys[key] = true;
    });
    return keys;
  }

  function namesToCreate(review, existingHabits) {
    const existing = existingNameKeys(existingHabits);
    return yearHabitNames(review).filter((name) => !existing[name.toLowerCase()]);
  }

  function newLocalId(now, rand) {
    const stamp = now == null ? Date.now() : now;
    const suffix = rand == null ? Math.random().toString(36).slice(2, 7) : String(rand);
    return 'h_' + stamp + '_' + suffix;
  }

  function buildLocalHabit(name, options) {
    const opts = options || {};
    const now = opts.now == null ? Date.now() : opts.now;
    return {
      id: opts.id || newLocalId(now, opts.rand),
      name: calendarName(name),
      emoji: DEFAULT_EMOJI,
      color: DEFAULT_COLOR,
      goal: null,
      createdAt: now,
    };
  }

  function buildBackendRow(habit, userId, sortOrder) {
    return {
      user_id: userId,
      local_id: habit.id,
      name: habit.name,
      emoji: habit.emoji || DEFAULT_EMOJI,
      color: habit.color || DEFAULT_COLOR,
      goal_type: habit.goal ? habit.goal.type : null,
      goal_value: habit.goal ? habit.goal.value : null,
      sort_order: sortOrder,
      is_archived: false,
    };
  }

  function emptyLocalState() {
    return { habits: [], completions: {}, celebrations: {}, plans: {} };
  }

  function readLocalState(storage) {
    const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return emptyLocalState();
    try {
      const raw = store.getItem(LOCAL_KEY);
      if (!raw) return emptyLocalState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return emptyLocalState();
      if (!Array.isArray(parsed.habits)) parsed.habits = [];
      if (!parsed.completions) parsed.completions = {};
      if (!parsed.celebrations) parsed.celebrations = {};
      if (!parsed.plans) parsed.plans = {};
      return parsed;
    } catch (e) {
      return emptyLocalState();
    }
  }

  function writeLocalState(state, storage) {
    const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return;
    store.setItem(LOCAL_KEY, JSON.stringify(state));
  }

  function mergeLocalHabits(state, newHabits) {
    const next = state && typeof state === 'object' ? state : emptyLocalState();
    if (!Array.isArray(next.habits)) next.habits = [];
    const existing = existingNameKeys(next.habits);
    (Array.isArray(newHabits) ? newHabits : []).forEach((habit) => {
      const key = nameKey(habit && habit.name);
      if (!key || existing[key]) return;
      existing[key] = true;
      next.habits.push(habit);
    });
    return next;
  }

  function nextSortOrder(rows) {
    return (Array.isArray(rows) ? rows : []).reduce((max, row) => {
      const value = Number(row && row.sort_order);
      return Number.isFinite(value) ? Math.max(max, value) : max;
    }, -1) + 1;
  }

  return {
    LOCAL_KEY: LOCAL_KEY,
    DEFAULT_EMOJI: DEFAULT_EMOJI,
    DEFAULT_COLOR: DEFAULT_COLOR,
    NAME_MAX: NAME_MAX,
    normalizeName: normalizeName,
    calendarName: calendarName,
    yearHabitNames: yearHabitNames,
    namesToCreate: namesToCreate,
    buildLocalHabit: buildLocalHabit,
    buildBackendRow: buildBackendRow,
    readLocalState: readLocalState,
    writeLocalState: writeLocalState,
    mergeLocalHabits: mergeLocalHabits,
    nextSortOrder: nextSortOrder,
  };
});
