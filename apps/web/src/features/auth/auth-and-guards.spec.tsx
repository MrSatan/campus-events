import { ErrorCode, Role, type AuthUserDto } from '@campus-events/shared';
import { QueryClient } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../App';
import { ApiClient } from '../../lib/api-client';
import { AppProviders } from '../../providers/AppProviders';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeUser(role: Role): AuthUserDto {
  return {
    id: `user-${role.toLowerCase()}`,
    email: `${role.toLowerCase()}@campus.local`,
    fullName:
      role === Role.ADMIN
        ? 'مدیر نمونه'
        : role === Role.ORGANIZER
          ? 'برگزارکننده نمونه'
          : 'دانشجو نمونه',
    role,
    createdAt: new Date().toISOString(),
  };
}

function renderWithProviders(
  initialEntries: string[],
  options: {
    apiClient?: ApiClient;
    initialUser?: AuthUserDto | null;
    skipInitialAuthRestore?: boolean;
  } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <AppProviders
      queryClient={queryClient}
      apiClient={options.apiClient}
      initialUser={options.initialUser}
      skipInitialAuthRestore={options.skipInitialAuthRestore ?? true}
    >
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>,
  );
}

describe('Auth Pages, Session Restore & Route Guards', () => {
  it('submits valid login credentials, stores token, and redirects to requested protected route', async () => {
    const studentUser = makeUser(Role.STUDENT);
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({
        accessToken: 'jwt-student',
        user: studentUser,
      }),
    );

    const client = new ApiClient({ baseUrl: '/api', fetchImpl: fetchMock });
    renderWithProviders(['/my-events'], { apiClient: client, initialUser: null });

    // Unauthenticated user is redirected from /my-events to /login
    expect(screen.getByRole('heading', { level: 1, name: /ورود به سامانه/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/ایمیل دانشگاهی/), {
      target: { value: 'student1@campus.local' },
    });
    fireEvent.change(screen.getByLabelText(/رمز عبور/, { selector: 'input' }), {
      target: { value: 'Student@1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'ورود به حساب' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'رویدادهای من' }),
    ).toBeInTheDocument();
    expect(client.getAccessToken()).toBe('jwt-student');
  });

  it('displays server Persian error alert on invalid login and duplicate register email', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse(
          {
            error: {
              code: ErrorCode.INVALID_CREDENTIALS,
              message: 'ایمیل یا رمز عبور نادرست است.',
              statusCode: 401,
              timestamp: new Date().toISOString(),
              path: '/api/auth/login',
            },
          },
          401,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            error: {
              code: ErrorCode.EMAIL_ALREADY_EXISTS,
              message: 'حساب کاربری دیگری با این ایمیل قبلاً ثبت شده است.',
              statusCode: 409,
              timestamp: new Date().toISOString(),
              path: '/api/auth/register',
            },
          },
          409,
        ),
      );

    const client = new ApiClient({ baseUrl: '/api', fetchImpl: fetchMock });
    renderWithProviders(['/login'], { apiClient: client, initialUser: null });

    fireEvent.change(screen.getByLabelText(/ایمیل دانشگاهی/), {
      target: { value: 'wrong@campus.local' },
    });
    fireEvent.change(screen.getByLabelText(/رمز عبور/, { selector: 'input' }), {
      target: { value: 'Wrong@1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'ورود به حساب' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('ایمیل یا رمز عبور نادرست است.');

    cleanup();
    renderWithProviders(['/register'], { apiClient: client, initialUser: null });
    fireEvent.change(screen.getByLabelText(/نام و نام خانوادگی/), {
      target: { value: 'علی رضایی' },
    });
    fireEvent.change(screen.getByLabelText(/ایمیل دانشگاهی/), {
      target: { value: 'student1@campus.local' },
    });
    fireEvent.change(screen.getByLabelText(/رمز عبور/, { selector: 'input' }), {
      target: { value: 'Student@1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'ایجاد حساب دانشجو' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'حساب کاربری دیگری با این ایمیل قبلاً ثبت شده است.',
    );
    const registerHeaders = fetchMock.mock.calls[1]?.[1]?.headers as Record<string, string>;
    expect(registerHeaders['Idempotency-Key']).toBeTruthy();
  });

  it('enforces RequireRole with a Persian 403 Forbidden screen and allows matching roles', () => {
    const student = makeUser(Role.STUDENT);
    renderWithProviders(['/admin/users'], { initialUser: student });

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'شما مجوز دسترسی به این صفحه را ندارید',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/خطای ۴۰۳/)).toBeInTheDocument();

    cleanup();
    const admin = makeUser(Role.ADMIN);
    renderWithProviders(['/admin/users'], { initialUser: admin });

    expect(
      screen.getByRole('heading', { level: 1, name: 'مدیریت کاربران سامانه' }),
    ).toBeInTheDocument();
  });

  it('restores authenticated session on mount via /api/auth/refresh', async () => {
    const organizer = makeUser(Role.ORGANIZER);
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({
        accessToken: 'restored-token',
        user: organizer,
      }),
    );

    const client = new ApiClient({ baseUrl: '/api', fetchImpl: fetchMock });
    renderWithProviders(['/organizer/events'], {
      apiClient: client,
      initialUser: null,
      skipInitialAuthRestore: false,
    });

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'مدیریت رویدادهای من' }),
      ).toBeInTheDocument();
    });
    expect(client.getAccessToken()).toBe('restored-token');
  });
});
