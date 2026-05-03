import { describe, expect, it } from 'vitest';
import type { ExploreWarning } from '@similar-artists-graph/engine';
import { cooldownDurationMs, providerStatusLabel, warningToastMessage } from '../src/utils/providerWarnings.js';

describe('provider warning helpers', () => {
  it('formats no-data warnings without treating them as hard failures', () => {
    const warning: ExploreWarning = {
      provider: 'listenbrainz',
      error: 'NoData',
      kind: 'NoData',
      message: 'No similar artists',
      recoverable: true,
      providerStatus: 'no-data',
    };

    expect(warningToastMessage(warning)).toBe('ListenBrainz: no data for this artist.');
    expect(cooldownDurationMs(warning)).toBeNull();
  });

  it('uses provider retryAfterMs for cooldown duration', () => {
    const warning: ExploreWarning = {
      provider: 'spotify',
      error: 'RateLimitError',
      kind: 'RateLimitError',
      message: 'Provider asked to pause for 12 seconds.',
      recoverable: true,
      providerStatus: 'rate-limited',
      retryAfterMs: 12_000,
    };

    expect(cooldownDurationMs(warning)).toBe(12_000);
    expect(providerStatusLabel('rate-limited', true, 'Rate limited (12s)')).toBe('Rate limited (12s)');
  });

  it('labels disabled and recovered provider states', () => {
    expect(providerStatusLabel(undefined, false, null)).toBe('Disabled');
    expect(providerStatusLabel('recovered', true, null)).toBe('Recovered');
  });
});
