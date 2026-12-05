import {
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ErrorCode } from '@campus-events/shared';
import type { Request } from 'express';
import type { RequestWithUser } from '../types/authenticated-user.type.js';
import { extractBearerHeader } from './auth-header.util.js';
import { ACCESS_TOKEN_VERIFIER, type IAccessTokenVerifier } from './token-verifier.interface.js';

/**
 * Enforces a valid, non-revoked Bearer access JWT and populates `request.user`.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(ACCESS_TOKEN_VERIFIER)
    private readonly tokenVerifier: IAccessTokenVerifier,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & RequestWithUser>();
    const { token } = extractBearerHeader(request.headers.authorization);

    if (!token) {
      throw new UnauthorizedException({
        code: ErrorCode.UNAUTHORIZED,
        message: 'برای دسترسی به این بخش باید وارد حساب کاربری خود شوید.',
      });
    }

    request.user = await this.tokenVerifier.verifyAccessToken(token);
    return true;
  }
}
