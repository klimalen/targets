# Mark the Day Habit Tracker

Free habit calendar for the web and iPhone. Production: https://your-habits-calendar.vercel.app/

## Synthetic monitoring

A Playwright check in `monitoring/` runs against production in a phone-sized viewport (390×844, Russian locale). It does not change the app.

The check confirms the app loads without the “Не удалось загрузить приложение” screen, signs in as a dedicated monitor account, creates a habit named `monitor-test`, marks today, reloads and checks the mark is still there, deletes that habit in the UI, and signs out. Before and after the run it also deletes any habit on that account whose name is `monitor-test` or starts with `monitor-test-`. It does not read or change any other account, and it does not send email or pushes.

GitHub Actions workflow: `.github/workflows/synthetic-monitoring.yml`

- Schedule: 07:00 and 15:00 UTC (after this file is on the default branch)
- Manual: Actions → Synthetic monitoring → Run workflow
- Also runs after a successful Vercel deployment to the `Production` environment

Credentials are repository secrets, never committed:

- `MONITOR_EMAIL` — `alenaksenova+monitor@gmail.com`
- `MONITOR_PASSWORD` — password for that account

On failure the workflow uploads a screenshot and a Playwright trace (the password is stripped out of those files first) and opens or comments on one issue labelled `monitoring`. A later passing run closes that issue.

Local run, from `monitoring/`:

```bash
npm ci
npx playwright install chromium
MONITOR_EMAIL=... MONITOR_PASSWORD=... npm test
```
