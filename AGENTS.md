# AGENTS.md — Campus Events Engineering & Architecture Instructions

> **Mandatory reading for every AI Coding Agent working in this repository.**
> Keep this file concise and up to date. Whenever you make a mistake or hit a version/library gotcha, add a short 1–2 line entry under **Known Pitfalls & Lessons Learned** so no future session repeats it.

---

## 1. Project Identity & Scope

- **System**: **Campus Events** — University Event Registration System (Academic Project).
- **Environments**: Local Development + **Production only** (deployed to personal VPS & personal domain via GitHub Actions). **No staging environment.**
- **Monorepo**: `pnpm` workspaces:
  - `apps/api` — NestJS 12 modular backend (TypeScript, ESM-ready)
  - `apps/web` — React 19 + Vite 8 + Tailwind CSS v4 + Radix UI (Persian RTL, mobile-first + desktop layout, dark mode, WCAG 2.1 AA)
  - `packages/shared` — Shared Zod v4 schemas, domain enums, error codes, and API DTO types
  - `docs/` — Architecture, DB, API, UI/UX/A11y, Testing, Deployment, and Phase plans (`docs/phases/phase-1..8.md`)
- **Pinned Core Stack** (verified latest stable):
  - Node.js `24.x` (min `22.12+`), `pnpm` `11.x`
  - NestJS `12.x`, `@nestjs/throttler` `6.x`, `ioredis` `6.x`
  - PostgreSQL `16+`, Prisma `7.x` (`prisma@7`, `@prisma/client@7`, `@prisma/adapter-pg`, `pg`) — **NEVER install Prisma 8 RC**
  - React `19.x`, Vite `8.x`, Tailwind CSS `4.x` (`@tailwindcss/vite`), React Router `8.x`, TanStack Query `5.x`, Zod `4.x`, Lucide React
  - Testing: Vitest `5.x` (API + Web), Supertest (API integration), Playwright + `axe-core` (minimal E2E smoke & a11y)

---

## 2. Architecture & Strict Layering

### Backend (`apps/api`) — Modular NestJS Architecture
Organize by **feature module** (`auth`, `users`, `events`, `registrations`, `admin`, `health`) plus shared core modules (`prisma`, `redis`, `idempotency`, `common`).

Strict 3-layer separation inside every feature module:
1. **Controller Layer (`*.controller.ts`)**
   - Handles HTTP routing, guards, decorators, input validation (Zod Standard Schema / pipes), and response serialization.
   - **FORBIDDEN**: Calling `PrismaService` directly, writing SQL, or implementing any business rule (`R1`–`R7`).
2. **Service Layer (`*.service.ts`)**
   - Single home for **all business rules (`R1`–`R7`)**, authorization ownership checks, transaction orchestration, caching invalidation, and domain errors.
   - Follow **SOLID** & **Clean Code**: small focused services (no "god services"), constructor DI, interface tokens for repositories/external adapters, explicit domain/HTTP exceptions.
3. **Repository Layer (`*.repository.ts`)**
   - Encapsulates all Prisma queries behind clean interfaces/tokens.
   - Owns query optimization, N+1 prevention, and `SELECT ... FOR UPDATE` row-locking helpers inside Prisma interactive transactions.
   - **FORBIDDEN**: HTTP concerns or leaking raw Prisma error objects directly to controllers.

### Frontend (`apps/web`)
- Feature-sliced views + reusable accessible UI primitives (`src/components/ui/`).
- **FORBIDDEN**: Implementing business rules `R1`–`R7` in UI components. The UI renders server-authoritative state and mirrors shared Zod schemas from `packages/shared` only for UX validation.

---

## 3. Core Business Rules (`R1`–`R7`) — Non-Negotiable

All rules live **exclusively** in `apps/api` Service layer (enforced on server side) and MUST have automated tests:

