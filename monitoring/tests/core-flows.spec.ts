import { expect, test, type Page } from '@playwright/test';

const EMAIL = process.env.MONITOR_EMAIL || '';
const PASSWORD = process.env.MONITOR_PASSWORD || '';
const HABIT_NAME = 'monitor-test';
const SUPABASE_URL = 'https://zwucnogryxntjypbfpwe.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_z3z4QbvoZVAoLQJFZZCFAQ_o1guHFAd';

type HabitRow = { id: string; name: string; user_id: string };

test.beforeAll(() => {
  if (!EMAIL || !PASSWORD) {
    throw new Error('MONITOR_EMAIL and MONITOR_PASSWORD are required');
  }
});

async function monitorSession(): Promise<{ userId: string; accessToken: string }> {
  const tokenRes = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const body = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !body.access_token || !body.user?.id) {
    const reason = body.error_description || body.msg || body.message || `HTTP ${tokenRes.status}`;
    throw new Error(`Monitor cleanup could not sign in: ${reason}`);
  }
  return { userId: body.user.id as string, accessToken: body.access_token as string };
}

/** Hard-delete only this account's habits whose names start with monitor-test. */
async function deleteMonitorHabits(): Promise<number> {
  const { userId, accessToken } = await monitorSession();
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  };
  const listRes = await fetch(
    `${SUPABASE_URL}/rest/v1/habits?user_id=eq.${userId}&name=like.monitor-test*&select=id,name,user_id`,
    { headers },
  );
  if (!listRes.ok) {
    throw new Error(`Monitor cleanup could not list habits: HTTP ${listRes.status}`);
  }
  const rows = (await listRes.json()) as HabitRow[];
  const ids = rows
    .filter((row) => row.user_id === userId && (row.name === HABIT_NAME || row.name.startsWith(`${HABIT_NAME}-`)))
    .map((row) => row.id);
  if (!ids.length) return 0;
  const delRes = await fetch(
    `${SUPABASE_URL}/rest/v1/habits?user_id=eq.${userId}&id=in.(${ids.join(',')})`,
    { method: 'DELETE', headers: { ...headers, Prefer: 'return=minimal' } },
  );
  if (!delRes.ok) {
    throw new Error(`Monitor cleanup could not delete habits: HTTP ${delRes.status}`);
  }
  return ids.length;
}

test.beforeEach(async () => {
  await deleteMonitorHabits();
});

test.afterEach(async () => {
  await deleteMonitorHabits();
});

async function waitForApp(page: Page) {
  await expect(page.locator('#skeleton')).toHaveClass(/sk-hidden/);
  await expect(page.locator('#logoBtn')).toBeVisible();
  await expect(page.locator('.cal-day.today')).toBeVisible();
  await expect(page.locator('#crash-banner')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Не удалось загрузить приложение' })).toBeHidden();
}

async function openSidebar(page: Page) {
  const sidebar = page.locator('#sidebar');
  if (!(await sidebar.evaluate((el) => el.classList.contains('open')))) {
    await page.locator('#menuToggle').click();
  }
  await expect(sidebar).toHaveClass(/open/);
}

async function closeSidebar(page: Page) {
  const sidebar = page.locator('#sidebar');
  if (await sidebar.evaluate((el) => el.classList.contains('open'))) {
    // The drawer covers the left side of the backdrop; tap the strip that stays visible.
    await page.locator('#sbBackdrop').click({ position: { x: 370, y: 420 } });
  }
  await expect(sidebar).not.toHaveClass(/open/);
}

test('loads, signs in, marks today, and signs out', async ({ page }) => {
  test.setTimeout(90_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.addInitScript(() => {
    localStorage.setItem('habits_onboarding_shown', '1');
  });

  await page.goto('/');
  await waitForApp(page);

  await page.locator('#hdrLoginBtn').click();
  await page.locator('#authEmail').fill(EMAIL);
  await page.locator('#authPassword').fill(PASSWORD);
  await page.locator('#authSubmitBtn').click();
  const signedIn = page.locator('#settingsBtn');
  const authError = page.locator('#authError.show');
  await expect(signedIn.or(authError)).toBeVisible();
  if (await authError.isVisible()) {
    throw new Error(`Sign-in failed: ${(await authError.innerText()).trim()}`);
  }
  await expect(page.locator('.hdr-sync-badge:not(.syncing)')).toBeVisible();

  await openSidebar(page);
  await page.locator('#addHabitBtn').click();
  await page.locator('#hName').fill(HABIT_NAME);
  await page.locator('#saveHabitBtn').click();
  await expect(page.locator('#habitsList .habit-name', { hasText: HABIT_NAME })).toBeVisible();
  await closeSidebar(page);

  await page.locator('.cal-day.today').click();
  const row = page.locator('.day-toggle', { hasText: HABIT_NAME });
  await expect(row).toBeVisible();
  const saved = page.waitForResponse(
    (response) =>
      response.url().includes('/rest/v1/completions') &&
      response.request().method() === 'POST' &&
      response.ok(),
  );
  await row.click();
  await saved;
  await expect(page.locator('.day-toggle.checked', { hasText: HABIT_NAME })).toBeVisible();
  await page.locator('#dayDoneBtn').click();
  await expect(page.locator('#modalOverlay')).not.toHaveClass(/open/);

  await page.reload();
  await waitForApp(page);
  await expect(page.locator('#settingsBtn')).toBeVisible();
  await expect(page.locator('.hdr-sync-badge:not(.syncing)')).toBeVisible();
  await page.locator('.cal-day.today').click();
  await expect(page.locator('.day-toggle.checked', { hasText: HABIT_NAME })).toBeVisible();
  await page.locator('#dayDoneBtn').click();

  await openSidebar(page);
  await page.locator('.habit-item', { hasText: HABIT_NAME }).locator('[data-action="delete"]').click();
  await page.locator('#confOk').click();
  await expect(page.locator('#habitsList .habit-name', { hasText: HABIT_NAME })).toHaveCount(0);
  await closeSidebar(page);

  await page.locator('#settingsBtn').click();
  await page.locator('#settingsLogoutBtn').click();
  await expect(page.locator('#hdrLoginBtn')).toBeVisible();
  await expect(page.locator('.hdr-sync-badge')).toHaveCount(0);

  expect(pageErrors, `page errors: ${pageErrors.join(' | ')}`).toEqual([]);
  await expect(page.locator('#crash-banner')).toBeHidden();
});
