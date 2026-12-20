# Habits — трекер привычек

## Что это

Веб-приложение для отслеживания привычек. Бесплатное, PWA (можно установить на телефон/десктоп). Русскоязычный интерфейс. Деплой: `https://your-habits-calendar.vercel.app/`

## Стек

- **Frontend**: чистый Vanilla JS + HTML + CSS (без фреймворков)
- **Backend/DB**: Supabase (PostgreSQL as a service) — аутентификация, хранилище, real-time синхронизация
- **Библиотеки**: Supabase JS SDK v2 (через CDN)
- **Аналитика**: Яндекс.Метрика; Vercel Web Analytics + Speed Insights (скрипты в HTML; в дашборде Vercel нужно Enable)
- **Хостинг**: Vercel (static)

## Структура файлов

```
targets/
├── index.html          # Веб-приложение — HTML + CSS + JS (английский HTML по умолчанию, RU через i18n)
├── sw.js               # Service Worker (PWA кэширование)
├── about.html          # Английская about/FAQ страница
├── year-journal.html   # SEO landing: Year Journal (EN)
├── year-journal-ru.html # SEO landing: годовой дневник (RU)
├── simple-habit-tracker-app.html   # SEO landing
├── habit-streak-tracker.html       # SEO landing
├── weekly-monthly-goals-tracker.html # SEO landing
├── privacy.html / privacy-ru.html  # Политика (EN / RU)
├── terms.html / terms-ru.html      # Условия (EN / RU)
├── llms.txt            # llmstxt.org описание для агентов
├── og-image.png        # Open Graph превью
├── robots.txt          # SEO
├── sitemap.xml         # Sitemap
├── vercel.json         # Rewrites/redirects + analytics paths
├── google80cdc3169e5fd6a2.html  # Верификация Google
└── yandex_9403e045025f4c4b.html # Верификация Яндекс
```

**Важно:** приложение живёт в `index.html`. Сырой HTML — на английском (для краулеров); `data-i18n` ключи остаются на русском, `applyStaticI18n()` показывает RU/EN по `?lang=`, затем сохранённому `habitcal_lang`, затем языку браузера/устройства.

## Архитектура

### Глобальный стейт (строки 1223–1231)
```javascript
let state = {
  habits: [],        // массив привычек
  completions: {},   // выполнения: { dateKey: { habitId: true } }
  celebrations: {},  // достижения/вехи
  plans: {}          // планы на будущее: { dateKey: { habitId: true } }
};
```

### Хранение данных
- **localStorage** (`habitcal_v4`): офлайн-режим, гостевой режим
- **Supabase**: синхронизация для залогиненных пользователей
- При регистрации/входе локальные данные мигрируют в бэкенд

### Supabase (строки 1151–1165)
```javascript
const SUPABASE_URL = 'https://zwucnogryxntjypbfpwe.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_z3z4QbvoZVAoLQJFZZCFAQ_o1guHFAd';
```

### Схема БД
| Таблица | Ключевые поля |
|---------|--------------|
| `profiles` | `id`, `email`, `celebrations`, `has_migrated_local_data` |
| `habits` | `id`, `user_id`, `local_id`, `name`, `emoji`, `color`, `goal_type`, `goal_value`, `sort_order`, `is_archived`, `created_at` |
| `completions` | `habit_id`, `date` (YYYY-MM-DD) |
| `plans` | `habit_id`, `date` |

RPC функция: `delete_user_data()` — удаляет все данные пользователя.

## Функциональность

- Создание/редактирование/удаление привычек (emoji, цвет, цель)
- Три вида календаря: месяц / неделя / год
- Отметка выполнения, планирование будущих дней
- Статистика: стрики, процент выполнения, хитмап, ранги
- Геймификация: достижения, ранги пользователя
- Онбординг для новых пользователей
- Email/password аутентификация через Supabase
- Офлайн-работа через Service Worker

## UI / Адаптивность

- **Десктоп (>1100px)**: три колонки — сайдбар, календарь, панель статистики
- **Планшет (769–1100px)**: две колонки
- **Мобайл (<768px)**: полная ширина, боттомшит модалки, коллапсируемый сайдбар

Тема: тёмная. Акцентный цвет: `#7c6af7` (фиолетовый). Фон: `#0f0f13`.

## Точка входа / запуск

Статические файлы, бэкенда нет — открывается прямо через браузер или деплоится на любой static hosting.

Инициализация приложения (конец `index.html`):
```javascript
renderHeaderAuth();
render();
initAuth().catch(...);
```

## Правовые документы

- Отдельные страницы: `/privacy.html` (EN), `/privacy-ru.html` (RU), `/terms.html` (EN), `/terms-ru.html` (RU).
- В приложении ссылки выбираются по `lang` (`PRIVACY_URL` / `TERMS_URL`). App Store по-прежнему указывает на `privacy.html` и `terms.html`.
- Старые якоря `#en` / `#ru` на legal-страницах редиректят на нужный языковой URL.
