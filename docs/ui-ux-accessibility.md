# UI/UX, Responsive Layout, Dark Mode & Accessibility Specification

## 1. Visual Direction & Design System
- **Language & Direction**: Persian (`<html lang="fa" dir="rtl">`)
- **Typography**: `Vazirmatn` (variable font bundled locally via `@fontsource-variable/vazirmatn` so it works reliably offline/in Iran without blocked CDNs!).
  - Tabular numerals (`font-variant-numeric: tabular-nums`) for seat counts, waitlist numbers, dates, and tables.
  - Line-height `1.7` for Persian body copy; `1.3` for headings.
- **Aesthetic**: Clean, modern academic campus portal — crisp surface elevation, high legibility, academic Indigo/Cobalt primary accent, Emerald for Confirmed, Amber for Waitlisted, Rose for Cancelled/Error, Slate neutrals.
- **Styling Engine**: Tailwind CSS v4 (`@tailwindcss/vite`, CSS-first `@theme` + `@custom-variant dark (&:where(.dark, .dark *));`) + **Radix UI** accessible headless primitives (Dialog, Select, Tabs, DropdownMenu, Toast).

---

## 2. Semantic Color Tokens & Dark Mode

### Mode Switching (Zero FOUC)
- 3-way preference persisted in `localStorage` (`campus-events-theme`): `system` (default), `light`, `dark`.
- An inline blocking `<script>` in `index.html` applies `.dark` on `<html>` **before first paint** so dark-mode users never see a white flash.
- Accessible toggle button in top bar / sidebar with `aria-label` reflecting the current state («تغییر پوسته — حالت فعلی: تیره»).

### Semantic Surface & Contrast Tokens (WCAG 2.1 AA Guaranteed)
| Token | Light Mode | Dark Mode | Min Contrast |
| :--- | :--- | :--- | :---: |
| `--surface-canvas` | `#F8FAFC` | `#0B1120` | — |
| `--surface-card` | `#FFFFFF` | `#111827` | — |
| `--surface-muted` | `#F1F5F9` | `#1E293B` | — |
| `--text-primary` | `#0F172A` | `#F8FAFC` | `≥ 12:1` |
| `--text-secondary` | `#475569` | `#CBD5E1` | `≥ 5.5:1` |
| `--accent-primary` | `#2563EB` | `#60A5FA` | `≥ 4.5:1` |
| `--status-confirmed` | `#047857` / bg `#ECFDF5` | `#34D399` / bg `#064E3B/40` | `≥ 4.5:1` |
| `--status-waitlisted` | `#B45309` / bg `#FFFBEB` | `#FBBF24` / bg `#78350F/40` | `≥ 4.5:1` |
| `--status-cancelled` | `#BE123C` / bg `#FFF1F2` | `#FB7185` / bg `#881337/40` | `≥ 4.5:1` |
| `--focus-ring` | `#1D4ED8` (2px offset) | `#93C5FD` (2px offset) | `≥ 3:1` |

---

## 3. Responsive Architecture: Mobile-First + Dedicated Desktop/Laptop Layout

We explicitly design **two tailored layouts** rather than stretching a mobile layout to desktop:

### A. Mobile Layout (`360px` – `767px`, Mobile-First Default)
- **Top Header (`56px`)**: Brand mark, page title, Dark Mode toggle, Profile/Auth action.
- **Sticky Bottom Navigation Bar (`64px`, `safe-area-inset-bottom`)**: Role-aware 3–4 primary destinations (e.g., رویدادها، رویدادهای من، ایجاد رویداد / پنل مدیریت، حساب کاربری) with ≥44×44px touch targets + text labels (never icon-only!).
- **Events Catalog**: Search bar + horizontal scrollable category filter chips (or bottom-sheet filter drawer), single-column stacked cards showing title, category badge, date/time, location, remaining seats pill, and current status.
- **Event Detail**: Vertical flow with sticky bottom CTA bar (Register / Cancel + current status & waitlist position).
- **Organizer Participants & Admin Users**: Clean stacked mobile cards (NO horizontal scrolling tables on mobile!).

### B. Tablet (`768px` – `1023px`)
- 2-column event card grid, collapsible navigation drawer, spacious modals.

