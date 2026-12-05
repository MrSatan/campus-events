# Phase 7 — Frontend Features: Student, Organizer & Admin Flows

- **Branch**: `phase/7-web-features`
- **Estimated Effort**: 1 Session
- **Prerequisites**: Phase 6 merged into `main`.
- **Required Reading**: `AGENTS.md`, `docs/ui-ux-accessibility.md`, `docs/api-spec.md`, `docs/testing-strategy.md`.

---

## 1. Latest Docs to Verify Before Coding
- TanStack Query `5.x` cache invalidation & query key factories
- Playwright `1.65.x` + `@axe-core/playwright` minimal E2E smoke & accessibility testing

---

## 2. Deliverables
> **Reminder**: Zero business rules `R1`–`R7` in React components — always rely on server responses and shared Zod schemas.

1. **Public & Student Flows (`apps/web/src/features/events` & `my-events`)**:
   - **Events Catalog (`/`)**:
     - Search by title (debounced) + category filter pills (horizontal scroll / filter sheet on mobile; inline toolbar on desktop).
     - Live result count announcement (`aria-live="polite"`).
     - Responsive grid (1-col mobile → 2-col tablet → 3-col laptop/desktop) showing category, Persian formatted date/time, location, remaining seats (`ظرفیت باقی‌مانده: X از Y` or `تکمیل ظرفیت — ثبت‌نام در فهرست انتظار`), and current user status badge.
   - **Event Detail (`/events/:id`)**:
     - Dedicated 2-column split on desktop (details + sticky registration card) and sticky bottom CTA bar on mobile.
     - Displays exact server status: «ثبت‌نام قطعی», «فهرست انتظار — نفر X», «رویداد لغوشده», «رویداد آغاز شده است», or «ثبت‌نام نشده».
     - Register & Cancel buttons (with accessible confirmation dialog for cancellation, clear loading state, `Idempotency-Key`, and visual + screen-reader toast announcement).
   - **Student My Events (`/my-events`)**:
     - Shows all registered events with status badges (Confirmed, Waitlisted #N, and **R7** «لغوشده» events preserved clearly with icon + badge + explanatory note).
2. **Organizer Flows (`apps/web/src/features/organizer`)**:
   - **Organizer Dashboard / My Events (`/organizer/events`)**: List of own events with confirmed & waitlisted counts, status badges, quick actions (Edit, Participants, Cancel with confirmation dialog).
   - **Create & Edit Event (`/organizer/events/new`, `/organizer/events/:id/edit`)**:
     - Shared Zod v4 validation (title, description, category, start/end date-time, location, capacity).
     - Clear accessible display of **R6** errors (e.g., reducing capacity below confirmed count).
   - **Participants View (`/organizer/events/:id/participants`)**:
     - Accessible Radix `Tabs`: «شرکت‌کنندگان قطعی (N)» and «فهرست انتظار به ترتیب ثبت‌نام (M)».
     - Semantic `<table>` on laptop/desktop, stacked accessible cards on mobile.
3. **Admin Panel (`apps/web/src/features/admin`)**:
   - **User Management (`/admin/users`)**:
     - Summary KPI cards (total users, organizers, students), search by name/email, role filter.
     - Desktop semantic `<table>` / Mobile cards with accessible role selector (`STUDENT` / `ORGANIZER` / `ADMIN`), confirmation & live status feedback, own-account role selector disabled with clear visual tooltip/hint.
4. **Targeted Tests & E2E + Accessibility Verification**:
   - Vitest + Testing Library tests for key UI flows (catalog search/filter, registration/waitlist status badges, R7 cancelled display, dark mode).
   - Minimal Playwright E2E smoke suite (`pnpm test:e2e`):
     - Student registers on full event (sees waitlist position) & cancels.
     - Organizer creates event & views participants.
     - Admin promotes a student to organizer.
     - `@axe-core/playwright` check verifying **0 critical/serious WCAG violations** in both **Light & Dark** modes across **Mobile (390×844)** and **Laptop (1280×800)** viewports.

---

## 3. Verification & Smoke Gate
- `pnpm lint && pnpm typecheck` passes.
- `pnpm test:smoke && pnpm test` passes.
- `pnpm test:e2e` passes (including `axe-core` Light/Dark + Mobile/Desktop checks).

---

## 4. Self-Review, Logging & Merge
Follow `.agents/skills/phase-execution/SKILL.md`:
- Verify mobile (360–390px) AND laptop (1280px+) layouts, zero horizontal overflow, dark mode legibility, keyboard-only walkthrough, and deaf-friendly visual-only alerts.
- Update `AGENTS.md` §8 if needed, append to `PROMPTS.md`, update `docs/ROADMAP.md`, commit, merge `--no-ff` into `main`, verify `pnpm test:smoke`.
