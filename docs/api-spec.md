# REST API Specification — Campus Events

- **Base URL**: `/api` (proxied behind Nginx on the same domain in production; CORS configured for local dev).
- **Content-Type**: `application/json; charset=utf-8`
- **Validation**: Shared **Zod v4** schemas from `packages/shared` (integrated via NestJS 12 Standard Schema support / Zod validation pipe).

---

## 1. Authentication & Token Strategy
- **Access Token**: Short-lived JWT (`15m`) sent in `Authorization: Bearer <token>`.
- **Refresh Token**: Long-lived JWT (`7d`) stored in an `HttpOnly`, `SameSite=Lax`, `Secure` (in prod) cookie at path `/api/auth`. Its `jti` is persisted in Redis.
- **Logout**: Revokes refresh `jti` from Redis and adds access token `jti` to Redis blocklist until `exp`, clearing the refresh cookie.
- **Self-Registration**: Public `/api/auth/register` always creates users with role `STUDENT`. Only `ADMIN` can promote users to `ORGANIZER` (or update roles).

---

## 2. Idempotency Contract
Endpoints marked **Idempotent: Yes** accept header:
```http
Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000
```
- Must be a valid UUID (`16`–`64` chars, UUIDv4 recommended).
- Replaying the same key with the same payload returns the original status & body plus header `Idempotent-Replayed: true`.
- Replaying while still in-flight returns `409 IDEMPOTENCY_IN_PROGRESS`.
- Replaying with a different payload returns `422 IDEMPOTENCY_PAYLOAD_MISMATCH`.

---

## 3. Unified Error Response Format

All non-2xx responses are formatted by a centralized NestJS `HttpExceptionFilter`:
```json
{
  "error": {
    "code": "CAPACITY_BELOW_CONFIRMED",
    "message": "ظرفیت جدید نمی‌تواند کمتر از تعداد ثبت‌نام‌های قطعی فعلی باشد.",
    "statusCode": 409,
    "details": { "confirmedCount": 12, "requestedCapacity": 10 },
    "timestamp": "2026-12-05T12:00:00.000Z",
    "path": "/api/events/..."
  }
}
```

### Standard Domain Error Codes
| HTTP | Code | Rule / Scenario |
| :---: | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Zod schema validation failure (with field-level `details`) |
| `401` | `UNAUTHORIZED` / `INVALID_CREDENTIALS` / `TOKEN_REVOKED` | Missing, invalid, or logged-out token |
| `403` | `FORBIDDEN` / `NOT_EVENT_OWNER` | Insufficient role or editing/cancelling another organizer's event |
| `404` | `EVENT_NOT_FOUND` / `USER_NOT_FOUND` / `REGISTRATION_NOT_FOUND` | Missing resource |
| `409` | `EMAIL_ALREADY_EXISTS` | Duplicate email on register |
| `409` | `ALREADY_REGISTERED` | **R4** duplicate active registration |
| `409` | `EVENT_ALREADY_STARTED` | **R5** register/cancel after `startsAt` |
| `409` | `CAPACITY_BELOW_CONFIRMED` | **R6** capacity lower than confirmed count |
| `409` | `EVENT_CANCELLED` | **R7** mutating/registering on cancelled event |
| `409` | `IDEMPOTENCY_IN_PROGRESS` | Concurrent duplicate idempotency request |
| `422` | `IDEMPOTENCY_PAYLOAD_MISMATCH` | Same idempotency key reused with different body |
| `429` | `RATE_LIMIT_EXCEEDED` | Redis Throttler limit reached |

---

## 4. Endpoints Matrix

### 4.1 Health
| Method | Path | Auth / Role | Rate Limit | Idempotent | Description |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | Public | Default | N/A | Checks PostgreSQL + Redis connectivity (`200` or `503`) |

