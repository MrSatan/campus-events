# PROMPTS.md — تاریخچه دستورهای اصلی داده‌شده به Coding Agent

> این فایل مطابق بخش ۱۱ مستند پروژه (`project.txt`)، تاریخچه ساختاریافته دستورهای اصلی داده‌شده به Coding Agent در طول طراحی، پیاده‌سازی، بازبینی و استقرار سامانه **Campus Events** را به ترتیب زمانی ثبت می‌کند.

---

## الگوی ثبت هر فاز
برای هر دستور اصلی موارد زیر ثبت می‌شود:
- **فاز / برنچ**
- **متن یا خلاصه دستور (Prompt)**
- **هدف دستور**
- **تغییرات ایجادشده توسط Agent**
- **نیاز به اصلاح / بازبینی (Review & Fixes)**
- **نحوه بررسی صحت خروجی (Verification)**

---

## ورودی ۱ — فاز ۰: برنامه‌ریزی، فایل‌های ایجنت، معماری و فازبندی پروژه

- **تاریخ**: `2026-12-05`
- **فاز / برنچ**: Phase 0 (Planning & Documentation)
- **ابزار AI مورد استفاده**: Google Antigravity (Coding Agent)
- **خلاصه دستور (Prompt)**:
  > بررسی فایل `project.txt` و برنامه‌ریزی کامل پروژه دانشگاهی **Campus Events** با استک monorepo (NestJS + React)، بدون محیط Staging (فقط Production روی سرور و دامین شخصی با GitHub Actions)، معماری ماژولار NestJS، رعایت کامل SOLID و Clean Code، پیشگیری از N+1، پیاده‌سازی Idempotency، استفاده هدفمند از Redis، تراکنش دیتابیس و Rate Limit، تست‌نویسی بهینه با اولویت Smoke Test، مراجعه الزامی به آخرین داکیومنت کتابخانه‌ها و ثبت خطاها در فایل ایجنت، فازبندی پروژه (هر فاز در یک سشن و برنچ مجزا همراه با ریویو، اصلاح، کامیت و مرج در `main`)، طراحی Mobile-first و طرح اختصاصی Desktop/Laptop، پشتیبانی کامل از حالت شب (Dark Mode) و دسترس‌پذیری کامل برای نابینایان و ناشنوایان؛ و ساخت فایل‌های ایجنت، فازها و داکیومنت‌ها.
- **تصمیم‌های فنی تأییدشده با کاربر پیش از تولید مستندات**:
  1. لایه داده: **PostgreSQL + Prisma ORM + Redis**
  2. زبان و جهت رابط کاربری: **فارسی (RTL)** با فونت **Vazirmatn** و پشتیبانی کامل از صفحه‌خوان فارسی
  3. استقرار پروداکشن: **Docker Compose (NestJS + React/Nginx + PostgreSQL + Redis)** با دیپلوی خودکار SSH از GitHub Actions
- **تغییرات ایجادشده توسط Agent**:
  - استعلام آخرین نسخه‌های پایدار کتابخانه‌ها از npm و بررسی تغییرات شکست‌دهنده (Breaking Changes) در مستندات رسمی **NestJS 12**، **Prisma 7** و **Tailwind CSS v4**
  - ایجاد `AGENTS.md` (دستورالعمل معماری، قواعد R1–R7، سیاست تست، گردش‌کار فازها و بخش «Known Pitfalls & Lessons Learned»)
  - ایجاد اسکیل پروژه `.agents/skills/phase-execution/SKILL.md` برای استانداردسازی چرخه هر فاز (برنچ ← اجرا ← تست Smoke/کامل ← خودبازبینی و اصلاح ← ثبت در `PROMPTS.md` ← مرج در `main`)
  - ایجاد مستندات فنی در پوشه `docs/`:
    - `docs/ROADMAP.md` (نقشه راه ۸ فازی و نگاشت به معیارهای ارزیابی ۱۰۰ امتیازی)
    - `docs/architecture.md` (معماری Monorepo، لایه‌بندی Controller → Service → Repository، SOLID، N+1، Redis و Idempotency)
    - `docs/database-schema.md` (ERD، مدل‌های Prisma 7، ایندکس یکتای جزئی PostgreSQL برای R4، تراکنش‌های `FOR UPDATE` برای R1–R7، داده‌های نمونه)
    - `docs/api-spec.md` (قرارداد REST، احراز هویت JWT + کوکی HttpOnly، ماتریس RBAC، Idempotency-Key، کدهای خطای یکپارچه)
    - `docs/ui-ux-accessibility.md` (سیستم طراحی RTL فارسی، توکن‌های رنگ روشن/تیره WCAG AA، چیدمان جداگانه موبایل و دسکتاپ، الزامات دسترس‌پذیری نابینایان و ناشنوایان)
    - `docs/testing-strategy.md` (استراتژی تست بدون تست اضافی، Smoke-first، ماتریس تست R1–R7 و تست هم‌زمانی ۲۰ درخواسته)
    - `docs/deployment.md` (معماری استقرار Production روی سرور شخصی با Docker Compose، Nginx/TLS و GitHub Actions)
  - ایجاد راهنمای اجرایی ۸ فاز مستقل در `docs/phases/phase-1.md` تا `docs/phases/phase-8.md`
  - ایجاد `PROMPTS.md` و اسکلت `README.md`
- **نیاز به اصلاح / بازبینی (Review & Fixes)**:
  - در بررسی نسخه‌های npm مشخص شد دستور نصب بدون پینِ `prisma` نسخه پیش‌انتشار `8.0.0-rc.40` را برمی‌گرداند در حالی که نسخه پایدار `@prisma/client` نسخه `7.10.1` است؛ بنابراین پین‌کردن `prisma@7` و استفاده از `prisma.config.ts` و `@prisma/adapter-pg` در `AGENTS.md` و مستندات دیتابیس/فاز ۲ اجباری شد.
  - طبق اعلام کاربر، Docker محلی داخل **WSL** اجرا می‌شود (نه مستقیم در PowerShell ویندوز)؛ این مورد در `AGENTS.md` (بخش Known Pitfalls)، `README.md` و `docs/phases/phase-2.md` ثبت شد تا ایجنت در فازهای بعدی مستقیم از WSL برای اجرای کانتینرهای تست محلی استفاده کند.
  - همچنین یکپارچگی کل مستندات با تمام ۱۴ بند کاربر و معیارهای `project.txt` بازبینی و بررسی شد.
- **نحوه بررسی صحت خروجی (Verification)**:
  - بررسی انطباق تمام بندهای `project.txt` (به‌ویژه R1–R7، نقش‌ها، `AGENTS.md`، `PROMPTS.md`، `README.md`، CI و Deployment) و ۱۴ الزام کاربر در تمامی فایل‌های تولیدشده و بررسی حجم `AGENTS.md` (زیر سقف ۲۴ کیلوبایت).


---

## ورودی ۲ — فاز ۱: زیرساخت Monorepo، پکیج مشترک، اسکلت‌های API/Web و CI

- **تاریخ**: `2026-12-05`
- **فاز / برنچ**: Phase 1 (`phase/1-foundation` → merged into `main`)
- **ابزار AI مورد استفاده**: Google Antigravity (Coding Agent)
- **خلاصه دستور (Prompt)**:
  > اجرای فاز ۱ مطابق `docs/phases/phase-1.md` و اسکیل `phase-execution`، بازبینی کامل کد و تنظیمات، رفع موارد یافت‌شده، به‌روزرسانی مستندات و مرج نهایی در `main`.
- **هدف دستور**:
  - راه‌اندازی مخزن Git روی `main` و ایجاد برنچ `phase/1-foundation`.
  - پیکربندی کامل `pnpm` workspaces، تنظیمات مشترک TypeScript/Oxlint/Prettier، پکیج مشترک `@campus-events/shared` (enumها و برچسب‌های فارسی، کدهای خطای استاندارد، اسکیمای Zod v4)، اسکلت ماژولار NestJS 12 (`apps/api`) همراه با `HealthModule` و `HttpExceptionFilter` و `StandardSchemaValidationPipe`، اسکلت React 19 + Vite 8 + Tailwind v4 (`apps/web`) با RTL فارسی، فونت محلی `Vazirmatn` و تم روشن/تیره بدون چشمک، و همچنین `docker-compose.dev.yml` و `.github/workflows/ci.yml`.
