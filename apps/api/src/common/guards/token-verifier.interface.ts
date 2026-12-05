import type { AuthenticatedUser } from '../types/authenticated-user.type.js';

/**
 * Injection token for `IAccessTokenVerifier` (prevents guards/throttler from coupling to AuthService).
 */
export const ACCESS_TOKEN_VERIFIER = Symbol('ACCESS_TOKEN_VERIFIER');

/**
 * Contract for verifying access JWTs and checking Redis revocation blocklists.
 */
export interface IAccessTokenVerifier {
  verifyAccessToken(token: string): Promise<AuthenticatedUser>;
}
