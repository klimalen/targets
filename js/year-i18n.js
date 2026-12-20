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
    'Итоги года и план': 'Year Review and Plan',
    'Спокойный взгляд назад и ясный план вперёд.': 'A calm look back, and a clear plan ahead.',
    'Год назад': 'The Year Behind',
    'Год вперёд': 'The Year Ahead',
    'Часть 1': 'Part 1',
    'Часть 2': 'Part 2',
    'Лента событий': 'Highlights Timeline',
    'Сферы жизни': 'Life Areas',
    'Главные выводы': 'Key Takeaways',
    'Главная цель': 'Main Goal',
    'Планы по сферам': 'Plans by Life Area',
    'Привычки года': 'Habits for This Year',
    'Тайное желание': 'Secret Wish',
    'Отметьте месяцы, которые хочется помнить. Пустые месяцы можно спокойно пропустить.': 'Mark the months you want to remember. Empty months can stay quiet.',
    'Коротко о каждой сфере. Оценка от 1 до 5 по желанию.': 'A short note for each area. A 1 to 5 rating is optional.',
    'Четыре вопроса, без спешки.': 'Four questions, taken slowly.',
    'Один фокус на следующий год.': 'One focus for the next year.',
    'Опирайтесь на то, что вы уже написали о прошедшем годе.': 'Build on what you already wrote about the year behind.',
    'Три-пять конкретных привычек. Позже их можно связать с календарём.': 'Three to five concrete habits. Later they can link to the calendar.',
    'Одно смелое желание, только для вас.': 'One bold wish, just for you.',
    'Добавить событие': 'Add a moment',
    'Например: 11 янв, свадьба': 'For example: 11 Jan, wedding',
    'Нажмите Enter, чтобы добавить следующее': 'Press Enter to add the next one',
    'Что-то еще': 'Anything else',
    'Мысли, события или заметки без привязки к конкретному месяцу...': 'Memories, notes, or moments not tied to a specific month...',
    'Удалить': 'Remove',
    'Семья и близкие': 'Family and Relationships',
    'Карьера и проекты': 'Career and Projects',
    'Здоровье и спорт': 'Health and Sport',
    'Друзья и сообщество': 'Friends and Community',
    'Отдых и хобби': 'Rest and Hobbies',
    'Ум и внутреннее состояние': 'Mind and Inner State',
    'Как прошёл год в этой сфере': 'How this area felt this year',
    'Оценка': 'Rating',
    'Без оценки': 'No rating',
    'Колесо баланса': 'Balance wheel',
    'Оценённые сферы подсвечены. Остальные остаются тихими.': 'Rated areas light up. The rest stay quiet.',
    'Чем я горжусь': 'What I am proud of',
    'Самые важные победы этого года': 'The wins that mattered most',
    'Самое яркое воспоминание': 'Most vivid memory',
    'Момент, который хочется сохранить': 'A moment worth keeping',
    'Что было трудно и чему это научило': 'What was hard, and what it taught me',
    'Честный взгляд без самокритики ради самокритики': 'An honest look, without harshness',
    'Что я хочу оставить позади': 'What I want to leave behind',
    'Привычки, истории или груз, который больше не нужен': 'Habits, stories, or weight that can stay in the past',
    'Главная цель на {year}': 'Main goal for {year}',
    'Одна ясная формулировка, к которой можно возвращаться': 'One clear line you can return to',
    'Что я сделаю в этой сфере': 'What I will do in this area',
    'В прошлом году': 'Last year',
    'Пока пусто': 'Nothing written yet',
    'Привычка {n}': 'Habit {n}',
    'Например: гулять 20 минут после обеда': 'For example: walk 20 minutes after lunch',
    'Добавить привычку': 'Add a habit',
    'Моё желание': 'My wish',
    'Можно писать свободно, без правильных формулировок': 'Write freely. There is no right wording.',
    'Назад': 'Back',
    'Далее': 'Next',
    'Сохранение...': 'Saving...',
    'Сохранено': 'Saved',
    'Черновик на устройстве': 'Draft on this device',
    'Не удалось сохранить': 'Could not save',
    'Войти': 'Sign in',
    'Регистрация': 'Register',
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
    'Язык': 'Language',
    'Выберите год': 'Choose a year',
    'Разделы': 'Sections',
    'Загрузка...': 'Loading...',
    'Не удалось загрузить итоги года': 'Could not load the year review',
    'Обновить страницу': 'Refresh',
    'Mark the Day': 'Mark the Day',
  };

  function detectLang() {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'ru' || saved === 'en') return saved;
    } catch (e) {}
    const primary = (typeof navigator !== 'undefined' && (navigator.language || (navigator.languages && navigator.languages[0]))) || 'en';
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
      try { localStorage.setItem(LANG_KEY, next); } catch (e) {}
      return lang;
    }

    function monthName(index) {
      return (lang === 'ru' ? MONTHS_RU : MONTHS_EN)[index];
    }

    function monthShort(index) {
      return (lang === 'ru' ? MONTHS_SHORT_RU : MONTHS_SHORT_EN)[index];
    }

    return {
      LANG_KEY: LANG_KEY,
      get lang() { return lang; },
      t: t,
      tf: tf,
      setLang: setLang,
      monthName: monthName,
      monthShort: monthShort,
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
