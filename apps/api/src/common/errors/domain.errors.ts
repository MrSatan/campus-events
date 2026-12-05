/**
 * Domain error raised by the Users repository when attempting to insert a duplicate email.
 */
export class EmailAlreadyExistsError extends Error {
  constructor(email: string) {
    super(`Email already exists: ${email}`);
    this.name = 'EmailAlreadyExistsError';
  }
}

/**
 * Domain error raised by the Registrations repository when PostgreSQL's R4 partial unique index
 * rejects a duplicate active (`CONFIRMED` or `WAITLISTED`) registration for `(eventId, userId)`.
 */
export class AlreadyRegisteredError extends Error {
  constructor(eventId: string, userId: string) {
    super(`User ${userId} already has an active registration for event ${eventId}`);
    this.name = 'AlreadyRegisteredError';
  }
}
