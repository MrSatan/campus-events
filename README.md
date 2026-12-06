# Campus Events — سامانه ثبت‌نام رویدادهای دانشگاه

> پروژه دانشگاهی طراحی، پیاده‌سازی، آزمون و استقرار سامانه یکپارچه ثبت‌نام رویدادهای دانشگاه با رویکرد **AI-Assisted Software Engineering**.

---

## لینک برنامه مستقرشده (Live Application)

- **آدرس سامانه (Production)**: `https://<your-domain>` _(پس از ست کردن رکورد DNS دامنه شخصی و افزودن Secretهای VPS در مخزن گیت‌هاب، به‌صورت خودکار از طریق `.github/workflows/deploy.yml` مستقر می‌شود)_
- **نقطه پایانی بررسی سلامت (Health Check)**: `https://<your-domain>/api/health` → پاسخ `200 OK` با وضعیت `db: up` و `redis: up`
- **یادآوری تحویل دانشگاهی**: در صورت Private بودن مخزن GitHub، حساب مدرس (`sulaimany@gamil.com` / نام کاربری اعلام‌شده در درس) را به‌عنوان **Collaborator** به مخزن اضافه کنید.

---

## نمای کلی معماری و ویژگی‌های کلیدی

### نقش‌ها و قابلیت‌های سامانه (هر کاربر دقیقاً یک نقش)
- **دانشجو (`STUDENT`)**: جست‌وجو و فیلتر رویدادهای پیش‌رو، مشاهده ظرفیت باقی‌مانده، ثبت‌نام/لغو ثبت‌نام، مشاهده جایگاه در فهرست انتظار (FIFO)، و مدیریت صفحه «رویدادهای من».
- **برگزارکننده (`ORGANIZER`)**: ایجاد، ویرایش و لغو رویدادهای متعلق به خود (`403 NOT_EVENT_OWNER` برای رویداد دیگران)، مشاهده فهرست شرکت‌کنندگان قطعی و فهرست انتظار به ترتیب ثبت‌نام.
- **مدیر سامانه (`ADMIN`)**: مشاهده آمار سامانه، جست‌وجو و فیلتر کاربران، اعطا/تغییر نقش به برگزارکننده یا دانشجو با محافظت از نقش حساب خود مدیر (`409 CANNOT_CHANGE_OWN_ROLE`).

### قواعد کسب‌وکار (`R1` تا `R7`) با تضمین هم‌زمانی
- `R1` محدودیت ظرفیت با قفل سطح سطر PostgreSQL (`SELECT ... FOR UPDATE`) در تراکنش اتمیک
- `R2` ثبت خودکار در فهرست انتظار (`WAITLISTED`) به‌ترتیب FIFO پس از تکمیل ظرفیت
- `R3` ارتقای خودکار نفر اول فهرست انتظار پس از لغو ثبت‌نام قطعی
- `R4` جلوگیری از ثبت‌نام تکراری فعال در لایه سرویس + ایندکس یکتای جزئی PostgreSQL (`registrations_active_event_user_uidx`)
- `R5` منع ثبت‌نام و لغو پس از زمان شروع رویداد (`409 Conflict`)
- `R6` منع کاهش ظرفیت کمتر از تعداد شرکت‌کنندگان قطعی فعلی + ارتقای خودکار FIFO هنگام افزایش ظرفیت
- `R7` حذف فوری رویداد لغوشده از کاتالوگ عمومی و حفظ آن با نشان «لغوشده» در «رویدادهای من»

