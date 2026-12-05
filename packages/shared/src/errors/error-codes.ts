/**
 * Canonical API error codes shared between NestJS backend and React frontend.
 */
export const ErrorCode = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  TOKEN_REVOKED: 'TOKEN_REVOKED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_EVENT_OWNER: 'NOT_EVENT_OWNER',
  EVENT_NOT_FOUND: 'EVENT_NOT_FOUND',
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  REGISTRATION_NOT_FOUND: 'REGISTRATION_NOT_FOUND',
  EMAIL_ALREADY_EXISTS: 'EMAIL_ALREADY_EXISTS',
  ALREADY_REGISTERED: 'ALREADY_REGISTERED',
  EVENT_ALREADY_STARTED: 'EVENT_ALREADY_STARTED',
  CAPACITY_BELOW_CONFIRMED: 'CAPACITY_BELOW_CONFIRMED',
  EVENT_CANCELLED: 'EVENT_CANCELLED',
  EVENT_ALREADY_CANCELLED: 'EVENT_ALREADY_CANCELLED',
  CANNOT_CHANGE_OWN_ROLE: 'CANNOT_CHANGE_OWN_ROLE',
  IDEMPOTENCY_IN_PROGRESS: 'IDEMPOTENCY_IN_PROGRESS',
  IDEMPOTENCY_PAYLOAD_MISMATCH: 'IDEMPOTENCY_PAYLOAD_MISMATCH',
  INVALID_IDEMPOTENCY_KEY: 'INVALID_IDEMPOTENCY_KEY',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

/**
 * Standardized error payload returned by the centralized API exception filter.
 */
export interface ApiErrorPayload {
  code: ErrorCode | string;
  message: string;
  statusCode: number;
  details?: Record<string, unknown>;
  timestamp: string;
  path: string;
}

/**
 * Envelope wrapping every non-2xx API JSON response.
 */
export interface ApiErrorResponse {
  error: ApiErrorPayload;
}
