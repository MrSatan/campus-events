# Campus Events — سامانه ثبت‌نام رویدادهای دانشگاه

> پروژه دانشگاهی طراحی و پیاده‌سازی سامانه یکپارچه ثبت‌نام رویدادهای دانشگاه با رویکرد **AI-Assisted Software Engineering**.

---

## لینک برنامه مستقرشده (Live Application)

- **آدرس سامانه (Production)**: _(پس از تکمیل فاز ۸ در این بخش ثبت می‌شود)_
- **وضعیت سلامت سرویس**: `https://<your-domain>/api/health`

---

## ویژگی‌های کلیدی

- **سه نقش مجزا (هر کاربر دقیقاً یک نقش)**:
  - **دانشجو (`STUDENT`)**: مشاهده و جست‌وجوی رویدادهای آینده، فیلتر دسته‌بندی، مشاهده ظرفیت باقی‌مانده، ثبت‌نام/لغو ثبت‌نام، مشاهده وضعیت ثبت‌نام و شماره موقعیت در فهرست انتظار، صفحه «رویدادهای من».
  - **برگزارکننده (`ORGANIZER`)**: ایجاد، ویرایش و لغو رویدادهای متعلق به خود، مشاهده تعداد و فهرست شرکت‌کنندگان قطعی و فهرست انتظار به ترتیب ثبت‌نام (FIFO).
  - **مدیر سامانه (`ADMIN`)**: پنل مدیریت کاربران، جست‌وجو و فیلتر کاربران، اعطا/تغییر نقش برگزارکننده.
- **قواعد کسب‌وکار (`R1` تا `R7`) با تضمین هم‌زمانی (Concurrency-Safe)**:
  - `R1` محدودیت ظرفیت با قفل سطح سطر PostgreSQL (`SELECT ... FOR UPDATE`)
  - `R2` فهرست انتظار (FIFO) پس از تکمیل ظرفیت
  - `R3` ارتقای خودکار نفر اول فهرست انتظار پس از لغو ثبت‌نام قطعی
  - `R4` جلوگیری از ثبت‌نام تکراری (لایه سرویس + ایندکس یکتای جزئی PostgreSQL)
  - `R5` عدم امکان ثبت‌نام/لغو پس از شروع رویداد
  - `R6` عدم امکان کاهش ظرفیت به کمتر از تعداد ثبت‌نام‌های قطعی فعلی
  - `R7` حذف رویداد لغوشده از فهرست عمومی و حفظ آن با وضعیت «لغوشده» در «رویدادهای من»
- **مهندسی و کیفیت**:
  - معماری Monorepo (`pnpm` workspaces): `apps/api` (NestJS 12 ماژولار)، `apps/web` (React 19 + Vite 8 + Tailwind CSS v4 + Radix UI)، `packages/shared` (Zod v4)
  - لایه‌بندی دقیق `Controller → Service → Repository`، اصول SOLID و Clean Code
  - پشتیبانی از `Idempotency-Key` مبتنی بر Redis، Rate Limiting توزیع‌شده، جلوگیری از مشکل N+1
  - رابط کاربری فارسی (RTL) با فونت `Vazirmatn`، طراحی **Mobile-first** + چیدمان اختصاصی **Desktop/Laptop**، **حالت شب (Dark Mode)** بدون چشمک و دسترس‌پذیری کامل (**WCAG 2.1 AA**) برای کاربران **نابینا** و **ناشنوا**

---

## حساب‌های کاربری آزمایشی (Demo Accounts)

> این حساب‌ها به‌صورت خودکار توسط اسکریپت `seed` ایجاد می‌شوند (رمزهای عبور صرفاً آزمایشی و غیرحساس هستند):

| نقش | ایمیل | رمز عبور | توضیحات |
| :--- | :--- | :--- | :--- |
| مدیر سامانه (`ADMIN`) | `admin@campus.local` | `Admin@1234` | دسترسی کامل به پنل مدیریت کاربران |
| برگزارکننده ۱ (`ORGANIZER`) | `organizer1@campus.local` | `Organizer@1234` | مالک رویدادهای نمونه انجمن کامپیوتر |
| برگزارکننده ۲ (`ORGANIZER`) | `organizer2@campus.local` | `Organizer@1234` | برای تست عدم دسترسی به رویداد برگزارکننده دیگر |
| دانشجو ۱ (`STUDENT`) | `student1@campus.local` | `Student@1234` | دارای رویداد قطعی و رویداد لغوشده (R7) |
| دانشجو ۲ (`STUDENT`) | `student2@campus.local` | `Student@1234` | دارای ثبت‌نام قطعی در رویداد تکمیل‌ظرفیت |
| دانشجو ۳ (`STUDENT`) | `student3@campus.local` | `Student@1234` | قرارگرفته در فهرست انتظار (R2 / R3) |