### استک فنی و مهندسی کیفیت
- **Monorepo (`pnpm` workspaces)**:
  - `apps/api`: NestJS 12 ماژولار با لایه‌بندی سخت‌گیرانه `Controller → Service → Repository`، Prisma 7 (`@prisma/adapter-pg`)، `ioredis`، `@nestjs/throttler` توزیع‌شده، `IdempotencyInterceptor`، و `TRUST_PROXY` پشت Nginx.
  - `apps/web`: React 19 + Vite 8 + Tailwind CSS v4 + Radix UI + TanStack Query 5 + React Router 8، رابط کاربری فارسی (`<html lang="fa" dir="rtl">`) با فونت محلی `Vazirmatn`، طراحی **Mobile-first** (`360px+`) + چیدمان اختصاصی **Desktop/Laptop** (`1024px+`)، **Dark Mode** بدون چشمک (`/theme-init.js`) و دسترس‌پذیری **WCAG 2.1 AA** برای کاربران **نابینا** و **ناشنوا** (بدون هیچ تکیه بر صدای هشدار).
  - `packages/shared`: اسکیماهای مشترک Zod v4، enumها، کدهای خطای استاندارد و DTOهای تایپ‌شده.

```mermaid
flowchart LR
    User["کاربر (Browser / Mobile)"] -->|"HTTPS (443) / HTTP (80)"| Nginx["web-nginx (Nginx Alpine + TLS + Security Headers)"]
    Nginx -->|"/ (SPA Fallback + Gzip)"| Static["React 19 Production Dist"]
    Nginx -->|"/api/* (Proxy + X-Forwarded-For)"| Api["api (NestJS 12 + Prisma 7)"]
    Api -->|"backend_net (internal)"| PG[("PostgreSQL 16 (pg_data)")]
    Api -->|"backend_net (internal)"| Redis[("Redis 7 (redis_data)")]
```

---

## حساب‌های کاربری آزمایشی (Demo Accounts)

> این حساب‌ها به‌صورت خودکار و idempotent توسط اسکریپت `seed` ایجاد می‌شوند (رمزهای عبور صرفاً برای ارزیابی آزمایشی هستند):

| نقش | ایمیل | رمز عبور | توضیحات |
| :--- | :--- | :--- | :--- |
| مدیر سامانه (`ADMIN`) | `admin@campus.local` | `Admin@1234` | دسترسی کامل به پنل مدیریت کاربران (`/admin/users`) |
| برگزارکننده ۱ (`ORGANIZER`) | `organizer1@campus.local` | `Organizer@1234` | مالک رویدادهای نمونه انجمن کامپیوتر (شامل رویداد تکمیل‌ظرفیت با لیست انتظار) |
| برگزارکننده ۲ (`ORGANIZER`) | `organizer2@campus.local` | `Organizer@1234` | برای تست تفکیک مالکیت رویدادها (`403 NOT_EVENT_OWNER`) |
| دانشجو ۱ (`STUDENT`) | `student1@campus.local` | `Student@1234` | دارای ثبت‌نام قطعی و یک رویداد لغوشده در «رویدادهای من» (`R7`) |
| دانشجو ۲ (`STUDENT`) | `student2@campus.local` | `Student@1234` | دارای ثبت‌نام قطعی در رویداد تکمیل‌ظرفیت |
| دانشجو ۳ (`STUDENT`) | `student3@campus.local` | `Student@1234` | قرارگرفته در فهرست انتظار (`R2` / `R3`) |

---

## راهنمای نصب و اجرای محلی (Local Development)

### پیش‌نیازها
- Node.js `24.x` (حداقل `22.12+`)
- `pnpm` `11.x`
- Docker + Docker Compose (در ویندوز در صورت نصب داخل WSL، دستورها از طریق `wsl` اجرا می‌شوند)

### متغیرهای محیطی محلی (`.env.example`)

