import type { ExploreWarning, ProviderId } from '@similar-artists-graph/engine';

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  musicbrainz: 'MusicBrainz',
  listenbrainz: 'ListenBrainz',
  lastfm: 'Last.fm',
  deezer: 'Deezer',
  tastedive: 'TasteDive',
  spotify: 'Spotify',
};

export function warningToastMessage(warning: ExploreWarning): string {
  const label = PROVIDER_LABELS[warning.provider] ?? warning.provider;
  if (warning.kind === 'NoData') {
    return `${label}: no data for this artist.`;
  }
  return `${label}: ${warning.message}`;
}

export function providerStatusLabel(status: string | undefined, isEnabled: boolean, cooldownText: string | null): string {
  if (!isEnabled) return 'Disabled';
  if (cooldownText !== null) return cooldownText;
  if (status === 'rate-limited') return 'Cooling down';
  if (status === 'erroring') return 'Needs attention';
  if (status === 'no-data') return 'No data';
  if (status === 'recovered') return 'Recovered';
  return 'Ready';
}

export function cooldownDurationMs(warning: ExploreWarning): number | null {
  if (warning.providerStatus !== 'rate-limited') return null;
  return warning.retryAfterMs ?? 30_000;
}

export function isKnownProvider(provider: string): provider is ProviderId {
  return provider in PROVIDER_LABELS;
}
