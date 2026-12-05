import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { EventsModule } from '../events/events.module.js';
import { RegistrationsController } from './registrations.controller.js';
import { PrismaRegistrationsRepository } from './registrations.repository.js';
import { REGISTRATIONS_REPOSITORY } from './registrations.repository.interface.js';
import { RegistrationsService } from './registrations.service.js';

/**
 * Registrations module encapsulating transactional seat allocation (R1–R5, R7),
 * FIFO waitlist promotion (R3), Student `My Events`, and Organizer participant rosters.
 */
@Module({
  imports: [AuthModule, EventsModule],
  controllers: [RegistrationsController],
  providers: [
    PrismaRegistrationsRepository,
    {
      provide: REGISTRATIONS_REPOSITORY,
      useExisting: PrismaRegistrationsRepository,
    },
    RegistrationsService,
  ],
  exports: [REGISTRATIONS_REPOSITORY],
})
export class RegistrationsModule {}
