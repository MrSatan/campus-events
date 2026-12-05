import { Injectable } from '@nestjs/common';
import { compare, hash } from 'bcryptjs';

const BCRYPT_ROUNDS = 10;

/**
 * Encapsulates password hashing and constant-time verification using `bcryptjs`.
 */
@Injectable()
export class PasswordService {
  hashPassword(plainPassword: string): Promise<string> {
    return hash(plainPassword, BCRYPT_ROUNDS);
  }

  verifyPassword(plainPassword: string, passwordHash: string): Promise<boolean> {
    return compare(plainPassword, passwordHash);
  }
}
