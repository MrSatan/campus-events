# Campus Events — Master Roadmap & Grading Traceability

## 1. Overview
- **Goal**: Design, implement, test, and deploy **Campus Events** (سامانه ثبت‌نام رویدادهای دانشگاه) using AI-assisted engineering practices.
- **Environments**: Local Development + **Production only** (personal VPS + personal domain via GitHub Actions). No staging environment.
- **Execution Cadence**: **8 focused phases**, executed **one phase per session**, each on its own branch (`phase/<N>-<slug>`), followed by mandatory self-review, fixes, `PROMPTS.md` logging, and merge into `main`.

---

## 2. Phase Tracker

| Phase | Branch | Scope Summary | Status | Guide |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 0** | `main` | Planning, `AGENTS.md`, skills, technical specs, phase guides, `PROMPTS.md`, `README.md` | **Done** | _(Current session)_ |
| **Phase 1** | `phase/1-foundation` | Git init, `pnpm` monorepo (`api`, `web`, `shared`), NestJS 12 + React 19/Vite 8/Tailwind v4 skeletons, Zod v4 shared package, local Docker Compose (PG + Redis), `/api/health`, smoke tests, GitHub Actions CI | **Done** | [phase-1.md](./phases/phase-1.md) |
| **Phase 2** | `phase/2-database-redis` | Prisma 7 (`prisma.config.ts`, `@prisma/adapter-pg`), `User`/`Event`/`Registration` migrations + R4 partial unique index, Redis module (`ioredis`), idempotent Persian seed data & demo accounts, repository interfaces | **Done** | [phase-2.md](./phases/phase-2.md) |
| **Phase 3** | `phase/3-auth-rbac-admin` | Auth (register/login/logout/refresh/me), JWT + Redis `jti` blocklist, RBAC guards (`STUDENT`/`ORGANIZER`/`ADMIN`), Redis `@nestjs/throttler`, Redis `IdempotencyInterceptor`, Admin user/role management API + tests | **Done** | [phase-3.md](./phases/phase-3.md) |
| **Phase 4** | `phase/4-events-api` | Events CRUD + ownership enforcement, public catalog (search, category filter, remaining capacity, zero N+1, short-TTL Redis cache + invalidation), Organizer My Events, **R6** & **R7** + tests | **Done** | [phase-4.md](./phases/phase-4.md) |
| **Phase 5** | `phase/5-registrations-rules` | Registrations engine with PostgreSQL `FOR UPDATE` transactions (**R1–R5, R7**), auto-promotion (**R3**), Student My Events, Organizer participants list (Confirmed + Waitlisted FIFO), Idempotency + **20-way concurrency test** | **Done** | [phase-5.md](./phases/phase-5.md) |
| **Phase 6** | `phase/6-web-foundation` | Persian RTL (`Vazirmatn`) design system, Tailwind v4 semantic Light/Dark tokens (FOUC-free), Radix UI accessible primitives, Mobile-first + Desktop/Laptop app shell, Auth pages, API client with `Idempotency-Key`, web smoke & a11y tests | **Done** | [phase-6.md](./phases/phase-6.md) |
| **Phase 7** | `phase/7-web-features` | Full Student, Organizer & Admin UI flows, responsive tables-to-cards, visual/text feedback for deaf users, screen-reader & keyboard audit, Testing Library + minimal Playwright E2E smoke & `axe-core` | **Done** | [phase-7.md](./phases/phase-7.md) |
| **Phase 8** | `phase/8-deploy-handover` | Production Dockerfiles, `deploy/docker-compose.prod.yml`, Nginx + TLS config, GitHub Actions SSH deploy (`deploy.yml`), live VPS verification, `README.md`/`PROMPTS.md` finalization & rubric audit | **Done** | [phase-8.md](./phases/phase-8.md) |

---

## 3. Evaluation Rubric Traceability (`project.txt` §13 — 100 Points)

| Evaluation Criterion | Weight | Where Fulfilled |
| :--- | :---: | :--- |
| Core features & functional correctness | 20 | Phases 3, 4, 5, 7 |
| Business rules `R1`–`R7` implementation & integrity | 20 | Phases 2, 4, 5 (verified by unit + integration + concurrency tests) |
| Software architecture, layering & access control | 15 | `AGENTS.md`, `docs/architecture.md`, Phases 1–5 (Controller → Service → Repository, server-side RBAC) |
| Automated tests & passing GitHub Actions CI | 15 | `docs/testing-strategy.md`, Phases 1–7 (`ci.yml`, smoke + R1–R7 + concurrency + Playwright smoke) |
| Live online deployment & inspectability | 10 | `docs/deployment.md`, Phase 8 (personal VPS + domain + seeded demo accounts) |
| Documentation & engineered AI coding evidence | 10 | `AGENTS.md`, `PROMPTS.md`, `README.md`, `docs/*`, `.agents/skills/phase-execution/SKILL.md` |
| Code quality, UI & UX (responsive, dark mode, a11y) | 10 | SOLID/Clean Code reviews every phase + Phases 6–7 (`docs/ui-ux-accessibility.md`) |
| **Total** | **100** | — |