- **تغییرات ایجادشده توسط Agent**:
  - بررسی آخرین نسخه‌های پکیج‌ها از npm و فایل‌های `.d.ts` نصب‌شده (`@nestjs/common@12.6.3`, `@nestjs/config@12.1.1`, `zod@4.6.7`, `vitest@5.1.2`, `vite@8.4.1`, `tailwindcss@4.3.5`, `oxlint@1.96.0`, `typescript@6.0.3`).
  - ایجاد ساختار پایه ریشه (`.gitignore`, `pnpm-workspace.yaml`, `package.json`, `tsconfig.base.json`, `.oxlintrc.json`, `.prettierrc.json`, `.prettierignore`, `.env.example`, `docker-compose.dev.yml`, `.github/workflows/ci.yml`).
  - پیاده‌سازی `packages/shared` شامل enumهای دامنه (`Role`, `EventCategory`, `EventStatus`, `RegistrationStatus`)، `ErrorCode`/`ApiErrorResponse` و اسکیماهای Zod v4 (`auth`, `event`, `registration`, `admin`) به‌همراه تست واحد (`schemas.spec.ts`).
  - پیاده‌سازی `apps/api` شامل `AppConfigModule` (اعتبارسنجی محیط با Zod v4)، `configureApp` (پیشوند `/api`، CORS، `cookie-parser`، `StandardSchemaValidationPipe`، `HttpExceptionFilter` یکپارچه و shutdown hooks)، و `HealthModule` با اینترفیس تزریق‌پذیر `HEALTH_INDICATORS` آماده برای اتصال PostgreSQL و Redis در فاز ۲، همراه با تست Smoke (`app.smoke.spec.ts`) و تست واحد (`health.service.spec.ts`, `env.schema.spec.ts`).
  - پیاده‌سازی `apps/web` شامل `<html lang="fa" dir="rtl">`، اسکریپت جلوگیری از FOUC در `index.html`، فونت محلی `@fontsource-variable/vazirmatn`، تم روشن/تیره با Tailwind v4 (`@custom-variant dark`)، لینک پرش به محتوا، landmarkهای معنایی، `aria-live="polite"` و تست Smoke (`app.smoke.spec.tsx`).
- **نیاز به اصلاح / بازبینی (Review & Fixes)**:
  - در بررسی اولیه `tsc --noEmit` مشخص شد زیر ساختار سخت‌گیرانه `pnpm`، بسته `vite` باید مستقیماً در `devDependencies` مربوط به `apps/web` باشد تا تایپ‌های `vite/client` و CLI در دسترس باشند؛ همچنین TypeScript از `@nestjs/common` برای نوع `StandardSchemaIssues` بدون اتکا به پکیج انتقالی `@standard-schema/spec` استخراج شد.
  - در بازبینی `oxlint` ۴۶ هشدار روی `react-in-jsx-scope` (ناسازگار با React 19 JSX transform)، `no-extraneous-class` روی کلاس‌های `@Module()` و `consistent-type-imports` روی کلاس‌های تزریق‌شده در NestJS DI شناسایی شد؛ تنظیمات `.oxlintrc.json` اصلاح و `--deny-warnings` در اسکریپت `lint` فعال شد تا صفر هشدار باقی بماند.
  - تنظیمات تکراری Vitest در `apps/api` در `vitest.shared.ts` یکپارچه شد و ایمپورت `./vite.config.ts` در کانفیگ‌های Vitest وب با پسوند صریح انجام شد تا هشدار `configLoader: 'native'` Vite 8 برطرف شود.
  - منطق `envSchema` برای بررسی اسرار پیش‌فرض در `production` دقیق‌تر شد و ترتیب spread کلیدهای probe در `HealthService` طوری اصلاح شد که هیچ indicator نتواند فیلدهای `status`/`service` را بازنویسی کند.
  - پین کردن `typescript@~6.0.3` (به جای `7.0.2` فاقد JS Compiler API) و رفتار `allowBuilds` در `pnpm 11` در بخش ۸ فایل `AGENTS.md` ثبت شد.
- **نحوه بررسی صحت خروجی (Verification)**:
  - `pnpm format:check && pnpm lint && pnpm typecheck`: گذر کامل بدون خطا و با **۰ هشدار** (`oxlint --deny-warnings`).
  - `pnpm test:smoke`: گذر تست‌های Smoke بک‌اند (`app.smoke.spec.ts` — ۲ تست) و فرانت‌اند (`app.smoke.spec.tsx` — ۲ تست).
  - `pnpm test` (`test:smoke` + `test:unit` + `test:integration`): گذر کامل تمامی تست‌های `@campus-events/shared` (۳ تست)، `@campus-events/api` (۲ Smoke + ۴ Unit) و `@campus-events/web` (۲ Smoke).
  - `pnpm build` و اجرای مستقیم خروجی کامپایل‌شده Node ESM (`node apps/api/dist/main.js` روی پورت آزمایشی): پاسخ `200` از `/api/health`.
  - اعتبارسنجی `docker compose -f docker-compose.dev.yml config -q` از طریق Docker داخل WSL: موفق.


---

## ورودی ۳ — فاز ۲: پایگاه‌داده PostgreSQL با Prisma 7، ماژول Redis و داده‌های نمونه

- **تاریخ**: `2026-12-05`
- **فاز / برنچ**: Phase 2 (`phase/2-database-redis` → merged into `main`)
- **ابزار AI مورد استفاده**: Google Antigravity (Coding Agent)
- **خلاصه دستور (Prompt)**:
  > اجرای فاز ۲ مطابق `docs/phases/phase-2.md` و اسکیل `phase-execution` (پس از تأیید کاربر مبنی بر منظور بودن فاز ۲ و کامیت حذف `project.txt` روی `main` پیش از ساخت برنچ)، بازبینی و رفع ایرادها و مرج نهایی در `main`.
- **هدف دستور**:
  - راه‌اندازی Prisma `7.x` (`prisma@7.10.1`, `@prisma/client@7.10.1`, `@prisma/adapter-pg@7.10.1`, `pg@8.23.1`) با `prisma.config.ts` و `schema.prisma` و مایگریشن اولیه شامل ایندکس یکتای جزئی **R4** (`registrations_active_event_user_uidx`) و قیدهای `CHECK` رویدادها.
  - پیاده‌سازی ماژول سراسری `RedisModule` / `RedisService` با `ioredis@6.1.1` و متدهای تایپ‌شده (`get`, `set`, `setNxEx`, `del`, `incr`, `ping`).
  - اتصال واقعی `GET /api/health` به PostgreSQL (`SELECT 1`) و Redis (`PING`).
  - تعریف قراردادها و توکن‌های DI لایه مخزن (`USERS_REPOSITORY`, `EVENTS_REPOSITORY`, `REGISTRATIONS_REPOSITORY`, `TRANSACTION_MANAGER` با `lockEventRow`) و اسکریپت idempotent داده‌های نمونه (`seed.ts`) همراه با `pnpm db:migrate` و `pnpm db:seed`.
- **تغییرات ایجادشده توسط Agent**:
  - کامیت حذف `project.txt` روی `main` پیش از شاخه‌گیری و ایجاد برنچ `phase/2-database-redis`.
  - افزودن `apps/api/prisma.config.ts`، `apps/api/prisma/schema.prisma` (مدل‌های `User`، `Event`، `Registration`، enumها و ایندکس‌های پوشش‌دهنده) و مایگریشن اولیه `20261205125743_init/migration.sql` همراه با `registrations_active_event_user_uidx`، `events_capacity_positive_chk` و `events_time_order_chk`.
  - پیاده‌سازی `PrismaModule`/`PrismaService` (`@prisma/adapter-pg` + `pg.Pool` + `runInTransaction` + `lockEventRow`) و `RedisModule`/`RedisService` (`REDIS_CLIENT`, `REDIS_SERVICE`) با قطع اتصال ایمن در `onModuleDestroy`.
  - اتصال `PostgresHealthIndicator` و `RedisHealthIndicator` در `HealthModule` و افزودن `withTimeout` مشترک برای جلوگیری از معطل ماندن بررسی سلامت.
  - تعریف اینترفیس‌ها و توکن‌های DI در `users.repository.interface.ts`، `events.repository.interface.ts`، `registrations.repository.interface.ts` و `pagination.interface.ts`.
  - پیاده‌سازی `seed-data.ts` و `prisma/seed.ts` با ۶ حساب آزمایشی فارسی و ۶ رویداد واقعی پوشش‌دهنده حالت‌های عادی، ظرفیت پر/لیست انتظار (R2/R3)، گذشته (R5) و لغوشده (R7)، به‌همراه اسکریپت‌های ریشه (`db:generate`, `db:migrate`, `db:seed`) و به‌روزرسانی `.github/workflows/ci.yml`.
  - افزودن تست‌های واحد (`redis.service.spec.ts`, `health-indicators.spec.ts`, تست `503` در `health.service.spec.ts`)، به‌روزرسانی تست Smoke (`app.smoke.spec.ts`) و افزودن تست یکپارچه‌سازی واقعی PG + Redis (`database.integration.spec.ts`).
