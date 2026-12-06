# Architecture Specification — Campus Events

## 1. High-Level System Architecture

```mermaid
flowchart LR
    User["Browser (Mobile / Laptop)<br/>RTL Persian + Dark Mode + WCAG AA"] --> Nginx["Nginx Reverse Proxy<br/>TLS + Static SPA + /api proxy"]
    Nginx --> Web["React 19 SPA<br/>(Vite 8 + Tailwind v4 + Radix UI)"]
    Nginx --> Api["NestJS 12 Modular API<br/>(Controller → Service → Repository)"]
    Api --> PG[("PostgreSQL 16+<br/>Prisma 7 + @prisma/adapter-pg<br/>Row-Level Locks + Transactions")]
    Api --> Redis[("Redis 7+<br/>Idempotency + Rate Limit<br/>JWT Blocklist + Event List Cache")]
```

---

## 2. Monorepo Structure (`pnpm` Workspaces)

```text
university-event/
├── AGENTS.md                        # Mandatory AI coding instructions + pitfall log
├── PROMPTS.md                       # Chronological log of key agent prompts & reviews
├── README.md                        # Setup, test, deploy, demo accounts & AI disclosure
├── package.json                     # Workspace scripts (dev, build, lint, test, test:smoke)
├── pnpm-workspace.yaml
├── .agents/
│   └── skills/phase-execution/      # Standardized branch -> build -> review -> merge skill
├── .github/
│   └── workflows/
│       ├── ci.yml                   # Lint, typecheck, smoke, unit/integration tests, build
│       └── deploy.yml               # Production deploy to personal VPS over SSH
├── packages/
│   └── shared/                      # Shared Zod v4 schemas, enums, DTO types, error codes
│       └── src/
│           ├── enums/               # Role, EventCategory, EventStatus, RegistrationStatus
│           ├── schemas/             # Auth, Event, Registration, Admin Zod schemas
│           └── errors/              # Shared domain error codes
├── apps/
│   ├── api/                         # NestJS 12 Modular Backend
│   │   ├── prisma/
│   │   │   ├── schema.prisma        # Prisma 7 schema (no inline url)
│   │   │   ├── migrations/
│   │   │   └── seed.ts              # Idempotent Persian demo data + test accounts
│   │   ├── prisma.config.ts         # Prisma 7 CLI datasource config
│   │   └── src/
│   │       ├── main.ts
│   │       ├── app.module.ts
│   │       ├── core/                # Global infra: prisma, redis, idempotency, throttler, config
│   │       ├── common/              # Guards, decorators, exception filter, zod pipe, types
│   │       └── modules/
│   │           ├── health/
│   │           ├── auth/
│   │           ├── users/
│   │           ├── events/
│   │           ├── registrations/
│   │           └── admin/
│   └── web/                         # React 19 + Vite 8 + Tailwind v4 Frontend
│       └── src/
│           ├── app/                 # Router, providers (Query, Theme, Auth, Toast/LiveRegion)
│           ├── lib/                 # API client (Idempotency-Key, refresh), date/format helpers
│           ├── components/          # ui/ (Radix primitives), layout/ (Mobile + Desktop shell)
│           └── features/            # auth/, events/, my-events/, organizer/, admin/
├── deploy/
│   ├── docker-compose.prod.yml
│   └── nginx/                       # Dynamic HTTP/HTTPS Nginx templates + security headers
└── docs/                            # Technical specs & phase-by-phase execution guides
```

---

## 3. Backend Modular Architecture & Layer Responsibilities

Every feature module (`auth`, `users`, `events`, `registrations`, `admin`) follows strict **3-layer separation** and **SOLID** principles:

```mermaid
flowchart TD
    Req["HTTP Request"] --> Guard["Guards (Throttler → JwtAuth → Roles)"]
    Guard --> Idemp["IdempotencyInterceptor (Redis)"]
    Idemp --> Ctrl["Controller<br/>Routing + Zod Validation + DTO Mapping"]
    Ctrl --> Svc["Service (Domain / Application)<br/>Business Rules R1–R7 + Ownership + Transactions"]
    Svc --> Repo["Repository (Interface Token)<br/>Prisma 7 Queries + FOR UPDATE + No N+1"]
    Repo --> DB[("PostgreSQL")]
```

| Layer | Allowed Responsibilities | Strictly Forbidden |
| :--- | :--- | :--- |
| **Controller** | Route definitions, HTTP status codes, `@Roles()` / `@UseGuards()`, Standard Schema / Zod input validation, mapping Service output to response DTOs | Direct `PrismaService` calls, SQL, business rules `R1`–`R7`, transaction control |
| **Service** | Business rules `R1`–`R7`, ownership checks (`event.organizerId === actor.id`), transaction orchestration, Redis cache invalidation, throwing semantic domain/HTTP exceptions | Direct HTTP `Request`/`Response` manipulation, leaking raw Prisma internals |
| **Repository** | Typed Prisma queries behind DI interface tokens (e.g., `EVENTS_REPOSITORY`), row locks (`FOR UPDATE`), aggregate counts (`_count`), batching to prevent N+1 | Business rule decisions (`R1`–`R7`), HTTP exceptions, auth checks |