---

## مستندات معماری و برنامه‌ریزی

- [AGENTS.md](./AGENTS.md) — دستورالعمل معماری، استانداردها و خطاهای ثبت‌شده برای Coding Agent
- [PROMPTS.md](./PROMPTS.md) — تاریخچه دستورهای اصلی داده‌شده به Coding Agent و نتایج بازبینی
- [docs/ROADMAP.md](./docs/ROADMAP.md) — نقشه راه ۸ فازی پروژه و جدول وضعیت پیشرفت
- [docs/architecture.md](./docs/architecture.md) — معماری سیستم، لایه‌بندی، Redis، Idempotency و N+1
- [docs/database-schema.md](./docs/database-schema.md) — مدل داده، Prisma 7، ایندکس‌ها و تراکنش‌های قفل‌دار
- [docs/api-spec.md](./docs/api-spec.md) — مستندات REST API، احراز هویت و RBAC
- [docs/ui-ux-accessibility.md](./docs/ui-ux-accessibility.md) — سیستم طراحی، حالت شب و دسترس‌پذیری نابینایان/ناشنوایان
- [docs/testing-strategy.md](./docs/testing-strategy.md) — استراتژی تست Smoke-first و پوشش R1–R7
- [docs/deployment.md](./docs/deployment.md) — راهنمای استقرار Production روی سرور شخصی با Docker و GitHub Actions

---

## راهنمای نصب و اجرای محلی (Local Setup)

> _(زیرساخت دیتابیس PostgreSQL + Prisma 7، ماژول Redis، پایش سلامت واقعی و اسکریپت‌های `db:migrate` و `db:seed` در فاز ۲ تکمیل شده‌اند؛ در صورت اشغال بودن پورت‌های پیش‌فرض `5432`/`6379` روی سیستم، می‌توانید `POSTGRES_PORT` و `REDIS_PORT` را در فایل `.env` تغییر دهید)_

### پیش‌نیازها
- Node.js `24.x` (حداقل `22.12+`)
- `pnpm` `11.x`
- Docker (برای اجرای محلی PostgreSQL 16 و Redis 7)

### گام‌های اجرا
```bash
# 1. کپی فایل متغیرهای محیطی (هرگز فایل .env را در گیت کامیت نکنید)
cp .env.example .env

# 2. اجرای سرویس‌های محلی PostgreSQL و Redis
docker compose -f docker-compose.dev.yml up -d
# (در ویندوز اگر Docker داخل WSL نصب باشد:)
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

## راهنمای اجرای تست‌ها

```bash
# اجرای سریع تست‌های Smoke (اولین دروازه اطمینان)
pnpm test:smoke

# اجرای کامل تست‌های خودکار (Smoke + Unit + Integration + R1-R7 + Concurrency)
pnpm test

# اجرای تست‌های E2E و بررسی دسترس‌پذیری (Playwright + axe-core)
pnpm test:e2e
```

تمامی تست‌ها به‌صورت خودکار در هر `push` توسط GitHub Actions (`.github/workflows/ci.yml`) اجرا می‌شوند.

---

## استقرار (Production Deployment)

پروژه فقط دارای محیط **Production** (بدون Staging) است و روی سرور شخصی با Docker Compose، Nginx/TLS و GitHub Actions (`.github/workflows/deploy.yml`) مستقر می‌شود. جزئیات کامل متغیرهای محیطی و راه‌اندازی سرور در [docs/deployment.md](./docs/deployment.md) آمده است.

---

## شفاف‌سازی استفاده از ابزارهای هوش مصنوعی (AI-Assisted Development)

- **ابزارهای مورد استفاده**: Google Antigravity (Coding Agent)
- **رویکرد مهندسی**:
  - کلیه نیازمندی‌ها، قواعد معماری، لایه‌بندی و الزامات کیفی پیش از کدنویسی در [AGENTS.md](./AGENTS.md) و پوشه `docs/` تعریف شده‌اند.
  - توسعه به‌صورت مرحله‌ای در ۸ فاز و برنچ‌های مجزا انجام می‌شود و در پایان هر فاز خروجی Agent بازبینی (Review)، اصلاح، با تست‌های خودکار راستی‌آزمایی و سپس در `main` مرج می‌شود.
  - تاریخچه کامل دستورها، تغییرات و اصلاحات در [PROMPTS.md](./PROMPTS.md) قابل مشاهده است.
