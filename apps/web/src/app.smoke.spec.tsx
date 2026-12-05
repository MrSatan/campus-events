import { EventCategory, EventStatus } from '@campus-events/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App, AppRoutes } from './App';
import { THEME_STORAGE_KEY } from './lib/theme';
import { AppProviders } from './providers/AppProviders';

function createSmokeCatalogPayload() {
  const startsAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const endsAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString();

  return {
    items: [
      {
        id: '10000000-0000-4000-8000-000000000001',
        organizerId: '00000000-0000-4000-8000-000000000002',
        title: 'کارگاه عملی Docker و NestJS',
        description: 'آموزش گام‌به‌گام کانتینرسازی سرویس‌های بک‌اند و معماری ماژولار.',
        category: EventCategory.WORKSHOP,
        startsAt,
        endsAt,
        location: 'تالار خوارزمی',
        capacity: 20,
        status: EventStatus.PUBLISHED,
        cancelledAt: null,
        createdAt: startsAt,
        updatedAt: startsAt,
        organizerName: 'انجمن علمی کامپیوتر',
        confirmedCount: 5,
        remainingCapacity: 15,
        myRegistration: null,
      },
    ],
    meta: { total: 1, page: 1, limit: 12, totalPages: 1 },
  };
}

describe('Web App Smoke Test', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (url.includes('/events')) {
          return new Response(JSON.stringify(createSmokeCatalogPayload()), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        return new Response(
          JSON.stringify({
            error: {
              code: 'UNAUTHORIZED',
              message: 'نشست فعال نیست.',
              statusCode: 401,
              timestamp: new Date().toISOString(),
              path: '/api/auth/refresh',
            },
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('declares Persian RTL attributes and FOUC-free theme script in index.html', () => {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('lang="fa"');
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('campus-events-theme');
  });

  it('renders RTL landmarks, skip link, events catalog, and persistent dark mode toggle', async () => {
    document.documentElement.setAttribute('lang', 'fa');
    document.documentElement.setAttribute('dir', 'rtl');
    window.history.pushState({}, '', '/');

    render(<App />);

    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    expect(screen.getByRole('link', { name: 'پرش به محتوای اصلی' })).toHaveAttribute(
      'href',
      '#main-content',
    );
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.getAllByRole('navigation').length).toBeGreaterThanOrEqual(1);
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'رویدادهای پیش‌رو دانشگاه',
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText('کارگاه عملی Docker و NestJS')).toBeInTheDocument();

    const themeButton = screen.getByRole('button', { name: /تغییر پوسته/i });
    fireEvent.click(themeButton);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(screen.getByRole('status')).toHaveTextContent('پوسته به حالت روشن تغییر یافت.');

    fireEvent.click(themeButton);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(screen.getByRole('status')).toHaveTextContent('پوسته به حالت تیره تغییر یافت.');
  });

  it('validates login form with shared Zod schema and renders accessible role="alert" errors', async () => {
    render(
      <AppProviders skipInitialAuthRestore>
        <MemoryRouter initialEntries={['/login']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(screen.getByRole('heading', { level: 1, name: /ورود به سامانه/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'ورود به حساب' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('فرمت ایمیل معتبر نیست.');
    expect(screen.getByLabelText(/ایمیل دانشگاهی/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('validates register form with shared Zod schema and renders accessible role="alert" errors', async () => {
    render(
      <AppProviders skipInitialAuthRestore>
        <MemoryRouter initialEntries={['/register']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: /ثبت‌نام حساب دانشجویی/i }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/نام و نام خانوادگی/), {
      target: { value: 'سارا محمدی' },
    });
    fireEvent.change(screen.getByLabelText(/ایمیل دانشگاهی/), {
      target: { value: 'sara@campus.local' },
    });
    fireEvent.change(screen.getByLabelText(/رمز عبور/, { selector: 'input' }), {
      target: { value: '123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'ایجاد حساب دانشجو' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('حداقل ۸ کاراکتر');
  });
});