### SOLID & Clean Code Enforcement
- **SRP**: Split read/write or cohesive sub-services if a service grows beyond one clear responsibility (e.g., `AuthService` vs `TokenService`, `EventsService` vs `RegistrationsService`).
- **OCP**: Extensible guards, interceptors, and exception filter using error code maps.
- **LSP & ISP**: Narrow repository interfaces (`IUsersRepository`, `IEventsRepository`, `IRegistrationsRepository`) injected via NestJS Symbol tokens.
- **DIP**: Services depend on repository/cache interfaces rather than concrete Prisma or `ioredis` internals, making unit testing clean and fast.
- **No Circular Dependencies**: Dependency direction flows strictly `admin -> users`, `registrations -> events`, `auth -> users`, never circular.

---

## 4. Concurrency, Transactions & N+1 Prevention

### 4.1 Concurrency Control (`R1`, `R2`, `R3`, `R4`, `R6`)
All mutations that depend on or change event seat counts execute inside `prisma.$transaction`:
1. Acquire a PostgreSQL row-level exclusive lock on the target `Event` row:
   ```sql
   SELECT id FROM "events" WHERE id = $1 FOR UPDATE
   ```
2. Concurrent registrations or cancellations for the **same** event serialize cleanly at the database level while different events run in parallel with zero contention.
3. Because the lock is held until commit, checking `confirmedCount < event.capacity`, inserting `CONFIRMED` or `WAITLISTED`, cancelling + promoting the earliest waitlisted student (`ORDER BY created_at ASC, id ASC LIMIT 1`), or validating `newCapacity >= confirmedCount` is 100% race-free.
4. For **R4** (duplicate registration), a PostgreSQL **Partial Unique Index** provides a second hard defense-in-depth layer beneath the service check.

### 4.2 N+1 Query Prevention Strategy
- **Event Catalog (`GET /events`)**: Fetch events + `_count` of `CONFIRMED` registrations in a single Prisma query (with filtered `_count: { select: { registrations: { where: { status: 'CONFIRMED' } } } }`). Zero per-event loops!
- **Organizer My Events (`GET /events/mine`)**: Fetch organizer's events + grouped registration counts (`CONFIRMED` and `WAITLISTED`) via one `groupBy` query mapped by `eventId` in memory (`O(N)` map lookup, total 2 queries regardless of event count).
- **Student My Events (`GET /registrations/me`)**: Single query joining `Registration` → `Event`, plus a single raw SQL window/subquery for waitlist positions of the user's waitlisted registrations (total ≤ 2 queries regardless of registration count).
- **Event Detail Waitlist Position**: Computed in a single `COUNT(*)` query (`status = 'WAITLISTED' AND (createdAt < mine.createdAt OR (createdAt = mine.createdAt AND id <= mine.id))`).
- **Verification**: Integration test suite includes a query-count assertion verifying constant query count (`≤ 3`) when listing 20+ events.

---

## 5. Redis Architecture & Idempotency

Redis (`ioredis`) serves **four purposeful roles** (no over-engineering):

1. **Idempotency Store (`IdempotencyInterceptor`)**
   - Applied via `@Idempotent()` decorator to state-changing endpoints (`POST /events`, `POST /events/:id/registrations`, `DELETE /events/:id/registrations/me`, `PATCH /events/:id/cancel`, `PATCH /admin/users/:id/role`).
   - Header: `Idempotency-Key: <uuid-v4>` (validated format; optional or required on critical mutations—see `docs/api-spec.md`).
   - Redis key: `idemp:{userId}:{method}:{route}:{key}` (prevents cross-user replay).
   - Algorithm:
     1. Compute SHA-256 fingerprint of request body.
     2. `SET key '{"state":"IN_PROGRESS","hash":"..."}' NX EX 30`.
     3. If key already exists:
        - If `state === 'IN_PROGRESS'` → return `409 Conflict` (`IDEMPOTENCY_IN_PROGRESS`).
        - If `hash !== currentHash` → return `422 Unprocessable Entity` (`IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_PAYLOAD`).
        - If `state === 'COMPLETED'` → immediately replay cached HTTP status & JSON body with header `Idempotent-Replayed: true`.
     4. On handler completion (2xx/4xx deterministic result), overwrite key with `{"state":"COMPLETED","hash":"...","status":...,"body":...}` with `EX 86400` (24h).
     5. On unexpected 5xx error, `DEL` the key so the client can safely retry.
2. **Distributed Rate Limiting (`@nestjs/throttler`)**
   - Redis-backed storage so limits survive restarts and work across instances.
   - Tiers: Global default (`100 req / 60s`), Auth endpoints (`10 req / 60s` per IP), Registration writes (`20 req / 60s` per user/IP).
3. **JWT Revocation / Refresh Token Store**
   - Short-lived Access Token (`15m`) + HttpOnly Secure SameSite Refresh Token (`7d`) stored as hashed `jti` in Redis.
   - Logout immediately deletes refresh `jti` and adds access token `jti` to Redis blocklist for its remaining TTL (`exp - now`), guaranteeing immediate revocation.
4. **Public Event Catalog Short-TTL Cache**
   - Cache public catalog responses (`events:public:{queryHash}`) for `20s`.
   - Maintain a Redis cache version key (`events:public:ver`, incremented via `INCR` on any event create/edit/cancel or registration create/cancel) so stale capacity is **immediately invalidated** in `O(1)` without expensive `KEYS *` scans!
