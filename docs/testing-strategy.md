# Testing Strategy — Lean, High-Signal & Smoke-First

## 1. Guiding Principles
1. **Smoke Tests First**: Always run the fast smoke suite (`pnpm test:smoke`) first to catch broken boots, DB/Redis connectivity, routing, or render crashes in seconds.
2. **Zero Test Bloat**:
   - Do **NOT** write trivial getter/setter, enum-value, or framework-behavior tests.
   - Do **NOT** write brittle full-DOM snapshot tests.
   - Every single test must verify a **real business rule (`R1`–`R7`)**, **security/RBAC boundary**, **concurrency/idempotency/N+1 invariant**, or **core user flow**.
3. **Unified Toolchain**:
   - **Vitest 5** for both `apps/api` (unit + Supertest integration) and `apps/web` (component + smoke).
   - **Playwright + `@axe-core/playwright`** for minimal high-value E2E smoke + accessibility checks.

---

## 2. Standard Commands (Single Entry Points for `README.md` & CI)

| Command | Scope | Target Runtime |
| :--- | :--- | :---: |
| `pnpm test:smoke` | Fast API boot/health/basic-flow + Web render/a11y-landmark smoke tests | `< 10s` |
| `pnpm test:unit` | Fast isolated domain/service unit tests (`R1`–`R7`) + key frontend component tests | `< 15s` |
| `pnpm test:integration` | Supertest API integration tests against real PostgreSQL + Redis (RBAC, `R1`–`R7`, Concurrency, Idempotency, N+1) | `< 30s` |
| `pnpm test` | Runs `test:smoke` → `test:unit` → `test:integration` | `< 60s` |
| `pnpm test:e2e` | Minimal Playwright E2E smoke + `axe-core` WCAG check (Light + Dark, Mobile + Desktop) | `< 45s` |

---

## 3. Mandatory Test Coverage Matrix (`project.txt` §6 & §9)

| Area / Rule | Test Type | Specific Scenarios Verified |
| :--- | :--- | :--- |
| **Smoke (API)** | Integration | App boots, `GET /api/health` confirms PG + Redis UP, demo login + `GET /api/events` returns `200` |
| **Smoke (Web)** | Component | App mounts with `dir="rtl"`, `<main>` landmark, Skip link, Events page renders without errors |
| **Auth** | Integration | Register (`STUDENT`), login, `/auth/me`, refresh rotation, logout revokes token in Redis (`401` after logout) |
| **RBAC** | Integration | Student blocked from organizer/admin routes (`403`); Organizer blocked from admin routes (`403`); Admin manages roles & cannot self-demote (`409`) |
| **Ownership** | Integration | Organizer B receives `403 NOT_EVENT_OWNER` when editing, cancelling, or viewing participants of Organizer A's event |
| **R1 (Capacity)** | Unit + Integration | Confirmed count never exceeds `capacity` |
| **R1 Concurrency** | Integration (Real PG) | `Promise.all` of **20 simultaneous** student registrations on a `capacity = 5` event → **exactly 5 `CONFIRMED`** and **15 `WAITLISTED`** |
| **R2 (Waitlist)** | Unit + Integration | Full event places new students into `WAITLISTED` in strict FIFO order with accurate 1-based `waitlistPosition` |
| **R3 (Auto-Promote)** | Unit + Integration | Cancelling a `CONFIRMED` registration atomically promotes waitlist #1 to `CONFIRMED` and shifts #2 to #1; cancelling a `WAITLISTED` registration does NOT promote anyone else |
| **R4 (No Duplicates)** | Unit + Integration | Second registration by same student (whether `CONFIRMED` or `WAITLISTED`) fails with `409 ALREADY_REGISTERED`; concurrent double-submit from same student yields 1 success + 1 conflict |
| **R5 (Started Events)** | Unit + Integration | Registering or cancelling after `startsAt` fails with `409 EVENT_ALREADY_STARTED` |
| **R6 (Capacity Edit)** | Unit + Integration | Reducing capacity below current `confirmedCount` fails with `409 CAPACITY_BELOW_CONFIRMED`; increasing capacity auto-promotes FIFO waitlisted students |
| **R7 (Cancelled Events)** | Unit + Integration | Cancelled event vanishes from `GET /api/events`, blocks register/cancel (`409`), and stays visible with `CANCELLED` status in registered student's `GET /api/registrations/me` |
| **Idempotency** | Integration (Real Redis) | Replaying `POST /events/:id/registrations` or `POST /events` with same `Idempotency-Key` returns `Idempotent-Replayed: true` without creating duplicates; mismatched payload returns `422` |
| **Rate Limit** | Integration (Real Redis) | Burst requests beyond threshold on `/auth/login` return `429 RATE_LIMIT_EXCEEDED` |
| **N+1 Guard** | Integration (Real PG) | Seeding 20 events with registrations and calling `GET /api/events` executes constant `≤ 3` SQL queries |
| **Frontend Core & A11y** | Vitest + Playwright | Filter/search events, register/waitlist/cancel UI states, dark mode toggle persistence, keyboard focus & `axe-core` 0 critical/serious violations on key pages |

---

## 4. GitHub Actions CI Pipeline (`.github/workflows/ci.yml`)

Triggered on every `push` (all branches) and `pull_request` to `main`:
1. Start service containers: `postgres:16-alpine` and `redis:7-alpine`.
2. Setup Node `24` + `pnpm` with dependency cache.
3. Run `pnpm install --frozen-lockfile`.
4. Generate Prisma client + run `prisma migrate deploy` against CI PostgreSQL.
5. Run `pnpm lint && pnpm typecheck`.
6. Run `pnpm test:smoke` (fast fail gate).
7. Run `pnpm test:unit && pnpm test:integration`.
8. Run `pnpm build` (both `api` and `web`).
