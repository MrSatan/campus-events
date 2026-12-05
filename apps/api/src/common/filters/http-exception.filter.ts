import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ErrorCode, type ApiErrorResponse } from '@campus-events/shared';

const STATUS_TO_ERROR_CODE: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: ErrorCode.VALIDATION_ERROR,
  [HttpStatus.UNAUTHORIZED]: ErrorCode.UNAUTHORIZED,
  [HttpStatus.FORBIDDEN]: ErrorCode.FORBIDDEN,
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.UNPROCESSABLE_ENTITY]: ErrorCode.IDEMPOTENCY_PAYLOAD_MISMATCH,
  [HttpStatus.TOO_MANY_REQUESTS]: ErrorCode.RATE_LIMIT_EXCEEDED,
  [HttpStatus.SERVICE_UNAVAILABLE]: ErrorCode.SERVICE_UNAVAILABLE,
};

interface StructuredExceptionBody {
  code?: unknown;
  message?: unknown;
  details?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Normalizes all NestJS and unhandled exceptions into the canonical `ApiErrorResponse` envelope.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const path = request.originalUrl || request.url;
    const timestamp = new Date().toISOString();

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const rawBody = exception.getResponse();
      const { code, message, details } = this.extractHttpErrorDetails(
        statusCode,
        rawBody,
        exception.message,
      );

      const payload: ApiErrorResponse = {
        error: {
          code,
          message,
          statusCode,
          ...(details ? { details } : {}),
          timestamp,
          path,
        },
      };

      response.status(statusCode).json(payload);
      return;
    }

    const errorStack = exception instanceof Error ? exception.stack : String(exception);
    this.logger.error(`Unhandled error on ${request.method} ${path}`, errorStack);

    const payload: ApiErrorResponse = {
      error: {
        code: ErrorCode.INTERNAL_SERVER_ERROR,
        message: 'خطای غیرمنتظره در سرور رخ داد.',
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        timestamp,
        path,
      },
    };

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(payload);
  }

  private extractHttpErrorDetails(
    statusCode: number,
    rawBody: string | object,
    fallbackMessage: string,
  ): {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  } {
    const defaultCode = STATUS_TO_ERROR_CODE[statusCode] ?? ErrorCode.INTERNAL_SERVER_ERROR;

    if (typeof rawBody === 'string') {
      return { code: defaultCode, message: rawBody };
    }

    if (isRecord(rawBody)) {
      const body = rawBody as StructuredExceptionBody;
      const code = typeof body.code === 'string' && body.code.length > 0 ? body.code : defaultCode;
      const message = this.resolveMessage(body.message, fallbackMessage);
      const details = isRecord(body.details) ? body.details : undefined;
      return { code, message, ...(details ? { details } : {}) };
    }

    return { code: defaultCode, message: fallbackMessage };
  }

  private resolveMessage(rawMessage: unknown, fallbackMessage: string): string {
    if (typeof rawMessage === 'string' && rawMessage.length > 0) {
      return rawMessage;
    }
    if (Array.isArray(rawMessage) && rawMessage.length > 0) {
      return rawMessage.map(String).join('؛ ');
    }
    return fallbackMessage;
  }
}
