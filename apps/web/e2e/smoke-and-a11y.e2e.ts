import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const SEEDED_FULL_EVENT_ID = '10000000-0000-4000-8000-000000000002';
const SEEDED_FULL_EVENT_TITLE = 'سمینار امنیت وب و معماری مدرن';

const MOBILE_VIEWPORT = { width: 360, height: 800 } as const;
const LAPTOP_VIEWPORT = { width: 1280, height: 800 } as const;

function padTwoDigits(n: number): string {
  return String(n).padStart(2, '0');
}

function toLocalDateTimeInput(date: Date): string {
  return `${date.getFullYear()}-${padTwoDigits(date.getMonth() + 1)}-${padTwoDigits(date.getDate())}T${padTwoDigits(date.getHours())}:${padTwoDigits(date.getMinutes())}`;
}

async function setThemeMode(page: Page, mode: 'light' | 'dark'): Promise<void> {
  await page.evaluate(async (targetMode) => {
    window.localStorage.setItem('campus-events-theme', targetMode);
    document.documentElement.classList.toggle('dark', targetMode === 'dark');
    // Let CSS color transitions settle before axe-core measures computed contrast
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => resolve());
      });
    });
    await Promise.all(document.getAnimations().map((anim) => anim.finished.catch(() => undefined)));
  }, mode);
}

