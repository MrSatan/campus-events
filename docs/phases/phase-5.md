# Phase 5 — Registrations Engine, Business Rules R1–R7 & Concurrency

- **Branch**: `phase/5-registrations-rules`
- **Estimated Effort**: 1 Session
- **Prerequisites**: Phase 4 merged into `main`.
- **Required Reading**: `AGENTS.md`, `docs/database-schema.md` (§5), `docs/api-spec.md`, `docs/testing-strategy.md`.

---

## 1. Latest Docs to Verify Before Coding
- Prisma `7.x` interactive transactions (`$transaction(async (tx) => { ... }, { timeout, maxWait })`) and `$queryRaw` parameterized queries
- Handling PostgreSQL unique constraint error (`P2002`) defensively inside service layer

---

## 2. Deliverables
1. **Registrations Repository (`apps/api/src/modules/registrations/registrations.repository.ts`)**:
   - Implements `IRegistrationsRepository` (`REGISTRATIONS_REPOSITORY` token).
   - `lockEventRow(tx, eventId)` (`SELECT id FROM "events" WHERE id = $1 FOR UPDATE`).
   - `findActiveByEventAndUser`, `countConfirmed`, `create`, `markCancelled`, `findFirstWaitlisted` (`ORDER BY createdAt ASC, id ASC LIMIT 1`), `promoteToConfirmed`.
   - `getWaitlistPosition(eventId, registration)` in a single `COUNT(*)` query.
   - `findMyRegistrations(userId)` returning all active registrations (including those on **R7** cancelled events) + batch-computed waitlist positions in `≤ 2` SQL queries (zero N+1).
   - `findEventParticipants(eventId)` returning separated `confirmed` and FIFO-ordered `waitlisted` lists with student name/email/timestamps in a single query.
2. **Registrations Service (`apps/api/src/modules/registrations/registrations.service.ts`)**:
   - `registerForEvent(eventId, studentId)`:
     - Locked transaction enforcing **R7** (not cancelled), **R5** (not started), **R4** (no duplicate active registration), **R1** (capacity), **R2** (waitlist FIFO).
     - Invalidates public event catalog Redis cache version.
   - `cancelMyRegistration(eventId, studentId)`:
     - Locked transaction enforcing **R7** (not cancelled), **R5** (not started), existence check, marks `CANCELLED`, and executes **R3** (if cancelled registration was `CONFIRMED`, atomically promotes earliest `WAITLISTED` student to `CONFIRMED`).
     - Invalidates public event catalog Redis cache version.
   - `getMyEvents(studentId)`: Returns student's registrations including cancelled events with `event.status === 'CANCELLED'` (**R7**).
   - `getEventParticipants(eventId, organizerId)`: Verifies event ownership (`403 NOT_EVENT_OWNER` for other organizers), returns `confirmed` and FIFO `waitlisted` lists with 1-based positions.
3. **Registrations Controller (`apps/api/src/modules/registrations/registrations.controller.ts`)**:
   - `POST /api/events/:id/registrations` (`@Roles(Role.STUDENT)`, `@Idempotent()`, write rate limit)
   - `DELETE /api/events/:id/registrations/me` (`@Roles(Role.STUDENT)`, `@Idempotent()`, write rate limit)
   - `GET /api/registrations/me` (`@Roles(Role.STUDENT)`)
   - `GET /api/events/:id/participants` (`@Roles(Role.ORGANIZER)`)

---

## 3. Verification & Smoke Gate
- `pnpm test:smoke` passes.
- **Complete R1–R7 Automated Test Suite** (Unit + Real PG/Redis Integration):
  - **R1**: Capacity never exceeded.
  - **R1 Concurrency Stress Test**: `Promise.all` of **20 concurrent** student registrations for a `capacity = 5` event → **exactly 5 `CONFIRMED`** and **15 `WAITLISTED`**.
  - **R2**: Waitlisted students receive deterministic FIFO positions `#1, #2, #3`.
  - **R3**: Cancelling a `CONFIRMED` student promotes waitlist `#1` to `CONFIRMED` and moves `#2` to `#1`; cancelling a `WAITLISTED` student does NOT promote anyone.
  - **R4**: Duplicate registration by same student returns `409 ALREADY_REGISTERED` (both when confirmed and when waitlisted); simultaneous double-click yields 1 success + 1 conflict.
  - **R5**: Registering or cancelling after `startsAt` returns `409 EVENT_ALREADY_STARTED`.
  - **R7**: Cancelled event remains in Student's `GET /api/registrations/me` with `event.status = 'CANCELLED'`; registering/cancelling on it fails with `409 EVENT_CANCELLED`.
  - **Ownership**: Organizer B gets `403` on Organizer A's `/participants`.
  - **Idempotency**: Duplicate `POST /events/:id/registrations` with same `Idempotency-Key` replays original response without `409 ALREADY_REGISTERED` false error!
  - **N+1 Guard**: `GET /api/registrations/me` with 15 waitlisted/confirmed events uses `≤ 2` SQL queries.

---

## 4. Self-Review, Logging & Merge
Follow `.agents/skills/phase-execution/SKILL.md`:
- Audit every lock acquisition order to ensure zero deadlock possibility (always lock `Event` row first).
- Update `AGENTS.md` §8 if needed, append to `PROMPTS.md`, update `docs/ROADMAP.md`, commit, merge `--no-ff` into `main`, verify `pnpm test:smoke`.
