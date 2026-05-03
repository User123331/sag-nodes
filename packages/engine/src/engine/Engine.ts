import type { Result } from '../types/result.js';
import type { ProviderError, ProviderId } from '../types/errors.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
import type { SimilarArtist } from '../types/artist.js';
import { ok, err } from '../types/result.js';
import { LruCache } from '../cache/LruCache.js';
import { MusicBrainzProvider } from '../providers/musicbrainz/MusicBrainzProvider.js';
import { ListenBrainzProvider } from '../providers/listenbrainz/ListenBrainzProvider.js';
import { LastFmProvider } from '../providers/lastfm/LastFmProvider.js';
import { DeezerProvider } from '../providers/deezer/DeezerProvider.js';
import { TasteDiveProvider } from '../providers/tastedive/TasteDiveProvider.js';
import { SpotifyProvider } from '../providers/spotify/SpotifyProvider.js';
import { EntityResolver } from '../resolver/EntityResolver.js';
import { GraphBuilder } from '../graph/GraphBuilder.js';
import type { EngineConfig, Engine as EngineInterface, ExploreResult, ExploreWarning } from './types.js';

interface ProviderEntry {
  id: ProviderId;
  getSimilar: (seedId: string) => Promise<Result<SimilarArtist[], ProviderError>>;
  getIdForSeed: (mbid: string, name: string) => Promise<string | null>;
}

export class EngineImpl implements EngineInterface {
  private readonly resolver: EntityResolver;
  private readonly graphBuilder: GraphBuilder;
  private readonly providers: ProviderEntry[];
  private readonly maxDepth: number;

