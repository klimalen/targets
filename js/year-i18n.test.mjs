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
  assert.equal(i18n.t('Итоги года и планы'), 'Year Review & Plans');
  assert.equal(i18n.t('Годовой дневник'), 'Year Journal');
  assert.equal(i18n.t('‹ Назад'), '‹ Back');
  assert.equal(i18n.t('Чтобы создавать годовые дневники, необходимо войти или зарегистрировать аккаунт.'), 'Sign in or create an account to start your Year Journal.');
  assert.equal(i18n.t('Здоровье и спорт'), 'Health and Fitness');
  assert.equal(i18n.t('Колесо баланса'), 'Wheel of Life');
  assert.equal(i18n.t('Как прошёл год в этой сфере'), 'How this area went this year');
  assert.equal(i18n.t('Привычки, истории или груз, который больше не нужен'), 'Habits, patterns, or anything you want to let go of');
  assert.equal(i18n.t('Что я сделаю в этой сфере'), 'My plan for this area');
  assert.equal(i18n.t('Например: 11 янв, свадьба'), 'For example: Jan 11, wedding');
  assert.equal(i18n.t('Регистрация'), 'Sign up');
  assert.equal(i18n.t('Вспомните ключевые моменты и сферы жизни прошедшего года, наметьте план на следующий год и храните все годовые итоги в одном месте, только для вас.'), 'Review the past year\'s key moments and life areas, plan the next year, and keep every annual review saved privately in one place.');
  assert.equal(i18n.tf('Итоги {pastYear} года', { pastYear: 2026 }), '2026 Review');
  assert.equal(i18n.tf('Планы на {nextYear} год', { nextYear: 2027 }), 'Plans for 2027');
  assert.equal(i18n.monthName(0), 'January');
  assert.equal(i18n.t('Календарь событий'), 'Events Calendar');
  assert.equal(i18n.t('Отметьте события, которые хочется запомнить.'), 'Mark the moments you want to remember.');
  assert.equal(i18n.t('Добавить событие'), 'Add a moment');
  assert.equal(i18n.t('Другие события'), 'Other events');
  assert.equal(i18n.t('Основной фокус на год'), 'Main Focus for the Year');
  assert.equal(i18n.t('Фокус на год'), 'Main Focus');
  assert.equal(i18n.t('Привычки года'), 'Habits for the Year');
  assert.equal(i18n.t('Тайное желание'), 'Secret Wish');
  assert.equal(i18n.t('Внутреннее состояние'), 'Mental Wellbeing');
  assert.equal(i18n.t('Баланс'), 'Balance');
  assert.equal(i18n.t('Мысли, события или заметки без привязки к конкретному месяцу...'), 'Memories, notes, or moments not tied to a specific month...');
  assert.equal(i18n.t('Главные сложности и выводы из них'), 'The hard moments and the lessons from them');
  assert.equal(i18n.t('Без оценки'), 'No rating');
  assert.equal(i18n.t('Сохранить'), 'Save');
  assert.equal(i18n.tf('{year} закрыт. Вперёд в {nextYear}', { year: 2026, nextYear: 2027 }), '2026 is closed. Ready for 2027');
  assert.equal(i18n.t('К списку'), 'View list');
  assert.equal(i18n.t('В календарь привычек'), 'Open habit calendar');
  assert.equal(i18n.syncedHabitsLabel(1), '✨ +1 habit added to your calendar');
  assert.equal(i18n.syncedHabitsLabel(3), '✨ +3 habits added to your calendar');
  assert.equal(i18n.t('← К списку'), '← Back to list');
  assert.equal(i18n.t('Добавить годовой дневник'), 'Add year journal');
});

test('removed step subtitles are gone from the dictionary', () => {
  [
    'Четыре вопроса, без спешки.',
    'Один фокус на следующий год.',
    'Опирайтесь на то, что вы уже написали о прошедшем годе.',
    'Три-пять конкретных привычек. Позже их можно связать с календарём.',
    'Честный взгляд без самокритики ради самокритики',
    'Отметьте месяцы, которые хочется помнить. Пустые месяцы можно спокойно пропустить.',
    'Нажмите Enter, чтобы добавить следующее',
    'Ваши сохранённые итоги года',
    '{n} событий',
    '{n} разделов',
    'К списку годов',
    'Итоги года и план',
    'Оценённые сферы подсвечены. Остальные остаются тихими.',
    'Итоги {pastYear} → {nextYear} сохранены',
    'Вы всегда можете вернуться к этому году и дополнить записи.',
    'Остаться здесь',
    'Можно писать свободно, без правильных формулировок',
    'Ум и внутреннее состояние',
    'Ум',
  ].forEach((key) => {
    assert.equal(Object.prototype.hasOwnProperty.call(YearReviewI18n.EN, key), false, key);
  });
});

