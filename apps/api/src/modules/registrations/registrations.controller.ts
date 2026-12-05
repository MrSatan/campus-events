import { Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import {
  Role,
  registrationEventParamSchema,
  type EventParticipantsResponseDto,
  type RegistrationEventParamDto,
  type RegistrationSummaryDto,
  type StudentRegistrationsListResponseDto,
} from '@campus-events/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import type { AuthenticatedUser } from '../../common/types/authenticated-user.type.js';
import { Idempotent } from '../../core/idempotency/idempotent.decorator.js';
import { ThrottleWrite } from '../../core/throttler/throttle-presets.js';
import { RegistrationsService } from './registrations.service.js';

/**
 * HTTP controller exposing student registration actions (`POST`/`DELETE`/`GET /registrations/me`)
 * and organizer participant roster inspection (`GET /events/:id/participants`).
 */
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class RegistrationsController {
  constructor(private readonly registrationsService: RegistrationsService) {}

  @Post('events/:id/registrations')
  @Roles(Role.STUDENT)
  @ThrottleWrite()
  @Idempotent()
  registerForEvent(
    @Param({ schema: registrationEventParamSchema }) params: RegistrationEventParamDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<RegistrationSummaryDto> {
    return this.registrationsService.registerForEvent(params.id, actor.id);
  }

  @Delete('events/:id/registrations/me')
  @Roles(Role.STUDENT)
  @ThrottleWrite()
  @Idempotent()
  cancelMyRegistration(
    @Param({ schema: registrationEventParamSchema }) params: RegistrationEventParamDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<RegistrationSummaryDto> {
    return this.registrationsService.cancelMyRegistration(params.id, actor.id);
  }

  @Get('registrations/me')
  @Roles(Role.STUDENT)
  getMyEvents(
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<StudentRegistrationsListResponseDto> {
    return this.registrationsService.getMyEvents(actor.id);
  }

  @Get('events/:id/participants')
  @Roles(Role.ORGANIZER)
  getEventParticipants(
    @Param({ schema: registrationEventParamSchema }) params: RegistrationEventParamDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<EventParticipantsResponseDto> {
    return this.registrationsService.getEventParticipants(params.id, actor.id);
  }
}