- **نیاز به اصلاح / بازبینی (Review & Fixes)**:
  - در بررسی اولیه مشخص شد `PrismaClient` در Prisma 7 زیر ESM (`NodeNext`) نیازمند تنظیم `moduleFormat = "esm"`, `generatedFileExtension = "ts"` و `importFileExtension = "js"` است و `prisma generate` در محیط‌های بدون `DATABASE_URL` (مانند ساخت ایمیج Docker) بدون گارد آفلاین در `prisma.config.ts` خطا می‌دهد؛ هر دو اصلاح شدند.
  - سرویس‌های محلی ویندوز پورت‌های `5432`/`6379` را اشغال کرده بودند و WSL2 نیز پس از بیکاری کوتاه خاموش می‌شد؛ `docker-compose.dev.yml` با متغیرهای `${POSTGRES_PORT:-5432}` و `${REDIS_PORT:-6379}` انعطاف‌پذیر شد و این مورد در بخش ۸ فایل `AGENTS.md` ثبت گردید.
  - در بازبینی کد، منطق تکراری اعتبارسنجی `ttlSeconds` در `RedisService` به `assertPositiveTtl` منتقل شد، منطق مشترک بارگذاری `.env` در `loadWorkspaceEnv` متمرکز شد، تست HTTP `503` برای سلامت وابستگی‌ها اضافه شد و `seed-data.ts` به زیر `src/` منتقل شد تا `tsc --noEmit` و `tsconfig.build.json` بدون خطای `rootDir` اجرا شوند.
  - تنظیم `"endOfLine": "auto"` در `.prettierrc.json` و افزودن `apps/api/src/generated/` به `.prettierignore` و `.oxlintrc.json` و `.gitignore` باعث شد `pnpm format:check` روی ویندوز بدون تغییر خط پایان فایل‌های فاز ۱ عبور کند.
- **نحوه بررسی صحت خروجی (Verification)**:
  - `pnpm db:migrate` و اجرای پیاپی دوبار `pnpm db:seed`: موفقیت‌آمیز (`6 users, 6 events, 8 registrations` بدون رکورد تکراری).
  - `pnpm format:check && pnpm typecheck && pnpm lint`: گذر کامل بدون خطا و با **۰ هشدار** روی ۵۸ فایل.
  - `pnpm test:smoke`: گذر تست‌های Smoke بک‌اند (`app.smoke.spec.ts` — ۲ تست با PG و Redis واقعی) و فرانت‌اند (`app.smoke.spec.tsx` — ۲ تست).
  - `pnpm test:unit && pnpm test:integration`: گذر تست‌های واحد `shared` (۳ تست)، `api` (۹ تست در ۴ فایل) و یکپارچه‌سازی `api` (`database.integration.spec.ts` — ۵ تست شامل R4 Partial Unique Index، قیدهای SQL، قفل `FOR UPDATE`، Redis و idempotency اسکریپت `seed`).
  - `pnpm build` و اجرای مستقیم خروجی کامپایل‌شده Node ESM (`node apps/api/dist/main.js`) و `prisma generate` بدون `DATABASE_URL`: هر دو موفق و `/api/health` با وضعیت `200` (`db: up`, `redis: up`).


---

## ورودی ۴ — فاز ۳: احراز هویت JWT، RBAC، Rate Limiting، Idempotency و پنل Admin

- **تاریخ**: `2026-12-05`
- **فاز / برنچ**: Phase 3 (`phase/3-auth-rbac-admin` → merged into `main`)
- **ابزار AI مورد استفاده**: Google Antigravity (Coding Agent)
- **خلاصه دستور (Prompt)**:
  > اجرای فاز ۳ مطابق `docs/phases/phase-3.md` و اسکیل `phase-execution`، بازبینی کامل کد، رفع موارد یافت‌شده، به‌روزرسانی مستندات و مرج نهایی در `main`.
- **هدف دستور**:
  - پیاده‌سازی زیرساخت متقاطع امنیت و پایداری در `apps/api`:
    - Rate Limiting توزیع‌شده مبتنی بر Redis با `@nestjs/throttler` (`6.8.0`) و اسکریپت اتمیک Lua (`100/min` پیش‌فرض، `10/min` احراز هویت، `20/min` عملیات نوشتن/تمدید).
    - `IdempotencyInterceptor` + `@Idempotent()` مبتنی بر Redis با کلید اسکوپ‌شده (`userId + method + route + key`)، قفل اتمیک `NX EX` (`409` در حین پردازش)، تطابق SHA-256 بدنه (`422` در مغایرت)، بازپخش ۲۴ ساعته (`Idempotent-Replayed: true`) و پاک‌سازی در خطای `5xx`.
    - گاردها و دکوریتورهای `JwtAuthGuard`، `OptionalJwtAuthGuard`، `RolesGuard`، `@Roles(...)` و `@CurrentUser()`.
  - پیاده‌سازی ماژول‌های `Users` (`PrismaUsersRepository` پشت توکن `USERS_REPOSITORY` بدون نشت `passwordHash`)، `Auth` (`register`، `login`، `refresh` با چرخش کوکی HttpOnly در مسیر `/api/auth`، `logout` با blocklist فوری `jti` در Redis، و `me`) با تفکیک SRP (`AuthService`، `TokenService`، `PasswordService`)، و `Admin` (`GET /api/admin/users` بدون N+1 و `PATCH /api/admin/users/:id/role` با جلوگیری از تغییر نقش خود ادمین `409 CANNOT_CHANGE_OWN_ROLE`).
- **تغییرات ایجادشده توسط Agent**:
  - بررسی آخرین تایپ‌ها و پیاده‌سازی نصب‌شده `@nestjs/throttler@6.8.0`، `@nestjs/jwt@12.0.5`، `@nestjs/common@12.6.3` (`ParameterDecoratorOptions`, `StandardSchemaValidationPipe`, `@Cookies`)، `@nestjs/core` (`RouterExecutionContext`/`RouterResponseController`) و `ioredis` (`getdel`, `eval`).
  - افزودن DTOهای مشترک نشست و پاسخ Admin (`AuthSessionDto`, `LogoutResponseDto`, `PaginationMetaDto`, `AdminSystemStatsDto`, `AdminUsersListResponseDto`) در `@campus-events/shared` و متدهای `getDel` و `evalScript` به `IRedisService`/`RedisService`.
  - پیاده‌سازی `JwtAuthGuard`، `OptionalJwtAuthGuard`، `RolesGuard`، `@Roles`، `@CurrentUser`، `ACCESS_TOKEN_VERIFIER`، `parseDurationToSeconds` و `stableStringify` در `common/`.
  - پیاده‌سازی `CoreThrottlerModule`، `RedisThrottlerStorage` (Lua اتمیک)، `AppThrottlerGuard` (تفکیک بر اساس `userId` تأییدشده یا IP نرمال‌شده)، `@ThrottleAuth`/`@ThrottleWrite`، و `IdempotencyModule`/`IdempotencyInterceptor`/`@Idempotent` در `core/`.
  - پیاده‌سازی `UsersModule` (`PrismaUsersRepository` با `PUBLIC_USER_SELECT`، جست‌وجو/فیلتر/صفحه‌بندی و آمار سامانه در ۲ کوئری بدون N+1)، `AuthModule` (`PasswordService`، `TokenService` با `GETDEL` اتمیک برای refresh rotation و blocklist برای logout، `AuthService`، `AuthController`) و `AdminModule` (`AdminService`، `AdminController`) و اتصال به `AppModule`.
  - به‌روزرسانی تست Smoke (`app.smoke.spec.ts` شامل `/api/health` + `register` → `login` → `/api/auth/me`) و افزودن تست‌های واحد (`duration.util.spec.ts`، `guards.spec.ts`، `redis-throttler.storage.spec.ts`، `idempotency.interceptor.spec.ts`، `auth.service.spec.ts`، `admin.service.spec.ts`) و تست یکپارچه‌سازی واقعی PG + Redis (`auth-admin.integration.spec.ts`).
- **نیاز به اصلاح / بازبینی (Review & Fixes)**:
  - بررسی `RouterExecutionContext` و `RouterResponseController` در NestJS 12 نشان داد بازگرداندن مستقیم بدنه برای خطاهای `4xx` کش‌شده در `IdempotencyInterceptor` باعث بازنویسی کد وضعیت HTTP به وضعیت پیش‌فرض مسیر می‌شود؛ لذا بازپخش خطاهای `4xx` از طریق پرتاب `HttpException` پیاده‌سازی شد تا فیلتر مرکزی وضعیت و فرمت استاندارد `ApiErrorResponse` و هدر `Idempotent-Replayed: true` را حفظ کند.
  - در بازبینی کد پس از تست‌ها، مقدارهای fallback تکراری اسرار JWT از `TokenService` حذف شد تا یکتایی اعتبارسنجی در `envSchema` حفظ شود، مجوز `_count`/`_all` برای Prisma در `.oxlintrc.json` اضافه شد، `Array#sort` به `toSorted` تبدیل شد و تست بازپخش `409` در `IdempotencyInterceptor` به تست یکپارچه‌سازی اضافه و فایل‌ها با Prettier هم‌تراز شدند.
  - نکات `@nestjs/throttler` (واحد میلی‌ثانیه در ورودی و ثانیه در خروجی `ThrottlerStorageRecord`) و بازپخش `4xx` در `IdempotencyInterceptor` در بخش ۸ فایل `AGENTS.md` ثبت شد.
