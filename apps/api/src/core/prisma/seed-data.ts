import { PrismaPg } from '@prisma/adapter-pg';
import { hash } from 'bcryptjs';
import { Pool } from 'pg';
import {
  EventCategory,
  EventStatus,
  PrismaClient,
  RegistrationStatus,
  Role,
} from '../../generated/prisma/client.js';
import { loadWorkspaceEnv } from '../config/load-env.js';

const BCRYPT_ROUNDS = 10;
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export interface SeedSummary {
  users: number;
  events: number;
  registrations: number;
}

interface SeedUserSpec {
  id: string;
  email: string;
  fullName: string;
  password: string;
  role: Role;
}

const DEMO_USERS: readonly SeedUserSpec[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'admin@campus.local',
    fullName: 'مدیر سامانه (سارا احمدی)',
    password: 'Admin@1234',
    role: Role.ADMIN,
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'organizer1@campus.local',
    fullName: 'دکتر علی رضایی (انجمن کامپیوتر)',
    password: 'Organizer@1234',
    role: Role.ORGANIZER,
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    email: 'organizer2@campus.local',
    fullName: 'مهندس مریم کریمی (انجمن برق)',
    password: 'Organizer@1234',
    role: Role.ORGANIZER,
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    email: 'student1@campus.local',
    fullName: 'آرش محمدی',
    password: 'Student@1234',
    role: Role.STUDENT,
  },
  {
    id: '00000000-0000-4000-8000-000000000005',
    email: 'student2@campus.local',
    fullName: 'نگار حسینی',
    password: 'Student@1234',
    role: Role.STUDENT,
  },
  {
    id: '00000000-0000-4000-8000-000000000006',
    email: 'student3@campus.local',
    fullName: 'پارسا جلالی',
    password: 'Student@1234',
    role: Role.STUDENT,
  },
];

function offsetDate(base: Date, days: number, hours = 0): Date {
  return new Date(base.getTime() + days * DAY_MS + hours * HOUR_MS);
}

/**
 * Idempotently populates demo accounts (Admin, 2 Organizers, 3 Students)
 * and 6 realistic Persian academic events covering R1–R7 scenarios.
 */
