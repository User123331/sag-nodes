import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import type { Engine, ExploreResult } from '@similar-artists-graph/engine';
import { decodeHash, encodeHash, useUrlState } from '../src/hooks/useUrlState.js';
import { useGraphStore } from '../src/store/index.js';

const VALID_MBID = 'a74b1b7f-71a5-4011-9441-d0b5e4122711';

function HookHarness() {
  useUrlState();
  return null;
}

function makeResult(): ExploreResult {
  return {
    seedMbid: VALID_MBID,
    truncated: false,
    nodeCount: 1,
    edgeCount: 0,
    warnings: [],
    nodes: [
      {
        mbid: VALID_MBID,
        name: 'Restored Artist',
        sources: ['musicbrainz'],
      },
    ],
    edges: [],
  };
}

function makeEngine(exploreByMbid: Engine['exploreByMbid']): Engine {
  return {
    explore: vi.fn(),
    expand: vi.fn(),
    exploreByMbid,
    canExpand: vi.fn(() => true),
    setMaxNodes: vi.fn(),
  } as Engine;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

afterEach(() => {
  cleanup();
  history.replaceState(null, '', location.pathname);
  useGraphStore.setState({
    nodes: [],
    links: [],
    seedMbid: null,
    engine: null,
    maxDepth: 3,
    enabledProviders: new Set(['musicbrainz', 'listenbrainz', 'lastfm', 'deezer', 'tastedive', 'spotify']),
    isExploring: false,
  });
  vi.clearAllMocks();
});

describe('encodeHash', () => {
  it('returns string starting with #', () => {
    const hash = encodeHash('mbid-001', 3, ['musicbrainz', 'lastfm']);
    expect(hash).toMatch(/^#/);
  });

  it('includes seed in hash', () => {
    const hash = encodeHash('mbid-001', 3, ['musicbrainz']);
    expect(hash).toContain('seed=mbid-001');
  });

  it('includes depth in hash', () => {
    const hash = encodeHash('mbid-001', 3, ['musicbrainz']);
    expect(hash).toContain('depth=3');
  });

  it('includes providers as comma-separated values', () => {
    const hash = encodeHash('mbid-001', 2, ['musicbrainz', 'lastfm', 'deezer']);
    const decoded = decodeHash(hash);
    expect(decoded.providers).toEqual(['musicbrainz', 'lastfm', 'deezer']);
  });
});

describe('decodeHash', () => {
  it('parses seed back correctly', () => {
    const hash = encodeHash('mbid-42', 2, ['musicbrainz']);
    const result = decodeHash(hash);
    expect(result.seed).toBe('mbid-42');
  });

  it('parses depth as number', () => {
    const hash = encodeHash('mbid-42', 5, ['musicbrainz']);
    const result = decodeHash(hash);
    expect(result.depth).toBe(5);
  });

  it('parses providers as string array', () => {
    const hash = encodeHash('mbid-42', 2, ['musicbrainz', 'spotify']);
    const result = decodeHash(hash);
    expect(result.providers).toEqual(['musicbrainz', 'spotify']);
  });

  it('returns empty object for empty string', () => {
    const result = decodeHash('');
    expect(result).toEqual({});
  });

  it('returns empty object for bare #', () => {
    const result = decodeHash('#');
    expect(result).toEqual({});
  });

  it('round-trip: decode(encode()) preserves all values', () => {
    const seed = 'artist-mbid-123';
    const depth = 4;
    const providers = ['musicbrainz', 'listenbrainz', 'lastfm'];
    const hash = encodeHash(seed, depth, providers);
    const decoded = decodeHash(hash);
    expect(decoded.seed).toBe(seed);
    expect(decoded.depth).toBe(depth);
    expect(decoded.providers).toEqual(providers);
  });
});

describe('useUrlState', () => {
  it('ignores stale URL restore results when the engine instance has been replaced', async () => {
    const staleRestore = deferred<Awaited<ReturnType<Engine['exploreByMbid']>>>();
    const freshRestore = deferred<Awaited<ReturnType<Engine['exploreByMbid']>>>();
    const staleEngine = makeEngine(vi.fn(() => staleRestore.promise));
    const freshEngine = makeEngine(vi.fn(() => freshRestore.promise));

    history.replaceState(null, '', encodeHash(VALID_MBID, 2, ['musicbrainz']));
    useGraphStore.setState({ engine: staleEngine });

    render(createElement(HookHarness));

    await waitFor(() => {
      expect(staleEngine.exploreByMbid).toHaveBeenCalledWith(VALID_MBID);
    });

    act(() => {
      useGraphStore.setState({ engine: freshEngine });
    });

    await waitFor(() => {
      expect(freshEngine.exploreByMbid).toHaveBeenCalledWith(VALID_MBID);
    });

    await act(async () => {
      staleRestore.resolve({ ok: true, value: makeResult() });
      await staleRestore.promise;
    });

    expect(useGraphStore.getState().seedMbid).toBeNull();
    expect(useGraphStore.getState().nodes).toHaveLength(0);
  });
});