- **نحوه بررسی صحت خروجی (Verification)**:
  - `pnpm format:check && pnpm typecheck && pnpm lint`: گذر کامل روی ۹۴ فایل با **۰ خطا و ۰ هشدار** (`oxlint --deny-warnings`).
  - `pnpm test:smoke`: گذر تست‌های Smoke بک‌اند (`app.smoke.spec.ts` — ۳ تست شامل `/api/health` و جریان `register` → `login` → `/api/auth/me`) و فرانت‌اند (`app.smoke.spec.tsx` — ۲ تست).
  - `pnpm test:unit && pnpm test:integration`: گذر کامل تست‌های واحد `shared` (۳ تست)، `api` (۲۰ تست در ۱۰ فایل) و یکپارچه‌سازی واقعی PG + Redis (`auth-admin.integration.spec.ts` — ۴ تست جامع چرخه Auth/Refresh/Logout `TOKEN_REVOKED`، ماتریس RBAC، تغییر نقش و منع self-demotion ادمین، Idempotency replay/`422`/`409` و Rate Limit `429` + `database.integration.spec.ts` — ۵ تست).
  - `pnpm build`: بیلد موفق تولیدی هر سه بسته (`shared`, `api`, `web`).


---

## ورودی ۵ — فاز ۴: مدیریت رویدادها، کاتالوگ عمومی، کش نسخه‌دار Redis و قوانین R6/R7

- **تاریخ**: `2026-12-05`
- **فاز / برنچ**: Phase 4 (`phase/4-events-api` → merged into `main`)
- **ابزار AI مورد استفاده**: Google Antigravity (Coding Agent)
- **خلاصه دستور (Prompt)**:
  > اجرای فاز ۴ مطابق `docs/phases/phase-4.md` و اسکیل `phase-execution`، بازبینی کامل کد، رفع موارد یافت‌شده، به‌روزرسانی مستندات و مرج نهایی در `main`.
- **هدف دستور**:
  - پیاده‌سازی کامل ماژول `Events` در `apps/api` با تفکیک ۳ لایه (`Controller → Service → Repository`) و DTOهای پاسخ مشترک در `@campus-events/shared`:
    - `PrismaEventsRepository` (`EVENTS_REPOSITORY`): کاتالوگ عمومی (`PUBLISHED` و `startsAt > now`) با جست‌وجوی عنوان (`insensitive`)، فیلتر دسته‌بندی، صفحه‌بندی و `_count` فیلترشده برای ثبت‌نام‌های قطعی (بدون N+1)، گزارش `My Events` برگزارکننده با `groupBy` یک‌جایی (`CONFIRMED` و `WAITLISTED`)، جزئیات رویداد با `remainingCapacity` و محاسبه یک‌کوئری رتبه فهرست انتظار (`findUserRegistrationsForEvents`).
    - `EventsCacheService` و `EventsService`: کش کوتاه‌مدت Redis (`20s`) با کلید نسخه‌دار `events:public:v{ver}:{queryHash}` صرفاً برای داده‌های عمومی بدون نشت `myRegistration` و ترکیب پویا بر اساس کاربر احرازشده، ابطال `O(1)` با `INCR events:public:ver`، احراز مالکیت رویداد (`403 NOT_EVENT_OWNER`)، اجرای **R6** (رد کاهش ظرفیت پایین‌تر از `confirmedCount` با `409 CAPACITY_BELOW_CONFIRMED` و ارتقای خودکار FIFO فهرست انتظار در افزایش ظرفیت) داخل تراکنش قفل‌شده با `FOR UPDATE`، و اجرای **R7** (لغو رویداد با رد لغو مجدد و حذف فوری از کاتالوگ عمومی).
    - `EventsController`: مسیرهای `GET /api/events`، `GET /api/events/mine` (پیش از `:id`)، `GET /api/events/:id`، `POST /api/events`، `PATCH /api/events/:id` و `PATCH /api/events/:id/cancel` با `@Idempotent()` و گاردهای `OptionalJwtAuthGuard` / `JwtAuthGuard` / `RolesGuard`.
- **تغییرات ایجادشده توسط Agent**:
  - بررسی تایپ‌های تولیدشده Prisma 7 در `apps/api/src/generated/prisma/models/Event.ts` و `Registration.ts` برای `_count` فیلترشده، `groupBy` و `Prisma.join`.
  - افزودن DTOهای پاسخ رویداد (`EventDto`, `EventRegistrationStateDto`, `PublicEventItemDto`, `PublicEventsListResponseDto`, `OrganizerEventItemDto`, `OrganizerEventsListResponseDto`) به `packages/shared/src/schemas/event.schema.ts` و پوشش تست `updateEventSchema`/`eventIdParamSchema` در `schemas.spec.ts`.
  - تکمیل قرارداد `IEventsRepository` در `events.repository.interface.ts` و پیاده‌سازی `events.mapper.ts`، `events-cache.service.ts`، `events.repository.ts`، `events.service.ts`، `events.controller.ts` و `events.module.ts` و اتصال به `AppModule`.
  - افزودن تست Smoke کاتالوگ عمومی در `app.smoke.spec.ts`، تست‌های واحد سرویس و کش در `events.service.spec.ts` (۵ تست) و تست‌های یکپارچه‌سازی واقعی PG + Redis در `events.integration.spec.ts` (۳ تست جامع شامل RBAC/مالکیت، ایزوله‌سازی و ابطال کش، **R6** کاهش ظرفیت و ارتقای FIFO، **R7**، نگهبان N+1 برای ۲۰ رویداد و `Idempotency-Key`).
- **نیاز به اصلاح / بازبینی (Review & Fixes)**:
  - در بررسی اولیه تست واحد، نوع بازگشتی mock متد `RedisService.set` به `'OK' as const` اصلاح شد و ایمپورت استفاده‌نشده `Role` از `events.integration.spec.ts` حذف گردید.
  - در اجرای تست نگهبان N+1 با جاسوسی روی `Pool.prototype.query` مشخص شد Prisma 7 (بدون فعال‌سازی `relationJoins`) برای واکشی رابطه `organizer` به‌همراه `_count` و `count` مجموعاً ۳ کوئری SQL روی کاتالوگ عمومی (در حالت cache-miss ناشناس) و ۱ کوئری برای overlay کاربر احرازشده روی cache-hit اجرا می‌کند؛ تست به تفکیک حالت ناشناس (`2..3` کوئری) و احرازشده روی کش (`1` کوئری) و `GET /api/events/mine` (`2` کوئری) دقیق شد و این نکته در بخش ۸ `AGENTS.md` ثبت گردید.
  - در بازبینی نهایی diff، تابع `toActiveRegistrationStatus` در `events.repository.ts` به‌جای بازگشت بی‌صدا روی وضعیت نامعتبر، خطای صریح پرتاب می‌کند و پوشش تست صفحه‌بندی و بازپخش ایدمپوتنت `PATCH /api/events/:id/cancel` و حذف رویداد گذشته از کاتالوگ عمومی تکمیل شد.
- **نحوه بررسی صحت خروجی (Verification)**:
  - `pnpm format:check && pnpm typecheck && pnpm lint`: گذر کامل روی ۱۰۲ فایل با **۰ خطا و ۰ هشدار** (`oxlint --deny-warnings`).
  - `pnpm test:smoke`: گذر تست‌های Smoke بک‌اند (`app.smoke.spec.ts` — ۴ تست شامل `/api/events`) و فرانت‌اند (`app.smoke.spec.tsx` — ۲ تست).
  - `pnpm test:unit && pnpm test:integration`: گذر کامل تست‌های واحد `shared` (۳ تست)، `api` (۲۵ تست در ۱۱ فایل شامل ۵ تست `events.service.spec.ts`) و یکپارچه‌سازی واقعی PG + Redis (`events.integration.spec.ts` — ۳ تست + `auth-admin.integration.spec.ts` — ۴ تست + `database.integration.spec.ts` — ۵ تست).
  - `pnpm build`: بیلد موفق تولیدی هر سه بسته (`shared`, `api`, `web`).


---

## ورودی ۶ — فاز ۵: موتور ثبت‌نام، قواعد R1–R5 و R7، فهرست انتظار FIFO و تست هم‌زمانی ۲۰ درخواسته

