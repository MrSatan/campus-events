import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ErrorCode,
  EventStatus,
  RegistrationStatus,
  type EventParticipantsResponseDto,
  type RegistrationSummaryDto,
  type StudentRegistrationsListResponseDto,
} from '@campus-events/shared';
import { AlreadyRegisteredError } from '../../common/errors/domain.errors.js';
import { TRANSACTION_MANAGER } from '../../core/prisma/prisma.constants.js';
import type {
  ITransactionManager,
  TransactionContext,
} from '../../core/prisma/transaction.interface.js';
import { EventsCacheService } from '../events/events-cache.service.js';
import {
  EVENTS_REPOSITORY,
  type EventRecord,
  type IEventsRepository,
} from '../events/events.repository.interface.js';
import {
  toEventParticipantsResponseDto,
  toRegistrationSummaryDto,
  toStudentRegistrationItemDto,
} from './registrations.mapper.js';
import {
  REGISTRATIONS_REPOSITORY,
  type IRegistrationsRepository,
} from './registrations.repository.interface.js';

/**
 * Domain service enforcing R1–R5 & R7 for student event registrations, FIFO waitlist
 * promotion, and organizer participant roster access control.
 */
@Injectable()
export class RegistrationsService {
  constructor(
    @Inject(REGISTRATIONS_REPOSITORY)
    private readonly registrationsRepository: IRegistrationsRepository,
    @Inject(EVENTS_REPOSITORY)
    private readonly eventsRepository: IEventsRepository,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactionManager: ITransactionManager,
    private readonly eventsCache: EventsCacheService,
  ) {}

  async registerForEvent(eventId: string, studentId: string): Promise<RegistrationSummaryDto> {
    const result = await this.transactionManager.runInTransaction(async (tx) => {
      const { event } = await this.lockAndValidateOpenEvent(tx, eventId, 'ثبت‌نام');

      const existing = await this.registrationsRepository.findActiveByEventAndUser(
        eventId,
        studentId,
        tx,
      );
      if (existing) {
        throw new ConflictException({
          code: ErrorCode.ALREADY_REGISTERED,
          message: 'شما پیش‌تر در این رویداد ثبت‌نام کرده‌اید.',
        });
      }

      const confirmedCount = await this.registrationsRepository.countConfirmed(eventId, tx);
      const targetStatus =
        confirmedCount < event.capacity
          ? RegistrationStatus.CONFIRMED
          : RegistrationStatus.WAITLISTED;

      const created = await this.createRegistrationOrThrowConflict(
        eventId,
        studentId,
        targetStatus,
        tx,
      );

      const waitlistPosition =
        created.status === RegistrationStatus.WAITLISTED
          ? await this.registrationsRepository.getWaitlistPosition(eventId, created, tx)
          : null;

      return { record: created, waitlistPosition };
    });

    await this.eventsCache.invalidatePublicCatalog();
    return toRegistrationSummaryDto(result.record, result.waitlistPosition);
  }

  async cancelMyRegistration(eventId: string, studentId: string): Promise<RegistrationSummaryDto> {
    const cancelled = await this.transactionManager.runInTransaction(async (tx) => {
      const { event, now } = await this.lockAndValidateOpenEvent(tx, eventId, 'لغو ثبت‌نام');

      const existing = await this.registrationsRepository.findActiveByEventAndUser(
        eventId,
        studentId,
        tx,
      );
      if (!existing) {
        throw new NotFoundException({
          code: ErrorCode.REGISTRATION_NOT_FOUND,
          message: 'ثبت‌نام فعالی برای شما در این رویداد یافت نشد.',
        });
      }

      const markedCancelled = await this.registrationsRepository.markCancelled(
        existing.id,
        now,
        tx,
      );

      if (existing.status === RegistrationStatus.CONFIRMED) {
        await this.promoteNextWaitlistedIfSlotAvailable(event, now, tx);
      }

      return markedCancelled;
    });

    await this.eventsCache.invalidatePublicCatalog();
    return toRegistrationSummaryDto(cancelled, null);
  }

