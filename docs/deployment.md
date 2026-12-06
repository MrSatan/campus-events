# Production Deployment Specification (Personal VPS & Domain)

> **Environment Policy**: This is an academic project. There is **NO staging environment**. The live deployment is **Production** on a personal Linux VPS with a personal domain, deployed automatically from `main` via GitHub Actions.

---

## 1. Production Topology (Docker Compose on Personal VPS)

```mermaid
flowchart LR
    Internet["HTTPS (443) / HTTP (80)<br/>https://your-domain.com"] --> Proxy["Nginx Reverse Proxy + TLS (Let's Encrypt)"]
    Proxy -->|"/ (Static SPA)"| WebDist["Built React 19 Bundle<br/>(Served by Nginx)"]
    Proxy -->|"/api/*"| Api["NestJS 12 Container<br/>(Port 3000 internal)"]
    Api --> PG[("PostgreSQL 16 Container<br/>Named Volume: pg_data")]
    Api --> Redis[("Redis 7 Container<br/>Named Volume: redis_data")]
```

### Container Stack (`deploy/docker-compose.prod.yml`)
1. **`web-nginx`** (built from `apps/web/Dockerfile` — multi-stage Node build → `nginx:alpine`):
   - Serves the static React SPA (`try_files $uri /index.html;`) with Gzip and immutable asset caching.
   - Proxies `/api/*` to `http://api:3000/api/*` preserving `X-Forwarded-For`, `X-Real-IP`, `Host`, and `X-Forwarded-Proto`.
   - Dynamically renders HTTP (`http.conf.template`) or automatic HTTPS + HTTP→HTTPS redirect (`https.conf.template`) via `/docker-entrypoint.d/40-render-nginx-conf.sh` using `APP_DOMAIN` from `.env` and mounted `/etc/letsencrypt` certificates (no domain hardcoded in Git), or sits behind host Nginx/Caddy.
2. **`api`** (built from `apps/api/Dockerfile` — multi-stage `pnpm` prune + Prisma generate + compiled NestJS):
   - Runs `prisma migrate deploy` on startup entrypoint (or pre-start step in deploy script) before booting `node dist/main.js`.
   - Exposes internal port `3000` only on the Docker network (never exposed publicly on host `0.0.0.0:3000`).
   - Built-in Docker `HEALTHCHECK` calling `GET http://localhost:3000/api/health`.
3. **`postgres`** (`postgres:16-alpine`):
   - Persistent Docker volume `pg_data`, internal network only, `pg_isready` healthcheck.
4. **`redis`** (`redis:7-alpine`):
   - Persistent volume `redis_data` with `--appendonly yes` and `requirepass`, internal network only.

---

## 2. Environment Variables & Secrets Hygiene

- **NEVER** commit `.env`, private keys, or real passwords to Git.
- Commit only `.env.example` (for local dev) and `deploy/.env.prod.example` (template for VPS).

### Required Production Environment Variables (`/opt/campus-events/.env` on VPS)
| Variable | Purpose |
| :--- | :--- |
| `NODE_ENV` | `production` |
| `APP_DOMAIN` | Personal domain (e.g., `events.example.com`) |
| `CORS_ORIGIN` | `https://events.example.com` |
| `DATABASE_URL` | `postgresql://campus:<strong-pw>@postgres:5432/campus_events` |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | PostgreSQL container credentials |
| `REDIS_URL` | `redis://:<strong-pw>@redis:6379` |
| `REDIS_PASSWORD` | Redis password |
| `JWT_ACCESS_SECRET` | 64-char random secret |
| `JWT_REFRESH_SECRET` | Distinct 64-char random secret |
| `JWT_ACCESS_TTL` | `15m` |
| `JWT_REFRESH_TTL` | `7d` |
| `SEED_DEMO_DATA` | `true` on initial deploy so instructor can immediately test with demo accounts |

---

## 3. GitHub Actions CI/CD Flow

### Workflow 1: `.github/workflows/ci.yml`
- Runs on every `push` and `pull_request`: Lint → Typecheck → Smoke Tests → Unit + Integration Tests (PG + Redis) → Build.

### Workflow 2: `.github/workflows/deploy.yml`
- Triggered automatically on `push` to `main` (only **after** CI job succeeds) or manual `workflow_dispatch`.
- Required **GitHub Repository Secrets**:
  - `VPS_HOST` — Server IP or domain
  - `VPS_USER` — Non-root deploy SSH user (in `docker` group)
  - `VPS_SSH_KEY` — Private ED25519 SSH key
  - `VPS_PORT` — SSH port (default `22`)
  - `VPS_APP_DIR` — Deployment path on VPS (e.g., `/opt/campus-events`)
- Deployment Steps on VPS over SSH:
  1. Auto-bootstrap Git repository on first deploy (`git init` + `remote` if `.git` is absent), then `git fetch origin main && git reset --hard origin/main` in `$VPS_APP_DIR` (preserving `.env`)
  2. `docker compose -f deploy/docker-compose.prod.yml --env-file .env build`
  3. `docker compose -f deploy/docker-compose.prod.yml --env-file .env up -d --remove-orphans --wait`
  4. Run `prisma migrate deploy` inside `api` container (and idempotent `seed` if enabled)
  5. Post-deploy **Live Smoke Check** (`deploy/smoke-check.sh` against `https://$APP_DOMAIN`, or `http://127.0.0.1` during initial pre-Certbot HTTP bootstrap) — fail the workflow if checks do not pass within 30 seconds!
  6. `docker image prune -f` to keep VPS disk clean.

---

## 4. One-Time VPS Bootstrap Checklist (Documented in `README.md`)
1. Install Docker Engine + Docker Compose plugin on VPS (`Ubuntu 22.04/24.04`).
2. Point DNS `A` record of personal domain to VPS IP.
3. Configure UFW firewall: allow `22` (SSH), `80` (HTTP), `443` (HTTPS) only.
4. Create `/opt/campus-events/.env` from `deploy/.env.prod.example` (no manual `git clone` required).
5. Add GitHub Actions secrets and trigger first CI/CD deploy (`main`).
6. Issue Let's Encrypt TLS certificate once via Certbot and restart `web-nginx`.