- **تاریخ**: `2026-12-05`
- **فاز / برنچ**: Phase 5 (`phase/5-registrations-rules` → merged into `main`)
- **ابزار AI مورد استفاده**: Google Antigravity (Coding Agent)
- **خلاصه دستور (Prompt)**:
  > اجرای فاز ۵ مطابق `docs/phases/phase-5.md` و اسکیل `phase-execution`، بازبینی کامل کد، رفع موارد یافت‌شده، به‌روزرسانی مستندات و مرج نهایی در `main`.
- **هدف دستور**:
  - پیاده‌سازی کامل ماژول `Registrations` در `apps/api` با تفکیک ۳ لایه (`Controller → Service → Repository`) و تکمیل DTOهای ثبت‌نام در `@campus-events/shared`:
    - `PrismaRegistrationsRepository` (`REGISTRATIONS_REPOSITORY`): عملیات تراکنشی و قفل‌دار روی رویداد، درج با `clock_timestamp()` برای ترتیب قطعی FIFO هنگام هم‌زمانی، تبدیل خطای ایندکس یکتای جزئی **R4** (`P2002` / `P2010:23505`) به خطای دامنه `AlreadyRegisteredError`، محاسبه تک‌کوئری رتبه فهرست انتظار (`getWaitlistPosition`) بدون از دست رفتن دقت میکروثانیه، گزارش «رویدادهای من» دانشجو (`findMyRegistrations` شامل رویدادهای لغوشده **R7** در یک کوئری SQL بدون N+1)، و فهرست شرکت‌کنندگان برگزارکننده (`findEventParticipants` به‌صورت یک‌کوئری با تفکیک `confirmed` و `waitlisted` مرتب‌شده FIFO).
    - `RegistrationsService`: اجرای اتمیک قواعد **R1** (سقف ظرفیت)، **R2** (ورود به فهرست انتظار FIFO)، **R3** (ارتقای خودکار نفر اول انتظار هنگام لغو ثبت‌نام قطعی و عدم ارتقا هنگام لغو انتظار)، **R4** (منع ثبت‌نام تکراری)، **R5** (منع ثبت‌نام و لغو پس از `startsAt`) و **R7** (حفظ رویدادهای لغوشده در «رویدادهای من» و منع ثبت‌نام/لغو روی آن‌ها)، ابطال فوری کش کاتالوگ عمومی، و بررسی مالکیت رویداد (`403 NOT_EVENT_OWNER`) برای گزارش شرکت‌کنندگان.
    - `RegistrationsController`: پیاده‌سازی مسیرهای `POST /api/events/:id/registrations`، `DELETE /api/events/:id/registrations/me` (با `@ThrottleWrite()` و `@Idempotent()`)، `GET /api/registrations/me` و `GET /api/events/:id/participants` با گاردهای `JwtAuthGuard` و `RolesGuard`.
- **تغییرات ایجادشده توسط Agent**:
  - بررسی تایپ‌های تولیدشده Prisma 7 (`Prisma.TransactionClient`) و نگاشت خطای `@prisma/adapter-pg` در `apps/api/node_modules/@prisma/adapter-pg/dist/index.mjs` برای تبدیل خطای `23505` در کوئری‌های `$queryRaw`.
  - افزودن DTOهای پاسخ ثبت‌نام (`StudentRegistrationEventDto`, `StudentRegistrationItemDto`, `StudentRegistrationsListResponseDto`, `EventParticipantDto`, `EventParticipantsResponseDto`) به `packages/shared/src/schemas/registration.schema.ts` و پوشش تست اعتبارسنجی `registrationEventParamSchema` و `idempotencyKeySchema` در `schemas.spec.ts`.
  - افزودن خطای دامنه `AlreadyRegisteredError` به `apps/api/src/common/errors/domain.errors.ts`.
  - ایجاد فایل‌های ماژول ثبت‌نام (`registrations.mapper.ts`، `registrations.repository.ts`، `registrations.service.ts`، `registrations.controller.ts`، `registrations.module.ts`) و اتصال `RegistrationsModule` به `AppModule`.
  - تکمیل تست Smoke در `app.smoke.spec.ts` (افزودن `GET /api/registrations/me`)، افزودن تست‌های واحد (`registrations.service.spec.ts` — ۴ تست جامع قواعد R1–R5 و R7، خطای `AlreadyRegisteredError`، عدم ارتقای انتظار و مالکیت) و تست‌های یکپارچه‌سازی واقعی PG + Redis (`registrations.integration.spec.ts` — ۴ تست جامع شامل ماتریس RBAC و مالکیت، چرخه R1–R4 و ارتقای FIFO و ثبت‌نام مجدد پس از لغو و دو-کلیک هم‌زمان، **تست استرس هم‌زمانی ۲۰ دانشجوی هم‌زمان با ظرفیت ۵** → دقیقاً ۵ قطعی و ۱۵ انتظار، R5/R7 و Idempotency روی `POST` و `DELETE`، و نگهبان N+1 برای ۱۵ رویداد در `≤ ۲` کوئری SQL).
- **نیاز به اصلاح / بازبینی (Review & Fixes)**:
  - در بررسی هم‌زمانی تراکنش‌های `FOR UPDATE` مشخص شد `DEFAULT CURRENT_TIMESTAMP` از زمان شروع تراکنش (`transaction_timestamp()`) استفاده می‌کند که می‌تواند در درخواست‌های هم‌زمان پیش از آزادشدن قفل ترتیب FIFO را برهم بزند؛ بنابراین در `create` از `clock_timestamp()` پس از اخذ قفل و در `getWaitlistPosition` از self-join روی `id` درون PostgreSQL برای حفظ دقت میکروثانیه استفاده شد.
  - در اجرای اولیه تست نگهبان N+1، به‌دلیل اشتراک دانشجوی ۱۹ با تست هم‌زمانی ۲۰ درخواسته، تعداد ثبت‌نام‌ها ۱۶ شد؛ دانشجوی ایزوله برای تست N+1 ایجاد و وضعیت `CANCELLED` در خروجی بررسی شد.
  - در بازبینی کد پس از تست‌ها (`self-review`): محاسبه `now` به پس از `lockEventRow` منتقل شد تا بررسی `R5` و برچسب‌های زمانی دقیقاً زمان پس از اخذ قفل را منعکس کنند، توابع کمکی `createRegistrationOrThrowConflict` و `promoteNextWaitlistedIfSlotAvailable` در `RegistrationsService` استخراج شدند، مورد تکراری تست `cancelMyRegistration` در `registrations.service.spec.ts` به بررسی واقعی `missingEventService` اصلاح شد، پوشش تغییر وضعیت در `GET /api/registrations/me` پس از ارتقای R3 به تست یکپارچه‌سازی اضافه گردید و قالب‌بندی Prettier اعمال شد.
  - نکات مربوط به `clock_timestamp()` در تراکنش‌های قفل‌دار و نگاشت خطای `P2010`/`23505` در بخش ۸ فایل `AGENTS.md` ثبت شدند.
- **نحوه بررسی صحت خروجی (Verification)**:
  - `pnpm format:check && pnpm typecheck && pnpm lint`: گذر کامل روی ۱۰۹ فایل با **۰ خطا و ۰ هشدار** (`oxlint --deny-warnings`).
  - `pnpm test:smoke`: گذر تست‌های Smoke بک‌اند (`app.smoke.spec.ts` — ۴ تست) و فرانت‌اند (`app.smoke.spec.tsx` — ۲ تست).
  - `pnpm test:unit && pnpm test:integration`: گذر کامل تست‌های واحد `shared` (۳ تست)، `api` (۲۹ تست در ۱۲ فایل شامل ۴ تست `registrations.service.spec.ts`) و یکپارچه‌سازی واقعی PG + Redis (`registrations.integration.spec.ts` — ۴ تست شامل هم‌زمانی ۲۰ درخواسته و نگهبان N+1 + `events.integration.spec.ts` — ۳ تست + `auth-admin.integration.spec.ts` — ۴ تست + `database.integration.spec.ts` — ۵ تست).
  - `pnpm build`: بیلد موفق تولیدی هر سه بسته (`shared`, `api`, `web`).


---

## ورودی ۷ — فاز ۶: زیرساخت فرانت‌اند، سیستم طراحی RTL، حالت شب، دسترس‌پذیری و احراز هویت

- **تاریخ**: `2026-12-05`
- **فاز / برنچ**: Phase 6 (`phase/6-web-foundation` → merged into `main`)
- **ابزار AI مورد استفاده**: Google Antigravity (Coding Agent)
- **خلاصه دستور (Prompt)**:
  > اجرای فاز ۶ مطابق `docs/phases/phase-6.md` و اسکیل `phase-execution`، بازبینی کامل کد، رفع موارد یافت‌شده، به‌روزرسانی مستندات و مرج نهایی در `main`. (به‌همراه پاسخ به پرسش کاربر درباره استفاده از کتابخانه UI Radix UI + Tailwind v4 و ادامه اجرا.)