test('detectLang reads Mark the Day habitcal_lang', () => {
  const store = {};
  const previous = globalThis.localStorage;
  const previousLocation = globalThis.location;
  globalThis.localStorage = {
    getItem(key) { return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null; },
    setItem(key, value) { store[key] = String(value); },
  };
  globalThis.location = { search: '' };
  try {
    store.habitcal_lang = 'ru';
    assert.equal(YearReviewI18n.detectLang(), 'ru');
    store.habitcal_lang = 'en';
    assert.equal(YearReviewI18n.detectLang(), 'en');
    assert.equal(YearReviewI18n.createI18n().lang, 'en');
    store.habitcal_lang = 'ru';
    assert.equal(YearReviewI18n.createI18n().lang, 'ru');
    globalThis.location = { search: '?lang=EN' };
    assert.equal(YearReviewI18n.detectLang(), 'en');
  } finally {
    if (previous === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous;
    if (previousLocation === undefined) delete globalThis.location;
    else globalThis.location = previousLocation;
  }
});

test('translator keeps Russian keys in Russian', () => {
  const i18n = YearReviewI18n.createI18n('ru');
  assert.equal(i18n.t('Итоги года'), 'Итоги года');
  assert.equal(i18n.t('Итоги года и планы'), 'Итоги года и планы');
  assert.equal(i18n.t('Годовой дневник'), 'Годовой дневник');
  assert.equal(i18n.t('‹ Назад'), '‹ Назад');
  assert.equal(i18n.monthName(0), 'Январь');
  assert.equal(i18n.tf('Итоги {pastYear} года', { pastYear: 2026 }), 'Итоги 2026 года');
  assert.equal(i18n.tf('Планы на {nextYear} год', { nextYear: 2027 }), 'Планы на 2027 год');
  assert.equal(i18n.t('Календарь событий'), 'Календарь событий');
  assert.equal(i18n.t('Отметьте события, которые хочется запомнить.'), 'Отметьте события, которые хочется запомнить.');
  assert.equal(i18n.t('Добавить событие'), 'Добавить событие');
  assert.equal(i18n.t('Другие события'), 'Другие события');
  assert.equal(i18n.t('Тайное желание'), 'Тайное желание');
  assert.equal(i18n.t('Внутреннее состояние'), 'Внутреннее состояние');
  assert.equal(i18n.t('Баланс'), 'Баланс');
  assert.equal(i18n.t('Здоровье и спорт'), 'Здоровье и спорт');
  assert.equal(i18n.t('Колесо баланса'), 'Колесо баланса');
  assert.equal(i18n.t('Регистрация'), 'Регистрация');
  assert.equal(i18n.t('Чтобы создавать годовые дневники, необходимо войти или зарегистрировать аккаунт.'), 'Чтобы создавать годовые дневники, необходимо войти или зарегистрировать аккаунт.');
  assert.equal(i18n.t('Главные сложности и выводы из них'), 'Главные сложности и выводы из них');
  assert.equal(i18n.t('Без оценки'), 'Без оценки');
  assert.equal(i18n.t('Сохранить'), 'Сохранить');
  assert.equal(i18n.tf('{year} закрыт. Вперёд в {nextYear}', { year: 2026, nextYear: 2027 }), '2026 закрыт. Вперёд в 2027');
  assert.equal(i18n.t('К списку'), 'К списку');
  assert.equal(i18n.syncedHabitsLabel(1), '✨ +1 привычка добавлена в календарь');
  assert.equal(i18n.syncedHabitsLabel(2), '✨ +2 привычки добавлены в календарь');
  assert.equal(i18n.syncedHabitsLabel(5), '✨ +5 привычек добавлено в календарь');
  assert.equal(i18n.syncedHabitsLabel(21), '✨ +21 привычка добавлена в календарь');
  assert.equal(i18n.t('← К списку'), '← К списку');
  assert.equal(i18n.t('Добавить годовой дневник'), 'Добавить годовой дневник');
});
