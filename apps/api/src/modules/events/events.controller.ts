import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  Role,
  createEventSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  updateEventSchema,
  type CreateEventDto,
  type EventDto,
  type EventIdParamDto,
  type ListEventsQueryDto,
  type OrganizerEventsListResponseDto,
  type PublicEventItemDto,
  type PublicEventsListResponseDto,
  type UpdateEventDto,
} from '@campus-events/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import type { AuthenticatedUser } from '../../common/types/authenticated-user.type.js';
import { Idempotent } from '../../core/idempotency/idempotent.decorator.js';
import { EventsService } from './events.service.js';

/**
 * HTTP controller exposing public catalog browsing and Organizer event management routes.
 * Route order places static `mine` before `:id`.
 */
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  listPublicEvents(
    @Query({ schema: listEventsQuerySchema }) query: ListEventsQueryDto,
    @CurrentUser() actor?: AuthenticatedUser,
  ): Promise<PublicEventsListResponseDto> {
    return this.eventsService.listPublicEvents(query, actor);
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ORGANIZER)
  listOrganizerEvents(
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<OrganizerEventsListResponseDto> {
    return this.eventsService.listOrganizerEvents(actor.id);
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  getEventById(
    @Param({ schema: eventIdParamSchema }) params: EventIdParamDto,
    @CurrentUser() actor?: AuthenticatedUser,
  ): Promise<PublicEventItemDto> {
    return this.eventsService.getEventById(params.id, actor);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ORGANIZER)
  @Idempotent()
  createEvent(
    @Body({ schema: createEventSchema }) dto: CreateEventDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<EventDto> {
    return this.eventsService.createEvent(actor.id, dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ORGANIZER)
  @Idempotent()
  updateEvent(
    @Param({ schema: eventIdParamSchema }) params: EventIdParamDto,
    @Body({ schema: updateEventSchema }) dto: UpdateEventDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<EventDto> {
    return this.eventsService.updateEvent(actor.id, params.id, dto);
  }

  @Patch(':id/cancel')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ORGANIZER)
  @Idempotent()
  cancelEvent(
    @Param({ schema: eventIdParamSchema }) params: EventIdParamDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<EventDto> {
    return this.eventsService.cancelEvent(actor.id, params.id);
  }
}