- **هدف دستور**:
  - پیاده‌سازی سیستم طراحی و تایپوگرافی فارسی راست‌به‌چپ (`Vazirmatn` محلی، `tabular-nums`، توکن‌های سمانتیک روشن/تیره WCAG 2.1 AA، `prefers-reduced-motion`) در `apps/web/src/styles/index.css` همراه با جلوگیری از چشمک تم در `index.html`.
  - پیاده‌سازی کلاینت HTTP متمرکز (`ApiClient`) با تزریق `Authorization: Bearer`، تولید خودکار کلید UUIDv4 برای `Idempotency-Key` در درخواست‌های تغییردهنده (و بازاستفاده در تلاش مجدد)، تمدید شفاف و تک‌پروازی (single-flight) نشست هنگام خطای `401`، و نگاشت خطاهای یکپارچه بک‌اند و شبکه به پیام‌های فارسی (`ApiError`).
  - پیاده‌سازی پرووایدرهای `ThemeProvider` (سه‌حالته `system` / `light` / `dark` همگام با `matchMedia` و `localStorage`)، `NotificationProvider` (`LiveAnnouncer` با نواحی `polite`/`assertive` + سیستم اعلان Radix Toast با نمایش حداقل ۶ ثانیه، پایداری خطاها تا بسته‌شدن دستی، توقف تایمر هنگام hover/focus و دکمه بستن بدون وابستگی صوتی)، `AuthProvider` (بازیابی نشست در بارگذاری و مدیریت `login`/`register`/`logout` و نقش‌ها) و `AppProviders`.
  - ساخت اجزای پایه دسترس‌پذیر در `apps/web/src/components/ui/` بر پایه Radix UI (`Dialog`, `Select`, `Tabs`, `DropdownMenu`, `Toast`) و Tailwind v4 (`Button`, `Input`, `PasswordInput`, `Textarea`, `FormField`, `Badge` با آیکون + متن + رنگ سمانتیک، `Card`, `Skeleton`/`LoadingState`, `EmptyState`, `ErrorAlert`).
  - ساخت پوسته واکنش‌گرای دوچیدمانه (`AppShell`): لینک پرش به محتوای اصلی، landmarkهای معنایی، نوار ناوبری چسبان پایین موبایل (`< 1024px`) با هدف لمسی ≥ `44×44px` و نوار کناری پایدار راست در دسکتاپ (`≥ 1024px`) به همراه صفحات احراز هویت (`/login`، `/register`) متصل به اسکیمای مشترک `@campus-events/shared` و گاردهای مسیر (`RequireAuth`, `RequireRole` با صفحه فارسی ۴۰۳، و `GuestOnly`).
- **تغییرات ایجادشده توسط Agent**:
  - نصب و بررسی فایل‌های `.d.ts` برای `react-router@8.5.3`، `@tanstack/react-query@5.108.5`، `@radix-ui/react-dialog@1.3.2`، `@radix-ui/react-select@2.4.2`، `@radix-ui/react-tabs@1.2.2`، `@radix-ui/react-dropdown-menu@2.2.2`، `@radix-ui/react-toast@1.3.2` و `@testing-library/user-event@14.6.14`.
  - ایجاد `apps/web/src/styles/index.css` (و حذف `src/index.css` قدیمی)، `src/lib/{cn,query-client,api-client,form-errors,auth-redirect,use-document-title}.ts`، `src/providers/{ThemeProvider,NotificationProvider,AuthProvider,AppProviders}.tsx`، مجموعه `src/components/ui/*`، `src/components/layout/{navigation,ThemeSwitcher,AppShell}.tsx`، `src/components/auth/RouteGuards.tsx`، `src/features/auth/{LoginPage,RegisterPage}.tsx` و صفحات پایه `src/features/pages/{HomePage,RolePlaceholderPage,NotFoundPage}.tsx` همراه با روتر `src/App.tsx`.
  - تکمیل `src/test/setup.ts` (پلی‌فیل‌های `jsdom` برای Radix UI)، بازبینی تست Smoke (`src/app.smoke.spec.tsx` — ۴ تست) و افزودن تست‌های واحد (`src/lib/api-client.spec.ts` — ۳ تست، `src/components/ui/ui-primitives.spec.tsx` — ۶ تست، `src/features/auth/auth-and-guards.spec.tsx` — ۴ تست).
- **نیاز به اصلاح / بازبینی (Review & Fixes)**:
  - در کامپایل و lint اولیه: مشخص شد `DropdownMenuPrimitive.Content` در تایپ‌های Radix `dir` را از `Root` به ارث می‌برد و خود prop `dir` ندارد، ایندکس `PERSIAN_ERROR_BY_CODE` با `noUncheckedIndexedAccess` نیازمند تفکیک `satisfies Record<ErrorCode, string>` است، و قانون `react(set-state-in-effect)` در `oxlint` فراخوانی هم‌زمان `setState` در `useEffect` (`ThemeProvider` و `AuthProvider`) را خطا می‌گیرد؛ هر سه مورد اصلاح شدند.
  - در اجرای تست گاردهای مسیر مشخص شد `GuestOnly` پس از لاگین موفق به‌دلیل ریدایرکت ثابت به `/` مسیر `location.state.from` (مثلاً `/my-events`) را خنثی می‌کرد و `setUser` پیش از `invalidateQueries` ممکن بود صفحه لاگین را پیش از `onSuccess` unmount کند؛ با استخراج `resolveRedirectTarget` در `GuestOnly` و جابه‌جایی ترتیب `setUser` در `AuthProvider` هر دو برطرف شدند.
  - در بازبینی دقیق `self-review`: تکرار ورودی رمز عبور بین `LoginPage` و `RegisterPage` به کامپوننت مشترک `PasswordInput` منتقل شد، موقعیت `ToastViewport` در بازه عرضی میانی (`640px–1023px`) برای جلوگیری از هم‌پوشانی با نوار ناوبری پایین اصلاح شد، هدر موبایل در عرض `360px` برای جلوگیری از فشردگی نام کاربر بهینه‌سازی گردید، رنگ متن لینک فعال ناوبری به `--status-info` با کنتراست بالاتر ارتقا یافت، و تقسیم‌بندی چانک‌ها (`build.rolldownOptions.output.codeSplitting`) در `vite.config.ts` تنظیم شد تا هشدار چانک بالای `500 kB` در بیلد تولیدی حذف شود.
  - نکات مربوط به React Router 8، Radix RTL، `oxlint` و `rolldown` در بخش ۸ فایل `AGENTS.md` ثبت شد.
- **نحوه بررسی صحت خروجی (Verification)**:
  - `pnpm format:check && pnpm lint && pnpm typecheck`: گذر کامل بدون خطا و با **۰ هشدار** روی ۱۴۶ فایل (`oxlint --deny-warnings`).
  - `pnpm test:smoke`: گذر تست‌های Smoke بک‌اند (`app.smoke.spec.ts` — ۴ تست با PG و Redis واقعی) و فرانت‌اند (`app.smoke.spec.tsx` — ۴ تست).
  - `pnpm test` (`test:smoke` + `test:unit` + `test:integration`): گذر کامل تست‌های واحد `shared` (۳ تست)، `api` (۲۹ تست در ۱۲ فایل)، `web` (۱۳ تست در ۳ فایل) و یکپارچه‌سازی `api` (۱۶ تست در ۴ فایل با PG و Redis واقعی).
  - `pnpm build`: بیلد موفق تولیدی هر سه بسته (`shared`, `api`, `web` در `861ms` بدون هیچ هشدار حجم چانک).



---

## ورودی ۸ — فاز ۷: جریان‌های کامل فرانت‌اند (دانشجو، برگزارکننده و مدیر)، تست‌های UI و Playwright E2E/A11y

- **تاریخ**: `2026-12-05`
- **فاز / برنچ**: Phase 7 (`phase/7-web-features` → merged into `main`)
- **ابزار AI مورد استفاده**: Google Antigravity (Coding Agent)
- **خلاصه دستور (Prompt)**:
  > اجرای فاز ۷ مطابق `docs/phases/phase-7.md` و اسکیل `phase-execution`، بازبینی کامل کد، رفع موارد یافت‌شده، به‌روزرسانی مستندات و مرج نهایی در `main`.
