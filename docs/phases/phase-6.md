# Phase 6 — Frontend Foundation, Design System, Dark Mode & Accessibility

- **Branch**: `phase/6-web-foundation`
- **Estimated Effort**: 1 Session
- **Prerequisites**: Phase 5 merged into `main`.
- **Required Reading**: `AGENTS.md`, `docs/ui-ux-accessibility.md`, `docs/api-spec.md`.

---

## 1. Latest Docs to Verify Before Coding
- Tailwind CSS `4.x` (`@tailwindcss/vite`, `@theme`, `@custom-variant dark`)
- React Router `8.x` routing & protected route patterns
- TanStack Query `5.x` (`QueryClient`, mutations, invalidations)
- Radix UI React primitives (`@radix-ui/react-dialog`, `select`, `tabs`, `dropdown-menu`, `toast`) with `dir="rtl"` support

---

## 2. Deliverables
1. **RTL Persian Typography & Design Tokens (`apps/web/src/styles/index.css`)**:
   - Load `@fontsource-variable/vazirmatn`, configure `tabular-nums`, line heights, semantic Light & Dark CSS variables meeting WCAG 2.1 AA contrast (`≥ 4.5:1` text, `≥ 3:1` controls/focus).
   - Zero-FOUC inline `<script>` in `apps/web/index.html` applying `.dark` from `localStorage` / `prefers-color-scheme`.
   - `@media (prefers-reduced-motion: reduce)` handling.
2. **Theme, Auth, API Client & Accessible Notification Infrastructure**:
   - `ThemeProvider` (3-way toggle: `system` / `light` / `dark` with accessible Persian labels).
   - `ApiClient` (`apps/web/src/lib/api-client.ts`): attaches `Authorization: Bearer`, automatically generates/sends UUIDv4 `Idempotency-Key` on mutating requests (reusable on retry), transparently handles single-flight `401` token refresh, parses unified backend error payloads into Persian messages.
   - `AuthProvider`: restores session on load, exposes `user`, `login`, `register`, `logout`, role helpers.
   - `LiveAnnouncer` + Accessible Toast system (Radix Toast + `aria-live="polite"` / `role="alert"`, visual icons + text, minimum 6s display, pause on hover/focus, dismiss button — zero audio dependency).
3. **Reusable Accessible UI Primitives (`apps/web/src/components/ui/`)**:
   - `Button`, `Input`, `Textarea`, `Select`, `Badge` (icon + text + semantic color — never color alone), `Card`, `Dialog`, `Tabs`, `Skeleton`, `EmptyState`, `ErrorAlert`.
   - Every primitive enforces `focus-visible`, ARIA labels, keyboard navigation, and `dir="rtl"`.
4. **Responsive Dual-Layout App Shell (`apps/web/src/components/layout/`)**:
   - Skip-to-content link («پرش به محتوای اصلی») + semantic `<header>`, `<nav>`, `<main id="main-content">`, `<aside>`.
   - **Mobile-first (`< 1024px`)**: compact top bar + sticky bottom navigation bar (`≥ 44×44px` touch targets, role-aware items with text labels).
   - **Desktop/Laptop (`≥ 1024px`)**: persistent RTL right sidebar (`260px`) + top utility header.
5. **Auth Pages & Protected Route Guards**:
   - `/login` and `/register` pages using shared Zod v4 schemas from `packages/shared`, visible `<label>`, `aria-invalid`, `aria-describedby`, demo-account quick hint (optional collapsible note for dev/testing).
   - Route guards: `RequireAuth`, `RequireRole` (clean Persian 403 screen if unauthorized).

---

## 3. Verification & Smoke Gate
- `pnpm --filter web test:smoke` passes:
  - App renders with `dir="rtl"`, Skip link, `<main>` landmark, navigation landmarks.
  - Dark mode toggle updates `document.documentElement.classList` and persists in `localStorage`.
  - Login & Register forms validate with shared Zod schemas and expose accessible error alerts (`role="alert"`).
- `pnpm test:smoke && pnpm build` passes cleanly.

---

## 4. Self-Review, Logging & Merge
Follow `.agents/skills/phase-execution/SKILL.md`:
- Audit contrast tokens in both Light and Dark mode, keyboard tab order, RTL icon/spacing alignment (`ms-`/`me-`/`ps-`/`pe-` logical properties instead of hardcoded `ml-`/`mr-`!).
- Record any Tailwind v4 / Radix RTL / React Router 8 pitfalls in `AGENTS.md` §8.
- Append to `PROMPTS.md`, update `docs/ROADMAP.md`, commit, merge `--no-ff` into `main`, verify `pnpm test:smoke`.