- **R1 (Capacity)**: Confirmed registrations for an event MUST NEVER exceed `event.capacity`. Enforce using PostgreSQL row-level locking (`SELECT id FROM events WHERE id = $1 FOR UPDATE`) inside `prisma.$transaction`.
- **R2 (Waiting List)**: If confirmed count equals `capacity`, new registration MUST be saved with status `WAITLISTED` at the end of the FIFO queue (`createdAt ASC, id ASC`).
- **R3 (Automatic Promotion)**: When a `CONFIRMED` registration is cancelled, inside the **same** row-locked transaction on `Event`, atomically promote the earliest `WAITLISTED` registration (`ORDER BY createdAt ASC, id ASC LIMIT 1`) to `CONFIRMED`.
- **R4 (No Duplicates)**: A student can hold at most ONE active (`CONFIRMED` or `WAITLISTED`) registration per event. Enforce in Service **and** via PostgreSQL Partial Unique Index on `(event_id, user_id) WHERE status IN ('CONFIRMED', 'WAITLISTED')`.
- **R5 (Started/Past Events)**: Once `now >= event.startsAt`, reject both registration and cancellation (`409 Conflict`).
- **R6 (Reducing Capacity)**: Organizer cannot reduce `capacity` below current `CONFIRMED` count (`409 Conflict`). If capacity is *increased* while waitlisted students exist, atomically promote FIFO waitlisted students up to the new capacity inside the locked transaction.
- **R7 (Cancelled Events)**: A `CANCELLED` event disappears from the public upcoming events catalog and rejects registration/cancellation, but remains visible in `My Events` for previously registered students (with «لغوشده» status) and for its Organizer.

---

## 4. Data, Concurrency, Redis, Idempotency & N+1 Rules

- **Database Access**: Only Repository classes may inject `PrismaService` (except `HealthService` and seed scripts). Always use migrations (`prisma migrate deploy` in prod).
- **Transactions**: Every state-changing multi-step operation (register, cancel+promote, capacity update, event cancel) MUST run in a Prisma interactive transaction with explicit `FOR UPDATE` lock on the parent `Event` row.
- **No N+1 Queries**:
  - NEVER issue Prisma/Redis queries inside `for`, `map`, or `forEach` loops.
  - Use `_count` with filtered relations, explicit `select`/`include`, or single SQL aggregate queries (e.g., compute waitlist position in 1 query).
- **Idempotency**:
  - All critical mutating endpoints (`POST /events`, `POST /events/:id/registrations`, `DELETE /events/:id/registrations/me`, `PATCH /events/:id/cancel`, `PATCH /admin/users/:id/role`) MUST support the `Idempotency-Key` header via the Redis-backed `IdempotencyInterceptor`.
  - Scope Redis keys by `userId + method + route + key`. Use atomic `SET ... NX EX` for in-flight deduplication (`409` if duplicate in-flight, cached status+body replay once completed).
  - Frontend MUST send a UUIDv4 `Idempotency-Key` per user intent (reused on network retries, regenerated on a new user click).
- **Redis Usage**:
  - Idempotency store, `@nestjs/throttler` distributed rate limiting (stricter limits on `/auth/*` and registration writes), JWT refresh token / logout `jti` revocation blocklist, and short-TTL caching for public event listings with explicit invalidation on write.
- **Security & RBAC**:
  - Every user has **exactly one** role (`STUDENT`, `ORGANIZER`, `ADMIN`).
  - Enforce authentication (`JwtAuthGuard`) and authorization (`RolesGuard` + resource ownership check in Service) strictly on the server side.
  - Never commit `.env`, secrets, or production credentials.

---

## 5. UI, Responsive Design, Dark Mode & Accessibility Rules

- **Language & Direction**: Persian (`<html lang="fa" dir="rtl">`), `Vazirmatn` font, Jalali/Persian-friendly date/time formatting (`Intl.DateTimeFormat('fa-IR', ...)`).
- **Mobile-First + Dedicated Desktop Layout**:
  - Design for `360px+` first (sticky bottom nav, single-column cards, filter sheet, ≥44×44px touch targets).
  - Provide an intentional desktop/laptop layout at `1024px+` (persistent RTL sidebar, 2-column event detail with sticky action card, proper data tables for Organizer participants and Admin users).
