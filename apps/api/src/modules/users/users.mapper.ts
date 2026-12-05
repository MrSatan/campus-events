import type { AuthUserDto } from '@campus-events/shared';
import type { PublicUserRecord } from './users.repository.interface.js';

/**
 * Projects a sanitized `PublicUserRecord` onto the shared `AuthUserDto` (never exposes `passwordHash`).
 */
export function toAuthUserDto(user: PublicUserRecord): AuthUserDto {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}
