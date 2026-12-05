import { BadRequestException, StandardSchemaValidationPipe } from '@nestjs/common';
import { ErrorCode } from '@campus-events/shared';

type PipeOptions = NonNullable<ConstructorParameters<typeof StandardSchemaValidationPipe>[0]>;
type StandardSchemaIssues = Parameters<NonNullable<PipeOptions['exceptionFactory']>>[0];

function formatIssuesByField(issues: StandardSchemaIssues): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};

  for (const issue of issues) {
    const pathKey =
      issue.path && issue.path.length > 0
        ? issue.path
            .map((segment) =>
              typeof segment === 'object' && segment !== null && 'key' in segment
                ? String(segment.key)
                : String(segment),
            )
            .join('.')
        : '_root';

    const existing = fieldErrors[pathKey];
    if (existing) {
      existing.push(issue.message);
    } else {
      fieldErrors[pathKey] = [issue.message];
    }
  }

  return fieldErrors;
}

/**
 * Creates the global NestJS 12 Standard Schema validation pipe wired to `ErrorCode.VALIDATION_ERROR`.
 */
export function createValidationPipe(): StandardSchemaValidationPipe {
  return new StandardSchemaValidationPipe({
    transform: true,
    exceptionFactory: (issues) => {
      const fieldErrors = formatIssuesByField(issues);
      return new BadRequestException({
        code: ErrorCode.VALIDATION_ERROR,
        message: 'اطلاعات ورودی نامعتبر است.',
        details: { fieldErrors },
      });
    },
  });
}
