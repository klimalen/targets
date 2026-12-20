/**
 * English and Russian copy for the Year Review page.
 * Keys stay in Russian, matching Mark the Day. English lives in EN.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.YearReviewI18n = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const LANG_KEY = 'habitcal_lang';

  const MONTHS_RU = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const MONTHS_SHORT_RU = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const MONTHS_SHORT_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const EN = {
    'Итоги года': 'Year Review',
    'Итоги года и планы': 'Year Review & Plans',
    'Годовой дневник': 'Year Journal',
    'Спокойный взгляд назад и ясный план вперёд.': 'A calm look back, and a clear plan ahead.',
    'Итоги {pastYear} года': '{pastYear} Review',
    'Планы на {nextYear} год': 'Plans for {nextYear}',
    'Календарь событий': 'Events Calendar',
    'Сферы жизни': 'Life Areas',
    'Главные выводы': 'Key Takeaways',
    'Основной фокус на год': 'Main Focus for the Year',
    'Фокус на год': 'Main Focus',
    'Привычки года': 'Habits for the Year',
    'Тайное желание': 'Secret Wish',
    'Отметьте события, которые хочется запомнить.': 'Mark the moments you want to remember.',
    'Коротко о каждой сфере. Оценка от 1 до 5 по желанию.': 'A short note for each area. A 1 to 5 rating is optional.',
    'Одно смелое желание, только для вас.': 'One bold wish, just for you.',
    'Добавить событие': 'Add a moment',
    'Например: 11 янв, свадьба': 'For example: Jan 11, wedding',
    'Другие события': 'Other events',
    'Мысли, события или заметки без привязки к конкретному месяцу...': 'Memories, notes, or moments not tied to a specific month...',
    'Удалить': 'Remove',
    'Семья и близкие': 'Family and Relationships',
    'Карьера и проекты': 'Career and Projects',
    'Здоровье и спорт': 'Health and Fitness',
    'Друзья и сообщество': 'Friends and Community',
    'Отдых и хобби': 'Rest and Hobbies',
    'Внутреннее состояние': 'Mental Wellbeing',
    'Как прошёл год в этой сфере': 'How this area went this year',
    'Оценка': 'Rating',
    'Без оценки': 'No rating',
    'Колесо баланса': 'Wheel of Life',
    'Чем я горжусь': 'What I am proud of',
    'Самые важные победы этого года': 'The wins that mattered most',
    'Самое яркое воспоминание': 'Most vivid memory',
    'Момент, который хочется сохранить': 'A moment worth keeping',
    'Что было трудно и чему это научило': 'What was hard, and what it taught me',
    'Главные сложности и выводы из них': 'The hard moments and the lessons from them',
    'Что я хочу оставить позади': 'What I want to leave behind',
    'Привычки, истории или груз, который больше не нужен': 'Habits, patterns, or anything you want to let go of',
    'Одна ясная формулировка, к которой можно возвращаться': 'One clear line you can return to',
    'Что я сделаю в этой сфере': 'My plan for this area',
    'Привычка {n}': 'Habit {n}',
    'Например: гулять 20 минут после обеда': 'For example: walk 20 minutes after lunch',
    'Добавить привычку': 'Add a habit',
    'Моё желание': 'My wish',
    'Назад': 'Back',
    '‹ Назад': '‹ Back',
    'Далее': 'Next',
    'Сохранить': 'Save',
    'Сохранение...': 'Saving...',
    'Сохранено': 'Saved',
    '{year} закрыт. Вперёд в {nextYear}': '{year} is closed. Ready for {nextYear}',
    'Главные моменты и планы на следующий год бережно сохранены. Вернитесь сюда через 365 дней, чтобы увидеть, сколько всего сбылось.': 'Your favorite moments and plans for next year are safely kept here. Come back in 365 days to see how much came true.',
    '✨ +{n} привычка добавлена в календарь': '✨ +{n} habit added to your calendar',
    '✨ +{n} привычки добавлены в календарь': '✨ +{n} habits added to your calendar',
    '✨ +{n} привычек добавлено в календарь': '✨ +{n} habits added to your calendar',
    'К списку': 'View list',
    'В календарь привычек': 'Open habit calendar',
    'Закрыть': 'Close',
    '← К списку': '← Back to list',
    'Семья': 'Family',
    'Карьера': 'Career',
    'Здоровье': 'Health',
    'Друзья': 'Friends',
    'Отдых': 'Rest',
    'Баланс': 'Balance',
    'Добавить годовой дневник': 'Add year journal',
    'Обновлено {date}': 'Updated {date}',
    'Черновик': 'Draft',
    'Черновик на устройстве': 'Draft on this device',
    'Не удалось сохранить': 'Could not save',
    'Войти': 'Sign in',
    'Регистрация': 'Sign up',
    'Выйти': 'Sign out',
    'Пароль': 'Password',
    'Ваш пароль': 'Your password',
    'Минимум 6 символов': 'At least 6 characters',
    'Создать аккаунт': 'Create account',
    'Забыли пароль?': 'Forgot password?',
    'Сброс пароля': 'Reset password',
    'Отправить ссылку': 'Send link',
    'Введите email вашего аккаунта, и мы отправим ссылку для смены пароля.': 'Enter the email for your account and we will send a link to change the password.',
    'Письмо отправлено! Проверьте почту и перейдите по ссылке.': 'Email sent. Check your inbox and follow the link.',
    'Введите корректный email-адрес.': 'Enter a valid email address.',
    'Введите пароль.': 'Enter a password.',
    'Пароль слишком короткий. Минимум 6 символов.': 'Password is too short. Use at least 6 characters.',
    'Неверный email или пароль.': 'Wrong email or password.',
    'Этот email уже зарегистрирован. Попробуйте войти.': 'This email is already registered. Try signing in.',
    'Пользователь не найден.': 'User not found.',
    'Email не подтверждён. Проверьте почту.': 'Email is not confirmed. Check your inbox.',
    'Слишком много попыток. Подождите немного.': 'Too many attempts. Wait a moment.',
    'Нет соединения с сервером. Проверьте интернет.': 'No connection to the server. Check your internet.',
    'Не удалось выполнить действие. Попробуйте позже.': 'Could not complete that. Try again later.',
    'Произошла ошибка. Попробуйте позже.': 'Something went wrong. Try again later.',
    'Проверьте почту для подтверждения аккаунта': 'Check your email to confirm the account',
    'Войдите, чтобы сохранить итоги года': 'Sign in to keep your year review',
    'Записи хранятся в вашем аккаунте Mark the Day и доступны только вам.': 'Your notes stay in your Mark the Day account and are visible only to you.',
    'Вспомните ключевые моменты и сферы жизни прошедшего года, наметьте план на следующий год и храните все годовые итоги в одном месте, только для вас.': 'Review the past year\'s key moments and life areas, plan the next year, and keep every annual review saved privately in one place.',
    'Чтобы создавать годовые дневники, необходимо войти или зарегистрировать аккаунт.': 'Sign in or create an account to start your Year Journal.',
    'Язык': 'Language',
    'Выберите год': 'Choose a year',
    'Разделы': 'Sections',
    'Загрузка...': 'Loading...',
    'Не удалось загрузить итоги года': 'Could not load the year review',
    'Обновить страницу': 'Refresh',
    'Mark the Day': 'Mark the Day',
  };

  function langApi() {
    const root = typeof window !== 'undefined' ? window : globalThis;
    if (root && root.HabitsLang) return root.HabitsLang;
    if (typeof require === 'function') {
      try { return require('./lang.js'); } catch (e) {}
    }
    return null;
  }

  function detectLang() {
    const api = langApi();
    if (api && typeof api.detectLang === 'function') return api.detectLang();
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'ru' || saved === 'en') return saved;
    } catch (e) {}
    const primary = (typeof navigator !== 'undefined' && ((navigator.languages && navigator.languages[0]) || navigator.language)) || 'en';
    return String(primary).toLowerCase().startsWith('ru') ? 'ru' : 'en';
  }

  function createI18n(initialLang) {
    let lang = initialLang === 'ru' || initialLang === 'en' ? initialLang : detectLang();

    function t(s) {
      if (lang === 'ru' || s == null) return s;
      const v = EN[s];
      return v == null ? s : v;
    }

    function tf(ru, vars) {
      let s = t(ru);
      if (vars) {
        for (const k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
      }
      return s;
    }

    function setLang(next) {
      if (next !== 'en' && next !== 'ru') return lang;
      lang = next;
      const api = langApi();
      if (api && typeof api.persistLang === 'function') api.persistLang(next);
      else {
        try { localStorage.setItem(LANG_KEY, next); } catch (e) {}
      }
      return lang;
    }

    function monthName(index) {
      return (lang === 'ru' ? MONTHS_RU : MONTHS_EN)[index];
    }

    function monthShort(index) {
      return (lang === 'ru' ? MONTHS_SHORT_RU : MONTHS_SHORT_EN)[index];
    }

    function syncedHabitsLabel(count) {
      const n = Number(count) || 0;
      if (n <= 0) return '';
      if (lang !== 'ru') {
        return tf(n === 1 ? '✨ +{n} привычка добавлена в календарь' : '✨ +{n} привычек добавлено в календарь', { n: n });
      }
      const n10 = n % 10;
      const n100 = n % 100;
      let key = '✨ +{n} привычек добавлено в календарь';
      if (n10 === 1 && n100 !== 11) key = '✨ +{n} привычка добавлена в календарь';
      else if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) key = '✨ +{n} привычки добавлены в календарь';
      return tf(key, { n: n });
    }

    return {
      LANG_KEY: LANG_KEY,
      get lang() { return lang; },
      t: t,
      tf: tf,
      setLang: setLang,
      monthName: monthName,
      monthShort: monthShort,
      syncedHabitsLabel: syncedHabitsLabel,
      EN: EN,
    };
  }

  return {
    LANG_KEY: LANG_KEY,
    detectLang: detectLang,
    createI18n: createI18n,
    EN: EN,
  };
});
