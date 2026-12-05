import { Module } from '@nestjs/common';
import { PrismaUsersRepository } from './users.repository.js';
import { USERS_REPOSITORY } from './users.repository.interface.js';

/**
 * Users module encapsulating Prisma user persistence behind `USERS_REPOSITORY`.
 */
@Module({
  providers: [
    PrismaUsersRepository,
    {
      provide: USERS_REPOSITORY,
      useExisting: PrismaUsersRepository,
    },
  ],
  exports: [USERS_REPOSITORY],
})
export class UsersModule {}
