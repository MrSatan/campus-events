import {
  ErrorCode,
  EventCategory,
  EventStatus,
  RegistrationStatus,
  Role,
  type AuthUserDto,
  type PublicEventItemDto,
  type StudentRegistrationsListResponseDto,
} from '@campus-events/shared';
import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../App';
import { ApiClient } from '../../lib/api-client';
import { THEME_STORAGE_KEY } from '../../lib/theme';
import { AppProviders } from '../../providers/AppProviders';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeStudent(): AuthUserDto {
  return {
    id: '00000000-0000-4000-8000-000000000004',
    email: 'student1@campus.local',
    fullName: 'آرش محمدی',
    role: Role.STUDENT,
    createdAt: new Date().toISOString(),
  };
}

function makeEvent(overrides: Partial<PublicEventItemDto> = {}): PublicEventItemDto {
  const futureStart = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
  const futureEnd = new Date(
    Date.now() + 5 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000,
  ).toISOString();

  return {
    id: '10000000-0000-4000-8000-000000000001',
    organizerId: '00000000-0000-4000-8000-000000000002',
    title: 'کارگاه عملی Docker و NestJS',
    description: 'آموزش جامع معماری ماژولار بک‌اند و کانتینرسازی.',
    category: EventCategory.WORKSHOP,
    startsAt: futureStart,
    endsAt: futureEnd,
    location: 'تالار خوارزمی',
    capacity: 20,
    status: EventStatus.PUBLISHED,
    cancelledAt: null,
    createdAt: futureStart,
    updatedAt: futureStart,
    organizerName: 'دکتر علی رضایی',
    confirmedCount: 10,
    remainingCapacity: 10,
    myRegistration: null,
    ...overrides,
  };
}

function renderRoutes(
  initialEntries: string[],
  options: {
    apiClient: ApiClient;
    initialUser?: AuthUserDto | null;
  },
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <AppProviders
      queryClient={queryClient}
      apiClient={options.apiClient}
      initialUser={options.initialUser ?? null}
      skipInitialAuthRestore
    >
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>,
  );
}