- **هدف دستور**:
  - پیاده‌سازی جریان‌های کامل فرانت‌اند بدون هیچ‌گونه منطق کسب‌وکار `R1`–`R7` در کامپوننت‌های React (اتکای صرف به پاسخ‌های سرور و اسکیماهای مشترک `@campus-events/shared`):
    - **کاتالوگ رویدادها (`/`)**: جست‌وجوی عنوان با debounce، فیلتر دسته‌بندی (نوار پیمایش افقی + شیت موبایل و نوار یکپارچه دسکتاپ)، اعلام زنده تعداد نتایج (`aria-live="polite"`), گرید واکنش‌گرای `1 -> 2 -> 3` ستونه با نمایش ظرفیت باقی‌مانده یا نشان تکمیل ظرفیت و وضعیت ثبت‌نام فعلی کاربر.
    - **جزئیات رویداد (`/events/:id`)**: چیدمان دو‌ستونه دسکتاپ (`8/12` + کارت چسبان `4/12`) و نوار اقدام چسبان پایین موبایل، نمایش دقیق وضعیت سروری («ثبت‌نام قطعی»، «فهرست انتظار — نفر X»، «رویداد لغوشده»، «رویداد آغاز شده است»، «ثبت‌نام نشده»)، ثبت‌نام و لغو با دیالوگ تأیید دسترس‌پذیر، `Idempotency-Key` مبتنی بر نیت کاربر و بازخورد دیداری/صفحه‌خوان.
    - **رویدادهای من دانشجو (`/my-events`)**: نمایش ثبت‌نام‌های قطعی/ارتقایافته/انتظار و حفظ صریح رویدادهای لغوشده **R7** با نشان + آیکون + توضیح متنی و غیرفعالسازی لغو.
    - **جریان‌های برگزارکننده (`/organizer/events`، `/organizer/events/new`، `/organizer/events/:id/edit`، `/organizer/events/:id/participants`)**: داشبورد جدول دسکتاپ / کارت موبایل با آمار قطعی و انتظار و دیالوگ لغو رویداد، فرم مشترک ایجاد/ویرایش با اعتبارسنجی Zod v4 و نگاشت خطای **R6** (`CAPACITY_BELOW_CONFIRMED`) روی فیلد ظرفیت، و صفحه شرکت‌کنندگان با Radix `Tabs` («شرکت‌کنندگان قطعی» و «فهرست انتظار به ترتیب ثبت‌نام»).
    - **پنل مدیر (`/admin/users`)**: کارت‌های KPI، جست‌وجو و فیلتر نقش، جدول دسکتاپ / کارت موبایل، تغییر نقش با دیالوگ تأیید و غیرفعالسازی تغییر نقش حساب خود مدیر همراه با راهنمای متنی.
    - **تست‌های هدفمند UI و E2E + دسترس‌پذیری**: تست‌های Vitest + Testing Library و تست‌های سرتاسری Playwright + `@axe-core/playwright` روی حالت‌های روشن/تیره و عرض‌های موبایل و لپ‌تاپ و اتصال در CI.
- **تغییرات ایجادشده توسط Agent**:
  - بررسی فایل‌های `.d.ts` نصب‌شده `@tanstack/react-query@5.108.4` (`keepPreviousData`)، `@playwright/test@1.65.2` و `@axe-core/playwright@4.14.1` و نصب مرورگر Chromium (`1255`).
  - افزودن `ApiClientProvider` (`apps/web/src/providers/ApiClientProvider.tsx`) و اتصال به `AppProviders`/`AuthProvider`، کلیدهای یکپارچه `queryKeys` (`src/lib/query-keys.ts`)، قالب‌بندی فارسی/جلالی و ورودی `datetime-local` (`src/lib/format-fa.ts`)، هوک `useDebouncedValue` و مدیریت کلید یکتایی `useIdempotentKey` (`src/lib/use-idempotent-key.ts`).
  - ایجاد اجزای دامنه در `src/components/events/` (`EventStatusBadges.tsx`، `ConfirmActionDialog.tsx`، `PaginationBar.tsx`).
  - پیاده‌سازی صفحات و سرویس‌های API در `src/features/events/` (`events.api.ts`، `EventCard.tsx`، `EventsCatalogPage.tsx`، `EventDetailPage.tsx`)، `src/features/my-events/MyEventsPage.tsx`، `src/features/organizer/` (`organizer.api.ts`، `OrganizerEventsPage.tsx`، `EventForm.tsx`، `CreateEventPage.tsx`، `EditEventPage.tsx`، `EventParticipantsPage.tsx`) و `src/features/admin/` (`admin.api.ts`، `AdminUsersPage.tsx`)، به‌روزرسانی `App.tsx` و حذف صفحات placeholder فاز ۶.
  - افزودن تست‌های واحد جریان‌ها (`src/features/events/events-flows.spec.tsx` — ۴ تست، `src/features/organizer/organizer-and-admin.spec.tsx` — ۳ تست)، به‌روزرسانی `src/app.smoke.spec.tsx` برای پوشش کاتالوگ واقعی، پیکربندی `apps/web/playwright.config.ts` و `apps/web/e2e/smoke-and-a11y.e2e.ts` (۴ سناریوی کامل E2E + `axe-core` WCAG 2.1 AA) و افزودن اسکریپت `test:e2e` و اجرای آن در `.github/workflows/ci.yml`.
- **نیاز به اصلاح / بازبینی (Review & Fixes)**:
  - در بررسی `oxlint` اولیه: تابع `pad` در `format-fa.ts` و `smoke-and-a11y.e2e.ts` به بیرون از تابع منتقل شد، فراخوانی `Date.now()` در رندر `EventParticipantsPage.tsx` به `useState` ایستا اصلاح شد و وابستگی effect در `EventsCatalogPage.tsx` با `dataUpdatedAt` دقیق شد.
  - در اجرای واقعی `Playwright` و `axe-core`:
    1. اجرای API از طریق `tsx` به‌دلیل حذف `emitDecoratorMetadata` در `IdempotencyInterceptor` خطا می‌داد که در `playwright.config.ts` به اجرای خروجی `tsc` (`pnpm start`) روی `127.0.0.1` تغییر یافت.
    2. در هدر موبایل (`AppShell.tsx`) هنگام ورود کاربر، فشردگی با دکمه تم باعث سرریز افقی `15px` روی عرض `390px` می‌شد و گرید کارت نیز نیازمند `min-w-0` روی `Card` بود؛ اصلاح شد و تست موبایل به حداقل عرض `360×800` ارتقا یافت.
    3. ممیزی `axe-core` روی `/` خطای ساختار HTML5 عناصر `<dl>` (وجود `<div>` تو در تو و `<svg>` هم‌سطح `<dt>`/`<dd>`) و خواندن رنگ میانی حین انیمیشن `transition-colors` را آشکار کرد؛ ساختار لیست‌های اطلاعاتی در `EventCard`، `EventDetailPage` و `MyEventsPage` اصلاح و در تست E2E پایان انیمیشن‌ها منتظر گذاشته شد تا **۰ خطای WCAG** حاصل شود.
    4. ایراد ریدایرکت پس از خروج کاربر از صفحات محافظت‌شده (`handleLogout` در `AppShell.tsx` پیش از `navigate('/')` نشست را پاک می‌کرد و `RequireAuth` مسیر قبلی را در `location.state.from` نگه می‌داشت) با جابه‌جایی `await navigate('/', { replace: true })` به پیش از `await logout()` برطرف شد.
    5. برای حفظ ایزوله‌بودن تست یکپارچه‌سازی `database.integration.spec.ts` (شمارش `@campus.local`)، کاربران و رویدادهای آزمون E2E به دامنه `@e2e-test.local` منتقل شدند و ترتیب تست‌های یکپارچه‌سازی پس از E2E نیز پاس شد.
  - نکات `tsx` و ساختار `<dl>` / `axe-core` در بخش ۸ فایل `AGENTS.md` ثبت شدند.
- **نحوه بررسی صحت خروجی (Verification)**:
  - `pnpm format:check && pnpm lint && pnpm typecheck`: گذر کامل روی ۱۶۹ فایل با **۰ خطا و ۰ هشدار** (`oxlint --deny-warnings`).
  - `pnpm test:smoke`: گذر تست‌های Smoke بک‌اند (`app.smoke.spec.ts` — ۴ تست) و فرانت‌اند (`app.smoke.spec.tsx` — ۴ تست).
  - `pnpm test` (`test:smoke` + `test:unit` + `test:integration`): گذر کامل تست‌های واحد `shared` (۳ تست)، `api` (۲۹ تست در ۱۲ فایل)، `web` (۲۰ تست در ۵ فایل) و یکپارچه‌سازی واقعی PG + Redis (`api` — ۱۶ تست در ۴ فایل).
  - `pnpm test:e2e`: گذر هر ۴ تست سرتاسری Playwright + `@axe-core/playwright` با **۰ خطای critical/serious WCAG 2.1 AA** و **۰ سرریز افقی** در هر دو حالت **روشن و تیره** و نمای **موبایل (`360×800`) و لپ‌تاپ (`1280×800`)**.
  - `pnpm build`: بیلد موفق تولیدی هر سه بسته (`shared`, `api`, `web` در `879ms` بدون هیچ هشدار حجم چانک).


