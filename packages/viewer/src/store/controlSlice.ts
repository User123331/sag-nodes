import type { StateCreator } from 'zustand';
import type { ProviderId } from '@similar-artists-graph/engine';

const ALL_PROVIDERS: ProviderId[] = ['musicbrainz', 'listenbrainz', 'lastfm', 'deezer', 'tastedive', 'spotify'];

export type ProviderHealthStatus = 'active' | 'rate-limited' | 'erroring' | 'disabled' | 'no-data' | 'recovered';

export interface ControlSlice {
  enabledProviders: Set<ProviderId>;
  providerStatus: Record<string, ProviderHealthStatus>;
  providerCooldownEndsAt: Record<string, number | null>;
  providerIsFetching: Record<string, boolean>;
  maxDepth: number;
  nodeLimit: number;
  layoutMode: 'force' | 'radial' | 'cluster';
  isSidebarExpanded: boolean;
  particlesEnabled: boolean;
  toggleProvider: (id: ProviderId) => void;
  setProviderStatus: (id: ProviderId, status: ProviderHealthStatus) => void;
  setProviderFetching: (id: ProviderId, v: boolean) => void;
  setProviderCooldown: (id: ProviderId, endsAt: number | null) => void;
  setMaxDepth: (n: number) => void;
  setNodeLimit: (n: number) => void;
  setLayoutMode: (mode: 'force' | 'radial' | 'cluster') => void;
  setSidebarExpanded: (v: boolean) => void;
  toggleParticlesEnabled: () => void;
  resetControls: () => void;
}

export const createControlSlice: StateCreator<ControlSlice> = (set) => ({
  enabledProviders: new Set(ALL_PROVIDERS),
  providerStatus: {},
  providerCooldownEndsAt: {},
  providerIsFetching: {},
  maxDepth: 3,
  nodeLimit: 256,
  layoutMode: 'force',
  isSidebarExpanded: false,
  particlesEnabled: false,

  toggleProvider: (id) => set((state) => {
    const next = new Set(state.enabledProviders);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    return { enabledProviders: next };
  }),

  setProviderStatus: (id, status) => set((state) => ({
    providerStatus: { ...state.providerStatus, [id]: status },
  })),

  setProviderFetching: (id, v) => set((state) => ({
    providerIsFetching: { ...state.providerIsFetching, [id]: v },
  })),

  setProviderCooldown: (id, endsAt) => set((state) => ({
    providerCooldownEndsAt: { ...state.providerCooldownEndsAt, [id]: endsAt },
  })),

  setMaxDepth: (n) => set({ maxDepth: n }),
  setNodeLimit: (n) => set({ nodeLimit: n }),
  setLayoutMode: (mode) => set({ layoutMode: mode }),
  setSidebarExpanded: (v) => set({ isSidebarExpanded: v }),
  toggleParticlesEnabled: () => set((state) => ({
    particlesEnabled: !state.particlesEnabled,
  })),

  resetControls: () => set({
    enabledProviders: new Set(ALL_PROVIDERS),
    providerStatus: {},
    providerCooldownEndsAt: {},
    providerIsFetching: {},
    maxDepth: 3,
    nodeLimit: 256,
    layoutMode: 'force',
    isSidebarExpanded: false,
    particlesEnabled: false,
  }),
});
