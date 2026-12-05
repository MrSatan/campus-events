# Phase 3 — Authentication, RBAC, Rate Limiting, Idempotency & Admin API

- **Branch**: `phase/3-auth-rbac-admin`
- **Estimated Effort**: 1 Session
- **Prerequisites**: Phase 2 merged into `main`.
- **Required Reading**: `AGENTS.md`, `docs/api-spec.md`, `docs/architecture.md`, `docs/testing-strategy.md`.

---

## 1. Latest Docs to Verify Before Coding
- `@nestjs/throttler` `6.x` custom Redis storage adapter
- `@nestjs/jwt` (NestJS 12 compatible) & password hashing (`argon2` or `bcryptjs`)
- NestJS 12 Standard Schema / Zod validation decorator or global pipe

---

## 2. Deliverables
1. **Cross-Cutting Security & Reliability Infrastructure (`apps/api/src/core` & `common`)**:
   - **Redis-backed Rate Limiting**: Global `@nestjs/throttler` with Redis storage (`100/min` default, `10/min` on auth endpoints, `20/min` on write endpoints).
   - **Redis-backed `IdempotencyInterceptor` + `@Idempotent()` decorator**: Scoped by `userId + method + route + key`, atomic `NX EX` lock (`409` on in-flight), payload SHA-256 hash check (`422` on mismatch), 24h replay (`Idempotent-Replayed: true`), deletes key on 5xx.
   - **Guards & Decorators**: `JwtAuthGuard`, `OptionalJwtAuthGuard`, `RolesGuard`, `@Roles(...)`, `@CurrentUser()`.
2. **Users Module (`apps/api/src/modules/users`)**:
   - `UsersRepository` (Prisma) behind `USERS_REPOSITORY` token, never returning `passwordHash` in public DTOs.
3. **Auth Module (`apps/api/src/modules/auth`)**:
   - `POST /api/auth/register` (always assigns `STUDENT` role, `409 EMAIL_ALREADY_EXISTS` on duplicate).
   - `POST /api/auth/login` (verifies hash, issues 15m Access JWT + 7d HttpOnly Refresh cookie, stores refresh `jti` in Redis).
   - `POST /api/auth/refresh` (validates & rotates refresh `jti` in Redis).
   - `POST /api/auth/logout` (deletes refresh `jti` + blocklists access token `jti` in Redis for remaining TTL, clears cookie).
   - `GET /api/auth/me` (returns sanitized user profile).
4. **Admin Module (`apps/api/src/modules/admin`)**:
   - Strictly `@Roles(Role.ADMIN)`.
   - `GET /api/admin/users` (paginated, search by name/email, filter by role, system summary stats — zero N+1).
   - `PATCH /api/admin/users/:id/role` (`@Idempotent()`, updates user's single role, forbids admin self-demotion `409 CANNOT_CHANGE_OWN_ROLE`).

---

## 3. Verification & Smoke Gate
- `pnpm test:smoke` passes (health + login + `/auth/me`).
- Targeted integration tests (real PG + Redis):
  - Register, login, refresh, logout (and verify access token returns `401 TOKEN_REVOKED` immediately after logout).
  - RBAC matrix: Student & Organizer blocked (`403`) from `/api/admin/*`; Admin succeeds.
  - Admin role promotion (`STUDENT` → `ORGANIZER`) works and self-role-change is rejected (`409`).
  - Idempotency replay (`Idempotent-Replayed: true`) and payload mismatch (`422`).
  - Rate limiting triggers `429` on burst login attempts.

---

## 4. Self-Review, Logging & Merge
Follow `.agents/skills/phase-execution/SKILL.md`:
- Verify SRP (`AuthService` vs `TokenService` vs `PasswordService`), zero Prisma calls in controllers, no password hashes leaked in any serializer.
- Update `AGENTS.md` §8 if needed, append to `PROMPTS.md`, update `docs/ROADMAP.md`, commit, merge `--no-ff` into `main`, verify `pnpm test:smoke`.
