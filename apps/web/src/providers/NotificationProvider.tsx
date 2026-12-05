import * as ToastPrimitive from '@radix-ui/react-toast';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { cn } from '../lib/cn';

export type ToastVariant = 'success' | 'info' | 'warning' | 'error';

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
}

interface ToastRecord extends Required<Pick<ToastInput, 'title' | 'variant'>> {
  id: string;
  description?: string;
  duration: number;
  open: boolean;
}

export interface NotificationContextValue {
  announcePolite: (message: string) => void;
  announceAssertive: (message: string) => void;
  toast: (input: ToastInput) => string;
  dismissToast: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

const DEFAULT_TOAST_DURATION_MS = 6000;

const VARIANT_STYLES: Record<
  ToastVariant,
  {
    container: string;
    iconColor: string;
    label: string;
  }
> = {
  success: {
    container:
      'border-[var(--status-confirmed-border)] bg-[var(--surface-card)] text-[var(--text-primary)]',
    iconColor: 'text-[var(--status-confirmed)]',
    label: 'موفقیت',
  },
  info: {
    container:
      'border-[var(--status-info-border)] bg-[var(--surface-card)] text-[var(--text-primary)]',
    iconColor: 'text-[var(--status-info)]',
    label: 'اطلاع‌رسانی',
  },
  warning: {
    container:
      'border-[var(--status-waitlisted-border)] bg-[var(--surface-card)] text-[var(--text-primary)]',
    iconColor: 'text-[var(--status-waitlisted)]',
    label: 'هشدار',
  },
  error: {
    container:
      'border-[var(--status-cancelled-border)] bg-[var(--surface-card)] text-[var(--text-primary)]',
    iconColor: 'text-[var(--status-cancelled)]',
    label: 'خطا',
  },
};

function ToastVariantIcon({ variant }: { variant: ToastVariant }) {
  const iconClass = cn('h-5 w-5 shrink-0 mt-0.5', VARIANT_STYLES[variant].iconColor);
  switch (variant) {
    case 'success':
      return <CheckCircle2 className={iconClass} aria-hidden="true" />;
    case 'warning':
      return <AlertTriangle className={iconClass} aria-hidden="true" />;
    case 'error':
      return <AlertCircle className={iconClass} aria-hidden="true" />;
    default:
      return <Info className={iconClass} aria-hidden="true" />;
  }
}

let toastSequence = 0;

/**
 * Provides screen-reader live regions (`polite` / `assertive`) and Radix Toast visual notifications
 * with minimum 6s display, hover/focus pause, clear close controls, and zero audio dependency.
 */
export function NotificationProvider({ children }: { children: ReactNode }) {
  const [politeMessage, setPoliteMessage] = useState('');
  const [assertiveMessage, setAssertiveMessage] = useState('');
  const [toasts, setToasts] = useState<ToastRecord[]>([]);

  const announcePolite = useCallback((message: string) => {
    setPoliteMessage(message);
  }, []);

  const announceAssertive = useCallback((message: string) => {
    setAssertiveMessage(message);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((input: ToastInput): string => {
    toastSequence += 1;
    const id = `toast-${toastSequence}`;
    const variant = input.variant ?? 'info';
    const duration =
      input.duration ??
      (variant === 'error' ? Number.POSITIVE_INFINITY : DEFAULT_TOAST_DURATION_MS);

    setToasts((prev) => [
      ...prev.slice(-3),
      {
        id,
        title: input.title,
        description: input.description,
        variant,
        duration,
        open: true,
      },
    ]);

    return id;
  }, []);

  const value = useMemo<NotificationContextValue>(
    () => ({
      announcePolite,
      announceAssertive,
      toast,
      dismissToast,
    }),
    [announcePolite, announceAssertive, toast, dismissToast],
  );

  return (
    <NotificationContext.Provider value={value}>
      <ToastPrimitive.Provider
        label="اعلان"
        duration={DEFAULT_TOAST_DURATION_MS}
        swipeDirection="left"
      >
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {politeMessage}
        </div>
        <div
          role={assertiveMessage ? 'alert' : undefined}
          aria-live="assertive"
          aria-atomic="true"
          className="sr-only"
        >
          {assertiveMessage}
        </div>

        {children}

        {toasts.map((item) => {
          const style = VARIANT_STYLES[item.variant];
          return (
            <ToastPrimitive.Root
              key={item.id}
              open={item.open}
              duration={item.duration}
              type={item.variant === 'error' ? 'foreground' : 'background'}
              onOpenChange={(open) => {
                if (!open) {
                  dismissToast(item.id);
                }
              }}
              className={cn(
                'flex items-start gap-3 rounded-xl border-2 p-4 shadow-lg transition-opacity',
                style.container,
              )}
            >
              <ToastVariantIcon variant={item.variant} />
              <div className="min-w-0 flex-1 space-y-1">
                <ToastPrimitive.Title className="text-sm font-bold text-[var(--text-primary)]">
                  <span className="sr-only">{style.label}: </span>
                  {item.title}
                </ToastPrimitive.Title>
                {item.description ? (
                  <ToastPrimitive.Description className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {item.description}
                  </ToastPrimitive.Description>
                ) : null}
              </div>
              <ToastPrimitive.Close
                aria-label="بستن اعلان"
                className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center gap-1 rounded-lg border border-transparent px-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span>بستن</span>
              </ToastPrimitive.Close>
            </ToastPrimitive.Root>
          );
        })}

        <ToastPrimitive.Viewport
          label="اعلان‌های سامانه"
          className="fixed bottom-20 start-4 end-4 z-50 flex flex-col gap-2 outline-none sm:end-6 sm:start-auto sm:w-96 lg:bottom-6"
        />
      </ToastPrimitive.Provider>
    </NotificationContext.Provider>
  );
}

export function useNotification(): NotificationContextValue {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within NotificationProvider.');
  }
  return context;
}