| متغیر | مقدار نمونه محلی | کاربرد |
| :--- | :--- | :--- |
| `NODE_ENV` | `development` | محیط اجرا (`development` / `test` / `production`) |
| `PORT` | `3000` | پورت سرویس NestJS |
| `CORS_ORIGIN` | `http://localhost:5173` | دامنه‌های مجاز CORS (در Production برابر آدرس `https://<domain>`) |
| `TRUST_PROXY` | `false` | فعال‌سازی `trust proxy` در Express (`1` پشت Nginx در Production) |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | `campus` / `campus_dev_pw` / `campus_events` | مشخصات PostgreSQL محلی (`POSTGRES_PORT` اختیاری برای تغییر پورت میزبان) |
| `DATABASE_URL` | `postgresql://campus:campus_dev_pw@localhost:5432/campus_events` | رشته اتصال Prisma 7 و `pg` |
| `REDIS_URL` | `redis://localhost:6379` | رشته اتصال Redis (`REDIS_PORT` اختیاری در `docker-compose.dev.yml`) |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | کلیدهای محلی آزمایشی | کلیدهای امضای JWT (در Production اجباری ≥ ۳۲/۶۴ کاراکتر تصادفی) |
| `JWT_ACCESS_TTL` / `JWT_REFRESH_TTL` | `15m` / `7d` | مدت اعتبار توکن دسترسی و تمدید |
| `VITE_API_BASE_URL` | `/api` | مسیر پایه API در کلاینت وب |

### گام‌های اجرا
```bash
# 1. کپی فایل متغیرهای محیطی (هرگز .env را در گیت کامیت نکنید)
cp .env.example .env

# 2. اجرای سرویس‌های محلی PostgreSQL و Redis
docker compose -f docker-compose.dev.yml up -d
# (در ویندوز با Docker داخل WSL:)
# wsl bash -lc "cd /mnt/c/staff/ai/university-event && docker compose -f docker-compose.dev.yml up -d"

# 3. نصب وابستگی‌ها
pnpm install

# 4. اجرای مایگریشن‌ها و داده‌های نمونه
pnpm db:migrate
pnpm db:seed

# 5. اجرای هم‌زمان بک‌اند و فرانت‌اند در حالت توسعه
pnpm dev
```

---

## راهنمای اجرای تست‌ها و بررسی کیفیت

```bash
# بررسی قالب‌بندی، لینت (صفر هشدار) و تایپ‌چک
pnpm format:check && pnpm lint && pnpm typecheck

# اجرای سریع تست‌های Smoke (اولین دروازه اطمینان)
pnpm test:smoke

# اجرای کامل تست‌های خودکار (Smoke + Unit + Integration + R1-R7 + Concurrency)
pnpm test

# اجرای تست‌های E2E و بررسی دسترس‌پذیری WCAG 2.1 AA (Playwright + axe-core)
pnpm test:e2e

# بررسی بیلد تولیدی هر سه بسته
pnpm build
```

---

## استقرار در Production روی VPS شخصی و CI/CD

این پروژه تنها یک محیط **Production** (بدون Staging) دارد که با `deploy/docker-compose.prod.yml` اجرا و به‌صورت خودکار پس از موفقیت `CI` روی `main` توسط `.github/workflows/deploy.yml` مستقر می‌شود.

### ۱. راه‌اندازی اولیه روی VPS (یک‌بار)
1. **نصب Docker Engine و Docker Compose plugin** روی سرور لینوکس (Ubuntu 22.04/24.04).
2. **تنظیم DNS و فایروال**: رکورد `A` دامنه شخصی را به IP سرور متصل کنید و در `ufw` تنها پورت‌های `22` (SSH)، `80` (HTTP) و `443` (HTTPS) را باز بگذارید.
3. **دریافت کد و ساخت `.env` تولیدی**:
   ```bash
   sudo mkdir -p /opt/campus-events && sudo chown "$USER":"$USER" /opt/campus-events
   git clone <REPO_URL> /opt/campus-events
   cd /opt/campus-events
   cp deploy/.env.prod.example .env
   ```
   سپس مقادیر واقعی زیر را در `/opt/campus-events/.env` تنظیم کنید:
   - `APP_DOMAIN=<your-domain>` و `CORS_ORIGIN=https://<your-domain>`
   - گذرواژه‌های قوی برای `POSTGRES_PASSWORD` و `REDIS_PASSWORD` (هم‌خوان در `DATABASE_URL` و `REDIS_URL`)
   - دو کلید مجزای ۶۴ کاراکتری برای `JWT_ACCESS_SECRET` و `JWT_REFRESH_SECRET` (با `openssl rand -hex 32`)
   - `SEED_DEMO_DATA=true` در اولین استقرار (تا حساب‌های آزمایشی برای ارزیابی ساخته شوند؛ پس از استقرار اول می‌توانید به `false` تغییر دهید).