### 4.2 Auth (`/api/auth`)
| Method | Path | Auth / Role | Rate Limit | Idempotent | Description |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `POST` | `/api/auth/register` | Public | Strict (`10/min`) | Optional | Register new `STUDENT` account |
| `POST` | `/api/auth/login` | Public | Strict (`10/min`) | No | Issue access token + HttpOnly refresh cookie |
| `POST` | `/api/auth/refresh` | Cookie | Strict (`20/min`) | No | Rotate refresh cookie + issue new access token |
| `POST` | `/api/auth/logout` | Authenticated | Default | No | Revoke access + refresh tokens in Redis |
| `GET` | `/api/auth/me` | Authenticated | Default | N/A | Current authenticated user profile & role |

### 4.3 Events (`/api/events`)
| Method | Path | Auth / Role | Rate Limit | Idempotent | Description |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `GET` | `/api/events` | Public (Optional Auth) | Default | N/A | Upcoming `PUBLISHED` events (`startsAt > now`), query params: `search`, `category`, `page`, `limit`. Includes `confirmedCount`, `remainingCapacity`, and (if logged in) `myRegistration`. Excludes `CANCELLED` (**R7**). |
| `GET` | `/api/events/mine` | `ORGANIZER` | Default | N/A | Organizer's own events (including `CANCELLED` & past) with `confirmedCount` and `waitlistedCount`. |
| `GET` | `/api/events/:id` | Public (Optional Auth) | Default | N/A | Full event details + `confirmedCount`, `remainingCapacity`, and current user's registration state (`CONFIRMED`, `WAITLISTED` with 1-based `waitlistPosition`, or `null`). |
| `POST` | `/api/events` | `ORGANIZER` | Default | **Yes** | Create a new event (`title`, `description`, `category`, `startsAt`, `endsAt`, `location`, `capacity`). |
| `PATCH` | `/api/events/:id` | `ORGANIZER` (Owner) | Default | **Yes** | Edit own event. Enforces ownership + **R6** (`capacity >= confirmedCount`) + auto-promotes if capacity increased. |
| `PATCH` | `/api/events/:id/cancel` | `ORGANIZER` (Owner) | Default | **Yes** | Cancel own event (**R7**). Rejects if already cancelled. |
| `GET` | `/api/events/:id/participants` | `ORGANIZER` (Owner) | Default | N/A | Returns `{ confirmed: [...], waitlisted: [...] }` ordered FIFO (`createdAt ASC, id ASC`) with 1-based waitlist positions. |

### 4.4 Registrations (`/api/events/:id/registrations` & `/api/registrations`)
| Method | Path | Auth / Role | Rate Limit | Idempotent | Description |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `POST` | `/api/events/:id/registrations` | `STUDENT` | Write (`20/min`) | **Yes** | Register for event. Atomic row-locked transaction enforcing **R1, R2, R4, R5, R7**. Returns `CONFIRMED` or `WAITLISTED` (+ `waitlistPosition`). |
| `DELETE` | `/api/events/:id/registrations/me` | `STUDENT` | Write (`20/min`) | **Yes** | Cancel own registration. Enforces **R5, R7** and **R3** (auto-promotes earliest waitlisted student if cancelled seat was `CONFIRMED`). |
| `GET` | `/api/registrations/me` | `STUDENT` | Default | N/A | Student's `My Events`: all active registrations (and registrations belonging to **R7** cancelled events, clearly marked `event.status = 'CANCELLED'`), with `waitlistPosition` when waitlisted. |

### 4.5 Admin (`/api/admin`)
| Method | Path | Auth / Role | Rate Limit | Idempotent | Description |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `GET` | `/api/admin/users` | `ADMIN` | Default | N/A | Paginated list of users with `search` (name/email) and `role` filter, plus system summary stats (total users, organizers, upcoming events). |
| `PATCH` | `/api/admin/users/:id/role` | `ADMIN` | Write (`20/min`) | **Yes** | Update a user's single role (`STUDENT` / `ORGANIZER` / `ADMIN`). Prevents admin from accidentally demoting themselves (`409 CANNOT_CHANGE_OWN_ROLE`). |
