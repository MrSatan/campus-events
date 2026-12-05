# Phase 1 — Monorepo Foundation, Tooling & CI Infrastructure

- **Branch**: `phase/1-foundation`
- **Estimated Effort**: 1 Session
- **Prerequisites**: Phase 0 docs committed on `main` (init Git repo on `main` first if not yet initialized).
- **Required Reading**: `AGENTS.md`, `docs/architecture.md`, `docs/testing-strategy.md`.

---

## 1. Latest Docs to Verify Before Coding
- `pnpm` workspaces (`pnpm-workspace.yaml`)
- NestJS `12.x` ESM/Vitest project setup & Standard Schema support
- Vite `8.x` + React `19.x` + `@tailwindcss/vite` (`tailwindcss` `4.x`)
- Zod `4.x` API changes

---

## 2. Deliverables
1. **Git & Root Monorepo Config**:
   - Initialize Git (`main` branch), `.gitignore` (strictly ignoring `.env`, `node_modules`, `dist`, coverage, Playwright reports).
   - `pnpm-workspace.yaml` covering `apps/*` and `packages/*`.
   - Root `package.json` with unified scripts: `dev`, `build`, `lint`, `typecheck`, `test`, `test:smoke`, `test:unit`, `test:integration`.
   - Shared `tsconfig.base.json`, `oxlint` / Prettier config, `.env.example`.
2. **`packages/shared`**:
   - Domain enums (`Role`, `EventCategory`, `EventStatus`, `RegistrationStatus`) + Persian display labels.
   - Core Zod v4 schemas (`auth`, `event`, `registration`, `admin`) and shared domain error code constants (`ErrorCode`).
3. **`apps/api` (NestJS 12 Skeleton)**:
   - Modular bootstrap (`main.ts` with global `/api` prefix, CORS, cookie-parser, centralized `HttpExceptionFilter`, graceful shutdown).
   - Typed `ConfigModule` validated with Zod v4.
   - `HealthModule` (`GET /api/health` returning app status; DB/Redis probes wired cleanly with injectable indicators so Phase 2 plugs right in).
   - Vitest 5 configured for unit + smoke tests.
4. **`apps/web` (React 19 + Vite 8 + Tailwind v4 Skeleton)**:
   - `<html lang="fa" dir="rtl">`, `@fontsource-variable/vazirmatn`, `@tailwindcss/vite` CSS-first theme + `@custom-variant dark`.
   - Minimal App shell placeholder + Vitest + Testing Library setup.
5. **Local Dev Services & CI**:
   - `docker-compose.dev.yml` (PostgreSQL 16 + Redis 7 for local development).
   - `.github/workflows/ci.yml` (lint, typecheck, `test:smoke`, `test`, `build` with PG + Redis services).

---

## 3. Verification & Smoke Gate
- `pnpm lint && pnpm typecheck` passes cleanly.
- `pnpm test:smoke` passes:
  - API boots and `GET /api/health` returns `200`.
  - Web renders root landmark with `dir="rtl"` without runtime errors.
- `pnpm build` builds `packages/shared`, `apps/api`, and `apps/web` with zero errors.

---

## 4. Self-Review, Logging & Merge
Follow `.agents/skills/phase-execution/SKILL.md`:
- Review diff for clean configs, zero leaked secrets, strict TS settings.
- Record any NestJS 12 / Vite 8 / Tailwind v4 pitfalls in `AGENTS.md` §8.
- Append Phase 1 entry to `PROMPTS.md`, mark Phase 1 `Done` in `docs/ROADMAP.md`, commit, merge `--no-ff` into `main`, and re-run `pnpm test:smoke` on `main`.
