# Phase 4 — Events Management & Public Catalog API

- **Branch**: `phase/4-events-api`
- **Estimated Effort**: 1 Session
- **Prerequisites**: Phase 3 merged into `main`.
- **Required Reading**: `AGENTS.md`, `docs/api-spec.md`, `docs/database-schema.md`, `docs/architecture.md`.

---

## 1. Latest Docs to Verify Before Coding
- Prisma `7.x` filtered `_count` relation queries and `groupBy` typing
- Redis versioned-cache pattern (`INCR events:public:ver`)

---

## 2. Deliverables
1. **Events Repository (`apps/api/src/modules/events/events.repository.ts`)**:
   - Implements `IEventsRepository` (`EVENTS_REPOSITORY` token).
   - Public upcoming query (`status = 'PUBLISHED' AND startsAt > now`) with title search (`contains`, `mode: 'insensitive'`), category filter, pagination, and filtered `_count` for `CONFIRMED` registrations — **zero N+1**.
   - Organizer `My Events` query returning events + grouped `CONFIRMED` & `WAITLISTED` counts via single `groupBy` — **zero N+1**.
   - Single-event detail query with `confirmedCount`, `remainingCapacity`, organizer info, and (when authenticated) current user's active registration + 1-query waitlist position.
2. **Events Service (`apps/api/src/modules/events/events.service.ts`)**:
   - `createEvent`: `ORGANIZER` creates event (`startsAt < endsAt`, `capacity >= 1`); invalidates public catalog cache version.
   - `updateEvent`: Runs in `$transaction` with `FOR UPDATE` lock on Event row; enforces **ownership** (`event.organizerId === actor.id` else `403 NOT_EVENT_OWNER`), rejects cancelled events (`409`), enforces **R6** (`newCapacity >= confirmedCount` else `409 CAPACITY_BELOW_CONFIRMED`), and auto-promotes FIFO waitlisted students if capacity increased; invalidates cache version.
   - `cancelEvent`: Enforces **ownership**, sets `status = 'CANCELLED', cancelledAt = now` (**R7**), rejects double-cancel (`409`), invalidates cache version.
   - `listPublicEvents`: Short-TTL (`20s`) Redis cache keyed by `events:public:v{ver}:{queryHash}` (for anonymous base list, cleanly merging user-specific registration overlay when authenticated so cached public data never leaks user state).
3. **Events Controller (`apps/api/src/modules/events/events.controller.ts`)**:
   - `GET /api/events` (Public / `OptionalJwtAuthGuard`)
   - `GET /api/events/mine` (`@Roles(Role.ORGANIZER)`)
   - `GET /api/events/:id` (Public / `OptionalJwtAuthGuard`)
   - `POST /api/events` (`@Roles(Role.ORGANIZER)`, `@Idempotent()`)
   - `PATCH /api/events/:id` (`@Roles(Role.ORGANIZER)`, `@Idempotent()`)
   - `PATCH /api/events/:id/cancel` (`@Roles(Role.ORGANIZER)`, `@Idempotent()`)

---

## 3. Verification & Smoke Gate
- `pnpm test:smoke` passes.
- Targeted Unit + Integration Tests:
  - Organizer creates, lists (`mine`), edits, and cancels own event.
  - Cross-organizer isolation: Organizer B gets `403 NOT_EVENT_OWNER` on edit & cancel of Organizer A's event.
  - Student blocked (`403`) from creating/editing/cancelling events.
  - **R6**: Reducing capacity below confirmed count fails with `409 CAPACITY_BELOW_CONFIRMED`; increasing capacity promotes waitlisted users in FIFO order.
  - **R7**: Cancelled event disappears from `GET /api/events` immediately (cache invalidated).
  - **N+1 Guard**: Listing 20 events executes `≤ 3` SQL queries.
  - Idempotency on `POST /api/events` prevents duplicate event creation on retry.

---

## 4. Self-Review, Logging & Merge
Follow `.agents/skills/phase-execution/SKILL.md`:
- Verify zero business logic in `EventsController`, zero N+1 queries, clean cache key isolation (never caching user-specific fields into shared public cache).
- Update `AGENTS.md` §8 if needed, append to `PROMPTS.md`, update `docs/ROADMAP.md`, commit, merge `--no-ff` into `main`, verify `pnpm test:smoke`.
