import { describe, expect, it } from 'vitest';
import { parseRetryAfterMs } from '../../src/providers/shared/http.js';

describe('provider http helpers', () => {
  it('parses Retry-After seconds into milliseconds', () => {
    expect(parseRetryAfterMs('2')).toBe(2000);
    expect(parseRetryAfterMs('0.5')).toBe(500);
  });

  it('parses Retry-After HTTP dates relative to now', () => {
    const now = () => Date.parse('2026-05-03T00:00:00Z');
    const retryAt = 'Sun, 03 May 2026 00:00:10 GMT';
    expect(parseRetryAfterMs(retryAt, now)).toBe(10_000);
  });

  it('ignores invalid Retry-After values', () => {
    expect(parseRetryAfterMs('not-a-date')).toBeUndefined();
  });
});
