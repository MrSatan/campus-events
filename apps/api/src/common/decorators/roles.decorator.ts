import { SetMetadata } from '@nestjs/common';
import type { Role } from '@campus-events/shared';

export const ROLES_KEY = 'roles';

/**
 * Declares which user roles are permitted to access a controller or route handler.
 */
export const Roles = (...roles: Role[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);
