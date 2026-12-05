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
 * Allows anonymous requests when no Authorization header is supplied,
 * while verifying and attaching `request.user` whenever a Bearer token is present.
 */
@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(
    @Inject(ACCESS_TOKEN_VERIFIER)
    private readonly tokenVerifier: IAccessTokenVerifier,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & RequestWithUser>();
    const { headerPresent, token } = extractBearerHeader(request.headers.authorization);

    if (!headerPresent) {
      request.user = undefined;
      return true;
    }

    if (!token) {
      throw new UnauthorizedException({
        code: ErrorCode.UNAUTHORIZED,
        message: 'فرمت توکن احراز هویت معتبر نیست.',
      });
    }

    request.user = await this.tokenVerifier.verifyAccessToken(token);
    return true;
  }
}
