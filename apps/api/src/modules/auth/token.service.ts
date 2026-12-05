import { randomUUID } from 'node:crypto';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ErrorCode, roleSchema } from '@campus-events/shared';
import type { IAccessTokenVerifier } from '../../common/guards/token-verifier.interface.js';
import type { AuthenticatedUser } from '../../common/types/authenticated-user.type.js';
import { parseDurationToSeconds } from '../../common/utils/duration.util.js';
import { REDIS_SERVICE } from '../../core/redis/redis.constants.js';
import type { IRedisService } from '../../core/redis/redis.interface.js';
import type { PublicUserRecord } from '../users/users.repository.interface.js';

const ACCESS_BLOCKLIST_PREFIX = 'auth:bl:';
const REFRESH_TOKEN_PREFIX = 'auth:rt:';

export interface IssuedTokenPair {
  accessToken: string;
  refreshToken: string;
  refreshTtlSeconds: number;
}

interface RawJwtClaims {
  sub?: unknown;
  email?: unknown;
  role?: unknown;
  jti?: unknown;
  type?: unknown;
  exp?: unknown;
}

/**
 * Issues, verifies, rotates, and revokes Access/Refresh JWTs backed by Redis `jti` state.
 */
@Injectable()
export class TokenService implements IAccessTokenVerifier {
  private readonly accessSecret: string;
  private readonly refreshSecret: string;
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlSeconds: number;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @Inject(REDIS_SERVICE) private readonly redisService: IRedisService,
  ) {
    this.accessSecret = this.getRequiredConfig('JWT_ACCESS_SECRET');
    this.refreshSecret = this.getRequiredConfig('JWT_REFRESH_SECRET');
    this.accessTtlSeconds = parseDurationToSeconds(this.getRequiredConfig('JWT_ACCESS_TTL'));
    this.refreshTtlSeconds = parseDurationToSeconds(this.getRequiredConfig('JWT_REFRESH_TTL'));
  }

  private getRequiredConfig(key: string): string {
    const value = this.configService.get<string>(key);
    if (!value) {
      throw new Error(`Missing required JWT configuration: ${key}`);
    }
    return value;
  }

  async issueTokenPair(user: PublicUserRecord): Promise<IssuedTokenPair> {
    const accessJti = randomUUID();
    const refreshJti = randomUUID();

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        {
          sub: user.id,
          email: user.email,
          role: user.role,
          jti: accessJti,
          type: 'access',
        },
        {
          secret: this.accessSecret,
          expiresIn: this.accessTtlSeconds,
        },
      ),
      this.jwtService.signAsync(
        {
          sub: user.id,
          jti: refreshJti,
          type: 'refresh',
        },
        {
          secret: this.refreshSecret,
          expiresIn: this.refreshTtlSeconds,
        },
      ),
    ]);

    await this.redisService.set(
      `${REFRESH_TOKEN_PREFIX}${refreshJti}`,
      user.id,
      this.refreshTtlSeconds,
    );

    return {
      accessToken,
      refreshToken,
      refreshTtlSeconds: this.refreshTtlSeconds,
    };
  }

  async verifyAccessToken(token: string): Promise<AuthenticatedUser> {
    let payload: RawJwtClaims;
    try {
      payload = await this.jwtService.verifyAsync<RawJwtClaims>(token, {
        secret: this.accessSecret,
      });
    } catch {
      throw new UnauthorizedException({
        code: ErrorCode.UNAUTHORIZED,
        message: 'توکن دسترسی نامعتبر یا منقضی شده است.',
      });
    }

    const parsedRole = roleSchema.safeParse(payload.role);
    if (
      payload.type !== 'access' ||
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      !parsedRole.success ||
      typeof payload.jti !== 'string' ||
      typeof payload.exp !== 'number'
    ) {
      throw new UnauthorizedException({
        code: ErrorCode.UNAUTHORIZED,
        message: 'ساختار توکن دسترسی معتبر نیست.',
      });
    }

    const isRevoked = await this.redisService.get(`${ACCESS_BLOCKLIST_PREFIX}${payload.jti}`);
    if (isRevoked !== null) {
      throw new UnauthorizedException({
        code: ErrorCode.TOKEN_REVOKED,
        message: 'نشست کاربری شما خاتمه یافته است. لطفاً دوباره وارد شوید.',
      });
    }

    return {
      id: payload.sub,
      email: payload.email,
      role: parsedRole.data,
      jti: payload.jti,
      exp: payload.exp,
    };
  }

  async consumeRefreshToken(refreshToken: string): Promise<string> {
    let payload: RawJwtClaims;
    try {
      payload = await this.jwtService.verifyAsync<RawJwtClaims>(refreshToken, {
        secret: this.refreshSecret,
      });
    } catch {
      throw new UnauthorizedException({
        code: ErrorCode.UNAUTHORIZED,
        message: 'نشست کاربری نامعتبر یا منقضی شده است.',
      });
    }

    if (
      payload.type !== 'refresh' ||
      typeof payload.sub !== 'string' ||
      typeof payload.jti !== 'string'
    ) {
      throw new UnauthorizedException({
        code: ErrorCode.UNAUTHORIZED,
        message: 'توکن بازیابی معتبر نیست.',
      });
    }

    const storedUserId = await this.redisService.getDel(`${REFRESH_TOKEN_PREFIX}${payload.jti}`);
    if (!storedUserId || storedUserId !== payload.sub) {
      throw new UnauthorizedException({
        code: ErrorCode.TOKEN_REVOKED,
        message: 'توکن بازیابی قبلاً استفاده یا لغو شده است.',
      });
    }

    return storedUserId;
  }

  async revokeSession(accessUser: AuthenticatedUser, refreshToken?: string): Promise<void> {
    const nowSeconds = Math.floor(Date.now() / 1000);
    const remainingAccessTtl = Math.max(1, accessUser.exp - nowSeconds);

    const tasks: Array<Promise<unknown>> = [
      this.redisService.set(`${ACCESS_BLOCKLIST_PREFIX}${accessUser.jti}`, '1', remainingAccessTtl),
    ];

    if (refreshToken) {
      try {
        const refreshPayload = await this.jwtService.verifyAsync<RawJwtClaims>(refreshToken, {
          secret: this.refreshSecret,
          ignoreExpiration: true,
        });
        if (refreshPayload.type === 'refresh' && typeof refreshPayload.jti === 'string') {
          tasks.push(this.redisService.del(`${REFRESH_TOKEN_PREFIX}${refreshPayload.jti}`));
        }
      } catch {
        // Ignore invalid/forged refresh cookies during logout; access token blocklist still executes.
      }
    }

    await Promise.all(tasks);
  }
}
