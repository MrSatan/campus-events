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