- **Dark Mode**:
  - Support `System / Light / Dark` modes via `.dark` class + Tailwind v4 `@custom-variant dark`.
  - Prevent flash of wrong theme (FOUC) with an inline `<head>` bootstrap script.
  - Maintain WCAG 2.1 AA contrast (`≥ 4.5:1` text, `≥ 3:1` controls/focus) in **both** light and dark modes.
- **Accessibility — Blind / Screen Reader Users**:
  - Semantic landmarks (`header`, `nav`, `main`, `aside`, `footer`), Skip-to-content link, strict heading order (`h1` → `h2` → `h3`).
  - 100% keyboard navigable with clear `focus-visible` outlines; focus trap & restore in modals/drawers (via Radix UI).
  - Live announcements (`role="status"` / `aria-live="polite"` for updates, `role="alert"` for errors) and explicit `aria-label` / `<label htmlFor>` on all controls.
- **Accessibility — Deaf / Hard-of-Hearing Users**:
  - **Zero sound-only cues.** All feedback, warnings, status changes, and errors MUST be communicated visually with clear text + icons + semantic styles (never color alone).
  - Toasts/alerts must remain readable long enough and pause on hover/focus. Respect `prefers-reduced-motion`.

---

## 6. Testing Policy (Lean, High-Signal, Smoke-First)

- **Avoid test bloat**: Do NOT write trivial getter/setter tests, duplicate assertions, or brittle snapshot tests. Every test must protect a real invariant, security boundary, or user flow.
- **Smoke Tests FIRST**:
  - `pnpm test:smoke` MUST run fast and verify critical liveness (API boots, `/api/health` DB+Redis OK, basic auth & event read, Web renders key routes with RTL/landmarks). Always run smoke tests before deeper suites.
- **Mandatory Coverage**:
  - Every rule `R1`–`R7` (unit + integration against real PostgreSQL/Redis).
  - Concurrency race test (`Promise.all` over-capacity registrations → exact capacity confirmed, remainder waitlisted).
  - Auth login/logout, RBAC (Student/Organizer/Admin), cross-organizer edit/cancel denial, idempotency replay, N+1 query guard.
  - Minimal high-value frontend tests (Testing Library + Playwright smoke + `axe-core`).
- **CI**: GitHub Actions MUST run lint, typecheck, smoke, unit/integration tests, and build on every push.

---

## 7. Mandatory Documentation Verification & Phase Workflow

1. **Always verify latest library docs first**: Before using APIs in NestJS 12, Prisma 7, Tailwind v4, React 19, Zod v4, React Router 8, or Vitest 5, check official docs or installed `.d.ts` definitions. Do NOT rely on outdated v5/v6/v10 memory.
2. **One Phase = One Session = One Branch**:
   - Follow `.agents/skills/phase-execution/SKILL.md` and the current `docs/phases/phase-N-*.md` guide.
   - Work in `phase/<N>-<slug>` branched from `main`.
   - After finishing implementation + tests, perform a **mandatory self-review pass** (SOLID, Clean Code, R1–R7, N+1, Idempotency, Security/RBAC, Responsive/Dark/A11y), fix all findings, update `PROMPTS.md` and `docs/ROADMAP.md`, commit cleanly, merge into `main`, and re-verify smoke tests on `main`.
3. **Update `PROMPTS.md`**: Record the session's key prompt(s), goal, changes made, fixes from review, and verification results.

---

## 8. Known Pitfalls & Lessons Learned

*(Keep each item to 1–2 concise lines. Append immediately whenever an error or library mismatch is encountered and resolved.)*

