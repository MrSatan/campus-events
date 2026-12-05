import { ROLE_LABELS_FA, Role, loginSchema, type LoginDto } from '@campus-events/shared';
import { useMutation } from '@tanstack/react-query';
import { ChevronDown, KeyRound, LogIn } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  ErrorAlert,
  FormField,
  Input,
  PasswordInput,
} from '../../components/ui';
import { resolveRedirectTarget } from '../../lib/auth-redirect';
import { extractFormApiError, validateWithSchema } from '../../lib/form-errors';
import { useDocumentTitle } from '../../lib/use-document-title';
import { useAuth } from '../../providers/AuthProvider';
import { useNotification } from '../../providers/NotificationProvider';

interface DemoAccountHint {
  role: Role;
  email: string;
  password: string;
  note: string;
}

const DEMO_ACCOUNTS: DemoAccountHint[] = [
  {
    role: Role.STUDENT,
    email: 'student1@campus.local',
    password: 'Student@1234',
    note: 'ثبت‌نام در رویدادها و مشاهده رویدادهای من',
  },
  {
    role: Role.ORGANIZER,
    email: 'organizer1@campus.local',
    password: 'Organizer@1234',
    note: 'ایجاد و مدیریت رویدادها و مشاهده شرکت‌کنندگان',
  },
  {
    role: Role.ADMIN,
    email: 'admin@campus.local',
    password: 'Admin@1234',
    note: 'مدیریت کاربران و تغییر نقش‌ها',
  },
];

/**
 * Accessible login page validated with shared `loginSchema` from `@campus-events/shared`.
 */
export function LoginPage() {
  useDocumentTitle('ورود به سامانه');

  const { login } = useAuth();
  const { toast, announcePolite } = useNotification();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const loginMutation = useMutation({
    mutationFn: (dto: LoginDto) => login(dto),
    onSuccess: (loggedInUser) => {
      toast({
        title: `خوش آمدید، ${loggedInUser.fullName}`,
        description: `ورود شما با نقش ${ROLE_LABELS_FA[loggedInUser.role]} با موفقیت انجام شد.`,
        variant: 'success',
      });
      void navigate(resolveRedirectTarget(location.state), { replace: true });
    },
    onError: (error) => {
      const parsed = extractFormApiError(error);
      setFieldErrors(parsed.fieldErrors);
      setFormError(parsed.message);
    },
  });

  const clearFieldError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const validation = validateWithSchema(loginSchema, { email, password });
    if (!validation.success || !validation.data) {
      setFieldErrors(validation.fieldErrors);
      setFormError(validation.summaryMessage ?? 'لطفاً خطاهای فرم را بررسی کنید.');
      if (validation.fieldErrors.email) {
        emailRef.current?.focus();
      } else if (validation.fieldErrors.password) {
        passwordRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    loginMutation.mutate(validation.data);
  };

  const applyDemoCredentials = (demo: DemoAccountHint) => {
    setEmail(demo.email);
    setPassword(demo.password);
    setFieldErrors({});
    setFormError(null);
    announcePolite(`اطلاعات حساب ${ROLE_LABELS_FA[demo.role]} در فرم قرار گرفت.`);
  };

  return (
    <div className="mx-auto max-w-md py-4 sm:py-8">
      <Card>
        <CardHeader>
          <CardTitle as="h1" id="page-title" className="text-xl sm:text-2xl">
            ورود به سامانه Campus Events
          </CardTitle>
          <CardDescription>
            برای ثبت‌نام در رویدادها یا مدیریت پنل خود وارد حساب کاربری شوید.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {formError ? <ErrorAlert title="خطا در ورود" message={formError} /> : null}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormField id="login-email" label="ایمیل دانشگاهی" required error={fieldErrors.email}>
              {({ id, hasError, describedBy }) => (
                <Input
                  ref={emailRef}
                  id={id}
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  placeholder="student1@campus.local"
                  value={email}
                  hasError={hasError}
                  aria-describedby={describedBy}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearFieldError('email');
                  }}
                />
              )}
            </FormField>

            <FormField id="login-password" label="رمز عبور" required error={fieldErrors.password}>
              {({ id, hasError, describedBy }) => (
                <PasswordInput
                  ref={passwordRef}
                  id={id}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  hasError={hasError}
                  aria-describedby={describedBy}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearFieldError('password');
                  }}
                />
              )}
            </FormField>

            <Button
              type="submit"
              variant="primary"
              loading={loginMutation.isPending}
              loadingText="در حال ورود..."
              startIcon={<LogIn className="h-4 w-4" aria-hidden="true" />}
              className="w-full"
            >
              ورود به حساب
            </Button>
          </form>

          <details className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3.5 text-xs">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg font-semibold text-[var(--text-primary)] [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>حساب‌های آزمایشی (برای تست و بررسی)</span>
              </span>
              <ChevronDown
                className="h-4 w-4 text-[var(--text-secondary)] transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <ul className="mt-3 space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
              {DEMO_ACCOUNTS.map((demo) => (
                <li
                  key={demo.email}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-bold text-[var(--text-primary)]">
                      {ROLE_LABELS_FA[demo.role]}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">{demo.note}</p>
                    <p
                      className="tabular-nums-fa text-[11px] text-[var(--text-secondary)]"
                      dir="ltr"
                    >
                      {demo.email} / {demo.password}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => applyDemoCredentials(demo)}>
                    پر کردن فرم
                  </Button>
                </li>
              ))}
            </ul>
          </details>
        </CardContent>

        <CardFooter className="justify-center text-sm text-[var(--text-secondary)]">
          <span>حساب کاربری ندارید؟</span>
          <Link
            to="/register"
            className="font-bold text-[var(--accent-primary)] underline-offset-4 hover:underline"
          >
            ثبت‌نام دانشجو
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
