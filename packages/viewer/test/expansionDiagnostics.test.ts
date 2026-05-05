import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Engine, ProviderError } from '@similar-artists-graph/engine';
import {
  describeExpansionFailure,
  getExpansionEligibility,
  isValidMbid,
  logExpansionFailure,
} from '../src/utils/expansionDiagnostics.js';
import type { ForceNode } from '../src/types/graph.js';

const VALID_MBID = 'a74b1b7f-71a5-4011-9441-d0b5e4122711';

function makeNode(overrides: Partial<ForceNode> = {}): ForceNode {
  return {
    mbid: VALID_MBID,
    name: 'Test Artist',
    sources: ['musicbrainz'],
    depthFromSeed: 0,
    ...overrides,
  };
}

function makeEngine(canExpand = true): Engine {
  return {
    explore: vi.fn(),
    expand: vi.fn(),
    exploreByMbid: vi.fn(),
    canExpand: vi.fn(() => canExpand),
    setMaxNodes: vi.fn(),
  } as unknown as Engine;
}

describe('expansionDiagnostics', () => {
  afterEach(() => {
    delete window.__SAG_LAST_EXPANSION_FAILURE__;
    vi.restoreAllMocks();
  });

  it('validates canonical MusicBrainz IDs', () => {
    expect(isValidMbid(VALID_MBID)).toBe(true);
    expect(isValidMbid('Obscure Artist')).toBe(false);
    expect(isValidMbid('7002959')).toBe(false);
  });

  it('classifies non-MBID graph nodes before expansion reaches the engine', () => {
    const node = makeNode({ mbid: 'Obscure Artist', name: 'Obscure Artist' });
    const eligibility = getExpansionEligibility(node, makeEngine(), 'detail-panel');

    expect(eligibility.expandable).toBe(false);
    expect(eligibility.message).toContain('does not have a MusicBrainz ID');
    expect(eligibility.diagnostics).toMatchObject({
      source: 'detail-panel',
      nodeMbid: 'Obscure Artist',
      nodeName: 'Obscure Artist',
      validMbid: false,
      failureKind: 'invalid-id',
    });
  });

  it('classifies valid MBIDs that are missing from the current engine graph as stale', () => {
    const node = makeNode();
    const eligibility = getExpansionEligibility(node, makeEngine(false), 'graph-canvas');

    expect(eligibility.expandable).toBe(false);
    expect(eligibility.message).toContain('no longer in the current graph');
    expect(eligibility.diagnostics).toMatchObject({
      source: 'graph-canvas',
      engineHasNode: false,
      failureKind: 'stale-node',
    });
  });

  it('maps provider failures to readable messages and diagnostics', () => {
    const node = makeNode({ name: 'Radiohead' });
    const error: ProviderError = {
      kind: 'NetworkError',
      provider: 'lastfm',
      message: 'fetch failed',
      category: 'network',
    };

    const failure = describeExpansionFailure({
      node,
      engine: makeEngine(true),
      source: 'detail-panel',
      error,
    });

    expect(failure.kind).toBe('network');
    expect(failure.message).toBe('Expansion could not reach a provider. Check your connection and try again.');
    expect(failure.diagnostics).toMatchObject({
      nodeMbid: VALID_MBID,
      nodeName: 'Radiohead',
      provider: 'lastfm',
      providerErrorKind: 'NetworkError',
      failureKind: 'network',
    });
  });

  it('captures unexpected thrown errors for maintainer diagnostics', () => {
    const failure = describeExpansionFailure({
      node: makeNode(),
      engine: makeEngine(true),
      source: 'detail-panel',
      exception: new Error('boom'),
    });

    expect(failure.kind).toBe('unexpected');
    expect(failure.message).toBe('Expansion stopped unexpectedly. Try again.');
    expect(failure.diagnostics.exceptionName).toBe('Error');
    expect(failure.diagnostics.exceptionMessage).toBe('boom');
    expect(failure.diagnostics.exceptionStack).toContain('boom');
  });

  it('stores the last expansion failure on window for reproducible browser diagnostics', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const failure = describeExpansionFailure({
      node: makeNode(),
      engine: makeEngine(true),
      source: 'graph-canvas',
      exception: new TypeError('setMaxNodes is not a function'),
    });

    logExpansionFailure(failure);

    expect(window.__SAG_LAST_EXPANSION_FAILURE__).toBe(failure);
    expect(window.__SAG_LAST_EXPANSION_FAILURE__?.diagnostics).toMatchObject({
      source: 'graph-canvas',
      failureKind: 'unexpected',
      exceptionName: 'TypeError',
      exceptionMessage: 'setMaxNodes is not a function',
    });
    expect(warn).toHaveBeenCalledWith('[similar-artists-graph] Expansion failed', failure.diagnostics);
  });
});
