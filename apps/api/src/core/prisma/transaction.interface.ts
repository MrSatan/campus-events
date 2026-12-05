import type { Prisma } from '../../generated/prisma/client.js';

/**
 * Interactive transaction client context passed across service and repository boundaries.
 */
export type TransactionContext = Prisma.TransactionClient;

/**
 * Options controlling interactive database transaction timeouts and isolation.
 */
export interface TransactionOptions {
  maxWait?: number;
  timeout?: number;
}

/**
 * Abstraction over database interactive transactions and row-level locking (`FOR UPDATE`).
 */
export interface ITransactionManager {
  runInTransaction<T>(
    fn: (tx: TransactionContext) => Promise<T>,
    options?: TransactionOptions,
  ): Promise<T>;
  lockEventRow(tx: TransactionContext, eventId: string): Promise<boolean>;
}