---

## ورودی ۹ — فاز ۸: کانتینرسازی Production، پیکربندی Nginx/TLS، اتوماسیون دیپلوی SSH، ممیزی نهایی و تحویل

- **تاریخ**: `2026-12-05`
- **فاز / برنچ**: Phase 8 (`phase/8-deploy-handover` → merged into `main`)
- **ابزار AI مورد استفاده**: Google Antigravity (Coding Agent)
- **خلاصه دستور (Prompt)**:
  > اجرای فاز ۸ مطابق `docs/phases/phase-8.md` و اسکیل `phase-execution`، بازبینی کامل کد و تنظیمات استقرار، رفع ایرادهای یافت‌شده، نهایی‌سازی مستندات تحویل و مرج در `main`.
- **هدف دستور**:
  - آماده‌سازی کامل زیرساخت Production (بدون Staging) برای VPS شخصی با Docker Compose، Nginx + قالب TLS، و دیپلوی خودکار GitHub Actions پس از عبور CI روی `main`.
  - سخت‌سازی تنظیمات اجرایی بک‌اند و فرانت‌اند برای اجرا پشت Reverse Proxy (`TRUST_PROXY`، حذف `X-Powered-By`، سازگاری `prisma.config.ts` و `seed-cli.js` بدون نیاز به `src/` و `tsx` در ایمیج تولیدی، و CSP سخت‌گیرانه با `/theme-init.js`).
  - نهایی‌سازی `README.md`، `AGENTS.md`، `docs/ROADMAP.md` و `PROMPTS.md` به‌همراه ممیزی کامل عدم نشت اسرار در تاریخچه Git و انطباق با چک‌لیست ۱۰۰ امتیازی ارزیابی.
- **تغییرات ایجادشده توسط Agent**:
  - سخت‌سازی runtime تولیدی:
    - افزودن `TRUST_PROXY` به `apps/api/src/core/config/env.schema.ts` و `resolveTrustProxySetting` + غیرفعالسازی `x-powered-by` در `apps/api/src/common/bootstrap/configure-app.ts` (همراه با تست جدید در `env.schema.spec.ts`).
    - افزودن `executeSeedFromEnv()` و `apps/api/src/core/prisma/seed-cli.ts` و بازنویسی `apps/api/prisma.config.ts` با `dotenv` مستقل از `src/` برای اجرای بدون خطای `prisma migrate deploy` و `node dist/core/prisma/seed-cli.js` در کانتینر تولیدی.
    - هم‌ترازی `.env.example` (`VITE_API_BASE_URL=/api` و `TRUST_PROXY=false`) و انتقال اسکریپت FOUC تم به `apps/web/public/theme-init.js` جهت اعمال CSP بدون `'unsafe-inline'`.
  - کانتینرسازی و شبکه تولیدی:
    - افزودن `.dockerignore` و `.gitattributes` (تضمین پایان خط `LF` برای اسکریپت‌های `.sh` و کانفیگ‌های Nginx).
    - ایجاد `apps/api/Dockerfile` (چندمرحله‌ای با `node:24-alpine`، کاربر غیرریشه `node`، `pnpm deploy --prod --legacy`، `prisma@7.10.1` CLI، `docker-entrypoint.sh` برای مایگریشن/seed و `HEALTHCHECK` روی `/api/health`).
    - ایجاد `apps/web/Dockerfile` (بیلد Vite تولیدی ← `nginx:1.27-alpine` و `HEALTHCHECK` روی `/nginx-health`).
    - ایجاد `deploy/nginx/security-headers.conf`، `deploy/nginx/default.conf` (SPA fallback، پروکسی `/api/`، Gzip، هدرهای امنیتی، Webroot برای Certbot و قالب کامل TLS/HTTPS روی پورت `443`)، `deploy/docker-compose.prod.yml` (ایزوله‌سازی `postgres` و `redis` در شبکه `backend_net` با `internal: true` و اتصال `web-nginx`/`api` در `edge_net`، ولوم‌های پایدار و Healthcheck)، `deploy/.env.prod.example` و `deploy/smoke-check.sh`.
  - اتوماسیون CI/CD و تحویل:
    - ایجاد `.github/workflows/deploy.yml` (اجرای خودکار پس از موفقیت ورک‌فلو `CI` روی `main` و پشتیبانی از `workflow_dispatch` با ورودی `seed_demo`، استقرار از طریق SSH بومی OpenSSH، اجرای مایگریشن/seed و `deploy/smoke-check.sh` و پاک‌سازی ایمیج‌های بلااستفاده).
    - نهایی‌سازی `README.md` (نمای معماری، جدول حساب‌های آزمایشی، راهنمای کامل متغیرهای محیطی، دستورهای تست، راهنمای گام‌به‌گام استقرار VPS + Secretهای گیت‌هاب، یادآوری افزودن Collaborator مدرس و شفاف‌سازی کامل ابزارهای AI و اصلاحات بازبینی) و علامت‌گذاری فاز ۸ به‌عنوان `Done` در `docs/ROADMAP.md`.
- **نیاز به اصلاح / بازبینی (Review & Fixes)**:
  - در بررسی کد، حذف `src/` در ایمیج تولیدی نشان داد `prisma.config.ts` و `prisma/seed.ts` پیش‌تر به `./src/core/config/load-env.js` و `tsx` وابسته بودند؛ با مستقل‌سازی `prisma.config.ts` و افزودن `seed-cli.ts` این وابستگی حذف شد.
  - در آزمون واقعی روی استک `deploy/docker-compose.prod.yml` داخل WSL مشخص شد اجرای `docker compose exec -T api ...` درون اسکریپت `bash -s` بدون `< /dev/null` می‌تواند ورودی استاندارد اسکریپت SSH را مصرف کند و ادامه اسکریپت (`seed` و `smoke-check.sh`) اجرا نشود؛ این مورد در `.github/workflows/deploy.yml` با `< /dev/null` و پاک‌سازی نقل‌قول‌های تک/دوتایی متغیرهای `.env` اصلاح شد.
  - همچنین وجود متغیر `http_proxy` محیط میزبان هنگام تست محلی `127.0.0.1` روی `curl` شناسایی و بدون تغییر رفتار پروداکشن لحاظ شد، و نکات `trust proxy`، وراثت `add_header` در Nginx، و `< /dev/null` در `AGENTS.md` (بخش ۸) ثبت گردید.
- **نحوه بررسی صحت خروجی (Verification)**:
  - `pnpm format:check && pnpm lint && pnpm typecheck`: گذر کامل روی ۱۷۱ فایل با **۰ خطا و ۰ هشدار** (`oxlint --deny-warnings`).
  - `pnpm test:smoke`: گذر تست‌های Smoke بک‌اند (`app.smoke.spec.ts` — ۴ تست) و فرانت‌اند (`app.smoke.spec.tsx` — ۴ تست).
  - `pnpm test`: گذر کامل تست‌های واحد `shared` (۳ تست)، `api` (۳۰ تست در ۱۲ فایل)، `web` (۲۰ تست در ۵ فایل) و یکپارچه‌سازی واقعی PG + Redis (`api` — ۱۶ تست در ۴ فایل).
  - `pnpm test:e2e`: گذر هر ۴ تست سرتاسری Playwright + `@axe-core/playwright` (`54.0s`) با **۰ خطای WCAG** و **۰ سرریز افقی** در هر دو تم روشن/تیره و نماهای موبایل (`360×800`) و لپ‌تاپ (`1280×800`).
  - `pnpm build`: بیلد موفق تولیدی هر سه بسته (`web` در `709ms` بدون هشدار حجم چانک).
  - **آزمون واقعی استک کانتینرهای Production (`deploy/docker-compose.prod.yml`)**:
    - اعتبارسنجی `docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env.prod.example config -q` و بیلد ایمیج‌های تولیدی (`api`: `747MB`، `web-nginx`: `74.8MB`).
    - اجرای موفق هر ۴ سرویس در وضعیت `(healthy)`، اجرای خودکار مایگریشن `20261205125743_init` و seed (`6 users, 6 events, 8 registrations`)، گذر کامل `bash deploy/smoke-check.sh` (`/api/health` → `200`, `/api/events` → `200`, `/` → `200`, `/login` → `200`)، بررسی هدرهای امنیتی و CSP (`script-src 'self'`)، `gzip`، کش `immutable` و `no-cache`، عدم نشت `X-Powered-By`، صدور کوکی `HttpOnly; Secure; SameSite=Lax` در ورود و بازپخش `Idempotent-Replayed: true` در ثبت‌نام از پشت Nginx.
  - **ممیزی تاریخچه Git (`git log --all --name-only`)**: تأیید عدم وجود هیچ فایل `.env`، کلید خصوصی یا رمز حساس در کل تاریخچه مخزن.

