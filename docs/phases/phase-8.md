# Phase 8 — Production Deployment, CI/CD, Final Audit & Handover

- **Branch**: `phase/8-deploy-handover`
- **Estimated Effort**: 1 Session
- **Prerequisites**: Phase 7 merged into `main`; personal VPS & personal domain DNS ready.
- **Required Reading**: `AGENTS.md`, `docs/deployment.md`, `docs/ROADMAP.md`, `project.txt` (§10–§13).

---

## 1. Latest Docs to Verify Before Coding
- Multi-stage Docker builds for `pnpm` workspaces + Prisma 7 (`prisma generate` + `@prisma/adapter-pg` runtime deps)
- Nginx reverse proxy headers for SPA + `/api` + HttpOnly Secure cookies
- GitHub Actions `appleboy/ssh-action` (or native `openssh` SSH deploy) best practices

---

## 2. Deliverables
1. **Production Containerization**:
   - `apps/api/Dockerfile` (multi-stage build, non-root user, Prisma 7 client generated, `HEALTHCHECK` on `/api/health`).
   - `apps/web/Dockerfile` (multi-stage Vite production build → `nginx:alpine` serving static SPA + proxying `/api`).
   - `deploy/nginx/default.conf` (SPA fallback, `/api` proxy, security headers, Gzip, TLS config template for personal domain).
   - `deploy/docker-compose.prod.yml` (`web-nginx`, `api`, `postgres:16-alpine`, `redis:7-alpine` with named volumes, healthchecks, restart policies, internal network isolation).
   - `deploy/.env.prod.example` (complete documented template — zero real secrets).
   - `deploy/smoke-check.sh` (post-deploy HTTP check against live domain `/api/health` and `/`).
2. **Automated GitHub Actions Production Deployment (`.github/workflows/deploy.yml`)**:
   - Runs automatically on `push` to `main` (gated behind CI success) and supports `workflow_dispatch`.
   - Connects over SSH to personal VPS (`VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `VPS_PORT`, `VPS_APP_DIR`), pulls `main`, builds & restarts `docker-compose.prod.yml`, runs `prisma migrate deploy` (+ idempotent demo seed when enabled), runs live smoke check, and prunes dangling images.
3. **Final Documentation & Academic Handover (`project.txt` §10–§13)**:
   - Finalize `README.md` with:
     - Live application URL & architecture overview
     - Local setup, env vars guide, single test commands (`pnpm test:smoke`, `pnpm test`, `pnpm test:e2e`)
     - Complete **Demo Accounts** table (Student, Organizer, Admin)
     - VPS production deployment & GitHub Actions secrets guide
     - Explicit **AI-Assisted Development Disclosure** (tools used, what was generated vs reviewed/fixed)
   - Verify `AGENTS.md` and `PROMPTS.md` are complete, accurate, and cleanly formatted.
   - Verify no `.env` files, secrets, or sensitive credentials exist anywhere in Git history (`git log --stat`).
   - Remind user to add instructor (`sulaimany@gamil.com` / GitHub username provided by course) as Collaborator if repository is Private.

---

## 3. Verification & Final Rubric Audit
- `pnpm lint && pnpm typecheck && pnpm test:smoke && pnpm test && pnpm build` — all green.
- Docker production build test (`docker compose -f deploy/docker-compose.prod.yml config` validates cleanly; build & run check where Docker is available).
- Live production smoke check on personal domain:
  - `GET https://<domain>/api/health` → `200 OK` (`db: up`, `redis: up`)
  - Instructor walkthrough verified on live site (Student register/waitlist/cancel, Organizer create/participants, Admin role grant, Dark mode, Mobile & Laptop views).
- Full 100-point rubric checklist from `docs/ROADMAP.md` §3 verified.

---

## 4. Self-Review, Logging & Merge
Follow `.agents/skills/phase-execution/SKILL.md`:
- Audit Dockerfiles, Nginx security headers, secret hygiene, and `deploy.yml` failure handling.
- Append final Phase 8 entry to `PROMPTS.md`, mark all phases `Done` in `docs/ROADMAP.md`, commit, merge `--no-ff` into `main`, verify CI + live deployment green.
