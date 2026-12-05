import { Role } from '@campus-events/shared';
import { BrowserRouter, Route, Routes } from 'react-router';
import { GuestOnly, RequireAuth, RequireRole } from './components/auth/RouteGuards';
import { AppShell } from './components/layout/AppShell';
import { AdminUsersPage } from './features/admin/AdminUsersPage';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { EventDetailPage } from './features/events/EventDetailPage';
import { EventsCatalogPage } from './features/events/EventsCatalogPage';
import { MyEventsPage } from './features/my-events/MyEventsPage';
import { CreateEventPage } from './features/organizer/CreateEventPage';
import { EditEventPage } from './features/organizer/EditEventPage';
import { EventParticipantsPage } from './features/organizer/EventParticipantsPage';
import { OrganizerEventsPage } from './features/organizer/OrganizerEventsPage';
import { NotFoundPage } from './features/pages/NotFoundPage';
import { AppProviders } from './providers/AppProviders';

/**
 * Declarative React Router 8 route table shared by runtime `App` and router-based tests.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<EventsCatalogPage />} />
        <Route path="/events/:id" element={<EventDetailPage />} />

        <Route element={<GuestOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<RequireRole allowedRoles={[Role.STUDENT]} />}>
            <Route path="/my-events" element={<MyEventsPage />} />
          </Route>

          <Route element={<RequireRole allowedRoles={[Role.ORGANIZER]} />}>
            <Route path="/organizer/events" element={<OrganizerEventsPage />} />
            <Route path="/organizer/events/new" element={<CreateEventPage />} />
            <Route path="/organizer/events/:id/edit" element={<EditEventPage />} />
            <Route path="/organizer/events/:id/participants" element={<EventParticipantsPage />} />
          </Route>

          <Route element={<RequireRole allowedRoles={[Role.ADMIN]} />}>
            <Route path="/admin/users" element={<AdminUsersPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

/**
 * Root Campus Events web application.
 */
export function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProviders>
  );
}

export default App;