4. **فعال‌سازی HTTPS (انتخاب یکی از دو روش)**:
   - **روش الف — Certbot روی همین کانتینر Nginx (توصیه‌شده؛ بدون هاردکد کردن دامنه در Git)**:
     ابتدا کانتینر را با `LETSENCRYPT_DIR=./nginx/certs` در حالت HTTP بالا بیاورید تا چالش ACME پاسخ داده شود، سپس گواهی Let's Encrypt بگیرید:
     ```bash
     docker compose -f deploy/docker-compose.prod.yml --env-file .env up -d --build --wait
     sudo certbot certonly --webroot -w /opt/campus-events/deploy/certbot-www -d <your-domain>
     ```
     سپس `LETSENCRYPT_DIR=/etc/letsencrypt` را در `/opt/campus-events/.env` تنظیم کرده و سرویس `web-nginx` را بازسازی/راه‌اندازی کنید؛ اسکریپت `/docker-entrypoint.d/40-render-nginx-conf.sh` به‌طور خودکار وجود گواهی را برای `APP_DOMAIN` تشخیص داده و HTTPS (`443` + HSTS + ریدایرکت `HTTP → HTTPS`) را فعال می‌کند (و در دیپلوی‌های بعدی GitHub Actions نیز حفظ می‌شود):
     ```bash
     docker compose -f deploy/docker-compose.prod.yml --env-file .env up -d --force-recreate --wait web-nginx
     ```
   - **روش ب — Proxy/TLS روی میزبان (Caddy یا Nginx میزبان)**: در `.env` هر دو پورت کانتینر را به لوکال‌هاست محدود کنید (`HTTP_PORT=127.0.0.1:8080` و `HTTPS_PORT=127.0.0.1:8443`)، مقدار `TRUST_PROXY=2` بگذارید و Proxy میزبان را به `http://127.0.0.1:8080` متصل کنید.
5. **راستی‌آزمایی دستی استقرار و Smoke Check**:
   ```bash
   docker compose -f deploy/docker-compose.prod.yml --env-file .env up -d --build --wait
   bash deploy/smoke-check.sh https://<your-domain> 30
   ```

### ۲. Secretهای مورد نیاز در GitHub Actions (`Settings → Secrets and variables → Actions`)
| نام Secret | توضیح |
| :--- | :--- |
| `VPS_HOST` | آدرس IP یا دامنه سرور VPS |
| `VPS_USER` | نام کاربری SSH دارای دسترسی Docker (عضو گروه `docker`) |
| `VPS_SSH_KEY` | کلید خصوصی SSH (مثلاً ED25519 بدون Passphrase برای اتوماسیون) |
| `VPS_PORT` | پورت SSH (پیش‌فرض `22` در صورت تنظیم‌نشدن) |
| `VPS_APP_DIR` | مسیر پروژه روی VPS (مثلاً `/opt/campus-events`) |

ورک‌فلو [deploy.yml](./.github/workflows/deploy.yml) پس از پاس شدن کامل [ci.yml](./.github/workflows/ci.yml) روی برنچ `main` (و همچنین به‌صورت دستی با `workflow_dispatch` همراه با گزینه `seed_demo`) کد را روی VPS به‌روزرسانی، ایمیج‌ها را بیلد، سرویس‌ها را راه‌اندازی، مایگریشن‌ها و در صورت نیاز `seed` را اجرا، اسکریپت `deploy/smoke-check.sh` را بررسی و ایمیج‌های بلااستفاده را پاک‌سازی می‌کند.

---

