import type { Role } from '@campus-events/shared';
import type {
  PaginatedResult,
  PaginationQuery,
} from '../../common/repositories/pagination.interface.js';
import type { TransactionContext } from '../../core/prisma/transaction.interface.js';

/**
 * Injection token for `IUsersRepository`.
 */
export const USERS_REPOSITORY = Symbol('USERS_REPOSITORY');

/**
 * Public user representation excluding credential hashes.
 */
export interface PublicUserRecord {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Internal user persistence entity including `passwordHash` (for Auth verification only).
 */
export interface UserRecord extends PublicUserRecord {
  passwordHash: string;
}

/**
 * Data required to persist a new user account.
 */
export interface CreateUserInput {
  email: string;
  fullName: string;
  passwordHash: string;
  role: Role;
}

/**
 * Filter and pagination parameters for Admin user listing.
 */
export interface ListUsersQuery extends PaginationQuery {
  search?: string;
  role?: Role;
}

/**
 * System-wide summary counts displayed on the Admin dashboard.
 */
export interface AdminSystemStats {
  totalUsers: number;
  totalOrganizers: number;
  upcomingEvents: number;
}

/**
 * Persistence contract for user accounts and Admin user queries.
 */
export interface IUsersRepository {
  findById(id: string, tx?: TransactionContext): Promise<PublicUserRecord | null>;
  findByEmail(email: string, tx?: TransactionContext): Promise<UserRecord | null>;
  create(input: CreateUserInput, tx?: TransactionContext): Promise<PublicUserRecord>;
  updateRole(userId: string, role: Role, tx?: TransactionContext): Promise<PublicUserRecord | null>;
  findManyPaginated(query: ListUsersQuery): Promise<PaginatedResult<PublicUserRecord>>;
  getSystemStats(now: Date): Promise<AdminSystemStats>;
}