- **Prisma 7 Breaking Changes**: Pin `prisma@7` and `@prisma/client@7` (unpinned `prisma` may pull `8.0.0-rc.*`). Remove `url` from `schema.prisma`, put datasource URL in `prisma.config.ts`, use `provider = "prisma-client"`, and pass `new PrismaPg(pool)` from `@prisma/adapter-pg` into `PrismaClient` `super({ adapter })`.
- **NestJS 12 Defaults**: Core packages are ESM-native (requires Node `20.19+` / `22.12+` / `24+`); route decorators (`@Body`, `@Query`, `@Param`) support Standard Schema (Zod v4) natively; default test runner is Vitest.
- **Tailwind CSS v4**: No `tailwind.config.js` needed; use `@tailwindcss/vite` plugin, `@import "tailwindcss";`, `@theme { ... }`, and `@custom-variant dark (&:where(.dark, .dark *));` in CSS.
- **PostgreSQL `FOR UPDATE` + Prisma**: Prisma's typed `findUnique` does not emit `FOR UPDATE`; lock the `Event` row via `tx.$queryRaw\`SELECT id FROM "events" WHERE id = ${eventId} FOR UPDATE\`` at the start of `prisma.$transaction`.
- **Local Docker Runs in WSL**: On this Windows dev machine, Docker Engine is installed inside WSL (not in Windows PowerShell `PATH`). Run local compose/container commands via WSL (e.g., `wsl bash -lc "cd /mnt/c/staff/ai/university-event && docker compose -f docker-compose.dev.yml up -d"`).
- **TypeScript 7 vs NestJS 12**: Pin `typescript@~6.0.3` (`7.0.2` native `tsgo` lacks the programmatic JS Compiler API expected by NestJS CLI/build tooling).
- **pnpm 11 `allowBuilds` & Strict Peer Visibility**: Approve native postinstall scripts via `allowBuilds` in `pnpm-workspace.yaml` (`pnpm approve-builds`), and declare direct dev dependencies (e.g., `vite` in `apps/web`) explicitly because pnpm does not hoist transitive packages.
- **Vitest 5 + NestJS 12 ESM + Oxlint**: Use `unplugin-swc` in Vitest (`vitest.shared.ts`) for `emitDecoratorMetadata`, import `./vite.config.ts` with explicit `.ts` extension to satisfy Vite 8 native config loader, and disable `typescript/consistent-type-imports` on `apps/api/**/*.ts` in `.oxlintrc.json` so NestJS DI runtime class imports are preserved.
- **Prisma 7 ESM (`NodeNext`) & Offline Generate**: In `schema.prisma` set `moduleFormat = "esm"`, `generatedFileExtension = "ts"`, and `importFileExtension = "js"`, ignore `apps/api/src/generated` in `.gitignore`/`.oxlintrc.json`/`.prettierignore`, allow `prisma` + `@prisma/engines` in `pnpm-workspace.yaml`, and guard `env('DATABASE_URL')` in `prisma.config.ts` during offline `generate`/`validate` commands.
- **WSL2 Auto-Shutdown & Local Port Conflicts**: WSL2 auto-terminates idle distros ~10s after the last WSL process exits (stopping Docker), and native Windows PG/Redis services may occupy `5432`/`6379` (with `localhost` hitting `::1` `EACCES`); use `POSTGRES_PORT`/`REDIS_PORT` overrides (`127.0.0.1`) in `.env` and keep a WSL process active during local DB/Redis runs.
- **`@nestjs/throttler` 6.x Units & NestJS `IdempotencyInterceptor` Replay**: `@nestjs/throttler` passes `ttl`/`blockDuration` in **milliseconds** (`60_000`) to `ThrottlerStorage.increment`, while `ThrottlerStorageRecord` expects `timeToExpire`/`timeToBlockExpire` in **seconds**; in `IdempotencyInterceptor`, replay cached 4xx errors by throwing `HttpException` (rather than returning `of(body)`, since NestJS `RouterResponseController.apply` enforces the route's default `httpStatusCode`), and allow Prisma `_count`/`_all` in `.oxlintrc.json`.
- **Prisma 7 Catalog Query Count & Raw Batching**: Without the `relationJoins` preview feature, `event.findMany` selecting both a parent relation (`organizer`) and a filtered `_count` emits 2 SQL queries (plus `event.count` = 3 queries total, zero N+1), while batch user overlays via `$queryRaw` should bind UUID arrays with `IN (${Prisma.join(ids.map((id) => Prisma.sql\`${id}::uuid\`))})` rather than driver array casting.
- **PostgreSQL `FOR UPDATE` Timestamps & Raw `23505` Mapping**: Inside `$transaction` + `FOR UPDATE`, `DEFAULT CURRENT_TIMESTAMP` evaluates `transaction_timestamp()` (before lock wait) and JS `Date` truncates DB microsecond precision; use `clock_timestamp()` on locked inserts, DB-side self-joins for FIFO waitlist position, and handle both `P2002` and `P2010` (`meta.code === '23505'`) when mapping `@prisma/adapter-pg` `$queryRaw` unique-index errors.
- **React Router 8 + Radix RTL + Oxlint React 19**: Import `BrowserRouter`, `Routes`, `Route`, `NavLink`, `Outlet`, and `useLocation` directly from `react-router` (no `react-router-dom` needed); pass `dir="rtl"` on Radix `Root` (`Select`, `Tabs`, `DropdownMenu`) and `DialogContent` (avoid `dir` on `DropdownMenuContent` where TS omits it); avoid synchronous `setState` inside `useEffect` (`react(set-state-in-effect)`); and preserve `location.state.from` in `GuestOnly` so post-login redirects are not clobbered to `/`.
- **Vite 8 Rolldown Chunking & JSDOM Radix Polyfills**: Use `build.rolldownOptions.output.codeSplitting.groups` (Rolldown replaces Rollup `manualChunks`) to split vendor chunks below 500 kB, and polyfill `ResizeObserver`, `matchMedia`, `hasPointerCapture`, `releasePointerCapture`, and `scrollIntoView` in `apps/web/src/test/setup.ts` for Radix UI under `jsdom`.
- **`tsx` vs NestJS Metadata & Playwright Windows `webServer`**: `tsx` (`esbuild`) strips `emitDecoratorMetadata` (failing NestJS constructor DI without `@Inject(...)`), so Playwright API `webServer` should run `pnpm start` (`tsc` build) on explicit `127.0.0.1` (avoiding Windows `localhost` `::1` conflicts) and E2E accounts should use a non-`@campus.local` domain to keep `database.integration.spec.ts` seed counts isolated.
- **HTML5 `<dl>` & `axe-core` Theme Transitions**: `<dl>` permits only `<dt>`/`<dd>` or one `<div>` wrapper directly around `<dt>`/`<dd>` (no nested `<div>` or sibling `<svg>`); settle `document.getAnimations()` after toggling `.dark` before running `axe-core` so `transition-colors` mid-fade colors are not measured.
- **Docker Prod `prisma.config.ts`, SSH Stdin & `trust proxy`**: Keep `prisma.config.ts` independent of `src/` (using `dotenv` directly + `dist/core/prisma/seed-cli.js` in prod), configure Express `trust proxy` behind Nginx so `AppThrottlerGuard` tracks `X-Forwarded-For` instead of container IP, and pass `< /dev/null` to `docker compose exec -T` inside `ssh "bash -s"` heredocs so child commands do not swallow the SSH script stdin.
- **Nginx `add_header` Inheritance & Strict CSP**: In Nginx, any `location` defining `add_header` (such as `Cache-Control` on `/assets/` or `/index.html`) drops parent `server`-level headers, so share security headers via an included snippet; serve the FOUC theme script from `public/theme-init.js` so `script-src 'self'` works identically on Windows/Linux without `'unsafe-inline'`.