describe('Public Catalog, Event Detail & Student My Events Flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('filters catalog by debounced search & category pills, shows capacity/full states, and persists dark mode', async () => {
    const workshop = makeEvent();
    const fullSeminar = makeEvent({
      id: '10000000-0000-4000-8000-000000000002',
      title: 'سمینار امنیت وب و معماری مدرن',
      category: EventCategory.SEMINAR,
      capacity: 2,
      confirmedCount: 2,
      remainingCapacity: 0,
      myRegistration: {
        id: '20000000-0000-4000-8000-000000000005',
        status: RegistrationStatus.WAITLISTED,
        waitlistPosition: 2,
      },
    });

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.includes('category=SEMINAR') || url.includes('search=')) {
        return jsonResponse({
          items: [fullSeminar],
          meta: { total: 1, page: 1, limit: 12, totalPages: 1 },
        });
      }
      return jsonResponse({
        items: [workshop, fullSeminar],
        meta: { total: 2, page: 1, limit: 12, totalPages: 1 },
      });
    });

    const client = new ApiClient({ baseUrl: '/api', fetchImpl: fetchMock });
    renderRoutes(['/'], { apiClient: client });

    expect(await screen.findByText('کارگاه عملی Docker و NestJS')).toBeInTheDocument();
    expect(screen.getByText('سمینار امنیت وب و معماری مدرن')).toBeInTheDocument();
    expect(screen.getByText('تکمیل ظرفیت — ثبت‌نام در فهرست انتظار')).toBeInTheDocument();
    expect(screen.getByText('فهرست انتظار — نفر ۲')).toBeInTheDocument();
    expect(screen.getByText('۲ رویداد یافت شد')).toBeInTheDocument();

    // Category filter pill
    fireEvent.click(screen.getByRole('button', { name: 'سمینار' }));
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('category=SEMINAR'))).toBe(
        true,
      );
    });
    expect(await screen.findByText('۱ رویداد یافت شد')).toBeInTheDocument();

    // Debounced search query
    fireEvent.change(screen.getByLabelText('جست‌وجو در عنوان رویدادها'), {
      target: { value: 'امنیت' },
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350));
    });
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) =>
          decodeURIComponent(String(url)).includes('search=امنیت'),
        ),
      ).toBe(true);
    });

    // Dark mode toggle persists to localStorage and html.dark
    const themeButton = screen.getByRole('button', { name: /تغییر پوسته/i });
    fireEvent.click(themeButton); // light
    fireEvent.click(themeButton); // dark
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('registers onto waitlist on full event with Idempotency-Key and cancels via accessible dialog', async () => {
    const user = userEvent.setup();
    const student = makeStudent();

    let currentDetail = makeEvent({
      id: '10000000-0000-4000-8000-000000000002',
      title: 'سمینار امنیت وب',
      capacity: 2,
      confirmedCount: 2,
      remainingCapacity: 0,
      myRegistration: null,
    });

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/registrations') && method === 'POST') {
        currentDetail = {
          ...currentDetail,
          myRegistration: {
            id: 'reg-new-1',
            status: RegistrationStatus.WAITLISTED,
            waitlistPosition: 2,
          },
        };
        return jsonResponse(
          {
            id: 'reg-new-1',
            eventId: currentDetail.id,
            status: RegistrationStatus.WAITLISTED,
            waitlistPosition: 2,
            createdAt: new Date().toISOString(),
            promotedAt: null,
            cancelledAt: null,
          },
          201,
        );
      }

      if (url.endsWith('/registrations/me') && method === 'DELETE') {
        currentDetail = {
          ...currentDetail,
          myRegistration: null,
        };
        return jsonResponse({
          id: 'reg-new-1',
          eventId: currentDetail.id,
          status: RegistrationStatus.CANCELLED,
          waitlistPosition: null,
          createdAt: new Date().toISOString(),
          promotedAt: null,
          cancelledAt: new Date().toISOString(),
        });
      }

      return jsonResponse(currentDetail);
    });

    const client = new ApiClient({ baseUrl: '/api', fetchImpl: fetchMock });
    renderRoutes([`/events/${currentDetail.id}`], { apiClient: client, initialUser: student });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'سمینار امنیت وب' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('ثبت‌نام نشده').length).toBeGreaterThanOrEqual(1);

    const registerBtn = screen.getByRole('button', { name: 'ثبت‌نام در فهرست انتظار' });
    await user.click(registerBtn);

    expect(await screen.findByText('ثبت‌نام در فهرست انتظار')).toBeInTheDocument();
    expect(screen.getAllByText('فهرست انتظار — نفر ۲').length).toBeGreaterThanOrEqual(1);

    const postCall = fetchMock.mock.calls.find(([, init]) => (init?.method ?? 'GET') === 'POST');
    const postHeaders = postCall?.[1]?.headers as Record<string, string>;
    expect(postHeaders['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/i);

    // Open cancel confirmation dialog and confirm
    await user.click(screen.getByRole('button', { name: 'لغو ثبت‌نام' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('تأیید لغو ثبت‌نام')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'بله، ثبت‌نام لغو شود' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(await screen.findByText('لغو ثبت‌نام انجام شد')).toBeInTheDocument();
    expect(screen.getAllByText('ثبت‌نام نشده').length).toBeGreaterThanOrEqual(1);
  });

  it('displays R5 started and R7 cancelled states accurately on Event Detail', async () => {
    const student = makeStudent();
    const pastStart = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const pastEnd = new Date(Date.now() + 1 * 60 * 60 * 1000).toISOString();

    const startedEvent = makeEvent({
      id: '10000000-0000-4000-8000-000000000005',
      title: 'کارگاه گیت (آغاز شده)',
      startsAt: pastStart,
      endsAt: pastEnd,
      status: EventStatus.PUBLISHED,
    });

    const cancelledEvent = makeEvent({
      id: '10000000-0000-4000-8000-000000000006',
      title: 'نشست هوش مصنوعی (لغو شده)',
      status: EventStatus.CANCELLED,
      cancelledAt: new Date().toISOString(),
    });

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.includes(cancelledEvent.id)) {
        return jsonResponse(cancelledEvent);
      }
      return jsonResponse(startedEvent);
    });

    const client = new ApiClient({ baseUrl: '/api', fetchImpl: fetchMock });
    const { unmount } = renderRoutes([`/events/${startedEvent.id}`], {
      apiClient: client,
      initialUser: student,
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'کارگاه گیت (آغاز شده)' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'رویداد آغاز شده است' })).toBeDisabled();

    unmount();
    renderRoutes([`/events/${cancelledEvent.id}`], {
      apiClient: client,
      initialUser: student,
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'نشست هوش مصنوعی (لغو شده)' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'رویداد لغوشده' })).toBeDisabled();
    expect(screen.getByText('این رویداد توسط برگزارکننده لغو شده است')).toBeInTheDocument();
  });

  it('preserves R7 cancelled events in Student My Events alongside confirmed and waitlisted items', async () => {
    const student = makeStudent();
    const futureStart = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString();
    const futureEnd = new Date(
      Date.now() + 4 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000,
    ).toISOString();

    const myEventsPayload: StudentRegistrationsListResponseDto = {
      items: [
        {
          id: 'reg-1',
          eventId: '10000000-0000-4000-8000-000000000001',
          status: RegistrationStatus.CONFIRMED,
          waitlistPosition: null,
          createdAt: new Date().toISOString(),
          promotedAt: new Date().toISOString(),
          cancelledAt: null,
          event: {
            id: '10000000-0000-4000-8000-000000000001',
            title: 'کارگاه عملی Docker',
            category: EventCategory.WORKSHOP,
            startsAt: futureStart,
            endsAt: futureEnd,
            location: 'تالار خوارزمی',
            capacity: 20,
            status: EventStatus.PUBLISHED,
            cancelledAt: null,
            organizerName: 'دکتر رضایی',
          },
        },
        {
          id: 'reg-2',
          eventId: '10000000-0000-4000-8000-000000000006',
          status: RegistrationStatus.CONFIRMED,
          waitlistPosition: null,
          createdAt: new Date().toISOString(),
          promotedAt: null,
          cancelledAt: null,
          event: {
            id: '10000000-0000-4000-8000-000000000006',
            title: 'نشست هوش مصنوعی',
            category: EventCategory.OTHER,
            startsAt: futureStart,
            endsAt: futureEnd,
            location: 'سالن سمینار برق',
            capacity: 40,
            status: EventStatus.CANCELLED,
            cancelledAt: new Date().toISOString(),
            organizerName: 'مهندس کریمی',
          },
        },
      ],
    };

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      if (String(input).includes('/registrations/me')) {
        return jsonResponse(myEventsPayload);
      }
      return jsonResponse({ error: { code: ErrorCode.EVENT_NOT_FOUND, message: 'یافت نشد' } }, 404);
    });

    const client = new ApiClient({ baseUrl: '/api', fetchImpl: fetchMock });
    renderRoutes(['/my-events'], { apiClient: client, initialUser: student });

    expect(await screen.findByText('کارگاه عملی Docker')).toBeInTheDocument();
    expect(screen.getByText('ثبت‌نام قطعی')).toBeInTheDocument();
    expect(
      screen.getByText(
        'ثبت‌نام شما از فهرست انتظار به‌صورت خودکار به «ثبت‌نام قطعی» ارتقا یافته است.',
      ),
    ).toBeInTheDocument();

    // R7 cancelled event preserved with clear status badge + explanation and no cancel button for it
    expect(screen.getByText('نشست هوش مصنوعی')).toBeInTheDocument();
    expect(screen.getByText('لغوشده')).toBeInTheDocument();
    expect(
      screen.getByText(
        'این رویداد توسط برگزارکننده لغو شده است و در فهرست رویدادهای عمومی نمایش داده نمی‌شود.',
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'لغو ثبت‌نام' })).toHaveLength(1);
  });
});
