import type { Result } from '../types/result.js';
import type { ProviderError, ProviderId } from '../types/errors.js';
import type { ArtistGraphData } from '../graph/types.js';
import type { CacheStore } from '../cache/CacheStore.js';
import type { RequestQueue } from '../queue/RequestQueue.js';

export interface ProviderCredentials {
  readonly lastfm?: { readonly apiKey: string };
  readonly tastedive?: { readonly apiKey: string; readonly proxyUrl?: string };
  readonly spotify?: { readonly clientId: string; readonly clientSecret: string };
}

export interface EngineConfig {
  readonly providers?: ProviderCredentials;
  readonly maxNodes?: number;        // default 150
  readonly maxDepth?: number;        // default 2
  readonly cache?: CacheStore;
  readonly fetchFn?: typeof fetch;
  readonly deezerBaseUrl?: string;   // override for browser proxy (e.g. '/deezer-proxy')
  readonly mbQueue?: RequestQueue;   // override MusicBrainz queue (e.g. for tests)
}

export type ExploreWarningKind = ProviderError['kind'] | 'NoData';
export type ExploreWarningProviderStatus = 'no-data' | 'rate-limited' | 'erroring';

export interface ExploreWarning {
  readonly provider: ProviderId;
  readonly error: ExploreWarningKind;
  readonly kind: ExploreWarningKind;
  readonly message: string;
  readonly recoverable: boolean;
  readonly providerStatus: ExploreWarningProviderStatus;
  readonly retryAfterMs?: number;
  readonly httpStatus?: number;
}

export interface ExploreResult extends ArtistGraphData {
  readonly warnings: ReadonlyArray<ExploreWarning>;
}

export interface Engine {
  explore(artistName: string): Promise<Result<ExploreResult, ProviderError>>;
  expand(mbid: string): Promise<Result<ExploreResult, ProviderError>>;
  exploreByMbid(mbid: string): Promise<Result<ExploreResult, ProviderError>>;
  canExpand(mbid: string): boolean;
  setMaxNodes(n: number): void;
}
