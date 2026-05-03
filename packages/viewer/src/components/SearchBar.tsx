import { useRef, useState, useCallback, useEffect } from 'react';
import { toast } from 'sonner';
import { MusicBrainzProvider, RequestQueue } from '@similar-artists-graph/engine';
import type { ArtistSummary, ExploreWarning, ProviderError, ProviderId } from '@similar-artists-graph/engine';
import { useGraphStore } from '../store/index.js';
import { useDebounce } from '../hooks/useDebounce.js';
import { cooldownDurationMs, warningToastMessage } from '../utils/providerWarnings.js';
import './SearchBar.css';

export function SearchBar() {
  const mbProviderRef = useRef<MusicBrainzProvider | null>(null);
  if (mbProviderRef.current === null) {
    mbProviderRef.current = new MusicBrainzProvider({
      fetchFn: (...args: Parameters<typeof fetch>) => fetch(...args),
      queue: new RequestQueue({ providerId: 'musicbrainz', requestsPerSecond: 1 }),
    });
  }

  const query = useGraphStore(s => s.query);
  const results = useGraphStore(s => s.results);
  const isSearching = useGraphStore(s => s.isSearching);
  const selectedArtist = useGraphStore(s => s.selectedArtist);
  const initEngine = useGraphStore(s => s.initEngine);
  const nodeLimit = useGraphStore(s => s.nodeLimit);
  const isExploring = useGraphStore(s => s.isExploring);
  const seedMbid = useGraphStore(s => s.seedMbid);
  const enabledProviders = useGraphStore(s => s.enabledProviders);

  const setQuery = useGraphStore(s => s.setQuery);
  const setResults = useGraphStore(s => s.setResults);
  const setIsSearching = useGraphStore(s => s.setIsSearching);
  const setSelectedArtist = useGraphStore(s => s.setSelectedArtist);
  const clearSearch = useGraphStore(s => s.clearSearch);
  const setGraph = useGraphStore(s => s.setGraph);
  const clearGraph = useGraphStore(s => s.clearGraph);
  const selectNode = useGraphStore(s => s.selectNode);
  const setIsExploring = useGraphStore(s => s.setIsExploring);
  const setProviderStatus = useGraphStore(s => s.setProviderStatus);
  const setProviderCooldown = useGraphStore(s => s.setProviderCooldown);
  const setProviderFetching = useGraphStore(s => s.setProviderFetching);

  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [isOpen, setIsOpen] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [lastExploreArtist, setLastExploreArtist] = useState<ArtistSummary | null>(null);
  const searchRequestIdRef = useRef(0);
  const exploreRequestIdRef = useRef(0);
  const cooldownTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    return () => {
      cooldownTimersRef.current.forEach(clearTimeout);
    };
  }, []);

  const applyProviderWarnings = useCallback((warnings: readonly ExploreWarning[]) => {
    warnings.forEach((warning) => {
      const message = warningToastMessage(warning);
      if (warning.kind === 'NoData') {
        toast(message, { duration: 3500 });
      } else {
        toast.error(message, { duration: 5000 });
      }

      const providerId = warning.provider;
      const cooldownMs = cooldownDurationMs(warning);
      if (cooldownMs !== null) {
        const endsAt = Date.now() + cooldownMs;
        setProviderCooldown(providerId, endsAt);
        setProviderStatus(providerId, 'rate-limited');

        const existing = cooldownTimersRef.current.get(providerId);
        if (existing !== undefined) clearTimeout(existing);

        const timer = setTimeout(() => {
          setProviderCooldown(providerId, null);
          setProviderStatus(providerId, 'active');
          cooldownTimersRef.current.delete(providerId);
        }, cooldownMs);
        cooldownTimersRef.current.set(providerId, timer);
        return;
      }

      setProviderStatus(providerId, warning.providerStatus);
    });
  }, [setProviderCooldown, setProviderStatus]);

  const doSearch = useCallback(async (value: string) => {
    const requestId = ++searchRequestIdRef.current;
    if (value.length < 2) {
      setResults([]);
      setIsSearching(false);
      setSearchError(null);
      return;
    }

    setIsSearching(true);
    setIsOpen(true);
    setSearchError(null);

    const mbProvider = mbProviderRef.current!;
    const result = await mbProvider.searchArtist(value);
    if (requestId !== searchRequestIdRef.current) return;

    if (result.ok) {
      setResults(result.value);
      setIsSearching(false);
    } else {
      setResults([]);
      setIsSearching(false);
      setSearchError(searchErrorMessage(result.error));
    }
    setHighlightedIndex(-1);
  }, [setResults, setIsSearching]);

  const debouncedSearch = useDebounce(doSearch, 350);

  const handleSelectArtist = useCallback(async (artist: ArtistSummary) => {
    const requestId = ++exploreRequestIdRef.current;
    setSelectedArtist(artist);
    setLastExploreArtist(artist);
    setIsOpen(false);
    setHighlightedIndex(-1);
    setSearchError(null);

    setIsExploring(true);
    enabledProviders.forEach((id: ProviderId) => {
      setProviderStatus(id, 'active');
      setProviderCooldown(id, null);
      setProviderFetching(id, true);
    });

    try {
      initEngine({ maxNodes: nodeLimit });
      const currentEngine = useGraphStore.getState().engine;
      if (!currentEngine) {
        setSearchError('Could not start graph engine.');
        return;
      }

      const result = await currentEngine.explore(artist.name);
      if (requestId !== exploreRequestIdRef.current) return;

      if (result.ok) {
        setGraph(result.value);
        const warnings = result.value.warnings ?? [];
        if (warnings.length > 0) {
          applyProviderWarnings(warnings);
        }
      } else {
        const message = graphErrorMessage(result.error);
        setSearchError(message);
        toast.error(message, { duration: 8000 });
      }
    } catch (e: unknown) {
      if (requestId !== exploreRequestIdRef.current) return;
      const message = e instanceof Error ? e.message : 'Could not load graph data. Check your connection and try again.';
      setSearchError(message);
      toast.error(message, { duration: 8000 });
    } finally {
      if (requestId === exploreRequestIdRef.current) {
        setIsExploring(false);
        enabledProviders.forEach((id: ProviderId) => {
          setProviderFetching(id, false);
        });
      }
    }
  }, [
    initEngine,
    nodeLimit,
    setSelectedArtist,
    setIsExploring,
    setGraph,
    enabledProviders,
    setProviderStatus,
    setProviderCooldown,
    setProviderFetching,
    applyProviderWarnings,
  ]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);
    if (value.length < 2) {
      searchRequestIdRef.current++;
      setResults([]);
      setIsOpen(false);
      setSearchError(null);
      return;
    }
    setIsSearching(true);
    setIsOpen(true);
    debouncedSearch(value);
  }, [setQuery, setResults, setIsSearching, debouncedSearch]);

  const handleRetryExplore = useCallback(() => {
    const artist = lastExploreArtist ?? selectedArtist;
    if (artist !== null) void handleSelectArtist(artist);
  }, [lastExploreArtist, selectedArtist, handleSelectArtist]);

  const handleReset = useCallback(() => {
    searchRequestIdRef.current++;
    exploreRequestIdRef.current++;
    clearSearch();
    clearGraph();
    selectNode(null);
    setIsOpen(false);
    setHighlightedIndex(-1);
    setSearchError(null);
  }, [clearSearch, clearGraph, selectNode]);

  const handleClear = useCallback(() => {
    searchRequestIdRef.current++;
    clearSearch();
    setIsOpen(false);
    setHighlightedIndex(-1);
    setSearchError(null);
  }, [clearSearch]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex(prev => Math.min(prev + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => Math.max(prev - 1, -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < results.length) {
        const artist = results[highlightedIndex];
        if (artist) void handleSelectArtist(artist);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  }, [isOpen, results, highlightedIndex, handleSelectArtist]);

  const containerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const hasGraph = seedMbid !== null;
  const showDropdown = isOpen && (isSearching || results.length > 0);

  return (
    <div className="search-container" ref={containerRef}>
      <div className="search-input-wrapper">
        <input
          className={`search-input${hasGraph ? ' search-input--active' : ''}`}
          type="text"
          placeholder="Search for an artist..."
          value={query}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (results.length > 0) setIsOpen(true);
          }}
          disabled={isExploring}
          aria-label="Search for an artist"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
        />
        {hasGraph && (
          <button
            className="search-clear"
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
          >
            x
          </button>
        )}
      </div>

      {searchError !== null && (
        <div className="search-error" role="status">
          <span>{searchError}</span>
          {lastExploreArtist !== null && (
            <button type="button" onClick={handleRetryExplore}>
              Retry
            </button>
          )}
        </div>
      )}

      {hasGraph && (
        <button
          className="search-reset"
          type="button"
          onClick={handleReset}
          aria-label="Reset graph"
        >
          Reset
        </button>
      )}

      {showDropdown && (
        <div className="search-dropdown" role="listbox">
          {isSearching && results.length === 0 ? (
            <>
              <div className="skeleton-row" />
              <div className="skeleton-row" />
              <div className="skeleton-row" />
            </>
          ) : (
            results.map((artist, index) => (
              <div
                key={artist.id}
                className={`search-item${index === highlightedIndex ? ' search-item--highlighted' : ''}`}
                role="option"
                aria-selected={index === highlightedIndex}
                onMouseDown={(e) => {
                  e.preventDefault();
                  void handleSelectArtist(artist);
                }}
                onMouseEnter={() => setHighlightedIndex(index)}
              >
                <div className="search-item-name">{artist.name}</div>
                {(artist.disambiguation ?? artist.country) ? (
                  <div className="search-item-subtitle">
                    {[artist.disambiguation, artist.country].filter(Boolean).join(' / ')}
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function searchErrorMessage(error: ProviderError): string {
  if (error.kind === 'RateLimitError') {
    return error.retryAfterMs !== undefined
      ? `MusicBrainz is cooling down for ${Math.ceil(error.retryAfterMs / 1000)}s.`
      : 'MusicBrainz is rate limited.';
  }

  if (error.kind === 'NetworkError') {
    return error.category === 'browser-blocked'
      ? 'Search request was blocked by the browser.'
      : 'Search request failed. Check your connection.';
  }

  if (error.kind === 'ParseError') {
    return 'Search returned unreadable data.';
  }

  return 'Search did not return a usable artist match.';
}

function graphErrorMessage(error: ProviderError): string {
  if (error.kind === 'NotFoundError') {
    return 'No MusicBrainz match found for that artist.';
  }

  if (error.kind === 'RateLimitError') {
    return error.retryAfterMs !== undefined
      ? `Graph loading is cooling down for ${Math.ceil(error.retryAfterMs / 1000)}s.`
      : 'Graph loading is rate limited.';
  }

  if (error.kind === 'NetworkError') {
    return error.category === 'browser-blocked'
      ? 'Graph request was blocked by the browser.'
      : 'Could not load graph data. Check your connection and try again.';
  }

  if (error.kind === 'ParseError') {
    return 'Graph data response was unreadable.';
  }

  return 'Could not load graph data. Try again.';
}
