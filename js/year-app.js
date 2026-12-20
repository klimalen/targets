/**
 * Year Review and Plan. Standalone /year page.
 * Reuses Mark the Day auth storage, language key, and visual tokens.
 */
(function () {
  'use strict';

  const Model = window.YearReviewModel;
  const I18nFactory = window.YearReviewI18n;
  const HabitSync = window.YearReviewHabits;
  if (!Model || !I18nFactory) return;

  const i18n = I18nFactory.createI18n();
  const t = (s) => i18n.t(s);
  const tf = (s, vars) => i18n.tf(s, vars);

  const SUPABASE_URL = 'https://zwucnogryxntjypbfpwe.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_z3z4QbvoZVAoLQJFZZCFAQ_o1guHFAd';
  const DRAFT_PREFIX = 'habitcal_year_review_';
  const SECTION_KEY = 'habitcal_year_section';
  const SAVE_MS = 700;

  const SECTIONS = [
    { id: 'highlights', part: 1, title: 'Календарь событий', lead: 'Отметьте события, которые хочется запомнить.' },
    { id: 'areas', part: 1, title: 'Сферы жизни', lead: 'Коротко о каждой сфере. Оценка от 1 до 5 по желанию.' },
    { id: 'takeaways', part: 1, title: 'Главные выводы' },
    { id: 'goal', part: 2, title: 'Основной фокус на год', navTitle: 'Фокус на год' },
    { id: 'plans', part: 2, title: 'Сферы жизни' },
    { id: 'habits', part: 2, title: 'Привычки года' },
    { id: 'wish', part: 2, title: 'Тайное желание', lead: 'Одно смелое желание, только для вас.' },
  ];

  const AREA_LABELS = {
    family: 'Семья и близкие',
    career: 'Карьера и проекты',
    health: 'Здоровье и спорт',
    friends: 'Друзья и сообщество',
    rest: 'Отдых и хобби',
    mind: 'Ум и внутреннее состояние',
  };

  const AREA_SHORT = {
    family: 'Семья',
    career: 'Карьера',
    health: 'Здоровье',
    friends: 'Друзья',
    rest: 'Отдых',
    mind: 'Ум',
  };

  const TAKEAWAYS = [
    { id: 'proud', title: 'Чем я горжусь', hint: 'Самые важные победы этого года' },
    { id: 'memory', title: 'Самое яркое воспоминание', hint: 'Момент, который хочется сохранить' },
    { id: 'hard', title: 'Что было трудно и чему это научило', hint: 'Главные сложности и выводы из них' },
    { id: 'leave', title: 'Что я хочу оставить позади', hint: 'Привычки, истории или груз, который больше не нужен' },
  ];

  const root = document.getElementById('year-app');
  let sb = null;
  let currentUser = null;
  let preview = false;
  let reviewYear = Model.defaultReviewYear();
  let review = Model.emptyReview();
  let sectionId = 'highlights';
  let openMonths = {};
  let saveState = 'saved';
  let saveTimer = 0;
  let loadToken = 0;
  let authMode = 'login';
  let showForgot = false;
  let view = 'editor';
  let savedYears = [];
  let showSuccess = false;
  let syncedHabitCount = 0;
  let showYearPicker = false;

  function isLocalPreview() {
    const host = location.hostname;
    if (host !== '127.0.0.1' && host !== 'localhost') return false;
    return new URLSearchParams(location.search).get('preview') === '1';
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function draftKey(year) {
    const uid = currentUser && currentUser.id ? currentUser.id : 'preview';
    return DRAFT_PREFIX + uid + '_' + year;
  }

  function readDraft(year) {
    try {
      const raw = localStorage.getItem(draftKey(year));
      return raw ? Model.normalizeReview(JSON.parse(raw)) : null;
    } catch (e) {
      return null;
    }
  }

  function writeDraft(year, data) {
    try { localStorage.setItem(draftKey(year), JSON.stringify(data)); } catch (e) {}
  }

  function readAllLocalDrafts() {
    const uid = currentUser && currentUser.id ? currentUser.id : 'preview';
    const prefix = DRAFT_PREFIX + uid + '_';
    const entries = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || key.indexOf(prefix) !== 0) continue;
        const year = Model.clampYear(key.slice(prefix.length));
        if (!year) continue;
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        entries.push({ year: year, data: JSON.parse(raw) });
      }
    } catch (e) {}
    return entries;
  }

  async function refreshSavedYears() {
    let remote = [];
    if (!preview && currentUser && sb) {
      try {
        const { data, error } = await sb
          .from('year_reviews')
          .select('review_year,data,updated_at')
          .eq('user_id', currentUser.id);
        if (error) throw error;
        remote = data || [];
      } catch (e) {
        console.error('[year] list', e);
      }
    }
    savedYears = Model.buildYearList(remote, readAllLocalDrafts());
    return savedYears;
  }

  function formatUpdated(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(i18n.lang === 'ru' ? 'ru-RU' : 'en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  function readYearFromUrl() {
    const params = new URLSearchParams(location.search);
    return Model.clampYear(params.get('y')) || Model.defaultReviewYear();
  }

  function writeYearToUrl(year) {
    const url = new URL(location.href);
    url.searchParams.set('y', String(year));
    if (preview) url.searchParams.set('preview', '1');
    history.replaceState(null, '', url.pathname + url.search);
  }

  function readSection() {
    try {
      const saved = sessionStorage.getItem(SECTION_KEY);
      if (SECTIONS.some((s) => s.id === saved)) return saved;
    } catch (e) {}
    return 'highlights';
  }

  function writeSection(id) {
    try { sessionStorage.setItem(SECTION_KEY, id); } catch (e) {}
  }

  function setSaveState(next) {
    saveState = next;
    const el = document.getElementById('yearSave');
    if (!el) return;
    el.className = 'year-save' + (next === 'saved' ? '' : ' ' + next);
    el.textContent = saveLabel(next);
  }

  function saveLabel(state) {
    if (state === 'saving') return t('Сохранение...');
    if (state === 'local') return t('Черновик на устройстве');
    if (state === 'error') return t('Не удалось сохранить');
    return t('Сохранено');
  }

  function authErrorText(error) {
    if (!error) return t('Произошла ошибка. Попробуйте позже.');
    const msg = (error.message || '').toLowerCase();
    if (msg.includes('invalid login') || msg.includes('invalid credentials')) return t('Неверный email или пароль.');
    if (msg.includes('user already registered') || msg.includes('already been registered')) return t('Этот email уже зарегистрирован. Попробуйте войти.');
    if (msg.includes('user not found')) return t('Пользователь не найден.');
    if (msg.includes('email not confirmed')) return t('Email не подтверждён. Проверьте почту.');
    if (msg.includes('password') && msg.includes('least')) return t('Пароль слишком короткий. Минимум 6 символов.');
    if (msg.includes('rate limit') || msg.includes('too many')) return t('Слишком много попыток. Подождите немного.');
    if (msg.includes('network') || msg.includes('fetch')) return t('Нет соединения с сервером. Проверьте интернет.');
    return t('Не удалось выполнить действие. Попробуйте позже.');
  }

  function scheduleSave() {
    writeDraft(reviewYear, review);
    setSaveState('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, SAVE_MS);
  }

  async function flushSave() {
    writeDraft(reviewYear, review);
    if (preview || !currentUser || !sb) {
      setSaveState(preview ? 'local' : 'saved');
      return;
    }
    setSaveState('saving');
    try {
      const payload = {
        user_id: currentUser.id,
        review_year: reviewYear,
        data: Model.normalizeReview(review),
      };
      const { error } = await sb.from('year_reviews').upsert(payload, { onConflict: 'user_id,review_year' });
      if (error) throw error;
      setSaveState('saved');
      await refreshSavedYears();
    } catch (e) {
      console.error('[year] save', e);
      setSaveState('local');
      await refreshSavedYears();
    }
  }

  async function loadExistingCalendarHabits() {
    const local = HabitSync ? HabitSync.readLocalState() : { habits: [] };
    const existing = Array.isArray(local.habits) ? local.habits.slice() : [];
    if (preview || !currentUser || !sb) return existing;
    const { data, error } = await sb
      .from('habits')
      .select('name,is_archived,sort_order')
      .eq('user_id', currentUser.id);
    if (error) throw error;
    return existing.concat(data || []);
  }

  async function syncYearHabitsOnSave() {
    if (!HabitSync) return 0;
    const localState = HabitSync.readLocalState();
    const existing = await loadExistingCalendarHabits();
    const names = HabitSync.namesToCreate(review, existing);
    if (!names.length) return 0;
    const created = names.map((name, idx) => HabitSync.buildLocalHabit(name, { now: Date.now() + idx }));
    if (!preview && currentUser && sb) {
      const start = HabitSync.nextSortOrder(existing.filter((habit) => habit && habit.sort_order != null));
      const rows = created.map((habit, idx) => HabitSync.buildBackendRow(habit, currentUser.id, start + idx));
      const { error } = await sb.from('habits').insert(rows);
      if (error) throw error;
    }
    HabitSync.writeLocalState(HabitSync.mergeLocalHabits(localState, created));
    return created.length;
  }

  async function completeAndSave() {
    review = Model.completeReview(review);
    writeDraft(reviewYear, review);
    await flushSave();
    syncedHabitCount = 0;
    try {
      syncedHabitCount = await syncYearHabitsOnSave();
    } catch (e) {
      console.error('[year] habit sync', e);
    }
    await refreshSavedYears();
    showSuccess = true;
    renderApp();
  }

  async function loadReview(year) {
    const token = ++loadToken;
    const local = readDraft(year);
    review = local || Model.emptyReview();
    openMonths = {};
    Model.MONTHS.forEach((m) => {
      if (Model.monthHasLines(review, m)) openMonths[m] = true;
    });
    if (preview || !currentUser || !sb) {
      renderApp();
      setSaveState(preview ? 'local' : 'saved');
      return;
    }
    try {
      const { data, error } = await sb
        .from('year_reviews')
        .select('data')
        .eq('user_id', currentUser.id)
        .eq('review_year', year)
        .maybeSingle();
      if (token !== loadToken) return;
      if (error) throw error;
      if (data && data.data) {
        review = Model.normalizeReview(data.data);
        writeDraft(year, review);
      } else if (local) {
        review = local;
        scheduleSave();
      } else {
        review = Model.emptyReview();
      }
      openMonths = {};
      Model.MONTHS.forEach((m) => {
        if (Model.monthHasLines(review, m)) openMonths[m] = true;
      });
      renderApp();
      setSaveState('saved');
    } catch (e) {
      console.error('[year] load', e);
      if (token !== loadToken) return;
      renderApp();
      setSaveState(local ? 'local' : 'error');
    }
  }

  function wheelPoints(ratingFor, angles, point) {
    const rated = [];
    Model.AREA_IDS.forEach((id, i) => {
      const rating = ratingFor(id);
      if (!rating) return;
      const [x, y] = point(angles[i], rating / 5);
      rated.push({ x: x, y: y, rating: rating });
    });
    return rated;
  }

  function appendWheelSeries(svg, rated, fill, stroke) {
    if (rated.length >= 3) {
      svg += '<polygon points="' + rated.map((p) => p.x + ',' + p.y).join(' ') + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.6"/>';
    } else if (rated.length === 2) {
      svg += '<line x1="' + rated[0].x + '" y1="' + rated[0].y + '" x2="' + rated[1].x + '" y2="' + rated[1].y + '" stroke="' + stroke + '" stroke-width="1.6"/>';
    }
    rated.forEach((p) => {
      svg += '<circle cx="' + p.x + '" cy="' + p.y + '" r="4.2" fill="' + stroke + '"/>';
    });
    return svg;
  }

  function wheelSvg(series) {
    const cx = 110;
    const cy = 110;
    const radius = 72;
    const rings = [0.2, 0.4, 0.6, 0.8, 1];
    const angles = Model.AREA_IDS.map((_, i) => (-Math.PI / 2) + (i * 2 * Math.PI) / 6);
    function point(angle, scale) {
      return [cx + Math.cos(angle) * radius * scale, cy + Math.sin(angle) * radius * scale];
    }
    let svg = '<svg class="wheel-svg" viewBox="0 0 220 220" role="img" aria-label="' + esc(t('Колесо баланса')) + '">';
    rings.forEach((scale) => {
      const pts = angles.map((a) => point(a, scale).join(',')).join(' ');
      svg += '<polygon points="' + pts + '" fill="none" stroke="#3d3d52" stroke-width="1.15"/>';
    });
    angles.forEach((a) => {
      const [x, y] = point(a, 1);
      svg += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x + '" y2="' + y + '" stroke="#3d3d52" stroke-width="1.15"/>';
    });
    (series || []).forEach((item) => {
      svg = appendWheelSeries(svg, wheelPoints(item.ratingFor, angles, point), item.fill, item.stroke);
    });
    svg += '</svg>';
    return (
      '<div class="wheel-figure">' +
        svg +
        Model.AREA_IDS.map((id, i) => (
          '<span class="wheel-label wheel-label-' + i + '">' + esc(t(AREA_SHORT[id])) + '</span>'
        )).join('') +
      '</div>'
    );
  }

  function areaRating(id) {
    return review.areas[id] && review.areas[id].rating;
  }

  function planRating(id) {
    return review.planRatings && review.planRatings[id];
  }

  function renderHighlights() {
    return '<div class="month-list">' + Model.MONTHS.map((month) => {
      const lines = review.highlights[String(month)] || [];
      const filled = lines.filter((line) => String(line || '').trim());
      const open = !!openMonths[month];
      const previewText = filled[0] || '';
      return (
        '<article class="month-row' + (open ? ' open' : '') + (filled.length ? ' has-lines' : '') + '" data-month="' + month + '">' +
          '<button type="button" class="month-toggle" data-toggle-month="' + month + '">' +
            '<span class="month-name">' + esc(i18n.monthName(month - 1)) + '</span>' +
            '<span class="month-preview">' + esc(previewText) + '</span>' +
            '<span class="month-count">' + filled.length + '</span>' +
          '</button>' +
          '<div class="month-body">' +
            '<div class="moment-list">' +
              lines.map((line, idx) => (
                '<div class="moment-item">' +
                  '<input data-month-line="' + month + '" data-line-idx="' + idx + '" value="' + esc(line) + '" maxlength="180" placeholder="' + esc(t('Например: 11 янв, свадьба')) + '">' +
                  '<button type="button" class="moment-remove" data-remove-line="' + month + '" data-line-idx="' + idx + '" aria-label="' + esc(t('Удалить')) + '">×</button>' +
                '</div>'
              )).join('') +
            '</div>' +
            (lines.length < 12
              ? '<button type="button" class="moment-add-btn" data-add-moment="' + month + '">+ ' + esc(t('Добавить событие')) + '</button>'
              : '') +
          '</div>' +
        '</article>'
      );
    }).join('') + '</div>' +
      '<article class="notes-card">' +
        '<h3>' + esc(t('Другие события')) + '</h3>' +
        '<textarea class="year-textarea" data-highlight-notes maxlength="4000" placeholder="' + esc(t('Мысли, события или заметки без привязки к конкретному месяцу...')) + '">' + esc(review.highlightNotes) + '</textarea>' +
      '</article>';
  }

  function growTextarea(el) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.max(el.scrollHeight, 120) + 'px';
  }

  function ratingButtons(areaId, rating, kind) {
    const rateAttr = kind === 'plan' ? 'data-rate-plan' : 'data-rate-area';
    const clearAttr = kind === 'plan' ? 'data-clear-plan' : 'data-clear-area';
    return '<div class="rating-wrap">' +
      '<div class="rating-row" role="group" aria-label="' + esc(t('Оценка')) + '">' +
        [1, 2, 3, 4, 5].map((n) => (
          '<button type="button" class="rating-dot' + (rating === n ? ' on' : '') + '" ' + rateAttr + '="' + areaId + '" data-rating="' + n + '">' + n + '</button>'
        )).join('') +
      '</div>' +
      '<button type="button" class="rating-clear' + (rating ? '' : ' is-empty') + '" ' + clearAttr + '="' + areaId + '"' + (rating ? '' : ' tabindex="-1" aria-hidden="true"') + '>' + esc(t('Без оценки')) + '</button>' +
    '</div>';
  }

  function areaLegendHtml() {
    return Model.AREA_IDS.map((id) => {
      const rating = review.areas[id].rating;
      return '<span class="' + (rating ? 'on' : '') + '">' + esc(t(AREA_LABELS[id])) + (rating ? ' · ' + rating : '') + '</span>';
    }).join('');
  }

  function currentWheelSeries() {
    if (sectionId === 'plans') {
      return [
        { ratingFor: areaRating, fill: 'rgba(124,106,247,.18)', stroke: '#7c6af7' },
        { ratingFor: planRating, fill: 'rgba(52,211,153,.22)', stroke: '#34d399' },
      ];
    }
    return [{ ratingFor: areaRating, fill: 'rgba(124,106,247,.22)', stroke: '#7c6af7' }];
  }

  function renderWheelCard(extraHtml) {
    return (
      '<aside class="wheel-card">' +
        '<h3>' + esc(t('Колесо баланса')) + '</h3>' +
        wheelSvg(currentWheelSeries()) +
        (extraHtml || '') +
      '</aside>'
    );
  }

  function renderAreas() {
    const cards = Model.AREA_IDS.map((id) => {
      const area = review.areas[id];
      return (
        '<article class="area-card">' +
          '<div class="area-head">' +
            '<div class="area-name">' + esc(t(AREA_LABELS[id])) + '</div>' +
            ratingButtons(id, area.rating, 'area') +
          '</div>' +
          '<textarea class="year-textarea" data-area-note="' + id + '" maxlength="2000" placeholder="' + esc(t('Как прошёл год в этой сфере')) + '">' + esc(area.note) + '</textarea>' +
        '</article>'
      );
    }).join('');
    return (
      '<div class="areas-layout">' +
        '<div>' + cards + '</div>' +
        renderWheelCard('<div class="wheel-legend">' + areaLegendHtml() + '</div>') +
      '</div>'
    );
  }

  function renderTakeaways() {
    return TAKEAWAYS.map((item) => (
      '<article class="takeaway-card">' +
        '<h3>' + esc(t(item.title)) + '</h3>' +
        '<p>' + esc(t(item.hint)) + '</p>' +
        '<textarea class="year-textarea" data-takeaway="' + item.id + '" maxlength="2000">' + esc(review.takeaways[item.id]) + '</textarea>' +
      '</article>'
    )).join('');
  }

  function renderGoal() {
    return (
      '<article class="goal-card">' +
        '<textarea class="year-textarea" data-main-goal maxlength="2000" placeholder="' + esc(t('Одна ясная формулировка, к которой можно возвращаться')) + '">' + esc(review.mainGoal) + '</textarea>' +
      '</article>'
    );
  }

  function renderPlans() {
    const cards = Model.AREA_IDS.map((id) => (
      '<article class="plan-card">' +
        '<div class="plan-head">' +
          '<h3>' + esc(t(AREA_LABELS[id])) + '</h3>' +
          ratingButtons(id, planRating(id), 'plan') +
        '</div>' +
        '<textarea class="year-textarea" data-plan="' + id + '" maxlength="2000" placeholder="' + esc(t('Что я сделаю в этой сфере')) + '">' + esc(review.plans[id]) + '</textarea>' +
      '</article>'
    )).join('');
    return (
      '<div class="areas-layout">' +
        '<div>' + cards + '</div>' +
        renderWheelCard(
          '<div class="wheel-years">' +
            '<span class="wheel-year past"><i></i>' + esc(String(reviewYear)) + '</span>' +
            '<span class="wheel-year next"><i></i>' + esc(String(reviewYear + 1)) + '</span>' +
          '</div>'
        ) +
      '</div>'
    );
  }

  function renderHabits() {
    const rows = review.habits.map((habit, idx) => (
      '<div class="habit-row">' +
        '<div class="habit-index">' + (idx + 1) + '</div>' +
        '<input class="year-input" data-habit-id="' + esc(habit.id) + '" maxlength="180" value="' + esc(habit.text) + '" placeholder="' + esc(t('Например: гулять 20 минут после обеда')) + '">' +
        (review.habits.length > Model.MIN_HABITS
          ? '<button type="button" class="habit-remove" data-remove-habit="' + esc(habit.id) + '" aria-label="' + esc(t('Удалить')) + '">×</button>'
          : '') +
      '</div>'
    )).join('');
    return (
      '<div class="habit-card"><div class="habit-list">' + rows + '</div>' +
        '<button type="button" class="habit-add" id="addHabitSlot">' + esc(t('Добавить привычку')) + '</button>' +
      '</div>'
    );
  }

  function renderWish() {
    return (
      '<article class="wish-card">' +
        '<textarea class="year-textarea" data-wish maxlength="2000" placeholder="' + esc(t('Можно писать свободно, без правильных формулировок')) + '">' + esc(review.wish) + '</textarea>' +
      '</article>'
    );
  }

  function renderSectionBody(id) {
    if (id === 'highlights') return renderHighlights();
    if (id === 'areas') return renderAreas();
    if (id === 'takeaways') return renderTakeaways();
    if (id === 'goal') return renderGoal();
    if (id === 'plans') return renderPlans();
    if (id === 'habits') return renderHabits();
    return renderWish();
  }

  function sectionIndex() {
    return Math.max(0, SECTIONS.findIndex((s) => s.id === sectionId));
  }

  function groupLabel(part) {
    if (part === 1) return tf('Итоги {pastYear} года', { pastYear: reviewYear });
    return '✨ ' + tf('Планы на {nextYear} год', { nextYear: reviewYear + 1 });
  }

  function sectionNavTitle(section) {
    return t(section.navTitle || section.title);
  }

  function renderNav() {
    const parts = [1, 2].map((part) => {
      const items = SECTIONS.filter((s) => s.part === part).map((s, idx) => {
        const num = SECTIONS.findIndex((x) => x.id === s.id) + 1;
        return (
          '<button type="button" class="year-nav-btn' + (s.id === sectionId ? ' active' : '') + '" data-section="' + s.id + '">' +
            '<span class="year-nav-num">' + num + '</span>' +
            '<span>' + esc(t(s.title)) + '</span>' +
          '</button>'
        );
      }).join('');
      return (
        '<div class="year-nav-part' + (part === 2 ? ' plan' : '') + '">' +
          '<div class="year-nav-kicker">' + esc(groupLabel(part)) + '</div>' +
          items +
        '</div>'
      );
    }).join('');
    return '<nav class="year-nav" aria-label="' + esc(t('Разделы')) + '">' + parts + '</nav>';
  }

  function renderPills() {
    return '<div class="year-pills" aria-label="' + esc(t('Разделы')) + '">' +
      SECTIONS.map((s) => (
        '<button type="button" class="year-pill' + (s.id === sectionId ? ' active' : '') + '" data-section="' + s.id + '">' + esc(sectionNavTitle(s)) + '</button>'
      )).join('') +
    '</div>';
  }

  function canReturnToYearList() {
    return view === 'editor' && savedYears.length > 0;
  }

  function pageTitle() {
    return t('Годовой дневник');
  }

  function renderTopBar() {
    return (
      '<header class="year-header">' +
        '<button type="button" class="year-back" id="yearBackBtn">' + esc(t('‹ Назад')) + '</button>' +
        '<div class="year-header-title">📖 ' + esc(pageTitle()) + '</div>' +
      '</header>'
    );
  }

  function renderHeader() {
    const years = Model.yearChoices();
    const min = years[0];
    const max = years[years.length - 1];
    return (
      '<div class="year-switcher">' +
        '<button type="button" id="yearPrev" ' + (reviewYear <= min ? 'disabled' : '') + ' aria-label="' + esc(t('Назад')) + '">‹</button>' +
        '<div class="year-switch-label">' + reviewYear + ' → ' + (reviewYear + 1) + '</div>' +
        '<button type="button" id="yearNext" ' + (reviewYear >= max ? 'disabled' : '') + ' aria-label="' + esc(t('Далее')) + '">›</button>' +
      '</div>'
    );
  }

  function successHeadlineHTML() {
    const nextYear = String(reviewYear + 1);
    const text = tf('{year} закрыт. Вперёд в {nextYear}', { year: reviewYear, nextYear: nextYear });
    return esc(text).replace(esc(nextYear), '<span>' + esc(nextYear) + '</span>');
  }

  function successBurstHTML() {
    return '<div class="year-success-burst" aria-hidden="true">' +
      '<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>' +
    '</div>';
  }

  function closeSuccessModal() {
    if (!showSuccess) return;
    showSuccess = false;
    renderApp();
  }

  function renderSuccessModal() {
    if (!showSuccess) return '';
    const habitPill = syncedHabitCount > 0
      ? '<div class="year-success-habits">' + esc(i18n.syncedHabitsLabel(syncedHabitCount)) + '</div>'
      : '';
    return (
      '<div class="year-modal year-success-modal" id="yearSuccessModal" role="dialog" aria-modal="true">' +
        '<div class="year-success-card">' +
          '<button type="button" class="year-success-close" id="successClose" aria-label="' + esc(t('Закрыть')) + '">✕</button>' +
          successBurstHTML() +
          '<div class="year-success-emoji" aria-hidden="true">✨</div>' +
          '<div class="year-success-years">' + reviewYear + ' → ' + (reviewYear + 1) + '</div>' +
          '<h2>' + successHeadlineHTML() + '</h2>' +
          '<p>' + esc(t('Главные моменты и планы на следующий год бережно сохранены. Вернитесь сюда через 365 дней, чтобы увидеть, сколько всего сбылось.')) + '</p>' +
          habitPill +
          '<button type="button" class="year-btn-primary" id="successAllYears">' + esc(t('К списку')) + '</button>' +
          '<button type="button" class="year-btn-ghost" id="successCalendar">' + esc(t('В календарь привычек')) + '</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderYearPicker() {
    if (!showYearPicker) return '';
    const taken = {};
    savedYears.forEach((item) => { taken[item.year] = true; });
    const choices = Model.yearChoices().slice().reverse();
    return (
      '<div class="year-modal" id="yearPickerModal" role="dialog" aria-modal="true">' +
        '<div class="year-modal-card">' +
          '<h2>' + esc(t('Выберите год')) + '</h2>' +
          '<div class="year-picker">' +
            choices.map((year) => (
              '<button type="button" class="year-picker-btn' + (taken[year] ? ' taken' : '') + '" data-pick-year="' + year + '">' +
                year + ' → ' + (year + 1) +
              '</button>'
            )).join('') +
          '</div>' +
          '<button type="button" class="year-btn-ghost" id="yearPickerClose">' + esc(t('Назад')) + '</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderList() {
    root.classList.remove('year-planning');
    document.documentElement.lang = i18n.lang === 'ru' ? 'ru' : 'en';
    document.title = pageTitle();
    const cards = savedYears.map((item) => {
      const updated = formatUpdated(item.updatedAt || (item.data && item.data.completedAt));
      const badge = item.data && item.data.completedAt ? t('Сохранено') : t('Черновик');
      return (
        '<button type="button" class="year-list-card" data-open-year="' + item.year + '">' +
          '<div class="year-list-top">' +
            '<strong>' + item.year + ' → ' + (item.year + 1) + '</strong>' +
            '<span class="year-list-badge">' + esc(badge) + '</span>' +
          '</div>' +
          (updated ? '<div class="year-list-meta">' + esc(tf('Обновлено {date}', { date: updated })) + '</div>' : '') +
        '</button>'
      );
    }).join('');
    root.innerHTML =
      renderTopBar() +
      '<div class="year-scroll year-list-scroll" id="yearScroll">' +
        '<div class="year-panel">' +
          '<div class="year-list-head">' +
            '<button type="button" class="year-btn-primary" id="yearAddYear">' + esc(t('Добавить годовой дневник')) + '</button>' +
          '</div>' +
          '<div class="year-list">' + cards + '</div>' +
        '</div>' +
      '</div>' +
      renderYearPicker();
    bindApp();
  }

  function renderApp() {
    if (view === 'list') {
      renderList();
      return;
    }
    document.documentElement.lang = i18n.lang === 'ru' ? 'ru' : 'en';
    document.title = pageTitle();
    const section = SECTIONS.find((s) => s.id === sectionId) || SECTIONS[0];
    root.classList.toggle('year-planning', section.part === 2);
    const idx = sectionIndex();
    const last = idx === SECTIONS.length - 1;
    const sectionTitle = t(section.title);
    root.innerHTML =
      renderTopBar() +
      '<div class="year-shell">' +
        renderNav() +
        '<div class="year-main">' +
          renderHeader() +
          renderPills() +
          '<div class="year-scroll" id="yearScroll">' +
            '<div class="year-panel">' +
              '<div class="year-kicker">' + esc(groupLabel(section.part)) + '</div>' +
              '<h1 class="year-title' + (section.lead ? ' has-lead' : '') + '">' + esc(sectionTitle) + '</h1>' +
              (section.lead ? '<p class="year-lead">' + esc(t(section.lead)) + '</p>' : '') +
              renderSectionBody(section.id) +
            '</div>' +
          '</div>' +
          '<div class="year-footer">' +
            '<button type="button" class="year-btn-ghost" id="sectionPrev" ' + (idx === 0 ? 'disabled' : '') + '>' + esc(t('Назад')) + '</button>' +
            (last
              ? '<button type="button" class="year-btn-primary" id="yearComplete">' + esc(t('Сохранить')) + '</button>'
              : '<button type="button" class="year-btn-primary" id="sectionNext">' + esc(t('Далее')) + '</button>') +
          '</div>' +
        '</div>' +
      '</div>' +
      renderSuccessModal();
    bindApp();
    const activePill = root.querySelector('.year-pill.active');
    if (activePill && activePill.scrollIntoView) activePill.scrollIntoView({ inline: 'center', block: 'nearest' });
  }

  function goSection(id) {
    if (!SECTIONS.some((s) => s.id === id)) return;
    sectionId = id;
    writeSection(id);
    renderApp();
    const scroller = document.getElementById('yearScroll');
    if (scroller) scroller.scrollTop = 0;
  }

  async function persistEditor() {
    if (view !== 'editor') return;
    await flushSave();
  }

  async function openYear(year) {
    const next = Model.clampYear(year);
    if (!next) return;
    await persistEditor();
    view = 'editor';
    showSuccess = false;
    showYearPicker = false;
    reviewYear = next;
    sectionId = 'highlights';
    writeSection(sectionId);
    writeYearToUrl(next);
    renderLoading();
    await loadReview(next);
  }

  async function openList() {
    await persistEditor();
    await refreshSavedYears();
    view = 'list';
    showSuccess = false;
    showYearPicker = false;
    renderList();
  }

  function ratingOf(kind, id) {
    return kind === 'plan' ? planRating(id) : (review.areas[id] && review.areas[id].rating);
  }

  function setRating(kind, id, rating) {
    if (kind === 'plan') {
      if (!review.planRatings) review.planRatings = {};
      review.planRatings[id] = rating;
      return;
    }
    review.areas[id].rating = rating;
  }

  function refreshWheelCard() {
    const card = root.querySelector('.wheel-card');
    if (!card) return;
    const figure = card.querySelector('.wheel-figure');
    if (figure) {
      const holder = document.createElement('div');
      holder.innerHTML = wheelSvg(currentWheelSeries());
      if (holder.firstElementChild) figure.replaceWith(holder.firstElementChild);
    }
    const legend = card.querySelector('.wheel-legend');
    if (legend) legend.innerHTML = areaLegendHtml();
  }

  function refreshRatingWrap(kind, id) {
    const rateAttr = kind === 'plan' ? 'data-rate-plan' : 'data-rate-area';
    const clearAttr = kind === 'plan' ? 'data-clear-plan' : 'data-clear-area';
    const ratedBtn = root.querySelector('[' + rateAttr + '="' + id + '"]');
    const wrap = ratedBtn && ratedBtn.closest('.rating-wrap');
    if (!wrap) return;
    const rating = ratingOf(kind, id);
    wrap.querySelectorAll('.rating-dot').forEach((btn) => {
      btn.classList.toggle('on', Number(btn.getAttribute('data-rating')) === rating);
    });
    const clearBtn = wrap.querySelector('.rating-clear');
    if (!clearBtn) return;
    clearBtn.classList.toggle('is-empty', !rating);
    if (rating) {
      clearBtn.removeAttribute('tabindex');
      clearBtn.removeAttribute('aria-hidden');
    } else {
      clearBtn.setAttribute('tabindex', '-1');
      clearBtn.setAttribute('aria-hidden', 'true');
    }
  }

  function keepScroll(scroller, scrollTop, pageY) {
    if (scroller) scroller.scrollTop = scrollTop;
    if (window.scrollY !== pageY) window.scrollTo(0, pageY);
    requestAnimationFrame(() => {
      if (scroller) scroller.scrollTop = scrollTop;
      if (window.scrollY !== pageY) window.scrollTo(0, pageY);
    });
  }

  function currentScroll() {
    const scroller = document.getElementById('yearScroll');
    return {
      scroller: scroller,
      scrollTop: scroller ? scroller.scrollTop : 0,
      pageY: window.scrollY,
    };
  }

  function applyRating(kind, id, rating, held) {
    const pos = held || currentScroll();
    setRating(kind, id, ratingOf(kind, id) === rating ? null : rating);
    scheduleSave();
    refreshRatingWrap(kind, id);
    refreshWheelCard();
    keepScroll(pos.scroller, pos.scrollTop, pos.pageY);
  }

  function bindClearRating(btn, kind) {
    if (!btn) return;
    let held = null;
    btn.addEventListener('pointerdown', () => { held = currentScroll(); });
    btn.addEventListener('mousedown', (e) => e.preventDefault());
    btn.addEventListener('click', () => {
      if (btn.classList.contains('is-empty')) return;
      const pos = held || currentScroll();
      held = null;
      const id = btn.getAttribute(kind === 'plan' ? 'data-clear-plan' : 'data-clear-area');
      setRating(kind, id, null);
      scheduleSave();
      refreshRatingWrap(kind, id);
      refreshWheelCard();
      keepScroll(pos.scroller, pos.scrollTop, pos.pageY);
    });
  }

  function bindRatingControls() {
    root.querySelectorAll('[data-rate-area]').forEach((btn) => {
      let held = null;
      btn.addEventListener('pointerdown', () => { held = currentScroll(); });
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', () => {
        applyRating('area', btn.getAttribute('data-rate-area'), Number(btn.getAttribute('data-rating')), held);
        held = null;
      });
    });
    root.querySelectorAll('[data-clear-area]').forEach((btn) => {
      bindClearRating(btn, 'area');
    });
    root.querySelectorAll('[data-rate-plan]').forEach((btn) => {
      let held = null;
      btn.addEventListener('pointerdown', () => { held = currentScroll(); });
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', () => {
        applyRating('plan', btn.getAttribute('data-rate-plan'), Number(btn.getAttribute('data-rating')), held);
        held = null;
      });
    });
    root.querySelectorAll('[data-clear-plan]').forEach((btn) => {
      bindClearRating(btn, 'plan');
    });
  }

  function bindApp() {
    root.querySelectorAll('[data-section]').forEach((btn) => {
      btn.addEventListener('click', () => goSection(btn.getAttribute('data-section')));
    });
    document.getElementById('sectionPrev')?.addEventListener('click', () => {
      const idx = sectionIndex();
      if (idx > 0) goSection(SECTIONS[idx - 1].id);
    });
    document.getElementById('sectionNext')?.addEventListener('click', () => {
      const idx = sectionIndex();
      if (idx < SECTIONS.length - 1) goSection(SECTIONS[idx + 1].id);
    });
    document.getElementById('yearComplete')?.addEventListener('click', () => {
      completeAndSave();
    });
    document.getElementById('yearBackBtn')?.addEventListener('click', () => {
      if (canReturnToYearList()) {
        openList();
        return;
      }
      location.href = '/';
    });
    document.getElementById('successAllYears')?.addEventListener('click', () => {
      openList();
    });
    document.getElementById('successCalendar')?.addEventListener('click', () => {
      location.href = '/';
    });
    document.getElementById('successClose')?.addEventListener('click', closeSuccessModal);
    document.getElementById('yearSuccessModal')?.addEventListener('click', (e) => {
      if (e.target && e.target.id === 'yearSuccessModal') closeSuccessModal();
    });
    document.getElementById('yearAddYear')?.addEventListener('click', () => {
      showYearPicker = true;
      renderList();
    });
    document.getElementById('yearPickerClose')?.addEventListener('click', () => {
      showYearPicker = false;
      renderList();
    });
    root.querySelectorAll('[data-pick-year]').forEach((btn) => {
      btn.addEventListener('click', () => openYear(btn.getAttribute('data-pick-year')));
    });
    root.querySelectorAll('[data-open-year]').forEach((btn) => {
      btn.addEventListener('click', () => openYear(btn.getAttribute('data-open-year')));
    });
    document.getElementById('yearPrev')?.addEventListener('click', () => changeYear(reviewYear - 1));
    document.getElementById('yearNext')?.addEventListener('click', () => changeYear(reviewYear + 1));

    root.querySelectorAll('[data-toggle-month]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const month = Number(btn.getAttribute('data-toggle-month'));
        openMonths[month] = !openMonths[month];
        const row = btn.closest('.month-row');
        if (row) row.classList.toggle('open', !!openMonths[month]);
      });
    });
    function addMomentRow(month) {
      const key = String(month);
      const lines = review.highlights[key] || [];
      if (lines.length >= 12) return;
      review.highlights[key] = lines.concat(['']);
      openMonths[month] = true;
      scheduleSave();
      renderApp();
      const inputs = root.querySelectorAll('[data-month-line="' + month + '"]');
      const next = inputs[inputs.length - 1];
      if (next) next.focus();
    }
    root.querySelectorAll('[data-add-moment]').forEach((btn) => {
      btn.addEventListener('click', () => {
        addMomentRow(Number(btn.getAttribute('data-add-moment')));
      });
    });
    root.querySelectorAll('[data-month-line]').forEach((input) => {
      input.addEventListener('input', () => {
        const month = input.getAttribute('data-month-line');
        const idx = Number(input.getAttribute('data-line-idx'));
        review.highlights[month][idx] = input.value;
        scheduleSave();
      });
      input.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (!input.value.trim()) return;
        addMomentRow(Number(input.getAttribute('data-month-line')));
      });
    });
    const notes = root.querySelector('[data-highlight-notes]');
    if (notes) {
      growTextarea(notes);
      notes.addEventListener('input', () => {
        review.highlightNotes = notes.value;
        growTextarea(notes);
        scheduleSave();
      });
    }
    root.querySelectorAll('[data-remove-line]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const month = btn.getAttribute('data-remove-line');
        const idx = Number(btn.getAttribute('data-line-idx'));
        review.highlights[month].splice(idx, 1);
        scheduleSave();
        renderApp();
      });
    });
    root.querySelectorAll('[data-area-note]').forEach((el) => {
      el.addEventListener('input', () => {
        review.areas[el.getAttribute('data-area-note')].note = el.value;
        scheduleSave();
      });
    });
    bindRatingControls();
    root.querySelectorAll('[data-takeaway]').forEach((el) => {
      el.addEventListener('input', () => {
        review.takeaways[el.getAttribute('data-takeaway')] = el.value;
        scheduleSave();
      });
    });
    root.querySelector('[data-main-goal]')?.addEventListener('input', (e) => {
      review.mainGoal = e.target.value;
      scheduleSave();
    });
    root.querySelectorAll('[data-plan]').forEach((el) => {
      el.addEventListener('input', () => {
        review.plans[el.getAttribute('data-plan')] = el.value;
        scheduleSave();
      });
    });
    root.querySelectorAll('[data-habit-id]').forEach((el) => {
      el.addEventListener('input', () => {
        const habit = review.habits.find((h) => h.id === el.getAttribute('data-habit-id'));
        if (habit) habit.text = el.value;
        scheduleSave();
      });
    });
    document.getElementById('addHabitSlot')?.addEventListener('click', () => {
      review = Model.addHabitSlot(review);
      scheduleSave();
      renderApp();
    });
    root.querySelectorAll('[data-remove-habit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        review = Model.removeHabitSlot(review, btn.getAttribute('data-remove-habit'));
        scheduleSave();
        renderApp();
      });
    });
    root.querySelector('[data-wish]')?.addEventListener('input', (e) => {
      review.wish = e.target.value;
      scheduleSave();
    });
  }

  async function changeYear(next) {
    const year = Model.clampYear(next);
    if (!year || !Model.yearChoices().includes(year)) return;
    await persistEditor();
    reviewYear = year;
    writeYearToUrl(year);
    renderLoading();
    await loadReview(year);
  }

  function renderLoading() {
    root.classList.remove('year-planning');
    root.innerHTML = '<div class="year-loading">' + esc(t('Загрузка...')) + '</div>';
  }

  function renderCrash() {
    root.innerHTML =
      '<div class="year-crash"><div><p>' + esc(t('Не удалось загрузить итоги года')) + '</p>' +
      '<button type="button" class="year-btn-primary" onclick="location.reload()">' + esc(t('Обновить страницу')) + '</button></div></div>';
  }

  function renderAuth() {
    root.classList.remove('year-planning');
    document.documentElement.lang = i18n.lang === 'ru' ? 'ru' : 'en';
    document.title = pageTitle();
    const forgot = showForgot;
    root.innerHTML =
      renderTopBar() +
      '<div class="year-auth">' +
        '<div class="year-auth-card">' +
          '<div class="year-auth-logo">📖</div>' +
          '<h1>' + esc(t('Годовой дневник')) + '</h1>' +
          '<p class="year-lead">' + esc(t('Вспомните ключевые моменты и сферы жизни прошедшего года, наметьте план на следующий год и храните все годовые итоги в одном месте, только для вас.')) + '</p>' +
          '<p class="year-lead">' + esc(t('Чтобы создавать годовые дневники, необходимо войти или зарегистрировать аккаунт.')) + '</p>' +
          (forgot
            ? (
              '<button type="button" class="auth-back-btn" id="forgotBackBtn">' + esc(t('Назад')) + '</button>' +
              '<div class="auth-info" id="forgotInfo"></div>' +
              '<div class="auth-error" id="forgotError"></div>' +
              '<p class="year-lead">' + esc(t('Введите email вашего аккаунта, и мы отправим ссылку для смены пароля.')) + '</p>' +
              '<div class="form-group"><label class="form-label">Email</label><input class="form-input" id="forgotEmail" type="email" inputmode="email" autocomplete="email" placeholder="your@email.com"></div>' +
              '<button type="button" class="auth-submit-btn" id="forgotSubmitBtn">' + esc(t('Отправить ссылку')) + '</button>'
            )
            : (
              '<div class="auth-tabs">' +
                '<button type="button" class="auth-tab' + (authMode === 'login' ? ' active' : '') + '" data-auth-mode="login">' + esc(t('Войти')) + '</button>' +
                '<button type="button" class="auth-tab' + (authMode === 'register' ? ' active' : '') + '" data-auth-mode="register">' + esc(t('Регистрация')) + '</button>' +
              '</div>' +
              '<div class="auth-error" id="authError"></div>' +
              '<div class="form-group"><label class="form-label">Email</label><input class="form-input" id="authEmail" type="email" inputmode="email" autocomplete="email" placeholder="your@email.com"></div>' +
              '<div class="form-group"><label class="form-label">' + esc(t('Пароль')) + '</label><input class="form-input" id="authPassword" type="password" autocomplete="' + (authMode === 'register' ? 'new-password' : 'current-password') + '" placeholder="' + esc(authMode === 'register' ? t('Минимум 6 символов') : t('Ваш пароль')) + '"></div>' +
              (authMode === 'login' ? '<button type="button" class="auth-forgot" id="forgotBtn">' + esc(t('Забыли пароль?')) + '</button>' : '') +
              '<button type="button" class="auth-submit-btn" id="authSubmitBtn">' + esc(authMode === 'login' ? t('Войти') : t('Создать аккаунт')) + '</button>'
            )) +
          '<div class="year-lang-row">' +
            '<button type="button" class="lang-btn' + (i18n.lang === 'en' ? ' active' : '') + '" data-set-lang="en">English</button>' +
            '<button type="button" class="lang-btn' + (i18n.lang === 'ru' ? ' active' : '') + '" data-set-lang="ru">Русский</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    bindAuth();
  }

  function showAuthError(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
  }

  function bindAuth() {
    document.getElementById('yearBackBtn')?.addEventListener('click', () => {
      location.href = '/';
    });
    root.querySelectorAll('[data-set-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        i18n.setLang(btn.getAttribute('data-set-lang'));
        location.reload();
      });
    });
    root.querySelectorAll('[data-auth-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        authMode = btn.getAttribute('data-auth-mode');
        renderAuth();
      });
    });
    document.getElementById('forgotBtn')?.addEventListener('click', () => {
      showForgot = true;
      renderAuth();
    });
    document.getElementById('forgotBackBtn')?.addEventListener('click', () => {
      showForgot = false;
      renderAuth();
    });
    document.getElementById('authSubmitBtn')?.addEventListener('click', submitAuth);
    document.getElementById('authPassword')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); submitAuth(); }
    });
    document.getElementById('forgotSubmitBtn')?.addEventListener('click', submitForgot);
  }

  async function submitAuth() {
    const email = (document.getElementById('authEmail')?.value || '').trim();
    const password = document.getElementById('authPassword')?.value || '';
    const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRx.test(email)) { showAuthError('authError', t('Введите корректный email-адрес.')); return; }
    if (!password) { showAuthError('authError', t('Введите пароль.')); return; }
    if (authMode === 'register' && password.length < 6) { showAuthError('authError', t('Пароль слишком короткий. Минимум 6 символов.')); return; }
    const btn = document.getElementById('authSubmitBtn');
    if (btn) btn.disabled = true;
    try {
      if (authMode === 'login') {
        const { error } = await sb.auth.signInWithPassword({ email: email, password: password });
        if (error) throw error;
      } else {
        const { data, error } = await sb.auth.signUp({ email: email, password: password });
        if (error) throw error;
        if (!data.session) {
          showAuthError('authError', t('Проверьте почту для подтверждения аккаунта'));
        }
      }
    } catch (e) {
      showAuthError('authError', authErrorText(e));
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function submitForgot() {
    const email = (document.getElementById('forgotEmail')?.value || '').trim();
    const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRx.test(email)) { showAuthError('forgotError', t('Введите корректный email-адрес.')); return; }
    const btn = document.getElementById('forgotSubmitBtn');
    if (btn) btn.disabled = true;
    try {
      const { error } = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: 'https://your-habits-calendar.vercel.app/',
      });
      if (error) throw error;
      const info = document.getElementById('forgotInfo');
      if (info) {
        info.textContent = t('Письмо отправлено! Проверьте почту и перейдите по ссылке.');
        info.classList.add('show');
      }
    } catch (e) {
      showAuthError('forgotError', authErrorText(e));
      if (btn) btn.disabled = false;
    }
  }

  function keepFieldsAboveKeyboard() {
    const query = window.matchMedia('(max-width: 768px)');
    const OPEN_PX = 80;
    const html = document.documentElement;
    function apply() {
      const vv = window.visualViewport;
      const field = document.activeElement;
      const typing = field && (field.tagName === 'INPUT' || field.tagName === 'TEXTAREA');
      if (!query.matches || !vv || !typing) {
        html.classList.remove('keyboard-open');
        return;
      }
      const overlap = Math.max(0, Math.round(window.innerHeight - vv.height - Math.max(0, vv.offsetTop)));
      html.classList.toggle('keyboard-open', overlap > OPEN_PX);
      const scroller = document.getElementById('yearScroll');
      if (!scroller) return;
      if (overlap > OPEN_PX) scroller.style.paddingBottom = Math.round(overlap + 24) + 'px';
      else scroller.style.paddingBottom = '';
      const limit = vv.height - 12;
      const rect = field.getBoundingClientRect();
      if (rect.bottom > limit) scroller.scrollTop += rect.bottom - limit;
    }
    document.addEventListener('focusin', () => setTimeout(apply, 80));
    document.addEventListener('focusout', () => setTimeout(apply, 80));
    window.visualViewport?.addEventListener('resize', apply);
  }

  async function boot() {
    preview = isLocalPreview();
    reviewYear = readYearFromUrl();
    sectionId = readSection();
    writeYearToUrl(reviewYear);
    document.documentElement.lang = i18n.lang === 'ru' ? 'ru' : 'en';
    keepFieldsAboveKeyboard();
    document.addEventListener('touchstart', function () {}, { passive: true });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && showSuccess) closeSuccessModal();
    });

    if (typeof supabase === 'undefined' && !preview) {
      renderCrash();
      return;
    }

    if (!preview) {
      sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          storageKey: 'habits_auth',
          storage: window.localStorage,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
      const { data: { user } } = await sb.auth.getUser();
      currentUser = user || null;
      sb.auth.onAuthStateChange(async (_event, session) => {
        const next = session && session.user ? session.user : null;
        const changed = (next && next.id) !== (currentUser && currentUser.id);
        currentUser = next;
        if (!currentUser) {
          renderAuth();
          return;
        }
        if (changed) {
          renderLoading();
          await enterApp();
        }
      });
    } else {
      currentUser = { id: 'preview' };
    }

    if (!currentUser) {
      renderAuth();
      return;
    }
    renderLoading();
    await enterApp();
  }

  async function enterApp() {
    await refreshSavedYears();
    view = Model.landingView(savedYears.length);
    showSuccess = false;
    showYearPicker = false;
    if (view === 'list') {
      renderList();
      return;
    }
    reviewYear = Model.defaultReviewYear();
    writeYearToUrl(reviewYear);
    await loadReview(reviewYear);
  }

  boot().catch((e) => {
    console.error('[year] boot', e);
    renderCrash();
  });
})();
