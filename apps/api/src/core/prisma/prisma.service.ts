import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { PrismaClient } from '../../generated/prisma/client.js';
import type {
  ITransactionManager,
  TransactionContext,
  TransactionOptions,
} from './transaction.interface.js';

const DEFAULT_DEV_DATABASE_URL = 'postgresql://campus:campus_dev_pw@localhost:5432/campus_events';

/**
 * Prisma 7 database client backed by `@prisma/adapter-pg` and `pg.Pool`.
 * Inject only into Repository classes, `PostgresHealthIndicator`, and seed/test helpers.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy, ITransactionManager
{
  private readonly logger = new Logger(PrismaService.name);
  private readonly pool: Pool;

  constructor(configService: ConfigService) {
    const connectionString = configService.get<string>('DATABASE_URL') ?? DEFAULT_DEV_DATABASE_URL;
    const pool = new Pool({
      connectionString,
      max: 15,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });

    pool.on('error', (error) => {
      this.logger.warn(`PostgreSQL pool background error: ${error.message}`);
    });

    const adapter = new PrismaPg(pool);
    super({ adapter });
    this.pool = pool;
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Initial PostgreSQL connection failed: ${message}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    await this.pool.end();
  }

  async ping(): Promise<void> {
    await this.$queryRaw`SELECT 1`;
  }

  runInTransaction<T>(
    fn: (tx: TransactionContext) => Promise<T>,
    options?: TransactionOptions,
  ): Promise<T> {
    return this.$transaction(async (tx) => fn(tx), {
      maxWait: options?.maxWait ?? 5_000,
      timeout: options?.timeout ?? 10_000,
    });
  }

  async lockEventRow(tx: TransactionContext, eventId: string): Promise<boolean> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "events" WHERE id = ${eventId}::uuid FOR UPDATE
    `;
    return rows.length > 0;
  }
}
