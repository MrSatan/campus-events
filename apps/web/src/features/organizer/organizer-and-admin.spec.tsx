import {
  ErrorCode,
  EventCategory,
  EventStatus,
  RegistrationStatus,
  Role,
  type AdminUsersListResponseDto,
  type AuthUserDto,
  type EventParticipantsResponseDto,
  type OrganizerEventsListResponseDto,
  type PublicEventItemDto,
} from '@campus-events/shared';
import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

function makeOrganizer(): AuthUserDto {
  return {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'organizer1@campus.local',
    fullName: 'دکتر علی رضایی',
    role: Role.ORGANIZER,
    createdAt: new Date().toISOString(),
  };
}

function makeAdmin(): AuthUserDto {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'admin@campus.local',
    fullName: 'مدیر سامانه',
    role: Role.ADMIN,
    createdAt: new Date().toISOString(),
  };
}

function renderRoutes(
  initialEntries: string[],
  options: {
    apiClient: ApiClient;
    initialUser: AuthUserDto;
  },
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <AppProviders
      queryClient={queryClient}
      apiClient={options.apiClient}
      initialUser={options.initialUser}
      skipInitialAuthRestore
    >
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>,
  );
}

describe('Organizer & Admin UI Flows', () => {
  it('validates event form with shared Zod schema and renders R6 CAPACITY_BELOW_CONFIRMED on edit', async () => {
    const organizer = makeOrganizer();
    const futureStart = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const futureEnd = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000,
    ).toISOString();

    const editableEvent: PublicEventItemDto = {
      id: '10000000-0000-4000-8000-000000000001',
      organizerId: organizer.id,
      title: 'کارگاه عملی Docker',
      description: 'آموزش جامع معماری بک‌اند در NestJS و Docker.',
      category: EventCategory.WORKSHOP,
      startsAt: futureStart,
      endsAt: futureEnd,
      location: 'تالار خوارزمی',
      capacity: 15,
      status: EventStatus.PUBLISHED,
      cancelledAt: null,
      createdAt: futureStart,
      updatedAt: futureStart,
      organizerName: organizer.fullName,
      confirmedCount: 10,
      remainingCapacity: 5,
      myRegistration: null,
    };

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith(`/events/${editableEvent.id}`) && method === 'PATCH') {
        return jsonResponse(
          {
            error: {
              code: ErrorCode.CAPACITY_BELOW_CONFIRMED,
              message: 'ظرفیت جدید نمی‌تواند کمتر از تعداد ثبت‌نام‌های قطعی فعلی باشد.',
              statusCode: 409,
              details: { confirmedCount: 10, requestedCapacity: 5 },
              timestamp: new Date().toISOString(),
              path: `/api/events/${editableEvent.id}`,
            },
          },
          409,
        );
      }

      return jsonResponse(editableEvent);
    });

    const client = new ApiClient({ baseUrl: '/api', fetchImpl: fetchMock });
    renderRoutes([`/organizer/events/${editableEvent.id}/edit`], {
      apiClient: client,
      initialUser: organizer,
    });

    const capacityInput = await screen.findByLabelText(/ظرفیت کل/);
    expect(screen.getByText('ثبت‌نام قطعی فعلی: ۱۰ نفر')).toBeInTheDocument();

    // Test R6 server error display on capacity field
    fireEvent.change(capacityInput, { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره تغییرات رویداد' }));

    await waitFor(() => {
      const alerts = screen.getAllByRole('alert');
      expect(
        alerts.some((el) =>
          el.textContent?.includes(
            'ظرفیت جدید نمی‌تواند کمتر از تعداد ثبت‌نام‌های قطعی فعلی باشد.',
          ),
        ),
      ).toBe(true);
    });
    expect(capacityInput).toHaveAttribute('aria-invalid', 'true');
  });

  it('displays Organizer participants tabs (Confirmed + FIFO Waitlist) and event cancellation dialog', async () => {
    const user = userEvent.setup();
    const organizer = makeOrganizer();
    const futureStart = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const futureEnd = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000,
    ).toISOString();
    const eventId = '10000000-0000-4000-8000-000000000002';

    const participantsPayload: EventParticipantsResponseDto = {
      confirmed: [
        {
          registrationId: 'r-1',
          userId: 'u-1',
          fullName: 'آرش محمدی',
          email: 'student1@campus.local',
          status: RegistrationStatus.CONFIRMED,
          waitlistPosition: null,
          createdAt: futureStart,
          promotedAt: null,
        },
      ],
      waitlisted: [
        {
          registrationId: 'r-2',
          userId: 'u-2',
          fullName: 'پارسا جلالی',
          email: 'student3@campus.local',
          status: RegistrationStatus.WAITLISTED,
          waitlistPosition: 1,
          createdAt: futureStart,
          promotedAt: null,
        },
      ],
    };

    let organizerList: OrganizerEventsListResponseDto = {
      items: [
        {
          id: eventId,
          organizerId: organizer.id,
          title: 'سمینار امنیت وب',
          description: 'بررسی الگوهای احراز هویت و هم‌زمانی.',
          category: EventCategory.SEMINAR,
          startsAt: futureStart,
          endsAt: futureEnd,
          location: 'آمفی‌تئاتر مرکزی',
          capacity: 1,
          status: EventStatus.PUBLISHED,
          cancelledAt: null,
          createdAt: futureStart,
          updatedAt: futureStart,
          confirmedCount: 1,
          waitlistedCount: 1,
          remainingCapacity: 0,
        },
      ],
    };

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/events/mine')) {
        return jsonResponse(organizerList);
      }
      if (url.endsWith(`/events/${eventId}/participants`)) {
        return jsonResponse(participantsPayload);
      }
      if (url.endsWith(`/events/${eventId}/cancel`) && method === 'PATCH') {
        organizerList = {
          items: organizerList.items.map((item) => ({
            ...item,
            status: EventStatus.CANCELLED,
            cancelledAt: new Date().toISOString(),
          })),
        };
        return jsonResponse(organizerList.items[0]);
      }

      return jsonResponse({
        ...organizerList.items[0],
        organizerName: organizer.fullName,
        myRegistration: null,
      });
    });

    const client = new ApiClient({ baseUrl: '/api', fetchImpl: fetchMock });

    // Participants view with Radix Tabs
    const { unmount } = renderRoutes([`/organizer/events/${eventId}/participants`], {
      apiClient: client,
      initialUser: organizer,
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'شرکت‌کنندگان: سمینار امنیت وب' }),
    ).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).getByText('آرش محمدی')).toBeInTheDocument();

    const waitlistTab = screen.getByRole('tab', { name: /فهرست انتظار به ترتیب ثبت‌نام/ });
    await user.click(waitlistTab);
    const waitlistTable = screen.getByRole('table');
    expect(within(waitlistTable).getByText('پارسا جلالی')).toBeInTheDocument();

    unmount();

    // Organizer dashboard cancel event flow
    renderRoutes(['/organizer/events'], {
      apiClient: client,
      initialUser: organizer,
    });

    const dashTable = await screen.findByRole('table');
    expect(within(dashTable).getByText('سمینار امنیت وب')).toBeInTheDocument();
    await user.click(within(dashTable).getByRole('button', { name: 'لغو رویداد' }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'بله، رویداد لغو شود' }));

    expect(await screen.findByText('رویداد لغو شد')).toBeInTheDocument();
  });

  it('renders Admin KPIs, disables self-account role selector, and promotes another user with confirmation', async () => {
    const user = userEvent.setup();
    const admin = makeAdmin();
    const targetStudent: AuthUserDto = {
      id: '00000000-0000-4000-8000-000000000004',
      email: 'student1@campus.local',
      fullName: 'آرش محمدی',
      role: Role.STUDENT,
      createdAt: new Date().toISOString(),
    };

    let adminUsersResponse: AdminUsersListResponseDto = {
      items: [admin, targetStudent],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
      stats: { totalUsers: 6, totalOrganizers: 2, upcomingEvents: 4 },
    };

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.includes(`/admin/users/${targetStudent.id}/role`) && method === 'PATCH') {
        const updatedUser: AuthUserDto = { ...targetStudent, role: Role.ORGANIZER };
        adminUsersResponse = {
          ...adminUsersResponse,
          items: [admin, updatedUser],
          stats: { ...adminUsersResponse.stats, totalOrganizers: 3 },
        };
        return jsonResponse(updatedUser);
      }

      return jsonResponse(adminUsersResponse);
    });

    const client = new ApiClient({ baseUrl: '/api', fetchImpl: fetchMock });
    renderRoutes(['/admin/users'], { apiClient: client, initialUser: admin });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'مدیریت کاربران سامانه' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('کل کاربران')).toBeInTheDocument();
    expect(screen.getByText('۶')).toBeInTheDocument();

    const table = screen.getByRole('table');
    const selfTrigger = within(table).getByRole('combobox', {
      name: `تغییر نقش ${admin.fullName}`,
    });
    expect(selfTrigger).toBeDisabled();
    expect(within(table).getByText('حساب فعلی شما (غیرقابل تغییر)')).toBeInTheDocument();

    const studentTrigger = within(table).getByRole('combobox', {
      name: `تغییر نقش ${targetStudent.fullName}`,
    });
    expect(studentTrigger).toBeEnabled();

    await user.click(studentTrigger);
    await user.click(await screen.findByRole('option', { name: 'برگزارکننده' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/آرش محمدی/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'تأیید و تغییر نقش' }));

    expect(await screen.findByText('نقش کاربر به‌روزرسانی شد')).toBeInTheDocument();
    await waitFor(() => {
      expect(
        within(table).getByRole('combobox', { name: `تغییر نقش ${targetStudent.fullName}` }),
      ).toHaveTextContent('برگزارکننده');
    });
  });
});