  async getMyEvents(studentId: string): Promise<StudentRegistrationsListResponseDto> {
    const registrations = await this.registrationsRepository.findMyRegistrations(studentId);
    return {
      items: registrations.map(toStudentRegistrationItemDto),
    };
  }

  async getEventParticipants(
    eventId: string,
    organizerId: string,
  ): Promise<EventParticipantsResponseDto> {
    const event = await this.eventsRepository.findById(eventId);
    if (!event) {
      throw new NotFoundException({
        code: ErrorCode.EVENT_NOT_FOUND,
        message: 'رویداد مورد نظر یافت نشد.',
      });
    }

    if (event.organizerId !== organizerId) {
      throw new ForbiddenException({
        code: ErrorCode.NOT_EVENT_OWNER,
        message: 'شما مجاز به مشاهده فهرست شرکت‌کنندگان رویداد سایر برگزارکنندگان نیستید.',
      });
    }

    const participants = await this.registrationsRepository.findEventParticipants(eventId);
    return toEventParticipantsResponseDto(participants);
  }

  private async lockAndValidateOpenEvent(
    tx: TransactionContext,
    eventId: string,
    actionLabel: string,
  ): Promise<{ event: EventRecord; now: Date }> {
    const locked = await this.transactionManager.lockEventRow(tx, eventId);
    if (!locked) {
      throw new NotFoundException({
        code: ErrorCode.EVENT_NOT_FOUND,
        message: 'رویداد مورد نظر یافت نشد.',
      });
    }

    // Read wall-clock time only after acquiring FOR UPDATE so R5 & timestamps reflect post-lock time.
    const now = new Date();
    const event = await this.eventsRepository.findById(eventId, tx);
    if (!event) {
      throw new NotFoundException({
        code: ErrorCode.EVENT_NOT_FOUND,
        message: 'رویداد مورد نظر یافت نشد.',
      });
    }

    if (event.status === EventStatus.CANCELLED) {
      throw new ConflictException({
        code: ErrorCode.EVENT_CANCELLED,
        message: `این رویداد لغو شده است و امکان ${actionLabel} در آن وجود ندارد.`,
      });
    }

    if (now.getTime() >= event.startsAt.getTime()) {
      throw new ConflictException({
        code: ErrorCode.EVENT_ALREADY_STARTED,
        message: `زمان شروع رویداد فرا رسیده است و امکان ${actionLabel} وجود ندارد.`,
      });
    }

    return { event, now };
  }

  private async createRegistrationOrThrowConflict(
    eventId: string,
    studentId: string,
    status: Exclude<RegistrationStatus, 'CANCELLED'>,
    tx: TransactionContext,
  ) {
    try {
      return await this.registrationsRepository.create(
        {
          eventId,
          userId: studentId,
          status,
        },
        tx,
      );
    } catch (error) {
      if (error instanceof AlreadyRegisteredError) {
        throw new ConflictException({
          code: ErrorCode.ALREADY_REGISTERED,
          message: 'شما پیش‌تر در این رویداد ثبت‌نام کرده‌اید.',
        });
      }
      throw error;
    }
  }

  private async promoteNextWaitlistedIfSlotAvailable(
    event: EventRecord,
    promotedAt: Date,
    tx: TransactionContext,
  ): Promise<void> {
    const confirmedAfterCancel = await this.registrationsRepository.countConfirmed(event.id, tx);
    if (confirmedAfterCancel >= event.capacity) {
      return;
    }

    const [nextWaitlisted] = await this.registrationsRepository.findOldestWaitlisted(
      event.id,
      1,
      tx,
    );
    if (nextWaitlisted) {
      await this.registrationsRepository.promoteManyToConfirmed(
        [nextWaitlisted.id],
        promotedAt,
        tx,
      );
    }
  }
}