## مستندات معماری و برنامه‌ریزی

- [AGENTS.md](./AGENTS.md) — دستورالعمل معماری، استانداردها و خطاهای ثبت‌شده برای Coding Agent
- [PROMPTS.md](./PROMPTS.md) — تاریخچه کامل دستورهای اصلی و گزارش‌های بازبینی و اصلاح در ۸ فاز
- [docs/ROADMAP.md](./docs/ROADMAP.md) — نقشه راه ۸ فازی و نگاشت به معیارهای ارزیابی ۱۰۰ امتیازی
- [docs/architecture.md](./docs/architecture.md) — معماری Monorepo، لایه‌بندی، Redis، Idempotency و N+1
- [docs/database-schema.md](./docs/database-schema.md) — مدل داده، Prisma 7، ایندکس‌ها و تراکنش‌های قفل‌دار
- [docs/api-spec.md](./docs/api-spec.md) — قرارداد REST API، احراز هویت و RBAC
- [docs/ui-ux-accessibility.md](./docs/ui-ux-accessibility.md) — سیستم طراحی RTL، حالت شب و دسترس‌پذیری نابینایان/ناشنوایان
- [docs/testing-strategy.md](./docs/testing-strategy.md) — استراتژی تست Smoke-first و پوشش `R1`–`R7`
- [docs/deployment.md](./docs/deployment.md) — مشخصات استقرار Production روی سرور شخصی

---

## شفاف‌سازی استفاده از ابزارهای هوش مصنوعی (AI-Assisted Development Disclosure)

- **ابزار AI مورد استفاده**: **Google Antigravity (Coding Agent)** به‌همراه تعریف دستورالعمل مهندسی در [AGENTS.md](./AGENTS.md) و اسکیل اجرایی [.agents/skills/phase-execution/SKILL.md](./.agents/skills/phase-execution/SKILL.md).
- **چه بخش‌هایی توسط AI تولید شد**:
  - تدوین مستندات طراحی و فازبندی (`docs/*`)، اسکلت Monorepo (`pnpm` workspaces)، اسکیمای Prisma 7 و مایگریشن‌ها، ماژول‌های NestJS 12 (`auth`, `users`, `events`, `registrations`, `admin`, `health`)، رابط کاربری React 19 + Tailwind v4 + Radix UI، مجموعه تست‌های Vitest/Supertest/Playwright و پیکربندی Docker/Nginx/GitHub Actions.
- **چه بخش‌هایی در بازبینی مهندسی بررسی، تست و اصلاح شد**:
  - در پایان هر یک از ۸ فاز، خروجی Agent با تست‌های خودکار، ممیزی دستی diff و بررسی مستندات کتابخانه‌ها بازبینی و اصلاح شد؛ از جمله: پین‌کردن `prisma@7` و تطبیق ESM (`@prisma/adapter-pg`)، رفع ناهماهنگی واحد میلی‌ثانیه/ثانیه در `@nestjs/throttler` و بازپخش HTTP `4xx` در `IdempotencyInterceptor`، استفاده از `clock_timestamp()` داخل قفل `FOR UPDATE` و نگاشت خطای `P2010`/`23505`، اثبات حذف کوئری‌های N+1 با جاسوس SQL روی ۲۰ رویداد و تست هم‌زمانی ۲۰ درخواسته، اصلاح ترتیب redirect/logout در فرانت‌اند، رفع خطاهای WCAG `<dl>` و سرریز افقی `360px` در Playwright + `axe-core`، و حل مشکلات Production شامل `trust proxy` در Express، انتقال اسکریپت FOUC به `/theme-init.js` برای CSP سخت‌گیرانه و افزودن `< /dev/null` در `docker compose exec -T` اسکریپت استقرار SSH.
- **تاریخچه کامل**: کلیه دستورها، تغییرات، بازبینی‌ها و نتایج آزمون‌ها در [PROMPTS.md](./PROMPTS.md) ثبت شده است.