async function assertNoHorizontalOverflow(page: Page, contextLabel: string): Promise<void> {
  const overflow = await page.evaluate(() => {
    const clientWidth = document.documentElement.clientWidth;
    const scrollWidth = document.documentElement.scrollWidth;
    const offenders = Array.from(document.querySelectorAll('*'))
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && (rect.right > clientWidth + 1 || rect.left < -1);
      })
      .slice(0, 5)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)}`);
    return { scrollWidth, clientWidth, offenders };
  });
  expect(
    overflow.scrollWidth,
    `${contextLabel} overflowed horizontally (${JSON.stringify(overflow.offenders)})`,
  ).toBeLessThanOrEqual(overflow.clientWidth);
}

async function assertAccessibleAcrossModesAndViewports(
  page: Page,
  routeLabel: string,
): Promise<void> {
  for (const viewport of [
    { name: 'mobile', ...MOBILE_VIEWPORT },
    { name: 'laptop', ...LAPTOP_VIEWPORT },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });

    for (const mode of ['light', 'dark'] as const) {
      await setThemeMode(page, mode);
      await assertNoHorizontalOverflow(page, `${routeLabel} [${viewport.name}/${mode}]`);

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();

      const blockingViolations = results.violations.filter(
        (violation) => violation.impact === 'critical' || violation.impact === 'serious',
      );
      expect(
        blockingViolations,
        `${routeLabel} [${viewport.name}/${mode}] WCAG violations: ${JSON.stringify(
          blockingViolations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
        )}`,
      ).toEqual([]);
    }
  }

  await setThemeMode(page, 'light');
  await page.setViewportSize({ width: LAPTOP_VIEWPORT.width, height: LAPTOP_VIEWPORT.height });
}

async function loginThroughForm(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel(/ایمیل دانشگاهی/).fill(email);
  await page.getByRole('textbox', { name: 'رمز عبور' }).fill(password);
  await page.getByRole('button', { name: 'ورود به حساب' }).click();
  await expect(page).toHaveURL('/');
}

async function logoutThroughMenu(page: Page): Promise<void> {
  const logoutBtn = page.getByRole('button', { name: 'خروج از حساب' });
  if (await logoutBtn.isVisible()) {
    await logoutBtn.click();
  } else {
    await page.getByRole('button', { name: /منوی حساب کاربری/ }).click();
    await page.getByRole('menuitem', { name: 'خروج از حساب' }).click();
  }
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'ورود' }).first()).toBeVisible();
}

test.describe.serial('Campus Events E2E Smoke & WCAG 2.1 AA Suite', () => {
  const uniqueSuffix = Date.now();
  const e2eStudentEmail = `e2e.student.${uniqueSuffix}@e2e-test.local`;
  const e2eStudentName = `دانشجوی آزمون ${uniqueSuffix}`;
  const createdEventTitle = `کارگاه آزمون پلى‌رایت ${uniqueSuffix}`;

  test('verifies keyboard skip link, RTL, and login accessibility in Light & Dark modes', async ({
    page,
  }) => {
    await page.setViewportSize({ width: LAPTOP_VIEWPORT.width, height: LAPTOP_VIEWPORT.height });
    await page.goto('/login');

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fa');

    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: 'پرش به محتوای اصلی' });
    await expect(skipLink).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();

    await assertAccessibleAcrossModesAndViewports(page, '/login');
  });

  test('student registers on a full event (waitlisted), views My Events, and cancels registration', async ({
    page,
  }) => {
    await page.setViewportSize({ width: LAPTOP_VIEWPORT.width, height: LAPTOP_VIEWPORT.height });
    await page.goto('/register');

    await page.getByLabel(/نام و نام خانوادگی/).fill(e2eStudentName);
    await page.getByLabel(/ایمیل دانشگاهی/).fill(e2eStudentEmail);
    await page.getByRole('textbox', { name: 'رمز عبور' }).fill('Student@1234');
    await page.getByRole('button', { name: 'ایجاد حساب دانشجو' }).click();

    await expect(page).toHaveURL('/');
    await expect(page.getByText(SEEDED_FULL_EVENT_TITLE)).toBeVisible();
    await assertAccessibleAcrossModesAndViewports(page, '/');

    await page.getByRole('link', { name: SEEDED_FULL_EVENT_TITLE }).click();
    await expect(page).toHaveURL(`/events/${SEEDED_FULL_EVENT_ID}`);
    await expect(page.getByText('تکمیل ظرفیت — ثبت‌نام در فهرست انتظار')).toBeVisible();

    await page.getByRole('button', { name: 'ثبت‌نام در فهرست انتظار' }).click();
    await expect(page.getByText(/فهرست انتظار — نفر/).first()).toBeVisible();

    await assertAccessibleAcrossModesAndViewports(page, `/events/${SEEDED_FULL_EVENT_ID}`);

    await page.goto('/my-events');
    await expect(page.getByRole('heading', { level: 1, name: 'رویدادهای من' })).toBeVisible();
    await expect(page.getByText(SEEDED_FULL_EVENT_TITLE)).toBeVisible();
    await assertAccessibleAcrossModesAndViewports(page, '/my-events');

    await page
      .locator('li', { hasText: SEEDED_FULL_EVENT_TITLE })
      .getByRole('button', { name: 'لغو ثبت‌نام' })
      .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'بله، ثبت‌نام لغو شود' }).click();

    await expect(dialog).not.toBeVisible();
    await expect(page.getByText('هنوز در هیچ رویدادی ثبت‌نام نکرده‌اید')).toBeVisible();

    await logoutThroughMenu(page);
  });

  test('admin protects own role and promotes a student to organizer', async ({ page }) => {
    await page.setViewportSize({ width: LAPTOP_VIEWPORT.width, height: LAPTOP_VIEWPORT.height });
    await loginThroughForm(page, 'admin@campus.local', 'Admin@1234');

    await page.goto('/admin/users');
    await expect(
      page.getByRole('heading', { level: 1, name: 'مدیریت کاربران سامانه' }),
    ).toBeVisible();
    await expect(page.getByText('کل کاربران')).toBeVisible();

    const selfSelector = page.getByRole('table').getByRole('combobox', { name: /مدیر سامانه/ });
    await expect(selfSelector).toBeDisabled();

    await page.getByLabel('جست‌وجو بر اساس نام یا ایمیل').fill(e2eStudentEmail);
    const targetRow = page.getByRole('table').locator('tr', { hasText: e2eStudentEmail });
    await expect(targetRow).toBeVisible();

    await targetRow.getByRole('combobox', { name: new RegExp(e2eStudentName) }).click();
    await page.getByRole('option', { name: 'برگزارکننده' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'تأیید و تغییر نقش' }).click();

    await expect(dialog).not.toBeVisible();
    await expect(targetRow.getByText('برگزارکننده').first()).toBeVisible();

    await assertAccessibleAcrossModesAndViewports(page, '/admin/users');
    await logoutThroughMenu(page);
  });

  test('promoted organizer creates an event and seeded organizer inspects participants tabs', async ({
    page,
  }) => {
    await page.setViewportSize({ width: LAPTOP_VIEWPORT.width, height: LAPTOP_VIEWPORT.height });
    await loginThroughForm(page, e2eStudentEmail, 'Student@1234');

    await page.goto('/organizer/events/new');
    await expect(page.getByRole('heading', { level: 1, name: 'ایجاد رویداد جدید' })).toBeVisible();
    await assertAccessibleAcrossModesAndViewports(page, '/organizer/events/new');

    const start = new Date(Date.now() + 9 * 24 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);

    await page.getByLabel(/عنوان رویداد/).fill(createdEventTitle);
    await page.getByLabel(/زمان شروع/).fill(toLocalDateTimeInput(start));
    await page.getByLabel(/زمان پایان/).fill(toLocalDateTimeInput(end));
    await page.getByLabel(/مکان برگزاری/).fill('تالار ابوریحان — دانشکده مهندسی');
    await page.getByLabel(/ظرفیت کل/).fill('25');
    await page
      .getByLabel(/توضیحات رویداد/)
      .fill('بررسی عملی جریان ثبت‌نام، فهرست انتظار و دسترس‌پذیری رابط کاربری.');
    await page.getByRole('button', { name: 'انتشار رویداد' }).click();

    await expect(page).toHaveURL('/organizer/events');
    await expect(page.getByRole('table').getByText(createdEventTitle)).toBeVisible();
    await assertAccessibleAcrossModesAndViewports(page, '/organizer/events');

    await logoutThroughMenu(page);
    await loginThroughForm(page, 'organizer1@campus.local', 'Organizer@1234');

    await page.goto(`/organizer/events/${SEEDED_FULL_EVENT_ID}/participants`);
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: `شرکت‌کنندگان: ${SEEDED_FULL_EVENT_TITLE}`,
      }),
    ).toBeVisible();
    await expect(page.getByRole('table').getByText('آرش محمدی')).toBeVisible();

    await page.getByRole('tab', { name: /فهرست انتظار به ترتیب ثبت‌نام/ }).click();
    await expect(page.getByRole('table').getByText('پارسا جلالی')).toBeVisible();

    await assertAccessibleAcrossModesAndViewports(
      page,
      `/organizer/events/${SEEDED_FULL_EVENT_ID}/participants`,
    );
  });
});