### C. Dedicated Laptop & Desktop Layout (`1024px+`)
- **Persistent RTL Right Sidebar (`260px`)**: Campus Events logo, role badge, structured vertical navigation with active indicators, user summary & logout, theme switcher.
- **Top Utility Bar**: Global search / breadcrumbs, quick role CTA («ایجاد رویداد جدید» for Organizer).
- **Events Catalog**: Inline desktop filter toolbar (search input + category pills + result count live region) above a balanced **3-column grid** (`max-w-7xl`).
- **Event Detail (Two-Column Split)**:
  - Right column (`8/12`): Hero metadata, description, date/time, location, organizer info.
  - Left column (`4/12`, `sticky top-6`): Registration Action Card showing live capacity progress bar, remaining seats, user's exact status badge (ثبت‌نام قطعی / نفر X در فهرست انتظار / ثبت‌نام نشده), and primary action button.
- **Organizer Participants & Admin Panel**: Full accessible semantic `<table>` with `<thead>`, `<th scope="col">`, sorting/filtering, tab switcher (`شرکت‌کنندگان قطعی` / `فهرست انتظار`), and inline role selector.

---

## 4. Accessibility — Blind & Low-Vision Users (Screen Readers & Keyboard)

Every page and component MUST satisfy:
1. **Landmarks & Skip Link**:
   - First focusable element on every page: `<a href="#main-content" class="sr-only focus:not-sr-only ...">پرش به محتوای اصلی</a>`.
   - Proper `<header>`, `<nav aria-label="...">`, `<main id="main-content" tabIndex={-1}>`, `<aside>`, `<footer>`.
2. **Heading & Document Titles**:
   - One `<h1>` per page, sequential `<h2>` → `<h3>` without skipping levels.
   - Dynamic `<title>` per route (e.g., `جزئیات رویداد | Campus Events`).
3. **100% Keyboard Operability**:
   - Every interactive control reachable via `Tab` / `Shift+Tab`, activated by `Enter`/`Space`, closed by `Escape`.
   - Distinct `:focus-visible` outline (`outline-2 outline-offset-2`) visible in both Light and Dark themes.
   - Radix UI handles focus trapping inside dialogs/sheets and restores focus to the trigger on close.
4. **Live Regions & Screen Reader Semantics**:
   - Dedicated `aria-live="polite" role="status"` announcer for: registration success, waitlist position updates, filter result count («۱۲ رویداد یافت شد»), theme switches.
   - `aria-live="assertive" role="alert"` for form/API errors and cancellation confirmations.
   - Every form input has a visible `<label htmlFor>`, `aria-invalid`, and `aria-describedby` pointing to its error message.
   - All decorative Lucide icons carry `aria-hidden="true"`. Icon-only buttons MUST have a descriptive Persian `aria-label`.
   - Semantic `<table>` with `<caption>` (can be `sr-only`) and `<th scope="col">`.

---

## 5. Accessibility — Deaf & Hard-of-Hearing Users

1. **Zero Audio-Only Dependency**: No notification, timer, error, or confirmation ever relies on sound.
2. **Multi-Modal Visual Feedback (Never Color Alone)**:
   - Every status badge combines **Icon + Clear Persian Text + Distinct Surface/Border**:
     - `CONFIRMED`: CheckCircle icon + «ثبت‌نام قطعی»
     - `WAITLISTED`: Clock icon + «فهرست انتظار (نفر ۳)»
     - `CANCELLED`: XCircle icon + «رویداد لغوشده»
     - `FULL`: Users icon + «تکمیل ظرفیت — ثبت‌نام در فهرست انتظار»
     - `STARTED`: CalendarOff icon + «رویداد آغاز شده است»
3. **Readable, Controllable Notifications**:
   - Toast messages stay visible at least `6s` (errors remain until dismissed), pause timers on mouse hover or keyboard focus, and always include a clearly labeled close button («بستن»).
4. **Visual State & Motion Safety**:
   - Loading states show clear visual skeletons + Persian text («در حال بارگذاری...») + `aria-busy="true"`.
   - All transitions/animations respect `@media (prefers-reduced-motion: reduce)`.