  constructor(config: EngineConfig = {}) {
    const cache = config.cache ?? new LruCache(1000);
    const fetchFn = config.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));

    const mbProvider = new MusicBrainzProvider({
      cache,
      fetchFn,
      ...(config.mbQueue !== undefined ? { queue: config.mbQueue } : {}),
    });
    this.resolver = new EntityResolver({ mbProvider, cache, fetchFn });
    this.graphBuilder = new GraphBuilder({
      ...(config.maxNodes !== undefined ? { maxNodes: config.maxNodes } : {}),
    });
    this.maxDepth = config.maxDepth ?? 2;

    // Build provider list — only include providers that have their required credentials
    this.providers = [];

    // ListenBrainz — no auth required, always enabled
    const lbProvider = new ListenBrainzProvider({ cache, fetchFn });
    this.providers.push({
      id: 'listenbrainz',
      getSimilar: (mbid) => lbProvider.getSimilarArtists(mbid),
      getIdForSeed: async (mbid) => mbid, // LB uses MBID directly
    });

    // Last.fm — requires API key
    if (config.providers?.lastfm?.apiKey) {
      const lastfmProvider = new LastFmProvider({
        apiKey: config.providers.lastfm.apiKey,
        cache,
        fetchFn,
      });
      this.providers.push({
        id: 'lastfm',
        getSimilar: (mbid) => lastfmProvider.getSimilarArtists(mbid),
        getIdForSeed: async (mbid) => mbid, // Last.fm accepts MBID
      });
    }

    // Deezer — no auth required, but needs Deezer ID lookup
    const deezerProvider = new DeezerProvider({
      cache,
      fetchFn,
      ...(config.deezerBaseUrl !== undefined ? { baseUrl: config.deezerBaseUrl } : {}),
    });
    this.providers.push({
      id: 'deezer',
      getSimilar: (deezerId) => deezerProvider.getSimilarArtists(deezerId),
      getIdForSeed: async (mbid, name) => {
        // Try to get Deezer ID from MusicBrainz url-rels first
        const platformIds = await this.resolver.getPlatformIds(mbid);
        if (platformIds.deezerId) return platformIds.deezerId;
        // Fallback: search Deezer by name
        const searchResult = await deezerProvider.searchDeezerArtist(name);
        if (searchResult.ok && searchResult.value.length > 0) {
          return String(searchResult.value[0]!.id);
        }
        if (!searchResult.ok) throw searchResult.error;
        return null;
      },
    });

    // TasteDive — requires API key
    if (config.providers?.tastedive?.apiKey) {
      const tdProvider = new TasteDiveProvider({
        apiKey: config.providers.tastedive.apiKey,
        ...(config.providers.tastedive.proxyUrl !== undefined ? { proxyUrl: config.providers.tastedive.proxyUrl } : {}),
        cache,
        fetchFn,
      });
      this.providers.push({
        id: 'tastedive',
        getSimilar: (name) => tdProvider.getSimilarArtists(name),
        getIdForSeed: async (_mbid, name) => name, // TasteDive uses artist names
      });
    }

    // Spotify — optional, requires clientId AND clientSecret
    if (config.providers?.spotify?.clientId && config.providers?.spotify?.clientSecret) {
      const spotifyProvider = new SpotifyProvider({
        clientId: config.providers.spotify.clientId,
        clientSecret: config.providers.spotify.clientSecret,
        cache,
        fetchFn,
      });
      this.providers.push({
        id: 'spotify',
        getSimilar: (spotifyId) => spotifyProvider.getSimilarArtists(spotifyId),
        getIdForSeed: async (mbid, name) => {
          // Try to get Spotify ID from MusicBrainz url-rels first
          const platformIds = await this.resolver.getPlatformIds(mbid);
          if (platformIds.spotifyId) return platformIds.spotifyId;
          // Fallback: search Spotify by name
          const searchResult = await spotifyProvider.searchSpotifyArtist(name);
          if (searchResult.ok && searchResult.value.length > 0) {
            return searchResult.value[0]!.id;
          }
          if (!searchResult.ok) throw searchResult.error;
          return null;
        },
      });
    }
  }

  async explore(artistName: string): Promise<Result<ExploreResult, ProviderError>> {
    // Step 1: Resolve name to MBID
    const candidates = await this.resolver.resolveNameToMbids(artistName);
    if (candidates.length === 0) {
      return err({
        kind: 'NotFoundError',
        provider: 'musicbrainz',
        query: artistName,
      });
    }

    // Use the top candidate (highest score)
    const seed = candidates[0]!;
    this.graphBuilder.reset();
    this.graphBuilder.setSeed(seed.mbid, seed.name, seed.disambiguation);

    // Step 2: Fan out to all providers in parallel
    const warnings = await this.fetchAndMergeSimilar(seed.mbid, seed.name);
    await this.enrichTagsForNodes();

    // Step 3: Return graph data
    const graphData = this.graphBuilder.getGraphData();
    return ok({
      ...graphData,
      warnings,
    });
  }

  async expand(mbid: string): Promise<Result<ExploreResult, ProviderError>> {
    // Reject non-UUID arguments immediately — prevents garbage IDs from reaching providers
    if (!UUID_REGEX.test(mbid)) {
      return err({
        kind: 'NotFoundError',
        provider: 'musicbrainz',
        query: mbid,
      });
    }

    // Verify the node exists in the graph
    if (!this.graphBuilder.hasNode(mbid)) {
      return err({
        kind: 'NotFoundError',
        provider: 'musicbrainz',
        query: mbid,
      });
    }

    // Get the artist name from the existing graph
    const nodeAttrs = this.graphBuilder.artistGraph.graph.getNodeAttributes(mbid);
    const name = nodeAttrs.name;

    // Fan out to all providers
    const warnings = await this.fetchAndMergeSimilar(mbid, name);
    await this.enrichTagsForNodes();

    const graphData = this.graphBuilder.getGraphData();
    return ok({
      ...graphData,
      warnings,
    });
  }

  canExpand(mbid: string): boolean {
    return UUID_REGEX.test(mbid) && this.graphBuilder.hasNode(mbid);
  }

  async exploreByMbid(mbid: string): Promise<Result<ExploreResult, ProviderError>> {
    if (!UUID_REGEX.test(mbid)) {
      return err({ kind: 'NotFoundError', provider: 'musicbrainz', query: mbid });
    }

    const detailsResult = await this.resolver.mbProvider.getArtistDetails(mbid);
    if (!detailsResult.ok) {
      return err({ kind: 'NotFoundError', provider: 'musicbrainz', query: mbid });
    }

    const { name, disambiguation } = detailsResult.value;
    this.graphBuilder.reset();
    this.graphBuilder.setSeed(mbid, name, disambiguation);

    const warnings = await this.fetchAndMergeSimilar(mbid, name);
    await this.enrichTagsForNodes();
    const graphData = this.graphBuilder.getGraphData();
    return ok({ ...graphData, warnings });
  }

  private async fetchAndMergeSimilar(
    seedMbid: string,
    seedName: string,
  ): Promise<ExploreWarning[]> {
    if (this.graphBuilder.isBudgetReached()) {
      return [];
    }

    // Fan out: resolve platform IDs and fetch similar artists in parallel
    const providerResults = await Promise.allSettled(
      this.providers.map(async (provider) => {
        try {
          // Get provider-specific ID for the seed artist
          const seedId = await provider.getIdForSeed(seedMbid, seedName);
          if (!seedId) {
            return {
              providerId: provider.id,
              artists: [] as SimilarArtist[],
              skipped: true,
              warning: noDataWarning(provider.id, `${provider.id} did not have an identifier for ${seedName}.`),
            };
          }

          const result = await provider.getSimilar(seedId);
          if (!result.ok) {
            return {
              providerId: provider.id,
              artists: [] as SimilarArtist[],
              skipped: true,
              warning: warningFromProviderError(result.error),
            };
          }

          if (result.value.length === 0) {
            return {
              providerId: provider.id,
              artists: result.value,
              skipped: true,
              warning: noDataWarning(provider.id, `${provider.id} returned no similar artists for ${seedName}.`),
            };
          }

          return { providerId: provider.id, artists: result.value, skipped: false };
        } catch (e: unknown) {
          return {
            providerId: provider.id,
            artists: [] as SimilarArtist[],
            skipped: true,
            warning: warningFromProviderError(toProviderError(e, provider.id)),
          };
        }
      }),
    );

    const warnings: ExploreWarning[] = [];

    // Merge results into graph
    for (const result of providerResults) {
      if (result.status === 'rejected') {
        continue;
      }
      const { providerId, artists, skipped, warning } = result.value;
      if (warning !== undefined) {
        warnings.push(warning);
      }
      if (skipped || artists.length === 0) continue;

      // For providers that return platform-specific IDs (not MBIDs),
      // resolve each artist to MBID
      const needsMbidResolution = providerId === 'deezer' || providerId === 'tastedive' || providerId === 'spotify';

      let resolvedMbids: Map<string, string> | undefined;
      if (needsMbidResolution) {
        resolvedMbids = new Map<string, string>();
        for (const artist of artists) {
          try {
            let mbid: string | null = null;
            if (providerId === 'deezer') {
              mbid = await this.resolver.resolveDeezerIdToMbid(artist.id);
            } else if (providerId === 'spotify') {
              mbid = await this.resolver.resolveSpotifyIdToMbid(artist.id);
            } else {
              // TasteDive: resolve by name
              const candidates = await this.resolver.resolveNameToMbids(artist.name);
              if (candidates.length > 0) {
                mbid = candidates[0]!.mbid;
              }
            }
            if (mbid) {
              resolvedMbids.set(artist.id, mbid);
            }
          } catch {
            // Skip unresolvable artists — they won't appear in graph
          }
        }
      }

      // Filter out artists that couldn't be resolved to MBIDs — never insert raw platform IDs into graph.
      // Providers that claim to return MBIDs are also filtered here because Last.fm can return an
      // empty MBID that its adapter represents as an artist-name fallback ID.
      const requiresCanonicalMbid = providerId === 'listenbrainz' || providerId === 'lastfm';
      const resolvedArtists = needsMbidResolution
        ? artists.filter(a => resolvedMbids!.has(a.id))
        : requiresCanonicalMbid
          ? artists.filter(a => UUID_REGEX.test(a.id))
          : artists;

      this.graphBuilder.addSimilarArtists(
        seedMbid,
        resolvedArtists,
        providerId,
        resolvedMbids,
      );
    }

    return warnings;
  }

  private async enrichTagsForNodes(): Promise<void> {
    const mbids = this.graphBuilder.getNodeMbids();
    for (const mbid of mbids) {
      const attrs = this.graphBuilder.artistGraph.graph.getNodeAttributes(mbid);
      // Skip nodes that already have both tags and externalUrls (fully enriched)
      const hasTags = attrs.tags !== undefined && attrs.tags.length > 0;
      const hasExternalUrls = attrs.externalUrls !== undefined && attrs.externalUrls.length > 0;
      if (hasTags && hasExternalUrls) continue;

      const result = await this.resolver.mbProvider.getArtistDetails(mbid);
      if (result.ok) {
        if (result.value.tags !== undefined && result.value.tags.length > 0) {
          this.graphBuilder.artistGraph.graph.setNodeAttribute(mbid, 'tags', result.value.tags);
        }
        if (result.value.externalUrls !== undefined && result.value.externalUrls.length > 0) {
          const currentUrls = this.graphBuilder.artistGraph.graph.getNodeAttributes(mbid).externalUrls;
          if (currentUrls === undefined || currentUrls.length === 0) {
            this.graphBuilder.artistGraph.graph.setNodeAttribute(mbid, 'externalUrls', result.value.externalUrls);
          }
        }
      }
    }
  }

  setMaxNodes(n: number): void {
    this.graphBuilder.setMaxNodes(n);
  }
}

