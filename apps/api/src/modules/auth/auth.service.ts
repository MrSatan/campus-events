import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ErrorCode,
  Role,
  type AuthSessionDto,
  type AuthUserDto,
  type LoginDto,
  type RegisterDto,
} from '@campus-events/shared';
import { EmailAlreadyExistsError } from '../../common/errors/domain.errors.js';
import type { AuthenticatedUser } from '../../common/types/authenticated-user.type.js';
import { toAuthUserDto } from '../users/users.mapper.js';
import { USERS_REPOSITORY, type IUsersRepository } from '../users/users.repository.interface.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';

export interface AuthSessionWithRefresh extends AuthSessionDto {
  refreshToken: string;
  refreshTtlSeconds: number;
}

/**
 * Handles user registration, authentication, token refresh rotation, logout, and profile lookup.
 */
@Injectable()
export class AuthService {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly usersRepository: IUsersRepository,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthSessionWithRefresh> {
    const existing = await this.usersRepository.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException({
        code: ErrorCode.EMAIL_ALREADY_EXISTS,
        message: 'این ایمیل قبلاً در سامانه ثبت شده است.',
      });
    }

    const passwordHash = await this.passwordService.hashPassword(dto.password);

    let createdUser;
    try {
      createdUser = await this.usersRepository.create({
        email: dto.email,
        fullName: dto.fullName,
        passwordHash,
        role: Role.STUDENT,
      });
    } catch (error) {
      if (error instanceof EmailAlreadyExistsError) {
        throw new ConflictException({
          code: ErrorCode.EMAIL_ALREADY_EXISTS,
          message: 'این ایمیل قبلاً در سامانه ثبت شده است.',
        });
      }
      throw error;
    }

    const tokens = await this.tokenService.issueTokenPair(createdUser);
    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      refreshTtlSeconds: tokens.refreshTtlSeconds,
      user: toAuthUserDto(createdUser),
    };
  }

  async login(dto: LoginDto): Promise<AuthSessionWithRefresh> {
    const user = await this.usersRepository.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException({
        code: ErrorCode.INVALID_CREDENTIALS,
        message: 'ایمیل یا رمز عبور نادرست است.',
      });
    }

    const passwordMatches = await this.passwordService.verifyPassword(
      dto.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      throw new UnauthorizedException({
        code: ErrorCode.INVALID_CREDENTIALS,
        message: 'ایمیل یا رمز عبور نادرست است.',
      });
    }

    const tokens = await this.tokenService.issueTokenPair(user);
    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      refreshTtlSeconds: tokens.refreshTtlSeconds,
      user: toAuthUserDto(user),
    };
  }

  async refresh(refreshToken: string | undefined): Promise<AuthSessionWithRefresh> {
    if (!refreshToken) {
      throw new UnauthorizedException({
        code: ErrorCode.UNAUTHORIZED,
        message: 'کوکی بازیابی نشست ارسال نشده است.',
      });
    }

    const userId = await this.tokenService.consumeRefreshToken(refreshToken);
    const user = await this.usersRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedException({
        code: ErrorCode.UNAUTHORIZED,
        message: 'حساب کاربری یافت نشد.',
      });
    }

    const tokens = await this.tokenService.issueTokenPair(user);
    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      refreshTtlSeconds: tokens.refreshTtlSeconds,
      user: toAuthUserDto(user),
    };
  }

  async logout(actor: AuthenticatedUser, refreshToken?: string): Promise<void> {
    await this.tokenService.revokeSession(actor, refreshToken);
  }

  async getProfile(userId: string): Promise<AuthUserDto> {
    const user = await this.usersRepository.findById(userId);
    if (!user) {
      throw new NotFoundException({
        code: ErrorCode.USER_NOT_FOUND,
        message: 'کاربر مورد نظر یافت نشد.',
      });
    }
    return toAuthUserDto(user);
  }
}
