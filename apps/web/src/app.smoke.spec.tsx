import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('Web App Smoke Test', () => {
  it('declares Persian RTL attributes and FOUC-free theme script in index.html', () => {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('lang="fa"');
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('campus-events-theme');
  });

  it('renders semantic landmarks, skip link, Persian heading, and accessible theme switcher', () => {
    document.documentElement.setAttribute('lang', 'fa');
    document.documentElement.setAttribute('dir', 'rtl');

    render(<App />);

    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    expect(screen.getByRole('link', { name: 'پرش به محتوای اصلی' })).toHaveAttribute(
      'href',
      '#main-content',
    );
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'سامانه یکپارچه ثبت‌نام رویدادهای دانشگاه',
      }),
    ).toBeInTheDocument();

    const themeButton = screen.getByRole('button', { name: /تغییر پوسته/i });
    fireEvent.click(themeButton);
    expect(screen.getByRole('status')).toHaveTextContent('پوسته به حالت روشن تغییر یافت.');

    fireEvent.click(themeButton);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByRole('status')).toHaveTextContent('پوسته به حالت تیره تغییر یافت.');
  });
});