export function createEngine(config?: EngineConfig): EngineInterface {
  return new EngineImpl(config);
}

function noDataWarning(provider: ProviderId, message: string): ExploreWarning {
  return {
    provider,
    error: 'NoData',
    kind: 'NoData',
    message,
    recoverable: true,
    providerStatus: 'no-data',
  };
}

function warningFromProviderError(error: ProviderError): ExploreWarning {
  const base = {
    provider: error.provider,
    error: error.kind,
    kind: error.kind,
    message: providerErrorMessage(error),
  };

  if (error.kind === 'RateLimitError') {
    return {
      ...base,
      recoverable: true,
      providerStatus: 'rate-limited',
      ...(error.retryAfterMs !== undefined ? { retryAfterMs: error.retryAfterMs } : {}),
    };
  }

  if (error.kind === 'NetworkError') {
    return {
      ...base,
      recoverable: error.category !== 'browser-blocked' && error.category !== 'aborted',
      providerStatus: 'erroring',
      ...(error.status !== undefined ? { httpStatus: error.status } : {}),
    };
  }

  return {
    ...base,
    recoverable: error.kind === 'CircuitOpenError',
    providerStatus: 'erroring',
  };
}

function providerErrorMessage(error: ProviderError): string {
  switch (error.kind) {
    case 'RateLimitError':
      return error.retryAfterMs !== undefined
        ? `Provider asked to pause for ${Math.ceil(error.retryAfterMs / 1000)} seconds.`
        : 'Provider is rate limited.';
    case 'NetworkError':
      return error.message;
    case 'NotFoundError':
      return `No provider match for ${error.query}.`;
    case 'ParseError':
      return `Provider returned an unreadable response: ${error.message}`;
    case 'AuthError':
      return 'Provider credentials were rejected.';
    case 'CircuitOpenError':
      return `Provider is paused until ${new Date(error.reopensAt).toLocaleTimeString()}.`;
  }
}

function toProviderError(e: unknown, provider: ProviderId): ProviderError {
  if (typeof e === 'object' && e !== null && 'kind' in e && 'provider' in e) {
    return e as ProviderError;
  }

  return {
    kind: 'NetworkError',
    provider,
    message: e instanceof Error ? e.message : String(e),
    category: e instanceof TypeError && 'window' in globalThis ? 'browser-blocked' : 'network',
    originalError: e,
  };
}
