import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Engine } from '@similar-artists-graph/engine';
import { useGraphStore } from '../src/store/index.js';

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

describe('engineSlice', () => {
  afterEach(() => {
    useGraphStore.setState({
      engine: null,
      isExploring: false,
      isExpanding: false,
    });
    vi.clearAllMocks();
  });

  it('forwards max-node updates to engines that support the method', () => {
    const engine = makeEngine();
    useGraphStore.setState({ engine });

    useGraphStore.getState().setEngineMaxNodes(42);

    expect(engine.setMaxNodes).toHaveBeenCalledWith(42);
  });

  it('does not throw when a legacy in-memory engine lacks setMaxNodes', () => {
    const legacyEngine = makeEngine();
    delete (legacyEngine as Partial<Engine>).setMaxNodes;
    useGraphStore.setState({ engine: legacyEngine });

    expect(() => {
      useGraphStore.getState().setEngineMaxNodes(42);
    }).not.toThrow();
  });
});
