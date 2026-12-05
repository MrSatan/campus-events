const DURATION_UNIT_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 60 * 60,
  d: 24 * 60 * 60,
};

const DURATION_PATTERN = /^(\d+)([smhd])?$/i;

/**
 * Converts compact duration strings (`15m`, `7d`, `3600s`, `900`) into positive integer seconds.
 */
export function parseDurationToSeconds(raw: string): number {
  const normalized = raw.trim();
  const match = DURATION_PATTERN.exec(normalized);
  if (!match) {
    throw new Error(`Invalid duration format: "${raw}". Expected "<number>[s|m|h|d]".`);
  }

  const amount = Number.parseInt(match[1] ?? '', 10);
  const unit = (match[2] ?? 's').toLowerCase();
  const multiplier = DURATION_UNIT_SECONDS[unit];

  if (!Number.isSafeInteger(amount) || amount <= 0 || multiplier === undefined) {
    throw new Error(`Duration must be positive: "${raw}".`);
  }

  return amount * multiplier;
}
