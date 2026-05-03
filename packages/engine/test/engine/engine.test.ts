import { describe, it, expect, vi } from 'vitest';
import { createEngine, EngineImpl } from '../../src/engine/Engine.js';
import { RequestQueue } from '../../src/queue/RequestQueue.js';
import {
  MOCK_MB_SEARCH_RESPONSE,
  MOCK_MB_ARTIST_URL_RELS_RESPONSE,
  MOCK_MB_ARTIST_DETAILS_RESPONSE,
  MOCK_LB_SIMILAR_RESPONSE,
  MOCK_LASTFM_SIMILAR_RESPONSE,
  MOCK_DEEZER_SEARCH_RESPONSE,
  MOCK_DEEZER_RELATED_RESPONSE,
} from '../fixtures/mock-fetch.js';
import type { MockResponse } from '../fixtures/mock-fetch.js';

// Fast MB queue for tests — avoids 1 req/s throttle delays
function makeFastMbQueue() {
  return new RequestQueue({
    providerId: 'musicbrainz',
    requestsPerSecond: 1000,
    maxRetries: 3,
    maxDelayMs: 0,
    circuitBreakerThreshold: 10,
  });
}

function testMbid(index: number): string {
  return `00000000-0000-4000-8000-${index.toString(16).padStart(12, '0')}`;
}

// Routed mock fetch: maps URL patterns to mock responses
function createRoutedMockFetch(routes: Array<{ pattern: string | RegExp; response: MockResponse }>): typeof fetch {
  return vi.fn(async (url: string | URL | Request) => {
    const urlStr = typeof url === 'string' ? url : url instanceof URL ? url.toString() : (url as Request).url;
    for (const route of routes) {
      const matches = typeof route.pattern === 'string'
        ? urlStr.includes(route.pattern)
        : route.pattern.test(urlStr);
      if (matches) {
        return {
          ok: route.response.status >= 200 && route.response.status < 300,
          status: route.response.status,
          statusText: route.response.statusText ?? 'OK',
          json: async () => route.response.body,
          text: async () => JSON.stringify(route.response.body),
          headers: new Headers(route.response.headers ?? {}),
        } as Response;
      }
    }
    // Default: 404 for unmatched routes
    return {
      ok: false,
      status: 404,
      statusText: 'Not Found',
      json: async () => ({}),
      text: async () => '{}',
      headers: new Headers(),
    } as Response;
  }) as unknown as typeof fetch;
}

// Standard routes for Radiohead explore tests
function createRadioheadRoutes(): Array<{ pattern: string | RegExp; response: MockResponse }> {
  return [
    // MusicBrainz search
    {
      pattern: 'musicbrainz.org/ws/2/artist?',
      response: { status: 200, body: MOCK_MB_SEARCH_RESPONSE },
    },
    // MusicBrainz artist details (url-rels)
    {
      pattern: 'musicbrainz.org/ws/2/artist/a74b1b7f',
      response: { status: 200, body: MOCK_MB_ARTIST_URL_RELS_RESPONSE },
    },
    // ListenBrainz similar artists
    {
      pattern: 'listenbrainz.org',
      response: { status: 200, body: MOCK_LB_SIMILAR_RESPONSE },
    },
    // Last.fm similar artists
    {
      pattern: 'audioscrobbler.com',
      response: { status: 200, body: MOCK_LASTFM_SIMILAR_RESPONSE },
    },
    // Deezer search by name
    {
      pattern: 'api.deezer.com/search/artist',
      response: { status: 200, body: MOCK_DEEZER_SEARCH_RESPONSE },
    },
    // Deezer related artists
    {
      pattern: 'api.deezer.com/artist/',
      response: { status: 200, body: MOCK_DEEZER_RELATED_RESPONSE },
    },
    // MusicBrainz URL lookup for Deezer ID resolution (returns 404 — not found is OK, node uses raw id)
    {
      pattern: 'musicbrainz.org/ws/2/url',
      response: { status: 404, body: {} },
    },
  ];
}

