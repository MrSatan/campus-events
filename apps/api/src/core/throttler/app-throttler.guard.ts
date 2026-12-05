import { Inject, Injectable, Optional } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
  type ThrottlerModuleOptions,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import { extractBearerHeader } from '../../common/guards/auth-header.util.js';
import {
  ACCESS_TOKEN_VERIFIER,
  type IAccessTokenVerifier,
} from '../../common/guards/token-verifier.interface.js';
import type { RequestWithUser } from '../../common/types/authenticated-user.type.js';

/**
 * Rate-limit guard tracking authenticated requests by verified `userId` and anonymous/public
 * requests by normalized client IP address.
 */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storageService: ThrottlerStorage,
    reflector: Reflector,
    @Optional()
    @Inject(ACCESS_TOKEN_VERIFIER)
    private readonly tokenVerifier?: IAccessTokenVerifier,
  ) {
    super(options, storageService, reflector);
  }

  protected override async getTracker(req: Record<string, unknown>): Promise<string> {
    const requestWithUser = req as RequestWithUser;
    if (requestWithUser.user?.id) {
      return `user:${requestWithUser.user.id}`;
    }

    const headers = req['headers'];
    const authHeader =
      headers !== null && typeof headers === 'object'
        ? (headers as Record<string, string | string[] | undefined>)['authorization']
        : undefined;
    const { token } = extractBearerHeader(authHeader);

    if (token && this.tokenVerifier) {
      try {
        const verified = await this.tokenVerifier.verifyAccessToken(token);
        return `user:${verified.id}`;
      } catch {
        // Fall back to IP tracking when Bearer token is expired, invalid, or revoked.
      }
    }

    const normalizedIp = await super.getTracker(req);
    return `ip:${normalizedIp}`;
  }
}
