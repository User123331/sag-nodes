import { describe, it, expect } from 'vitest';
import { create } from 'zustand';
import { createControlSlice, type ControlSlice } from '../src/store/controlSlice.js';

describe('controlSlice', () => {
  function makeStore() {
    return create<ControlSlice>()(createControlSlice);
  }

  it('initializes with all 6 providers enabled', () => {
    const store = makeStore();
    const { enabledProviders } = store.getState();
    expect(enabledProviders.has('musicbrainz')).toBe(true);
    expect(enabledProviders.has('listenbrainz')).toBe(true);
    expect(enabledProviders.has('lastfm')).toBe(true);
    expect(enabledProviders.has('deezer')).toBe(true);
    expect(enabledProviders.has('tastedive')).toBe(true);
    expect(enabledProviders.has('spotify')).toBe(true);
    expect(enabledProviders.size).toBe(6);
    expect(store.getState().particlesEnabled).toBe(false);
  });

  it('toggleProvider removes provider from set', () => {
    const store = makeStore();
    store.getState().toggleProvider('lastfm');
    expect(store.getState().enabledProviders.has('lastfm')).toBe(false);
  });

  it('toggleProvider re-adds provider when toggled again', () => {
    const store = makeStore();
    store.getState().toggleProvider('lastfm');
    store.getState().toggleProvider('lastfm');
    expect(store.getState().enabledProviders.has('lastfm')).toBe(true);
  });

  it('setMaxDepth updates maxDepth', () => {
    const store = makeStore();
    store.getState().setMaxDepth(5);
    expect(store.getState().maxDepth).toBe(5);
  });

  it('setNodeLimit updates nodeLimit', () => {
    const store = makeStore();
    store.getState().setNodeLimit(128);
    expect(store.getState().nodeLimit).toBe(128);
  });

  it('setLayoutMode updates layoutMode', () => {
    const store = makeStore();
    store.getState().setLayoutMode('radial');
    expect(store.getState().layoutMode).toBe('radial');
  });

  it('setLayoutMode accepts cluster', () => {
    const store = makeStore();
    store.getState().setLayoutMode('cluster');
    expect(store.getState().layoutMode).toBe('cluster');
  });

  it('setSidebarExpanded updates isSidebarExpanded', () => {
    const store = makeStore();
    store.getState().setSidebarExpanded(true);
    expect(store.getState().isSidebarExpanded).toBe(true);
  });

  it('resetControls resets all fields to defaults', () => {
    const store = makeStore();
    store.getState().setMaxDepth(10);
    store.getState().setNodeLimit(50);
    store.getState().setLayoutMode('radial');
    store.getState().toggleProvider('lastfm');
    store.getState().setSidebarExpanded(true);
    store.getState().resetControls();

    const state = store.getState();
    expect(state.maxDepth).toBe(3);
    expect(state.nodeLimit).toBe(256);
    expect(state.layoutMode).toBe('force');
    expect(state.isSidebarExpanded).toBe(false);
    expect(state.particlesEnabled).toBe(false);
    expect(state.enabledProviders.size).toBe(6);
    expect(state.enabledProviders.has('lastfm')).toBe(true);
  });

  it('setProviderStatus updates providerStatus record', () => {
    const store = makeStore();
    store.getState().setProviderStatus('spotify', 'rate-limited');
    expect(store.getState().providerStatus['spotify']).toBe('rate-limited');
  });

  it('setProviderStatus accepts no-data and recovered states', () => {
    const store = makeStore();
    store.getState().setProviderStatus('listenbrainz', 'no-data');
    store.getState().setProviderStatus('deezer', 'recovered');
    expect(store.getState().providerStatus['listenbrainz']).toBe('no-data');
    expect(store.getState().providerStatus['deezer']).toBe('recovered');
  });

  it('setProviderFetching updates providerIsFetching record', () => {
    const store = makeStore();
    store.getState().setProviderFetching('deezer', true);
    expect(store.getState().providerIsFetching['deezer']).toBe(true);
  });

  it('setProviderCooldown updates providerCooldownEndsAt record', () => {
    const store = makeStore();
    const endsAt = Date.now() + 5000;
    store.getState().setProviderCooldown('lastfm', endsAt);
    expect(store.getState().providerCooldownEndsAt['lastfm']).toBe(endsAt);
  });

  it('toggleParticlesEnabled toggles particlesEnabled', () => {
    const store = makeStore();
    expect(store.getState().particlesEnabled).toBe(false);
    store.getState().toggleParticlesEnabled();
    expect(store.getState().particlesEnabled).toBe(true);
    store.getState().toggleParticlesEnabled();
    expect(store.getState().particlesEnabled).toBe(false);
  });

  it('resetControls resets particlesEnabled to false and nodeLimit to 256', () => {
    const store = makeStore();
    store.getState().toggleParticlesEnabled();
    store.getState().setNodeLimit(100);
    store.getState().resetControls();
    expect(store.getState().particlesEnabled).toBe(false);
    expect(store.getState().nodeLimit).toBe(256);
  });

  it('resetControls clears provider health state', () => {
    const store = makeStore();
    store.getState().setProviderStatus('spotify', 'erroring');
    store.getState().setProviderCooldown('spotify', Date.now() + 5000);
    store.getState().setProviderFetching('spotify', true);

    store.getState().resetControls();

    expect(store.getState().providerStatus).toEqual({});
    expect(store.getState().providerCooldownEndsAt).toEqual({});
    expect(store.getState().providerIsFetching).toEqual({});
  });
});
