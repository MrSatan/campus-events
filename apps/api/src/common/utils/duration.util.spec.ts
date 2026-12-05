import { describe, expect, it } from 'vitest';
import { parseDurationToSeconds } from './duration.util.js';

describe('parseDurationToSeconds', () => {
  it('parses seconds, minutes, hours, and days accurately', () => {
    expect(parseDurationToSeconds('900')).toBe(900);
    expect(parseDurationToSeconds('30s')).toBe(30);
    expect(parseDurationToSeconds('15m')).toBe(900);
    expect(parseDurationToSeconds('2h')).toBe(7200);
    expect(parseDurationToSeconds('7d')).toBe(604800);
  });

  it('rejects non-positive or malformed duration strings', () => {
    expect(() => parseDurationToSeconds('0m')).toThrow();
    expect(() => parseDurationToSeconds('-5m')).toThrow();
    expect(() => parseDurationToSeconds('abc')).toThrow();
  });
});
