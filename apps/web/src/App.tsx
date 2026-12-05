import { Role } from '@campus-events/shared';
import { BrowserRouter, Route, Routes } from 'react-router';
import { GuestOnly, RequireAuth, RequireRole } from './components/auth/RouteGuards';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { HomePage } from './features/pages/HomePage';
import { NotFoundPage } from './features/pages/NotFoundPage';
import { RolePlaceholderPage } from './features/pages/RolePlaceholderPage';
import { AppProviders } from './providers/AppProviders';

/**
 * Declarative React Router 8 route table shared by runtime `App` and router-based tests.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<HomePage />} />

        <Route element={<GuestOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<RequireRole allowedRoles={[Role.STUDENT]} />}>
            <Route
              path="/my-events"
              element={
                <RolePlaceholderPage
                  title="رویدادهای من"
                  description="فهرست رویدادهای ثبت‌نام‌شده و جایگاه شما در فهرست انتظار در فاز ۷ در این بخش نمایش داده می‌شود."
                />
              }
            />
          </Route>

          <Route element={<RequireRole allowedRoles={[Role.ORGANIZER]} />}>
            <Route
              path="/organizer/events"
              element={
                <RolePlaceholderPage
                  title="مدیریت رویدادهای من"
                  description="فهرست رویدادهای ایجادشده، وضعیت ظرفیت و فهرست شرکت‌کنندگان در فاز ۷ در این بخش نمایش داده می‌شود."
                />
              }
            />
            <Route
              path="/organizer/events/new"
              element={
                <RolePlaceholderPage
                  title="ایجاد رویداد جدید"
                  description="فرم ایجاد و انتشار رویداد جدید با اعتبارسنجی مشترک در فاز ۷ در این بخش فعال می‌شود."
                />
              }
            />
          </Route>

          <Route element={<RequireRole allowedRoles={[Role.ADMIN]} />}>
            <Route
              path="/admin/users"
              element={
                <RolePlaceholderPage
                  title="مدیریت کاربران سامانه"
                  description="جست‌وجو، فیلتر و تغییر نقش کاربران سامانه توسط مدیر در فاز ۷ در این بخش فعال می‌شود."
                />
              }
            />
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
