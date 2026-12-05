import { Global, Module } from '@nestjs/common';
import { TRANSACTION_MANAGER } from './prisma.constants.js';
import { PrismaService } from './prisma.service.js';

/**
 * Global database module exposing `PrismaService` and `TRANSACTION_MANAGER`.
 */
@Global()
@Module({
  providers: [
    PrismaService,
    {
      provide: TRANSACTION_MANAGER,
      useExisting: PrismaService,
    },
  ],
  exports: [PrismaService, TRANSACTION_MANAGER],
})
export class PrismaModule {}
