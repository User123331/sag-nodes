import { describe, it, expect } from 'vitest';
import { create } from 'zustand';
import { createUiSlice, type UiSlice } from '../src/store/uiSlice.js';
import type { ForceNode } from '../src/types/graph.js';

function makeStore() {
  return create<UiSlice>()(createUiSlice);
}

function makeNode(overrides: Partial<ForceNode> = {}): ForceNode {
  return {
    mbid: 'artist-001',
    name: 'Test Artist',
    sources: ['musicbrainz'],
    depthFromSeed: 0,
    ...overrides,
  };
}

describe('uiSlice', () => {
  it('selectNode opens the detail panel for a selected artist', () => {
    const store = makeStore();
    const node = makeNode();

    store.getState().selectNode(node);

    expect(store.getState().selectedNode).toBe(node);
    expect(store.getState().isPanelOpen).toBe(true);
  });

  it('selectNode(null) clears the selected artist and closes the detail panel', () => {
    const store = makeStore();
    store.getState().selectNode(makeNode());

    store.getState().selectNode(null);

    expect(store.getState().selectedNode).toBeNull();
    expect(store.getState().isPanelOpen).toBe(false);
  });

  it('setPanelOpen minimizes the panel without clearing the selected artist', () => {
    const store = makeStore();
    const node = makeNode();
    store.getState().selectNode(node);

    store.getState().setPanelOpen(false);

    expect(store.getState().selectedNode).toBe(node);
    expect(store.getState().isPanelOpen).toBe(false);
  });
});
