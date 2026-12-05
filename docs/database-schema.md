# Database Schema & Data Integrity Specification

## 1. Technology Choice & Prisma 7 Rules
- **Database**: PostgreSQL `16+`
- **ORM**: Prisma `7.x` (pinned `prisma@7` and `@prisma/client@7`, using `@prisma/adapter-pg` + `pg` Pool)
- **Prisma 7 Config Requirements**:
  - `apps/api/prisma/schema.prisma` uses `provider = "prisma-client"` and **omits** `url = env("DATABASE_URL")`.
  - `apps/api/prisma.config.ts` loads `dotenv/config` and provides `datasource.url = env("DATABASE_URL")` for Prisma CLI migrations and generation.
  - `PrismaService` instantiates `new Pool({ connectionString })` and passes `new PrismaPg(pool)` to `super({ adapter })`.

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    USER ||--o{ EVENT : "organizes (organizer_id)"
    USER ||--o{ REGISTRATION : "registers (user_id)"
    EVENT ||--o{ REGISTRATION : "has (event_id)"

    USER {
        uuid id PK
        string email UK
        string full_name
        string password_hash
        enum role "STUDENT | ORGANIZER | ADMIN"
        timestamptz created_at
        timestamptz updated_at
    }

    EVENT {
        uuid id PK
        uuid organizer_id FK
        string title
        text description
        enum category "WORKSHOP | SEMINAR | COMPETITION | SCIENTIFIC_VISIT | OTHER"
        timestamptz starts_at
        timestamptz ends_at
        string location
        int capacity
        enum status "PUBLISHED | CANCELLED"
        timestamptz cancelled_at
        timestamptz created_at
        timestamptz updated_at
    }

    REGISTRATION {
        uuid id PK
        uuid event_id FK
        uuid user_id FK
        enum status "CONFIRMED | WAITLISTED | CANCELLED"
        timestamptz promoted_at
        timestamptz cancelled_at
        timestamptz created_at
        timestamptz updated_at
    }
```

---

## 3. Domain Enums

| Enum | Values | Persian UI Labels |
| :--- | :--- | :--- |
| `Role` | `STUDENT`, `ORGANIZER`, `ADMIN` | دانشجو، برگزارکننده، مدیر سامانه |
| `EventCategory` | `WORKSHOP`, `SEMINAR`, `COMPETITION`, `SCIENTIFIC_VISIT`, `OTHER` | کارگاه، سمینار، مسابقه، بازدید علمی، سایر موارد |
| `EventStatus` | `PUBLISHED`, `CANCELLED` | منتشرشده، لغوشده |
| `RegistrationStatus` | `CONFIRMED`, `WAITLISTED`, `CANCELLED` | ثبت‌نام قطعی، فهرست انتظار، لغوشده |

> **Single-Role Invariant**: `User.role` is a single non-nullable `Role` column, enforcing that every user has **exact one role** (`project.txt` §4).

---

## 4. Constraints & Indexes

### Primary Indexes (defined in `schema.prisma`)
1. `users(email)` — `UNIQUE`
2. `users(role)` — fast filtering in Admin panel
3. `events(status, starts_at)` — fast public catalog query (`status = 'PUBLISHED' AND starts_at > NOW()`)
4. `events(category, status, starts_at)` — category filter
5. `events(organizer_id, starts_at)` — Organizer `My Events`
6. `registrations(event_id, status, created_at, id)` — **critical covering index** for:
   - Counting `CONFIRMED` seats for an event
   - Fetching FIFO `WAITLISTED` queue (`ORDER BY created_at ASC, id ASC`)
   - Computing a student's exact 1-based waitlist position without table scans
7. `registrations(user_id, status, created_at)` — Student `My Events`

### Custom SQL Constraints (added in migration SQL)
1. **R4 Partial Unique Index (Zero Duplicate Active Registrations)**:
   ```sql
   CREATE UNIQUE INDEX "registrations_active_event_user_uidx"
   ON "registrations" ("event_id", "user_id")
   WHERE "status" IN ('CONFIRMED', 'WAITLISTED');
   ```
   - Guarantees at the PostgreSQL engine level that a student can NEVER hold two active (`CONFIRMED` or `WAITLISTED`) registrations for the same event, even under race conditions.
   - Allows historical `CANCELLED` records to stay intact (auditability) and allows re-registration before `starts_at` if a student previously cancelled.
2. **Event Sanity Check Constraints**:
   ```sql
   ALTER TABLE "events"
     ADD CONSTRAINT "events_capacity_positive_chk" CHECK ("capacity" >= 1),
     ADD CONSTRAINT "events_time_order_chk" CHECK ("ends_at" > "starts_at");
   ```

---

## 5. Transactional Flows for Rules `R1`–`R7`

### A. Register Student (`POST /events/:id/registrations`)
Inside `prisma.$transaction`:
1. Lock event row: `SELECT id FROM "events" WHERE id = $1 FOR UPDATE`.
2. Load event; if not found → `404`.
3. Check **R7**: if `event.status === 'CANCELLED'` → `409 EVENT_CANCELLED`.
4. Check **R5**: if `now >= event.startsAt` → `409 EVENT_ALREADY_STARTED`.
5. Check **R4**: query active registration (`eventId`, `userId`, `status IN (CONFIRMED, WAITLISTED)`); if exists → `409 ALREADY_REGISTERED`.
6. Count active `CONFIRMED` registrations for `eventId`.
7. **R1 & R2**:
   - If `confirmedCount < event.capacity` → insert `Registration` with `status = 'CONFIRMED'`.
   - Else → insert `Registration` with `status = 'WAITLISTED'`.
8. Commit transaction, bump Redis catalog cache version, compute waitlist position if `WAITLISTED`, return registration DTO.

### B. Cancel Student Registration (`DELETE /events/:id/registrations/me`)
Inside `prisma.$transaction`:
1. Lock event row: `SELECT id FROM "events" WHERE id = $1 FOR UPDATE`.
2. Load event; check **R7** (`CANCELLED` → `409`) and **R5** (`now >= startsAt` → `409`).
3. Find user's active registration (`CONFIRMED` or `WAITLISTED`); if none → `404 REGISTRATION_NOT_FOUND`.
4. Update registration to `status = 'CANCELLED', cancelledAt = now`.
5. **R3 (Auto-Promotion)**: If previous status was `CONFIRMED`:
   - Query earliest waitlisted registration: `WHERE eventId = $1 AND status = 'WAITLISTED' ORDER BY createdAt ASC, id ASC LIMIT 1`.
   - If found, update it to `status = 'CONFIRMED', promotedAt = now`.
6. Commit transaction and bump Redis catalog cache version.

### C. Update Event Capacity (`PATCH /events/:id`)
Inside `prisma.$transaction`:
1. Lock event row `FOR UPDATE`, verify `event.organizerId === actor.id` (else `403`), verify `event.status !== 'CANCELLED'` (else `409`).
2. Count current `CONFIRMED` registrations.
3. **R6**: If `dto.capacity < confirmedCount` → `409 CAPACITY_BELOW_CONFIRMED`.
4. Update event fields.
5. **Consistency Bonus**: If `dto.capacity > confirmedCount`, fetch up to `(dto.capacity - confirmedCount)` earliest `WAITLISTED` registrations (`ORDER BY createdAt ASC, id ASC`) and atomically promote them to `CONFIRMED` (`promotedAt = now`).
6. Commit transaction and bump Redis catalog cache version.

---

## 6. Idempotent Seed Data (`apps/api/prisma/seed.ts`)

Must be safe to run multiple times (`upsert` by unique email / deterministic event IDs) and provide ready-to-test demo data for the instructor (`project.txt` §10):

### Demo Accounts (Non-Sensitive Academic Passwords)
| Role | Email | Password | Persian Full Name |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `admin@campus.local` | `Admin@1234` | مدیر سامانه (سارا احمدی) |
| `ORGANIZER` | `organizer1@campus.local` | `Organizer@1234` | دکتر علی رضایی (انجمن کامپیوتر) |
| `ORGANIZER` | `organizer2@campus.local` | `Organizer@1234` | مهندس مریم کریمی (انجمن برق) |
| `STUDENT` | `student1@campus.local` | `Student@1234` | آرش محمدی |
| `STUDENT` | `student2@campus.local` | `Student@1234` | نگار حسینی |
| `STUDENT` | `student3@campus.local` | `Student@1234` | پارسا جلالی |

### Sample Events (Covering Every Scenario)
1. **کارگاه عملی Docker و NestJS** (`WORKSHOP`, upcoming +7 days, capacity 20, 2 confirmed) — normal open event.
2. **سمینار امنیت وب و معماری مدرن** (`SEMINAR`, upcoming +10 days, capacity 2, 2 confirmed + 1 waitlisted) — full event demonstrating **R2** waitlist & **R3** promotion!
3. **مسابقه برنامه‌نویسی الگوریتمی دانشگاه** (`COMPETITION`, upcoming +14 days, capacity 30, 1 confirmed) — competition category.
4. **بازدید علمی از مرکز داده ملی** (`SCIENTIFIC_VISIT`, upcoming +20 days, capacity 15, 0 confirmed) — scientific visit category.
5. **کارگاه گیت و کار تیمی** (`WORKSHOP`, started yesterday, capacity 25, 1 confirmed) — past/started event demonstrating **R5**.
6. **نشست معرفی گرایش‌های هوش مصنوعی** (`OTHER`, upcoming +5 days, `CANCELLED`, 1 previously confirmed student) — cancelled event demonstrating **R7** (hidden from catalog, visible as «لغوشده» in Student 1's `My Events`).
