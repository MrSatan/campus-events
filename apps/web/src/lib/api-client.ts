import { ErrorCode, type ApiErrorResponse, type AuthSessionDto } from '@campus-events/shared';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const SKIP_IDEMPOTENCY_PATHS = new Set(['/auth/login', '/auth/refresh', '/auth/logout']);
const SKIP_REFRESH_PATHS = new Set(['/auth/login', '/auth/register', '/auth/refresh']);

const PERSIAN_ERROR_BY_CODE = {
  [ErrorCode.VALIDATION_ERROR]: 'اطلاعات واردشده معتبر نیست. لطفاً خطاهای فرم را بررسی کنید.',
  [ErrorCode.UNAUTHORIZED]: 'برای انجام این عملیات باید وارد حساب کاربری خود شوید.',
  [ErrorCode.INVALID_CREDENTIALS]: 'ایمیل یا رمز عبور نادرست است.',
  [ErrorCode.TOKEN_REVOKED]: 'نشست کاربری شما منقضی شده یا باطل شده است. دوباره وارد شوید.',
  [ErrorCode.FORBIDDEN]: 'شما مجوز دسترسی به این بخش را ندارید.',
  [ErrorCode.NOT_EVENT_OWNER]: 'شما فقط مجاز به مدیریت رویدادهای ایجادشده توسط خودتان هستید.',
  [ErrorCode.EVENT_NOT_FOUND]: 'رویداد مورد نظر یافت نشد.',
  [ErrorCode.USER_NOT_FOUND]: 'کاربر مورد نظر یافت نشد.',
  [ErrorCode.REGISTRATION_NOT_FOUND]: 'ثبت‌نام فعالی برای این رویداد یافت نشد.',
  [ErrorCode.EMAIL_ALREADY_EXISTS]: 'حساب کاربری دیگری با این ایمیل قبلاً ثبت شده است.',
  [ErrorCode.ALREADY_REGISTERED]: 'شما پیش از این در این رویداد ثبت‌نام کرده‌اید.',
  [ErrorCode.EVENT_ALREADY_STARTED]:
    'مهلت ثبت‌نام یا لغو پس از زمان شروع رویداد به پایان رسیده است.',
  [ErrorCode.CAPACITY_BELOW_CONFIRMED]:
    'ظرفیت جدید نمی‌تواند کمتر از تعداد شرکت‌کنندگان قطعی فعلی باشد.',
  [ErrorCode.EVENT_CANCELLED]: 'این رویداد لغو شده است و امکان تغییر ثبت‌نام وجود ندارد.',
  [ErrorCode.EVENT_ALREADY_CANCELLED]: 'این رویداد قبلاً لغو شده است.',
  [ErrorCode.CANNOT_CHANGE_OWN_ROLE]: 'مدیر سامانه نمی‌تواند نقش حساب کاربری خود را تغییر دهد.',
  [ErrorCode.IDEMPOTENCY_IN_PROGRESS]:
    'درخواست قبلی شما هنوز در حال پردازش است. لطفاً کمی صبر کنید.',
  [ErrorCode.IDEMPOTENCY_PAYLOAD_MISMATCH]: 'کلید یکتای درخواست با داده‌های ارسالی هم‌خوانی ندارد.',
  [ErrorCode.INVALID_IDEMPOTENCY_KEY]: 'کلید یکتای درخواست معتبر نیست.',
  [ErrorCode.RATE_LIMIT_EXCEEDED]:
    'تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً کمی بعد تلاش کنید.',
  [ErrorCode.SERVICE_UNAVAILABLE]: 'سرویس موقتاً در دسترس نیست. لطفاً دقایقی دیگر تلاش کنید.',
  [ErrorCode.INTERNAL_SERVER_ERROR]: 'خطای غیرمنتظره در سرور رخ داد. لطفاً دوباره تلاش کنید.',
} as const satisfies Record<ErrorCode, string>;

const PERSIAN_ERROR_BY_CODE_LOOKUP: Record<string, string> = PERSIAN_ERROR_BY_CODE;

