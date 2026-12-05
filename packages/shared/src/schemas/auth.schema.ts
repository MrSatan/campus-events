import { z } from 'zod';
import type { Role } from '../enums/domain-enums.js';

const normalizedEmailSchema = z
  .string({ error: 'ایمیل الزامی است.' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'فرمت ایمیل معتبر نیست.' }));

/**
 * Payload schema for self-registration (`POST /api/auth/register`).
 * Always creates a STUDENT account on the server side.
 */
export const registerSchema = z.object({
  fullName: z
    .string({ error: 'نام و نام خانوادگی الزامی است.' })
    .trim()
    .min(2, { error: 'نام و نام خانوادگی باید حداقل ۲ کاراکتر باشد.' })
    .max(100, { error: 'نام و نام خانوادگی نمی‌تواند بیشتر از ۱۰۰ کاراکتر باشد.' }),
  email: normalizedEmailSchema,
  password: z
    .string({ error: 'رمز عبور الزامی است.' })
    .min(8, { error: 'رمز عبور باید حداقل ۸ کاراکتر باشد.' })
    .max(128, { error: 'رمز عبور نمی‌تواند بیشتر از ۱۲۸ کاراکتر باشد.' }),
});

/**
 * Payload schema for user login (`POST /api/auth/login`).
 */
export const loginSchema = z.object({
  email: normalizedEmailSchema,
  password: z
    .string({ error: 'رمز عبور الزامی است.' })
    .min(1, { error: 'رمز عبور الزامی است.' })
    .max(128, { error: 'رمز عبور معتبر نیست.' }),
});

export type RegisterDto = z.infer<typeof registerSchema>;
export type LoginDto = z.infer<typeof loginSchema>;

/**
 * Public user representation (never includes passwordHash).
 */
export interface AuthUserDto {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  createdAt: string;
}

/**
 * Authenticated session response returned on register, login, and token refresh.
 */
export interface AuthSessionDto {
  accessToken: string;
  user: AuthUserDto;
}

/**
 * Confirmation payload returned by `POST /api/auth/logout`.
 */
export interface LogoutResponseDto {
  success: boolean;
}
