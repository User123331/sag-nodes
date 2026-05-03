import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Engine, ExploreResult, ProviderError } from '@similar-artists-graph/engine';
import { DetailPanel } from '../src/components/DetailPanel.js';
import { useGraphStore } from '../src/store/index.js';
import type { ForceNode } from '../src/types/graph.js';

vi.mock('sonner', () => {
  const toastFn = vi.fn();
  return {
    toast: Object.assign(toastFn, { error: vi.fn() }),
  };
});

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

function makeEngine(overrides: Partial<Engine> = {}): Engine {
  return {
    explore: vi.fn(),
    expand: vi.fn(),
    exploreByMbid: vi.fn(),
    canExpand: vi.fn(() => true),
    setMaxNodes: vi.fn(),
    ...overrides,
  } as Engine;
}

function makeExpansionResult(overrides: Partial<ExploreResult> = {}): ExploreResult {
  return {
    seedMbid: VALID_MBID,
    truncated: false,
    nodeCount: 1,
    edgeCount: 0,
    warnings: [],
    nodes: [
      {
        mbid: VALID_MBID,
        name: 'Test Artist',
        sources: ['musicbrainz'],
      },
    ],
    edges: [],
    ...overrides,
  };
}

function setGraphState(nodes: ForceNode[], selectedNode: ForceNode | null, isPanelOpen: boolean, engine: Engine | null = null) {
  useGraphStore.setState({
    nodes,
    links: [],
    seedMbid: nodes[0]?.mbid ?? null,
    selectedNode,
    isPanelOpen,
    engine,
  });
}

describe('DetailPanel', () => {
  afterEach(() => {
    cleanup();
    useGraphStore.setState({
      nodes: [],
      links: [],
      seedMbid: null,
      selectedNode: null,
      isPanelOpen: false,
      engine: null,
      isExpanding: false,
      expandingMbid: null,
    });
    vi.clearAllMocks();
  });

  it('shows minimized graph summary with node count and artist list', () => {
    setGraphState([
      makeNode({ mbid: 'seed', name: 'Seed Artist' }),
      makeNode({ mbid: 'other', name: 'Other Artist' }),
    ], null, false);

    render(<DetailPanel />);

    expect(screen.getByText('2 artists')).toBeInTheDocument();
    expect(screen.getByText('2 nodes in graph')).toBeInTheDocument();
    expect(screen.getByText('Seed Artist')).toBeInTheDocument();
    expect(screen.getByText('Other Artist')).toBeInTheDocument();
  });

  it('selects an artist from the minimized list and opens full detail', () => {
    const artist = makeNode({ mbid: 'other', name: 'Other Artist' });
    setGraphState([
      makeNode({ mbid: 'seed', name: 'Seed Artist' }),
      artist,
    ], null, false);

    render(<DetailPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Other Artist/i }));

    expect(useGraphStore.getState().selectedNode).toBe(artist);
    expect(useGraphStore.getState().isPanelOpen).toBe(true);
  });

  it('renders externalUrls in full selected detail', () => {
    const artist = makeNode({
      name: 'Linked Artist',
      externalUrls: [
        { type: 'streaming music', url: 'https://www.youtube.com/@linkedartist' },
        { type: 'social network', url: 'https://listenbrainz.org/artist/artist-001' },
      ],
    });
    setGraphState([artist], artist, true);

    render(<DetailPanel />);

    expect(screen.getByRole('link', { name: 'YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/@linkedartist');
    expect(screen.getByRole('link', { name: 'ListenBrainz' })).toHaveAttribute('href', 'https://listenbrainz.org/artist/artist-001');
  });

  it('expands a valid selected artist from the detail panel', async () => {
    const artist = makeNode({ name: 'Expandable Artist' });
    const engine = makeEngine({
      expand: vi.fn(async () => ({ ok: true, value: makeExpansionResult() })),
    });
    setGraphState([artist], artist, true, engine);

    render(<DetailPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Expand' }));

    await waitFor(() => {
      expect(engine.expand).toHaveBeenCalledWith(VALID_MBID);
    });
  });

  it('expands older successful engine results that do not include warnings', async () => {
    const artist = makeNode({ name: 'Legacy Engine Artist' });
    const legacyResult = makeExpansionResult();
    delete (legacyResult as Partial<ExploreResult>).warnings;
    const engine = makeEngine({
      expand: vi.fn(async () => ({ ok: true, value: legacyResult })),
    });
    setGraphState([artist], artist, true, engine);
    const { toast } = await import('sonner');

    render(<DetailPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Expand' }));

    await waitFor(() => {
      expect(engine.expand).toHaveBeenCalledWith(VALID_MBID);
    });
    expect(toast.error).not.toHaveBeenCalledWith('Expansion stopped unexpectedly. Try again.', expect.anything());
  });

  it('uses readable diagnostics instead of the generic expansion failure toast', async () => {
    const artist = makeNode({ name: 'Missing Artist' });
    const error: ProviderError = {
      kind: 'NotFoundError',
      provider: 'musicbrainz',
      query: VALID_MBID,
    };
    const engine = makeEngine({
      expand: vi.fn(async () => ({ ok: false, error })),
    });
    setGraphState([artist], artist, true, engine);
    const { toast } = await import('sonner');

    render(<DetailPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Expand' }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('No provider match was found for Missing Artist.', { duration: 6000 });
    });
    expect(toast.error).not.toHaveBeenCalledWith('Expansion failed. Try again.', expect.anything());
  });

  it('disables expansion for selected nodes without a canonical MBID', () => {
    const artist = makeNode({ mbid: 'Obscure Artist', name: 'Obscure Artist' });
    const engine = makeEngine();
    setGraphState([artist], artist, true, engine);

    render(<DetailPanel />);

    const button = screen.getByRole('button', { name: 'Cannot expand' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('title', 'Obscure Artist cannot be expanded because it does not have a MusicBrainz ID.');
    expect(engine.expand).not.toHaveBeenCalled();
  });
});
