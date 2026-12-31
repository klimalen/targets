/**
 * Year Review document shape. Shared by the /year page and tests.
 * Habit rows keep a stable id so they can later link to Mark the Day habits.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.YearReviewModel = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const AREA_IDS = ['family', 'career', 'health', 'friends', 'rest', 'mind'];
  const TAKEAWAY_IDS = ['proud', 'memory', 'hard', 'leave'];
  const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const MIN_HABITS = 1;
  const MIN_YEAR = 2000;
  const MAX_YEAR = 2100;

  function uid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'h-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function emptyArea() {
    return { note: '', rating: null };
  }

  function emptyHabit() {
    return { id: uid(), text: '', linkedHabitId: null };
  }

  function emptyReview() {
    const highlights = {};
    MONTHS.forEach((m) => { highlights[String(m)] = []; });
    const areas = {};
    const plans = {};
    const planRatings = {};
    AREA_IDS.forEach((id) => {
      areas[id] = emptyArea();
      plans[id] = '';
      planRatings[id] = null;
    });
    const takeaways = {};
    TAKEAWAY_IDS.forEach((id) => { takeaways[id] = ''; });
    return {
      highlights: highlights,
      highlightNotes: '',
      areas: areas,
      takeaways: takeaways,
      mainGoal: '',
      plans: plans,
      planRatings: planRatings,
      habits: [emptyHabit()],
      wish: '',
      completedAt: null,
    };
  }

  function asText(value, max) {
    if (value == null) return '';
    const text = String(value).replace(/\s+/g, ' ').trim();
    if (!max) return text;
    return text.slice(0, max);
  }

  function asNote(value, max) {
    if (value == null) return '';
    const text = String(value).replace(/\r\n/g, '\n');
    if (!max) return text;
    return text.slice(0, max);
  }

  function asRating(value) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > 5) return null;
    return n;
  }

  function asCompletedAt(value) {
    if (value == null || value === '') return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toISOString();
  }

  function normalizeHighlights(raw) {
    const out = {};
    MONTHS.forEach((m) => {
      const key = String(m);
      const list = raw && Array.isArray(raw[key]) ? raw[key] : [];
      out[key] = list.map((line) => asText(line, 180)).filter(Boolean).slice(0, 12);
    });
    return out;
  }

  function normalizeAreas(raw) {
    const out = {};
    AREA_IDS.forEach((id) => {
      const src = raw && raw[id] && typeof raw[id] === 'object' ? raw[id] : {};
      out[id] = {
        note: asNote(src.note, 2000),
        rating: asRating(src.rating),
      };
    });
    return out;
  }

  function planText(value) {
    if (value && typeof value === 'object') return asNote(value.text != null ? value.text : value.note, 2000);
    return asNote(value, 2000);
  }

  function normalizePlans(raw) {
    const out = {};
    AREA_IDS.forEach((id) => {
      out[id] = planText(raw && raw[id]);
    });
    return out;
  }

  function normalizePlanRatings(raw, plansRaw) {
    const out = {};
    AREA_IDS.forEach((id) => {
      if (raw && typeof raw === 'object' && Object.prototype.hasOwnProperty.call(raw, id)) {
        out[id] = asRating(raw[id]);
        return;
      }
      const plan = plansRaw && plansRaw[id];
      out[id] = asRating(plan && typeof plan === 'object' ? plan.rating : null);
    });
    return out;
  }

  function normalizeTakeaways(raw) {
    const out = {};
    TAKEAWAY_IDS.forEach((id) => {
      out[id] = asNote(raw && raw[id], 2000);
    });
    return out;
  }

  function normalizeHabits(raw) {
    const list = Array.isArray(raw) ? raw : [];
    const habits = list.map((item) => {
      const src = item && typeof item === 'object' ? item : { text: item };
      return {
        id: asText(src.id, 80) || uid(),
        text: asText(src.text, 180),
        linkedHabitId: src.linkedHabitId == null || src.linkedHabitId === ''
          ? null
          : asText(src.linkedHabitId, 80),
      };
    });
    while (habits.length < MIN_HABITS) habits.push(emptyHabit());
    return habits;
  }

  function normalizeReview(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
      highlights: normalizeHighlights(src.highlights),
      highlightNotes: asNote(src.highlightNotes, 4000),
      areas: normalizeAreas(src.areas),
      takeaways: normalizeTakeaways(src.takeaways),
      mainGoal: asNote(src.mainGoal, 2000),
      plans: normalizePlans(src.plans),
      planRatings: normalizePlanRatings(src.planRatings, src.plans),
      habits: normalizeHabits(src.habits),
      wish: asNote(src.wish, 2000),
      completedAt: asCompletedAt(src.completedAt),
    };
  }

  function clampYear(year) {
    const n = Number(year);
    if (!Number.isInteger(n)) return null;
    if (n < MIN_YEAR || n > MAX_YEAR) return null;
    return n;
  }

  function calendarYear(now) {
    const date = now instanceof Date ? now : new Date();
    return date.getFullYear();
  }

  function defaultReviewYear(now) {
    const date = now instanceof Date ? now : new Date();
    const year = date.getFullYear();
    if (date.getMonth() === 0) return clampYear(year - 1) || year;
    return year;
  }

  function yearChoices(now) {
    const current = calendarYear(now);
    const years = [];
    for (let y = current - 5; y <= current + 1; y++) {
      if (y >= MIN_YEAR && y <= MAX_YEAR) years.push(y);
    }
    return years;
  }

  function monthHasLines(review, month) {
    const lines = review && review.highlights && review.highlights[String(month)];
    return Array.isArray(lines) && lines.length > 0;
  }

  function ratedCount(review) {
    if (!review || !review.areas) return 0;
    return AREA_IDS.filter((id) => asRating(review.areas[id] && review.areas[id].rating)).length;
  }

  function planRatedCount(review) {
    if (!review || !review.planRatings) return 0;
    return AREA_IDS.filter((id) => asRating(review.planRatings[id])).length;
  }

  function eventCount(review) {
    if (!review || !review.highlights) return 0;
    return MONTHS.reduce((sum, month) => {
      const lines = review.highlights[String(month)];
      return sum + (Array.isArray(lines) ? lines.filter(Boolean).length : 0);
    }, 0);
  }

  function filledSectionCount(review) {
    if (!review) return 0;
    let count = 0;
    if (eventCount(review) || asNote(review.highlightNotes)) count += 1;
    if (AREA_IDS.some((id) => {
      const area = review.areas && review.areas[id];
      return area && (asNote(area.note) || asRating(area.rating));
    })) count += 1;
    if (TAKEAWAY_IDS.some((id) => asNote(review.takeaways && review.takeaways[id]))) count += 1;
    if (asNote(review.mainGoal)) count += 1;
    if (AREA_IDS.some((id) => asNote(review.plans && review.plans[id]) || asRating(review.planRatings && review.planRatings[id]))) count += 1;
    if (Array.isArray(review.habits) && review.habits.some((habit) => asText(habit && habit.text))) count += 1;
    if (asNote(review.wish)) count += 1;
    return count;
  }

  function reviewHasContent(review) {
    return filledSectionCount(review) > 0;
  }

  function isListedReview(review) {
    const data = review && typeof review === 'object' ? review : {};
    return !!(asCompletedAt(data.completedAt) || reviewHasContent(data));
  }

  function completeReview(review, now) {
    const next = normalizeReview(review);
    next.completedAt = (now instanceof Date ? now : new Date()).toISOString();
    return next;
  }

  function landingView(savedCount) {
    return Number(savedCount) > 0 ? 'list' : 'editor';
  }

  function sortYearEntries(entries) {
    return (Array.isArray(entries) ? entries.slice() : []).sort((a, b) => Number(b.year) - Number(a.year));
  }

  function buildYearList(remoteRows, localEntries) {
    const byYear = {};
    (Array.isArray(remoteRows) ? remoteRows : []).forEach((row) => {
      const year = clampYear(row && (row.review_year != null ? row.review_year : row.year));
      if (!year) return;
      const data = normalizeReview(row.data || row);
      if (!isListedReview(data)) return;
      byYear[year] = {
        year: year,
        data: data,
        updatedAt: asCompletedAt(row.updated_at) || data.completedAt,
        source: 'remote',
      };
    });
    (Array.isArray(localEntries) ? localEntries : []).forEach((row) => {
      const year = clampYear(row && row.year);
      if (!year) return;
      const data = normalizeReview(row.data || row);
      if (!isListedReview(data)) return;
      if (byYear[year] && byYear[year].source === 'remote') return;
      byYear[year] = {
        year: year,
        data: data,
        updatedAt: asCompletedAt(row.updatedAt) || data.completedAt,
        source: 'local',
      };
    });
    return sortYearEntries(Object.keys(byYear).map((year) => byYear[year]));
  }

  function nextUncreatedYear(savedYears, now) {
    const taken = {};
    (Array.isArray(savedYears) ? savedYears : []).forEach((year) => {
      const n = clampYear(year && year.year != null ? year.year : year);
      if (n) taken[n] = true;
    });
    const current = defaultReviewYear(now);
    if (!taken[current]) return current;
    const choices = yearChoices(now).slice().reverse();
    for (let i = 0; i < choices.length; i++) {
      if (!taken[choices[i]]) return choices[i];
    }
    return clampYear(current + 1) || current;
  }

  function addHabitSlot(review) {
    const next = normalizeReview(review);
    next.habits.push(emptyHabit());
    return next;
  }

  function removeHabitSlot(review, id) {
    const next = normalizeReview(review);
    if (next.habits.length <= MIN_HABITS) return next;
    next.habits = next.habits.filter((h) => h.id !== id);
    while (next.habits.length < MIN_HABITS) next.habits.push(emptyHabit());
    return next;
  }

  return {
    AREA_IDS: AREA_IDS,
    TAKEAWAY_IDS: TAKEAWAY_IDS,
    MONTHS: MONTHS,
    MIN_HABITS: MIN_HABITS,
    MIN_YEAR: MIN_YEAR,
    MAX_YEAR: MAX_YEAR,
    emptyReview: emptyReview,
    emptyHabit: emptyHabit,
    normalizeReview: normalizeReview,
    clampYear: clampYear,
    defaultReviewYear: defaultReviewYear,
    yearChoices: yearChoices,
    monthHasLines: monthHasLines,
    ratedCount: ratedCount,
    planRatedCount: planRatedCount,
    eventCount: eventCount,
    filledSectionCount: filledSectionCount,
    reviewHasContent: reviewHasContent,
    isListedReview: isListedReview,
    completeReview: completeReview,
    landingView: landingView,
    sortYearEntries: sortYearEntries,
    buildYearList: buildYearList,
    nextUncreatedYear: nextUncreatedYear,
    addHabitSlot: addHabitSlot,
    removeHabitSlot: removeHabitSlot,
  };
});
