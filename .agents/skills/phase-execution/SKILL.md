---
name: phase-execution
description: >-
  Runbook for executing a single Campus Events project phase in its own Git branch,
  verifying latest library docs, testing (smoke-first), performing a mandatory
  self-review and fix pass, updating PROMPTS.md and AGENTS.md, and merging into main.
  Use at the start of every implementation phase session.
---

# Campus Events — Phase Execution Runbook

Execute **one phase per session** strictly following these steps:

## 1. Pre-Flight & Branching
1. Read `AGENTS.md`, `docs/ROADMAP.md`, and the target `docs/phases/phase-N-*.md` file completely.
2. Read any referenced specification doc (`docs/architecture.md`, `docs/database-schema.md`, `docs/api-spec.md`, `docs/ui-ux-accessibility.md`, `docs/testing-strategy.md`, `docs/deployment.md`).
3. Ensure working tree is clean on `main`, then create and switch to the phase branch:
   ```bash
   git checkout main
   git checkout -b phase/<N>-<slug>
   ```

## 2. Verify Latest Library Docs
- Before writing code against NestJS 12, Prisma 7, Tailwind v4, React 19, Zod v4, React Router 8, or Vitest 5, check official docs or installed TypeScript definitions (`node_modules/<pkg>`) for any unfamiliar API.
- Never guess API signatures from older major versions.

## 3. Implement Phase Deliverables
- Implement strictly what is scoped in `docs/phases/phase-N-*.md` (avoid scope creep).
- Enforce SOLID, Clean Code, strict Controller -> Service -> Repository layering, N+1 prevention, transactions/locks, idempotency, RBAC, responsive RTL UI, dark mode, and blind/deaf accessibility.

## 4. Verify (Smoke-First)
Run in order:
1. Typecheck & lint: `pnpm typecheck && pnpm lint`
2. Fast smoke tests: `pnpm test:smoke`
3. Phase-specific unit/integration/E2E tests: `pnpm test`
4. Production build check: `pnpm build`

## 5. Mandatory Self-Review & Fix Pass
Before committing/merging, inspect the full branch diff (`git diff main...HEAD`) against this checklist:
- [ ] **Architecture**: Controllers contain zero Prisma calls and zero business rules `R1`–`R7`.
- [ ] **SOLID & Clean Code**: Small cohesive functions/classes, clear naming, no dead code, no duplicated schemas/logic.
- [ ] **Database & Concurrency**: No N+1 queries; critical mutations use `$transaction` + `FOR UPDATE`; indexes match queries.
- [ ] **Idempotency & Redis**: Mutating endpoints handle `Idempotency-Key` cleanly; rate limits applied; cache invalidated on writes.
- [ ] **Security & RBAC**: Server-side auth + role + resource ownership enforced; no secrets or `.env` leaked.
- [ ] **Frontend (if touched)**: Mobile-first (`360px`) AND desktop (`1024px+`) layouts verified; dark mode contrast verified; keyboard/screen-reader landmarks & ARIA live regions present; zero audio-only cues.
- [ ] **Tests**: Smoke tests pass; no useless/redundant tests; all phase acceptance criteria covered.

Fix every issue found and re-run verification commands until green.

## 6. Document & Record Lessons
1. If any library pitfall, bug, or mistake occurred during this phase, append a concise 1–2 line bullet to **Section 8 (Known Pitfalls & Lessons Learned)** in `AGENTS.md`.
2. Append a structured entry to `PROMPTS.md` (prompt summary, goal, changes, self-review fixes, verification commands & results).
3. Mark the phase as `Done` in `docs/ROADMAP.md` and update `README.md` if commands/env vars/demo accounts changed.

## 7. Commit & Merge to `main`
1. Stage and commit using Conventional Commits (`feat(phase-N): ...`).
2. Switch to `main` and merge the phase branch cleanly:
   ```bash
   git checkout main
   git merge --no-ff phase/<N>-<slug> -m "merge: complete phase <N> (<slug>)"
   ```
3. Run `pnpm test:smoke` on `main` to confirm `main` stays 100% green.
4. Optionally delete the merged local branch (`git branch -d phase/<N>-<slug>`) or keep per preference.
