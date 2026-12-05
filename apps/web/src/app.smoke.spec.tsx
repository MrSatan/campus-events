import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App, AppRoutes } from './App';
import { THEME_STORAGE_KEY } from './lib/theme';
import { AppProviders } from './providers/AppProviders';

describe('Web App Smoke Test', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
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
        ),
      ),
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

  it('renders RTL landmarks, skip link, navigation landmarks, and persistent dark mode toggle', async () => {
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
        name: 'سامانه یکپارچه ثبت‌نام رویدادهای دانشگاه',
      }),
    ).toBeInTheDocument();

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