describe('Engine', () => {
  it('explore() returns graph with nodes from multiple providers (SC-1)', async () => {
    const mockFetch = createRoutedMockFetch(createRadioheadRoutes());
    const engine = createEngine({
      providers: { lastfm: { apiKey: 'test-api-key' } },
      fetchFn: mockFetch,
      mbQueue: makeFastMbQueue(),
    });

    const result = await engine.explore('Radiohead');

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.nodes.length).toBeGreaterThanOrEqual(2);
    expect(result.value.seedMbid).toBe('a74b1b7f-71a5-4011-9441-d0b5e4122711');
  });

  it('excludes Last.fm fallback name IDs from expandable graph state', async () => {
    const mockFetch = createRoutedMockFetch(createRadioheadRoutes());
    const engine = createEngine({
      providers: { lastfm: { apiKey: 'test-api-key' } },
      fetchFn: mockFetch,
      mbQueue: makeFastMbQueue(),
    });

    const result = await engine.explore('Radiohead');

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const nodeMbids = result.value.nodes.map(n => n.mbid);
    expect(nodeMbids).not.toContain('Obscure Artist');
    expect(nodeMbids.every(mbid => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(mbid))).toBe(true);
  });

  it('edges carry fused score plus per-provider attribution (SC-2)', async () => {
    const mockFetch = createRoutedMockFetch(createRadioheadRoutes());
    const engine = createEngine({
      providers: { lastfm: { apiKey: 'test-api-key' } },
      fetchFn: mockFetch,
      mbQueue: makeFastMbQueue(),
    });

    const result = await engine.explore('Radiohead');

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.edges.length).toBeGreaterThan(0);
    const edge = result.value.edges[0]!;
    expect(edge.attribution.length).toBeGreaterThanOrEqual(1);
    expect(edge.attribution[0]).toHaveProperty('provider');
    expect(edge.attribution[0]).toHaveProperty('rawScore');
    expect(edge.fusedScore).toBeGreaterThanOrEqual(0);
    expect(edge.fusedScore).toBeLessThanOrEqual(1);
  });

  it('expand() adds new artists without duplicating existing nodes (SC-3)', async () => {
    const mockFetch = createRoutedMockFetch(createRadioheadRoutes());
    const engine = createEngine({
      providers: { lastfm: { apiKey: 'test-api-key' } },
      fetchFn: mockFetch,
      mbQueue: makeFastMbQueue(),
    });

    const exploreResult = await engine.explore('Radiohead');
    expect(exploreResult.ok).toBe(true);
    if (!exploreResult.ok) return;

    const nodeCountAfterExplore = exploreResult.value.nodeCount;
    expect(nodeCountAfterExplore).toBeGreaterThan(1);

    // Expand on the seed node — should not decrease nodeCount
    const seedMbid = exploreResult.value.seedMbid;
    const expandResult = await engine.expand(seedMbid);

    expect(expandResult.ok).toBe(true);
    if (!expandResult.ok) return;

    // No duplicates — all MBIDs unique
    const mbids = expandResult.value.nodes.map(n => n.mbid);
    const uniqueMbids = new Set(mbids);
    expect(uniqueMbids.size).toBe(mbids.length);

    // nodeCount should not decrease
    expect(expandResult.value.nodeCount).toBeGreaterThanOrEqual(nodeCountAfterExplore);
  });

  it('enforces node budget and sets truncated=true (SC-3)', async () => {
    // Create lots of mock similar artists from LB
    const manyArtistsLB: Record<string, Array<{ recording_mbid: string; similar_artist_mbid: string; similar_artist_name: string; total_listen_count: number }>> = {};
    for (let i = 0; i < 20; i++) {
      const mbid = testMbid(i);
      manyArtistsLB[mbid] = [{
        recording_mbid: `rec-${i}`,
        similar_artist_mbid: mbid,
        similar_artist_name: `Artist ${i}`,
        total_listen_count: 100,
      }];
    }

    const manyArtistsLastFm = {
      similarartists: {
        artist: Array.from({ length: 20 }, (_, i) => ({
          name: `LastFm Artist ${i}`,
          mbid: testMbid(i + 100),
          match: '0.8',
          url: `https://www.last.fm/music/Artist+${i}`,
          image: [],
        })),
        '@attr': { artist: 'Radiohead' },
      },
    };

    const mockFetch = createRoutedMockFetch([
      {
        pattern: 'musicbrainz.org/ws/2/artist?',
        response: { status: 200, body: MOCK_MB_SEARCH_RESPONSE },
      },
      {
        pattern: 'musicbrainz.org/ws/2/artist/a74b1b7f',
        response: { status: 200, body: MOCK_MB_ARTIST_URL_RELS_RESPONSE },
      },
      {
        pattern: 'listenbrainz.org',
        response: { status: 200, body: manyArtistsLB },
      },
      {
        pattern: 'audioscrobbler.com',
        response: { status: 200, body: manyArtistsLastFm },
      },
      {
        pattern: 'api.deezer.com/search/artist',
        response: { status: 200, body: MOCK_DEEZER_SEARCH_RESPONSE },
      },
      {
        pattern: 'api.deezer.com/artist/',
        response: { status: 200, body: MOCK_DEEZER_RELATED_RESPONSE },
      },
      {
        pattern: 'musicbrainz.org/ws/2/url',
        response: { status: 404, body: {} },
      },
    ]);

    const engine = createEngine({
      maxNodes: 5,
      providers: { lastfm: { apiKey: 'test-api-key' } },
      fetchFn: mockFetch,
      mbQueue: makeFastMbQueue(),
    });

    const result = await engine.explore('Radiohead');

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.nodeCount).toBeLessThanOrEqual(5);
    expect(result.value.truncated).toBe(true);
  });

  it('Spotify is auto-disabled when no credentials provided', async () => {
    const mockFetch = createRoutedMockFetch(createRadioheadRoutes());
    // Create engine WITHOUT Spotify credentials
    const engine = createEngine({
      providers: { lastfm: { apiKey: 'test-api-key' } },
      fetchFn: mockFetch,
      mbQueue: makeFastMbQueue(),
    });

    await engine.explore('Radiohead');

    // Verify no calls were made to Spotify endpoints
    const calls = (mockFetch as ReturnType<typeof vi.fn>).mock.calls as Array<[string | URL | Request, RequestInit | undefined]>;
    const spotifyCalls = calls.filter(([url]) => {
      const urlStr = typeof url === 'string' ? url : url instanceof URL ? url.toString() : (url as Request).url;
      return urlStr.includes('spotify.com') || urlStr.includes('api.spotify');
    });
    expect(spotifyCalls.length).toBe(0);
  });

  it('graceful degradation when a provider fails', async () => {
    // Use 404 (NotFoundError, not retryable) to keep test fast
    const mockFetch = createRoutedMockFetch([
      // MusicBrainz search — OK
      {
        pattern: 'musicbrainz.org/ws/2/artist?',
        response: { status: 200, body: MOCK_MB_SEARCH_RESPONSE },
      },
      // MusicBrainz artist details — OK
      {
        pattern: 'musicbrainz.org/ws/2/artist/a74b1b7f',
        response: { status: 200, body: MOCK_MB_ARTIST_URL_RELS_RESPONSE },
      },
      // ListenBrainz — 404 (NotFoundError, not retryable — keeps test fast)
      {
        pattern: 'listenbrainz.org',
        response: { status: 404, statusText: 'Not Found', body: {} },
      },
      // Last.fm — OK
      {
        pattern: 'audioscrobbler.com',
        response: { status: 200, body: MOCK_LASTFM_SIMILAR_RESPONSE },
      },
      // Deezer search by name
      {
        pattern: 'api.deezer.com/search/artist',
        response: { status: 200, body: MOCK_DEEZER_SEARCH_RESPONSE },
      },
      // Deezer related artists
      {
        pattern: 'api.deezer.com/artist/',
        response: { status: 200, body: MOCK_DEEZER_RELATED_RESPONSE },
      },
      {
        pattern: 'musicbrainz.org/ws/2/url',
        response: { status: 404, body: {} },
      },
    ]);

    const engine = createEngine({
      providers: { lastfm: { apiKey: 'test-api-key' } },
      fetchFn: mockFetch,
      mbQueue: makeFastMbQueue(),
    });

    const result = await engine.explore('Radiohead');

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // Should still have results from Last.fm
    expect(result.value.nodes.length).toBeGreaterThan(1);

    // Warnings should include the ListenBrainz failure
    expect(result.value.warnings.length).toBeGreaterThan(0);
    const lbWarning = result.value.warnings.find(w => w.provider === 'listenbrainz');
    expect(lbWarning).toBeDefined();
    expect(lbWarning?.kind).toBe('NotFoundError');
    expect(lbWarning?.providerStatus).toBe('erroring');
    expect(lbWarning?.message).toContain('No provider match');
  });

  it('returns structured no-data warnings when a provider has no similar artists', async () => {
    const mockFetch = createRoutedMockFetch([
      {
        pattern: 'musicbrainz.org/ws/2/artist?',
        response: { status: 200, body: MOCK_MB_SEARCH_RESPONSE },
      },
      {
        pattern: 'musicbrainz.org/ws/2/artist/a74b1b7f',
        response: { status: 200, body: MOCK_MB_ARTIST_URL_RELS_RESPONSE },
      },
      {
        pattern: 'listenbrainz.org',
        response: { status: 200, body: {} },
      },
      {
        pattern: 'api.deezer.com/artist/',
        response: { status: 200, body: { data: [], total: 0 } },
      },
    ]);

    const engine = createEngine({
      fetchFn: mockFetch,
      mbQueue: makeFastMbQueue(),
    });

    const result = await engine.explore('Radiohead');

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const noDataWarning = result.value.warnings.find(w => w.kind === 'NoData');
    expect(noDataWarning).toBeDefined();
    expect(noDataWarning?.recoverable).toBe(true);
    expect(noDataWarning?.providerStatus).toBe('no-data');
  });

  it('explore() returns NotFoundError for unknown artist', async () => {
    const mockFetch = createRoutedMockFetch([
      // MusicBrainz search returns empty artists
      {
        pattern: 'musicbrainz.org/ws/2/artist?',
        response: {
          status: 200,
          body: {
            created: '2026-03-16T00:00:00.000Z',
            count: 0,
            offset: 0,
            artists: [],
          },
        },
      },
    ]);

    const engine = createEngine({
      fetchFn: mockFetch,
      mbQueue: makeFastMbQueue(),
    });

    const result = await engine.explore('xyznonexistent');

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.error.kind).toBe('NotFoundError');
  });

  describe('UUID guard and unresolved-artist filter (gap-closure 03-04)', () => {
    it('expand("7002959") — numeric Deezer ID — returns NotFoundError without calling any provider', async () => {
      const mockFetch = vi.fn() as unknown as typeof fetch;

      const engine = createEngine({
        fetchFn: mockFetch,
        mbQueue: makeFastMbQueue(),
      });

      const result = await engine.expand('7002959');

      expect(result.ok).toBe(false);
      if (result.ok) return;

      expect(result.error.kind).toBe('NotFoundError');
      // No API calls should have been made — UUID guard fires before any provider
      expect((mockFetch as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(0);
    });

    it('expand() with a valid UUID that IS in the graph proceeds normally', async () => {
      const mockFetch = createRoutedMockFetch(createRadioheadRoutes());
      const engine = createEngine({
        providers: { lastfm: { apiKey: 'test-api-key' } },
        fetchFn: mockFetch,
        mbQueue: makeFastMbQueue(),
      });

      // First: build graph via explore
      const exploreResult = await engine.explore('Radiohead');
      expect(exploreResult.ok).toBe(true);
      if (!exploreResult.ok) return;

      const seedMbid = exploreResult.value.seedMbid; // valid UUID
      const expandResult = await engine.expand(seedMbid);

      // Should succeed — valid UUID that is in the graph
      expect(expandResult.ok).toBe(true);
    });

    it('canExpand() reports invalid IDs and stale graph membership before expansion', async () => {
      const mockFetch = createRoutedMockFetch(createRadioheadRoutes());
      const engine = createEngine({
        providers: { lastfm: { apiKey: 'test-api-key' } },
        fetchFn: mockFetch,
        mbQueue: makeFastMbQueue(),
      });

      expect(engine.canExpand('Obscure Artist')).toBe(false);
      expect(engine.canExpand('8f6bd1e4-fbe1-4f50-aa9b-94c450ec0f11')).toBe(false);

      const exploreResult = await engine.explore('Radiohead');
      expect(exploreResult.ok).toBe(true);
      if (!exploreResult.ok) return;

      expect(engine.canExpand(exploreResult.value.seedMbid)).toBe(true);
      expect(engine.canExpand('8f6bd1e4-fbe1-4f50-aa9b-94c450ec0f11')).toBe(true);
    });

    it('fetchAndMergeSimilar: unresolvable Deezer artists (null in resolvedMbids) are not inserted into the graph', async () => {
      // Deezer returns 2 artists — only 1 resolves to an MBID via MB URL lookup
      // The second artist's Deezer ID should NOT appear in graph nodes
      const deezerRelatedWithTwo = {
        data: [
          {
            id: 6404,
            name: 'Muse',
            link: 'https://www.deezer.com/artist/6404',
            picture_medium: 'https://cdn-images.dzcdn.net/images/artist/6404.jpg',
            nb_album: 25,
            nb_fan: 790414,
            radio: true,
            type: 'artist',
          },
          {
            id: 99999999, // will fail MB URL resolution
            name: 'Unknown Artist',
            link: 'https://www.deezer.com/artist/99999999',
            picture_medium: 'https://cdn-images.dzcdn.net/images/artist/99999999.jpg',
            nb_album: 1,
            nb_fan: 100,
            radio: false,
            type: 'artist',
          },
        ],
        total: 2,
      };

      const mockFetch = createRoutedMockFetch([
        // MB search for Radiohead
        { pattern: 'musicbrainz.org/ws/2/artist?', response: { status: 200, body: MOCK_MB_SEARCH_RESPONSE } },
        // MB artist details (url-rels lookup for seed)
        { pattern: 'musicbrainz.org/ws/2/artist/a74b1b7f', response: { status: 200, body: MOCK_MB_ARTIST_URL_RELS_RESPONSE } },
        // ListenBrainz
        { pattern: 'listenbrainz.org', response: { status: 200, body: {} } },
        // Deezer search — finds Radiohead with Deezer ID 399
        { pattern: 'api.deezer.com/search/artist', response: { status: 200, body: MOCK_DEEZER_SEARCH_RESPONSE } },
        // Deezer related artists — 2 artists, 1 resolvable, 1 not
        { pattern: 'api.deezer.com/artist/', response: { status: 200, body: deezerRelatedWithTwo } },
        // MB URL lookup for Deezer ID 6404 (Muse) — resolves to a known MBID
        {
          pattern: encodeURIComponent('https://www.deezer.com/artist/6404'),
          response: {
            status: 200,
            body: {
              relations: [{ type: 'free streaming', artist: { id: '9c9f1380-2516-4fc9-a3e6-f9f61941d090', name: 'Muse' } }],
            },
          },
        },
        // MB URL lookup for Deezer ID 99999999 — not found
        { pattern: 'musicbrainz.org/ws/2/url', response: { status: 404, body: {} } },
      ]);

      const engine = createEngine({
        fetchFn: mockFetch,
        mbQueue: makeFastMbQueue(),
      });

      const result = await engine.explore('Radiohead');

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const nodeMbids = result.value.nodes.map(n => n.mbid);

      // Muse (resolved MBID) should be in the graph
      expect(nodeMbids).toContain('9c9f1380-2516-4fc9-a3e6-f9f61941d090');

      // Raw Deezer numeric IDs must NOT be in the graph
      expect(nodeMbids).not.toContain('99999999');
      expect(nodeMbids).not.toContain(99999999 as unknown as string);
    });
  });

  describe('exploreByMbid', () => {
    it('returns ok result with graph data for a valid UUID', async () => {
      const mockFetch = createRoutedMockFetch([
        // MusicBrainz artist details lookup (no name search — MBID directly)
        {
          pattern: 'musicbrainz.org/ws/2/artist/a74b1b7f',
          response: { status: 200, body: MOCK_MB_ARTIST_DETAILS_RESPONSE },
        },
        // ListenBrainz similar artists
        { pattern: 'listenbrainz.org', response: { status: 200, body: MOCK_LB_SIMILAR_RESPONSE } },
        // Deezer search by name (fallback since no url-rels in details response)
        { pattern: 'api.deezer.com/search/artist', response: { status: 200, body: MOCK_DEEZER_SEARCH_RESPONSE } },
        // Deezer related artists
        { pattern: 'api.deezer.com/artist/', response: { status: 200, body: MOCK_DEEZER_RELATED_RESPONSE } },
        // MB URL lookup for Deezer ID resolution
        { pattern: 'musicbrainz.org/ws/2/url', response: { status: 404, body: {} } },
      ]);

      const engine = createEngine({
        fetchFn: mockFetch,
        mbQueue: makeFastMbQueue(),
      });

      const result = await engine.exploreByMbid('a74b1b7f-71a5-4011-9441-d0b5e4122711');

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.seedMbid).toBe('a74b1b7f-71a5-4011-9441-d0b5e4122711');
      expect(result.value.nodes.length).toBeGreaterThanOrEqual(1);
    });

    it('returns err with NotFoundError for non-UUID string', async () => {
      const mockFetch = vi.fn() as unknown as typeof fetch;
      const engine = createEngine({
        fetchFn: mockFetch,
        mbQueue: makeFastMbQueue(),
      });

      const result = await engine.exploreByMbid('not-a-uuid');

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error.kind).toBe('NotFoundError');
      // UUID guard should fire — no API calls made
      expect((mockFetch as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(0);
    });

    it('does NOT call resolveNameToMbids (no Lucene name search)', async () => {
      const mockFetch = createRoutedMockFetch([
        {
          pattern: 'musicbrainz.org/ws/2/artist/a74b1b7f',
          response: { status: 200, body: MOCK_MB_ARTIST_DETAILS_RESPONSE },
        },
        { pattern: 'listenbrainz.org', response: { status: 200, body: {} } },
        { pattern: 'api.deezer.com/search/artist', response: { status: 200, body: MOCK_DEEZER_SEARCH_RESPONSE } },
        { pattern: 'api.deezer.com/artist/', response: { status: 200, body: MOCK_DEEZER_RELATED_RESPONSE } },
        { pattern: 'musicbrainz.org/ws/2/url', response: { status: 404, body: {} } },
      ]);

      const engine = createEngine({
        fetchFn: mockFetch,
        mbQueue: makeFastMbQueue(),
      });

      await engine.exploreByMbid('a74b1b7f-71a5-4011-9441-d0b5e4122711');

      const calls = (mockFetch as ReturnType<typeof vi.fn>).mock.calls as Array<[string | URL | Request, RequestInit | undefined]>;
      // Verify no MusicBrainz Lucene search was called (the search endpoint has ?query= or artist? in it)
      const luceneSearchCalls = calls.filter(([url]) => {
        const urlStr = typeof url === 'string' ? url : url instanceof URL ? url.toString() : (url as Request).url;
        return urlStr.includes('musicbrainz.org/ws/2/artist?') || urlStr.includes('query=');
      });
      expect(luceneSearchCalls).toHaveLength(0);
    });

    it('returns err with NotFoundError when getArtistDetails fails (MBID not found)', async () => {
      const mockFetch = createRoutedMockFetch([
        {
          pattern: 'musicbrainz.org/ws/2/artist/',
          response: { status: 404, body: {} },
        },
      ]);

      const engine = createEngine({
        fetchFn: mockFetch,
        mbQueue: makeFastMbQueue(),
      });

      const result = await engine.exploreByMbid('a74b1b7f-71a5-4011-9441-d0b5e4122711');

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error.kind).toBe('NotFoundError');
    });
  });
});
