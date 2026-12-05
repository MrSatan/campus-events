import type { Role } from '@campus-events/shared';

/**
 * Verified caller claims extracted from an active access JWT and attached to `request.user`.
 */
export interface AuthenticatedUser {
  id: string;
  email: string;
  role: Role;
  jti: string;
  exp: number;
}

/**
 * Minimal HTTP request projection carrying the authenticated caller.
 */
export interface RequestWithUser {
  user?: AuthenticatedUser;
}
