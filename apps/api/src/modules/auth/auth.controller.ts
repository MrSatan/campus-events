import {
  Body,
  Controller,
  Cookies,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  loginSchema,
  registerSchema,
  type AuthSessionDto,
  type AuthUserDto,
  type LoginDto,
  type LogoutResponseDto,
  type RegisterDto,
} from '@campus-events/shared';
import type { CookieOptions, Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../../common/types/authenticated-user.type.js';
import { Idempotent } from '../../core/idempotency/idempotent.decorator.js';
import { ThrottleAuth, ThrottleWrite } from '../../core/throttler/throttle-presets.js';
import { AuthService } from './auth.service.js';

export const REFRESH_TOKEN_COOKIE_NAME = 'campus_refresh_token';
const REFRESH_COOKIE_PATH = '/api/auth';

/**
 * Authentication HTTP endpoints (`/api/auth/*`).
 */
@Controller('auth')
export class AuthController {
  private readonly isProduction: boolean;

  constructor(
    private readonly authService: AuthService,
    configService: ConfigService,
  ) {
    this.isProduction = configService.get<string>('NODE_ENV') === 'production';
  }

  @Post('register')
  @ThrottleAuth()
  @Idempotent()
  async register(
    @Body({ schema: registerSchema }) dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionDto> {
    const session = await this.authService.register(dto);
    this.setRefreshCookie(res, session.refreshToken, session.refreshTtlSeconds);
    return { accessToken: session.accessToken, user: session.user };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ThrottleAuth()
  async login(
    @Body({ schema: loginSchema }) dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionDto> {
    const session = await this.authService.login(dto);
    this.setRefreshCookie(res, session.refreshToken, session.refreshTtlSeconds);
    return { accessToken: session.accessToken, user: session.user };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ThrottleWrite()
  async refresh(
    @Cookies(REFRESH_TOKEN_COOKIE_NAME) refreshToken: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionDto> {
    try {
      const session = await this.authService.refresh(refreshToken);
      this.setRefreshCookie(res, session.refreshToken, session.refreshTtlSeconds);
      return { accessToken: session.accessToken, user: session.user };
    } catch (error) {
      this.clearRefreshCookie(res);
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async logout(
    @CurrentUser() actor: AuthenticatedUser,
    @Cookies(REFRESH_TOKEN_COOKIE_NAME) refreshToken: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LogoutResponseDto> {
    await this.authService.logout(actor, refreshToken);
    this.clearRefreshCookie(res);
    return { success: true };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() actor: AuthenticatedUser): Promise<AuthUserDto> {
    return this.authService.getProfile(actor.id);
  }

  private buildRefreshCookieOptions(maxAgeMs?: number): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.isProduction,
      path: REFRESH_COOKIE_PATH,
      ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
    };
  }

  private setRefreshCookie(res: Response, token: string, ttlSeconds: number): void {
    res.cookie(REFRESH_TOKEN_COOKIE_NAME, token, this.buildRefreshCookieOptions(ttlSeconds * 1000));
  }

  private clearRefreshCookie(res: Response): void {
    res.clearCookie(REFRESH_TOKEN_COOKIE_NAME, this.buildRefreshCookieOptions());
  }
}