const PERSIAN_ERROR_BY_STATUS: Record<number, string> = {
  400: PERSIAN_ERROR_BY_CODE[ErrorCode.VALIDATION_ERROR],
  401: PERSIAN_ERROR_BY_CODE[ErrorCode.UNAUTHORIZED],
  403: PERSIAN_ERROR_BY_CODE[ErrorCode.FORBIDDEN],
  404: 'مورد درخواستی یافت نشد.',
  409: 'این عملیات با وضعیت فعلی اطلاعات در تضاد است.',
  422: 'داده‌های ارسالی قابل پردازش نیست.',
  429: PERSIAN_ERROR_BY_CODE[ErrorCode.RATE_LIMIT_EXCEEDED],
  500: PERSIAN_ERROR_BY_CODE[ErrorCode.INTERNAL_SERVER_ERROR],
  503: PERSIAN_ERROR_BY_CODE[ErrorCode.SERVICE_UNAVAILABLE],
};

function containsPersianText(value: string): boolean {
  return /[\u0600-\u06FF]/.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractFieldErrors(
  details: Record<string, unknown> | undefined,
): Record<string, string[]> | undefined {
  if (!details || !isRecord(details.fieldErrors)) {
    return undefined;
  }

  const parsed: Record<string, string[]> = {};
  for (const [field, messages] of Object.entries(details.fieldErrors)) {
    if (Array.isArray(messages)) {
      const validMessages = messages.filter(
        (item): item is string => typeof item === 'string' && item.length > 0,
      );
      if (validMessages.length > 0) {
        parsed[field] = validMessages;
      }
    }
  }

  return Object.keys(parsed).length > 0 ? parsed : undefined;
}

/**
 * Generates an RFC-4122 UUIDv4 for safe idempotent mutations.
 */
export function generateUuidV4(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Structured frontend error parsed from `ApiErrorResponse` or network failures with Persian messaging.
 */
export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;
  readonly fieldErrors?: Record<string, string[]>;
  readonly isNetworkError: boolean;

  constructor(options: {
    message: string;
    statusCode: number;
    code: string;
    details?: Record<string, unknown>;
    fieldErrors?: Record<string, string[]>;
    isNetworkError?: boolean;
  }) {
    super(options.message);
    this.name = 'ApiError';
    this.statusCode = options.statusCode;
    this.code = options.code;
    this.details = options.details;
    this.fieldErrors = options.fieldErrors;
    this.isNetworkError = options.isNetworkError ?? false;
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  /**
   * Explicit idempotency key (for retrying a user action) or `false` to opt out on a mutation.
   * When omitted on mutating endpoints, a UUIDv4 key is generated automatically per invocation.
   */
  idempotencyKey?: string | false;
  skipAuth?: boolean;
  skipAuthRefresh?: boolean;
  signal?: AbortSignal;
}

export interface ApiSessionCallbacks {
  onRefreshed?: (session: AuthSessionDto) => void;
  onExpired?: () => void;
}

export interface ApiClientConfig {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

/**
 * Centralized HTTP client supporting Bearer JWT injection, automatic UUIDv4 `Idempotency-Key`,
 * transparent single-flight `401` token refresh, and Persian error normalization.
 */
export class ApiClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private accessToken: string | null = null;
  private refreshPromise: Promise<AuthSessionDto | null> | null = null;
  private callbacks: ApiSessionCallbacks = {};

  constructor(config: ApiClientConfig = {}) {
    const envBase =
      typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
        ? String(import.meta.env.VITE_API_BASE_URL)
        : '/api';
    this.baseUrl = (config.baseUrl ?? envBase).replace(/\/$/, '');
    this.fetchFn = config.fetchImpl ?? ((...args) => globalThis.fetch(...args));
  }

  setAccessToken(token: string | null): void {
    this.accessToken = token;
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  setSessionCallbacks(callbacks: ApiSessionCallbacks): void {
    this.callbacks = callbacks;
  }

  async request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const method = (options.method ?? 'GET').toUpperCase() as NonNullable<
      ApiRequestOptions['method']
    >;

    let idempotencyKey: string | undefined;
    if (typeof options.idempotencyKey === 'string') {
      idempotencyKey = options.idempotencyKey;
    } else if (
      options.idempotencyKey !== false &&
      MUTATING_METHODS.has(method) &&
      !SKIP_IDEMPOTENCY_PATHS.has(normalizedPath)
    ) {
      idempotencyKey = generateUuidV4();
    }

    const response = await this.executeFetch(normalizedPath, {
      ...options,
      method,
      idempotencyKey,
    });

    if (
      response.status === 401 &&
      !options.skipAuthRefresh &&
      !options.skipAuth &&
      !SKIP_REFRESH_PATHS.has(normalizedPath)
    ) {
      const refreshed = await this.refreshSessionSingleFlight();
      if (refreshed) {
        const retried = await this.executeFetch(normalizedPath, {
          ...options,
          method,
          idempotencyKey,
        });
        return this.parseResponse<T>(retried);
      }
    }

    return this.parseResponse<T>(response);
  }

  /**
   * Attempts a silent refresh via the HttpOnly `/api/auth/refresh` cookie.
   * Deduplicates concurrent calls into a single in-flight network request.
   */
  refreshSessionSingleFlight(): Promise<AuthSessionDto | null> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = this.performRefresh().finally(() => {
      this.refreshPromise = null;
    });

    return this.refreshPromise;
  }

  private async performRefresh(): Promise<AuthSessionDto | null> {
    try {
      const response = await this.executeFetch('/auth/refresh', {
        method: 'POST',
        skipAuth: true,
        skipAuthRefresh: true,
        idempotencyKey: false,
      });

      if (response.status === 401 || response.status === 403) {
        this.accessToken = null;
        this.callbacks.onExpired?.();
        return null;
      }

      if (!response.ok) {
        return null;
      }

      const session = (await response.json()) as AuthSessionDto;
      this.accessToken = session.accessToken;
      this.callbacks.onRefreshed?.(session);
      return session;
    } catch {
      return null;
    }
  }

  private async executeFetch(
    path: string,
    options: Omit<ApiRequestOptions, 'idempotencyKey'> & {
      method: string;
      idempotencyKey?: string | false;
    },
  ): Promise<Response> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...options.headers,
    };

    if (options.body !== undefined && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    if (!options.skipAuth && this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    if (typeof options.idempotencyKey === 'string') {
      headers['Idempotency-Key'] = options.idempotencyKey;
    }

    try {
      return await this.fetchFn(`${this.baseUrl}${path}`, {
        method: options.method,
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        credentials: 'include',
        signal: options.signal,
      });
    } catch {
      throw new ApiError({
        statusCode: 0,
        code: 'NETWORK_ERROR',
        message: 'ارتباط با سرور برقرار نشد. لطفاً اتصال اینترنت خود را بررسی کنید.',
        isNetworkError: true,
      });
    }
  }

  private async parseResponse<T>(response: Response): Promise<T> {
    if (response.status === 204) {
      return undefined as T;
    }

    const rawText = await response.text();
    let parsedJson: unknown = null;
    if (rawText.length > 0) {
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        parsedJson = null;
      }
    }

    if (response.ok) {
      return parsedJson as T;
    }

    throw this.buildApiError(response.status, parsedJson);
  }

  private buildApiError(statusCode: number, body: unknown): ApiError {
    if (isRecord(body) && isRecord(body.error)) {
      const apiError = body as unknown as ApiErrorResponse;
      const code =
        typeof apiError.error.code === 'string' && apiError.error.code.length > 0
          ? apiError.error.code
          : 'UNKNOWN_ERROR';
      const rawMessage =
        typeof apiError.error.message === 'string' ? apiError.error.message.trim() : '';
      const mappedMessage =
        (rawMessage.length > 0 && containsPersianText(rawMessage) ? rawMessage : undefined) ??
        PERSIAN_ERROR_BY_CODE_LOOKUP[code] ??
        PERSIAN_ERROR_BY_STATUS[statusCode] ??
        'خطایی در ارتباط با سرور رخ داد.';
      const details = isRecord(apiError.error.details) ? apiError.error.details : undefined;
      const fieldErrors = extractFieldErrors(details);

      return new ApiError({
        statusCode,
        code,
        message: mappedMessage,
        details,
        fieldErrors,
      });
    }

    return new ApiError({
      statusCode,
      code: statusCode >= 500 ? ErrorCode.INTERNAL_SERVER_ERROR : 'HTTP_ERROR',
      message: PERSIAN_ERROR_BY_STATUS[statusCode] ?? 'خطایی در ارتباط با سرور رخ داد.',
    });
  }
}

export const apiClient = new ApiClient();
