import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { EventsCacheService } from './events-cache.service.js';
import { EventsController } from './events.controller.js';
import { PrismaEventsRepository } from './events.repository.js';
import { EVENTS_REPOSITORY } from './events.repository.interface.js';
import { EventsService } from './events.service.js';

/**
 * Events module encapsulating catalog queries, Organizer event lifecycle management,
 * and Redis versioned cache coordination.
 */
@Module({
  imports: [AuthModule],
  controllers: [EventsController],
  providers: [
    PrismaEventsRepository,
    {
      provide: EVENTS_REPOSITORY,
      useExisting: PrismaEventsRepository,
    },
    EventsCacheService,
    EventsService,
  ],
  exports: [EVENTS_REPOSITORY, EventsCacheService],
})
export class EventsModule {}