export async function seedDatabase(
  prisma: PrismaClient,
  referenceNow = new Date(),
): Promise<SeedSummary> {
  const passwordHashCache = new Map<string, string>();
  const userIdsByEmail = new Map<string, string>();

  for (const spec of DEMO_USERS) {
    let passwordHash = passwordHashCache.get(spec.password);
    if (!passwordHash) {
      passwordHash = await hash(spec.password, BCRYPT_ROUNDS);
      passwordHashCache.set(spec.password, passwordHash);
    }

    const user = await prisma.user.upsert({
      where: { email: spec.email },
      create: {
        id: spec.id,
        email: spec.email,
        fullName: spec.fullName,
        passwordHash,
        role: spec.role,
      },
      update: {
        fullName: spec.fullName,
        passwordHash,
        role: spec.role,
      },
      select: { id: true, email: true },
    });

    userIdsByEmail.set(user.email, user.id);
  }

  const organizer1Id = userIdsByEmail.get('organizer1@campus.local');
  const organizer2Id = userIdsByEmail.get('organizer2@campus.local');
  const student1Id = userIdsByEmail.get('student1@campus.local');
  const student2Id = userIdsByEmail.get('student2@campus.local');
  const student3Id = userIdsByEmail.get('student3@campus.local');

  if (!organizer1Id || !organizer2Id || !student1Id || !student2Id || !student3Id) {
    throw new Error('Failed to resolve seeded demo user IDs.');
  }

  const demoEvents = [
    {
      id: '10000000-0000-4000-8000-000000000001',
      organizerId: organizer1Id,
      title: 'کارگاه عملی Docker و NestJS',
      description:
        'آموزش گام‌به‌گام کانتینرسازی سرویس‌های بک‌اند و پیاده‌سازی معماری ماژولار در NestJS به‌همراه تمرین عملی.',
      category: EventCategory.WORKSHOP,
      startsAt: offsetDate(referenceNow, 7, 0),
      endsAt: offsetDate(referenceNow, 7, 3),
      location: 'تالار خوارزمی - دانشکده مهندسی کامپیوتر',
      capacity: 20,
      status: EventStatus.PUBLISHED,
      cancelledAt: null,
    },
    {
      id: '10000000-0000-4000-8000-000000000002',
      organizerId: organizer1Id,
      title: 'سمینار امنیت وب و معماری مدرن',
      description:
        'بررسی الگوهای احراز هویت JWT، جلوگیری از حملات رایج وب و مدیریت هم‌زمانی در سیستم‌های پرترافیک.',
      category: EventCategory.SEMINAR,
      startsAt: offsetDate(referenceNow, 10, 0),
      endsAt: offsetDate(referenceNow, 10, 2),
      location: 'آمفی‌تئاتر مرکزی دانشگاه',
      capacity: 2,
      status: EventStatus.PUBLISHED,
      cancelledAt: null,
    },
    {
      id: '10000000-0000-4000-8000-000000000003',
      organizerId: organizer1Id,
      title: 'مسابقه برنامه‌نویسی الگوریتمی دانشگاه',
      description:
        'رقابت تیمی و انفرادی حل مسائل الگوریتمی و ساختار داده با داوری برخط و جوایز علمی برای تیم‌های برتر.',
      category: EventCategory.COMPETITION,
      startsAt: offsetDate(referenceNow, 14, 0),
      endsAt: offsetDate(referenceNow, 14, 5),
      location: 'سایت مرکزی کامپیوتر - طبقه دوم',
      capacity: 30,
      status: EventStatus.PUBLISHED,
      cancelledAt: null,
    },
    {
      id: '10000000-0000-4000-8000-000000000004',
      organizerId: organizer2Id,
      title: 'بازدید علمی از مرکز داده ملی',
      description:
        'آشنایی نزدیک با زیرساخت‌های شبکه، سیستم‌های خنک‌سازی صنعتی، پایداری سرویس و معماری مراکز داده.',
      category: EventCategory.SCIENTIFIC_VISIT,
      startsAt: offsetDate(referenceNow, 20, 0),
      endsAt: offsetDate(referenceNow, 20, 4),
      location: 'محل تجمع: سردر اصلی دانشگاه',
      capacity: 15,
      status: EventStatus.PUBLISHED,
      cancelledAt: null,
    },
    {
      id: '10000000-0000-4000-8000-000000000005',
      organizerId: organizer2Id,
      title: 'کارگاه گیت و کار تیمی',
      description:
        'مرور جریان کار برنچینگ، حل تعارض‌ها و بازبینی کد در پروژه‌های نرم‌افزاری دانشجویی.',
      category: EventCategory.WORKSHOP,
      startsAt: offsetDate(referenceNow, -1, 0),
      endsAt: offsetDate(referenceNow, -1, 3),
      location: 'کارگاه ۱ دانشکده مهندسی برق',
      capacity: 25,
      status: EventStatus.PUBLISHED,
      cancelledAt: null,
    },
    {
      id: '10000000-0000-4000-8000-000000000006',
      organizerId: organizer2Id,
      title: 'نشست معرفی گرایش‌های هوش مصنوعی',
      description:
        'معرفی حوزه‌های پژوهشی یادگیری ماشین، بینایی ماشین و پردازش زبان طبیعی برای دانشجویان کارشناسی.',
      category: EventCategory.OTHER,
      startsAt: offsetDate(referenceNow, 5, 0),
      endsAt: offsetDate(referenceNow, 5, 2),
      location: 'سالن سمینار دانشکده برق',
      capacity: 40,
      status: EventStatus.CANCELLED,
      cancelledAt: offsetDate(referenceNow, 0, -1),
    },
  ] as const;

  for (const event of demoEvents) {
    await prisma.event.upsert({
      where: { id: event.id },
      create: event,
      update: {
        organizerId: event.organizerId,
        title: event.title,
        description: event.description,
        category: event.category,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        location: event.location,
        capacity: event.capacity,
        status: event.status,
        cancelledAt: event.cancelledAt,
      },
    });
  }

  const baseCreatedAt = new Date(referenceNow.getTime() - 10 * 60 * 1000);
  const demoRegistrations = [
    {
      id: '20000000-0000-4000-8000-000000000001',
      eventId: demoEvents[0].id,
      userId: student1Id,
      status: RegistrationStatus.CONFIRMED,
      createdAt: new Date(baseCreatedAt.getTime() + 1_000),
    },
    {
      id: '20000000-0000-4000-8000-000000000002',
      eventId: demoEvents[0].id,
      userId: student2Id,
      status: RegistrationStatus.CONFIRMED,
      createdAt: new Date(baseCreatedAt.getTime() + 2_000),
    },
    {
      id: '20000000-0000-4000-8000-000000000003',
      eventId: demoEvents[1].id,
      userId: student1Id,
      status: RegistrationStatus.CONFIRMED,
      createdAt: new Date(baseCreatedAt.getTime() + 3_000),
    },
    {
      id: '20000000-0000-4000-8000-000000000004',
      eventId: demoEvents[1].id,
      userId: student2Id,
      status: RegistrationStatus.CONFIRMED,
      createdAt: new Date(baseCreatedAt.getTime() + 4_000),
    },
    {
      id: '20000000-0000-4000-8000-000000000005',
      eventId: demoEvents[1].id,
      userId: student3Id,
      status: RegistrationStatus.WAITLISTED,
      createdAt: new Date(baseCreatedAt.getTime() + 5_000),
    },
    {
      id: '20000000-0000-4000-8000-000000000006',
      eventId: demoEvents[2].id,
      userId: student2Id,
      status: RegistrationStatus.CONFIRMED,
      createdAt: new Date(baseCreatedAt.getTime() + 6_000),
    },
    {
      id: '20000000-0000-4000-8000-000000000007',
      eventId: demoEvents[4].id,
      userId: student3Id,
      status: RegistrationStatus.CONFIRMED,
      createdAt: new Date(baseCreatedAt.getTime() + 7_000),
    },
    {
      id: '20000000-0000-4000-8000-000000000008',
      eventId: demoEvents[5].id,
      userId: student1Id,
      status: RegistrationStatus.CONFIRMED,
      createdAt: new Date(baseCreatedAt.getTime() + 8_000),
    },
  ];

  for (const reg of demoRegistrations) {
    const existing = await prisma.registration.findFirst({
      where: {
        OR: [
          { id: reg.id },
          {
            eventId: reg.eventId,
            userId: reg.userId,
            status: { in: [RegistrationStatus.CONFIRMED, RegistrationStatus.WAITLISTED] },
          },
        ],
      },
      select: { id: true },
    });

    if (!existing) {
      await prisma.registration.create({ data: reg });
    }
  }

  return {
    users: DEMO_USERS.length,
    events: demoEvents.length,
    registrations: demoRegistrations.length,
  };
}

/**
 * CLI runner used by both `prisma/seed.ts` (dev/CI via `tsx`) and compiled `dist/core/prisma/seed-cli.js` (production).
 */
export async function executeSeedFromEnv(): Promise<void> {
  loadWorkspaceEnv();

  const databaseUrl = process.env['DATABASE_URL'];
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is required to seed the database.');
  }

  const pool = new Pool({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const summary = await seedDatabase(prisma);
    process.stdout.write(
      `Seeded Campus Events database (${summary.users} users, ${summary.events} events, ${summary.registrations} registrations).\n`,
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}
