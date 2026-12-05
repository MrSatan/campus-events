import type { z } from 'zod';
import { ApiError } from './api-client';

export interface ParsedValidationResult<T> {
  success: boolean;
  data?: T;
  fieldErrors: Record<string, string>;
  summaryMessage?: string;
}

/**
 * Validates form input using a shared `@campus-events/shared` Zod v4 schema
 * and returns field-level Persian errors plus an accessible summary message.
 */
export function validateWithSchema<TSchema extends z.ZodType>(
  schema: TSchema,
  input: unknown,
): ParsedValidationResult<z.infer<TSchema>> {
  const result = schema.safeParse(input);
  if (result.success) {
    return {
      success: true,
      data: result.data,
      fieldErrors: {},
    };
  }

  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] ? String(issue.path[0]) : '_form';
    if (!fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }

  const firstMessage =
    result.error.issues[0]?.message ?? 'لطفاً خطاهای مشخص‌شده در فرم را برطرف کنید.';

  return {
    success: false,
    fieldErrors,
    summaryMessage: firstMessage,
  };
}

/**
 * Extracts first field error messages and summary message from an API or unexpected error.
 */
export function extractFormApiError(error: unknown): {
  fieldErrors: Record<string, string>;
  message: string;
} {
  if (error instanceof ApiError) {
    const fieldErrors: Record<string, string> = {};
    if (error.fieldErrors) {
      for (const [field, messages] of Object.entries(error.fieldErrors)) {
        const first = messages[0];
        if (first) {
          fieldErrors[field] = first;
        }
      }
    }
    return { fieldErrors, message: error.message };
  }

  return {
    fieldErrors: {},
    message: 'خطای غیرمنتظره‌ای رخ داد. لطفاً دوباره تلاش کنید.',
  };
}
