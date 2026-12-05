import { registerSchema, type RegisterDto } from '@campus-events/shared';
import { useMutation } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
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
import { extractFormApiError, validateWithSchema } from '../../lib/form-errors';
import { useDocumentTitle } from '../../lib/use-document-title';
import { useAuth } from '../../providers/AuthProvider';
import { useNotification } from '../../providers/NotificationProvider';

/**
 * Student self-registration page validated with shared `registerSchema` from `@campus-events/shared`.
 */
export function RegisterPage() {
  useDocumentTitle('ثبت‌نام دانشجو');

  const { register } = useAuth();
  const { toast } = useNotification();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const fullNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const registerMutation = useMutation({
    mutationFn: (dto: RegisterDto) => register(dto),
    onSuccess: (createdUser) => {
      toast({
        title: `حساب کاربری ${createdUser.fullName} ایجاد شد`,
        description: 'اکنون می‌توانید در رویدادهای دانشگاه ثبت‌نام کنید.',
        variant: 'success',
      });
      void navigate('/', { replace: true });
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

    const validation = validateWithSchema(registerSchema, { fullName, email, password });
    if (!validation.success || !validation.data) {
      setFieldErrors(validation.fieldErrors);
      setFormError(validation.summaryMessage ?? 'لطفاً خطاهای فرم را بررسی کنید.');
      if (validation.fieldErrors.fullName) {
        fullNameRef.current?.focus();
      } else if (validation.fieldErrors.email) {
        emailRef.current?.focus();
      } else if (validation.fieldErrors.password) {
        passwordRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    registerMutation.mutate(validation.data);
  };

  return (
    <div className="mx-auto max-w-md py-4 sm:py-8">
      <Card>
        <CardHeader>
          <CardTitle as="h1" id="page-title" className="text-xl sm:text-2xl">
            ثبت‌نام حساب دانشجویی
          </CardTitle>
          <CardDescription>
            با ایجاد حساب کاربری با نقش دانشجو می‌توانید در رویدادهای دانشگاه ثبت‌نام کنید.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {formError ? <ErrorAlert title="خطا در ثبت‌نام" message={formError} /> : null}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormField
              id="register-full-name"
              label="نام و نام خانوادگی"
              required
              error={fieldErrors.fullName}
            >
              {({ id, hasError, describedBy }) => (
                <Input
                  ref={fullNameRef}
                  id={id}
                  type="text"
                  autoComplete="name"
                  placeholder="مثلاً سارا محمدی"
                  value={fullName}
                  hasError={hasError}
                  aria-describedby={describedBy}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    clearFieldError('fullName');
                  }}
                />
              )}
            </FormField>

            <FormField
              id="register-email"
              label="ایمیل دانشگاهی"
              required
              error={fieldErrors.email}
            >
              {({ id, hasError, describedBy }) => (
                <Input
                  ref={emailRef}
                  id={id}
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  placeholder="student@campus.local"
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

            <FormField
              id="register-password"
              label="رمز عبور"
              required
              hint="رمز عبور باید حداقل ۸ کاراکتر باشد."
              error={fieldErrors.password}
            >
              {({ id, hasError, describedBy }) => (
                <PasswordInput
                  ref={passwordRef}
                  id={id}
                  autoComplete="new-password"
                  placeholder="حداقل ۸ کاراکتر"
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
              loading={registerMutation.isPending}
              loadingText="در حال ایجاد حساب..."
              startIcon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
              className="w-full"
            >
              ایجاد حساب دانشجو
            </Button>
          </form>
        </CardContent>

        <CardFooter className="justify-center text-sm text-[var(--text-secondary)]">
          <span>قبلاً ثبت‌نام کرده‌اید؟</span>
          <Link
            to="/login"
            className="font-bold text-[var(--accent-primary)] underline-offset-4 hover:underline"
          >
            ورود به سامانه
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
