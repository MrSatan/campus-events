# Phase 2 — Database Schema, Prisma 7, Redis & Seed Data

- **Branch**: `phase/2-database-redis`
- **Estimated Effort**: 1 Session
- **Prerequisites**: Phase 1 merged into `main`.
- **Required Reading**: `AGENTS.md`, `docs/database-schema.md`, `docs/architecture.md`.

---

## 1. Latest Docs to Verify Before Coding
- **Prisma `7.x`** (`prisma@7`, `@prisma/client@7`, `@prisma/adapter-pg`, `pg`):
  - `prisma.config.ts` structure with `defineConfig` & `env('DATABASE_URL')`
  - `generator client { provider = "prisma-client" }`
  - `PrismaPg` adapter initialization in `PrismaService`
- `ioredis` `6.x` connection lifecycle & error handling

---

## 2. Deliverables
1. **Prisma 7 Setup (`apps/api`)**:
   - `apps/api/prisma.config.ts` and `apps/api/prisma/schema.prisma` implementing `User`, `Event`, `Registration`, enums, and all indexes from `docs/database-schema.md`.
   - Initial SQL migration including custom SQL constraints:
     - **R4 Partial Unique Index**: `registrations_active_event_user_uidx` on `(event_id, user_id) WHERE status IN ('CONFIRMED', 'WAITLISTED')`.
     - Check constraints: `capacity >= 1` and `ends_at > starts_at`.
   - Global `PrismaModule` / `PrismaService` using `@prisma/adapter-pg` + clean `onModuleInit` / `onModuleDestroy`.
2. **Redis Core Module (`apps/api/src/core/redis`)**:
   - Global `RedisModule` + `RedisService` (`ioredis`) with injection token, graceful disconnect, and typed helper methods (`get`, `set`, `setNxEx`, `del`, `incr`, `ping`).
3. **Real Health Checks**:
   - Wire `HealthService` (`GET /api/health`) to verify live PostgreSQL (`SELECT 1`) AND Redis (`PING`), returning `200` when both are healthy and `503` otherwise.
4. **Repository Interfaces & Base Contracts**:
   - Define narrow repository interfaces + DI tokens (`USERS_REPOSITORY`, `EVENTS_REPOSITORY`, `REGISTRATIONS_REPOSITORY`) and transaction runner abstraction (`ITransactionManager` / Prisma interactive transaction helper with `lockEventRow(tx, eventId)`).
5. **Idempotent Seed Script (`apps/api/prisma/seed.ts`)**:
   - Seeds the 6 demo accounts (1 Admin, 2 Organizers, 3 Students) with Argon2/bcrypt hashes and 6 realistic Persian sample events covering normal, full/waitlisted (R2/R3), past/started (R5), and cancelled (R7) scenarios.
   - Root script `pnpm db:migrate` and `pnpm db:seed`.

---

## 3. Verification & Smoke Gate
- Start local PostgreSQL & Redis containers (via WSL Docker: `wsl bash -lc "cd /mnt/c/staff/ai/university-event && docker compose -f docker-compose.dev.yml up -d"`).
- Run migrations + seed twice in a row (verifying idempotency — zero duplicate records or errors).
- `pnpm test:smoke` passes with live PostgreSQL + Redis (`GET /api/health` returns `{ status: 'ok', db: 'up', redis: 'up' }`).
- Integration test confirms the R4 PostgreSQL partial unique index rejects a second active registration for the same `(event_id, user_id)` while allowing a new active registration after a `CANCELLED` one.

---

## 4. Self-Review, Logging & Merge
Follow `.agents/skills/phase-execution/SKILL.md`:
- Verify NO controller imports `PrismaService`; verify `prisma@7` pinned (no `8.0.0-rc`).
- Log any Prisma 7 / ESM gotchas in `AGENTS.md` §8.
- Update `PROMPTS.md`, `docs/ROADMAP.md`, and `README.md` (DB commands & demo accounts table), commit, merge `--no-ff` into `main`, re-run `pnpm test:smoke`.
