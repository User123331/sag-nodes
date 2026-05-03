import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { toast } from 'sonner';
import type { ExploreWarning, ProviderId } from '@similar-artists-graph/engine';
import { useGraphStore } from '../store/index.js';
import type { ForceNode, ForceLink } from '../types/graph.js';
import { buildExternalLinks } from '../utils/externalLinks.js';
import { describeExpansionFailure, getExpansionEligibility, logExpansionFailure } from '../utils/expansionDiagnostics.js';
import { genreColor } from '../utils/genreCluster.js';
import { cooldownDurationMs, warningToastMessage } from '../utils/providerWarnings.js';
import './DetailPanel.css';

function titleCase(s: string): string {
  return s.replace(/\b\w/g, c => c.toUpperCase());
}

function formatFans(n: number | undefined): string | null {
  return n !== undefined ? n.toLocaleString() : null;
}

function compareArtists(a: ForceNode, b: ForceNode): number {
  const fanDelta = (b.metadata?.nb_fan ?? -1) - (a.metadata?.nb_fan ?? -1);
  if (fanDelta !== 0) return fanDelta;
  return a.name.localeCompare(b.name);
}

export function DetailPanel() {
  const {
    selectedNode,
    isPanelOpen,
    nodes,
    links,
    seedMbid,
    engine,
    isExpanding,
    expandingMbid,
    nodeLimit,
    enabledProviders,
  } = useGraphStore(
    useShallow(s => ({
      selectedNode: s.selectedNode,
      isPanelOpen: s.isPanelOpen,
      nodes: s.nodes,
      links: s.links,
      seedMbid: s.seedMbid,
      engine: s.engine,
      isExpanding: s.isExpanding,
      expandingMbid: s.expandingMbid,
      nodeLimit: s.nodeLimit,
      enabledProviders: s.enabledProviders,
    }))
  );

  const selectNode = useGraphStore(s => s.selectNode);
  const setPanelOpen = useGraphStore(s => s.setPanelOpen);
  const setEngineMaxNodes = useGraphStore(s => s.setEngineMaxNodes);
  const setExpandingMbid = useGraphStore(s => s.setExpandingMbid);
  const setIsExpanding = useGraphStore(s => s.setIsExpanding);
  const addExpansion = useGraphStore(s => s.addExpansion);
  const triggerReheat = useGraphStore(s => s.triggerReheat);
  const setProviderStatus = useGraphStore(s => s.setProviderStatus);
  const setProviderCooldown = useGraphStore(s => s.setProviderCooldown);
  const setProviderFetching = useGraphStore(s => s.setProviderFetching);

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

  const handleExpand = useCallback(async () => {
    if (!engine || !selectedNode) return;

    const node = selectedNode;
    const initialEligibility = getExpansionEligibility(node, engine, 'detail-panel');
    if (!initialEligibility.expandable) {
      const failure = describeExpansionFailure({ node, engine, source: 'detail-panel' });
      logExpansionFailure(failure);
      toast.error(failure.message, { duration: 6000 });
      return;
    }

    setExpandingMbid(node.mbid);
    setIsExpanding(true);
    enabledProviders.forEach((id: ProviderId) => {
      setProviderStatus(id, 'active');
      setProviderCooldown(id, null);
      setProviderFetching(id, true);
    });

    try {
      setEngineMaxNodes(nodeLimit);
      const result = await engine.expand(node.mbid);
      if (result.ok) {
        addExpansion(result.value, node);
        triggerReheat();

        if (result.value.truncated) {
          toast(`Node limit reached (${result.value.nodes.length}/${nodeLimit}). Graph is at maximum size.`, { duration: 5000 });
        }
        const warnings = result.value.warnings ?? [];
        if (warnings.length > 0) {
          applyProviderWarnings(warnings);
        }
      } else {
        const failure = describeExpansionFailure({ node, engine, source: 'detail-panel', error: result.error });
        logExpansionFailure(failure);
        toast.error(failure.message, { duration: 6000 });
      }
    } catch (e: unknown) {
      const failure = describeExpansionFailure({ node, engine, source: 'detail-panel', exception: e });
      logExpansionFailure(failure);
      toast.error(failure.message, { duration: 6000 });
    } finally {
      setExpandingMbid(null);
      setIsExpanding(false);
      enabledProviders.forEach((id: ProviderId) => {
        setProviderFetching(id, false);
      });
    }
  }, [engine, setEngineMaxNodes, nodeLimit, selectedNode, setExpandingMbid, setIsExpanding, addExpansion, triggerReheat, enabledProviders, setProviderStatus, setProviderCooldown, setProviderFetching, applyProviderWarnings]);

  const sortedNodes = useMemo(() => [...nodes].sort(compareArtists), [nodes]);

  if (seedMbid === null) {
    return null;
  }

  const artistList = (
    <div className="detail-panel-artist-list">
      {sortedNodes.map((artist) => {
        const fans = formatFans(artist.metadata?.nb_fan);
        return (
          <button
            key={artist.mbid}
            type="button"
            className="detail-panel-artist-row"
            onClick={() => selectNode(artist)}
          >
            <span
              className="connected-dot"
              style={{ background: genreColor(artist.tags ?? []) }}
            />
            <span className="detail-panel-artist-row-main">
              <span className="detail-panel-artist-row-name">{artist.name}</span>
              {fans !== null && (
                <span className="detail-panel-artist-row-meta">{fans} fans</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );

  if (!isPanelOpen) {
    const selectedFans = formatFans(selectedNode?.metadata?.nb_fan);
    const selectedLinks = selectedNode !== null ? buildExternalLinks(selectedNode).slice(0, 3) : [];

    return (
      <div className="detail-panel detail-panel--minimized">
        <div className="detail-panel-mini-header">
          <div>
            <div className="detail-panel-label">{selectedNode ? 'Selected' : 'Graph'}</div>
            <div className="detail-panel-mini-title">
              {selectedNode?.name ?? `${nodes.length} artists`}
            </div>
          </div>
          <button
            type="button"
            className="detail-panel-icon-button"
            onClick={() => setPanelOpen(true)}
            aria-label="Open details"
          >
            {'<'}
          </button>
        </div>

        {selectedNode !== null ? (
          <div className="detail-panel-mini-selected">
            {selectedNode.metadata?.imageUrl && (
              <img
                className="detail-panel-mini-image"
                src={selectedNode.metadata.imageUrl}
                alt={selectedNode.name}
              />
            )}
            {selectedNode.disambiguation && (
              <div className="detail-panel-disambiguation">{selectedNode.disambiguation}</div>
            )}
            {selectedFans !== null && (
              <div className="detail-panel-value">{selectedFans} fans</div>
            )}
            {selectedLinks.length > 0 && (
              <div className="external-links external-links--compact">
                {selectedLinks.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="external-link"
                  >
                    {link.name}
                  </a>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="detail-panel-mini-count">{nodes.length} nodes in graph</div>
            {artistList}
          </>
        )}
      </div>
    );
  }

  if (!selectedNode) {
    return (
      <div className="detail-panel detail-panel--open">
        <div className="detail-panel-header">
          <div>
            <div className="detail-panel-label">Graph</div>
            <h2 className="detail-panel-name">{nodes.length} artists</h2>
          </div>
          <button
            type="button"
            className="detail-panel-icon-button"
            onClick={() => setPanelOpen(false)}
            aria-label="Minimize details"
          >
            {'>'}
          </button>
        </div>
        <div className="detail-panel-section">
          <div className="detail-panel-label">Artists</div>
          {artistList}
        </div>
      </div>
    );
  }

  const node = selectedNode;

  // Find seed artist name
  const seedNode = nodes.find(n => n.mbid === seedMbid);
  const seedName = seedNode?.name ?? '';

  // Find edge to seed for similarity score
  const isTheSeed = node.mbid === seedMbid;
  const edgeToSeed = isTheSeed ? null : links.find(
    (l: ForceLink) =>
      (l.sourceMbid === node.mbid && l.targetMbid === seedMbid) ||
      (l.sourceMbid === seedMbid && l.targetMbid === node.mbid)
  ) ?? null;

  // Find connected nodes
  const connectedNodes = links
    .filter(
      (l: ForceLink) =>
        l.sourceMbid === node.mbid || l.targetMbid === node.mbid
    )
    .map((l: ForceLink) => {
      const connectedMbid = l.sourceMbid === node.mbid ? l.targetMbid : l.sourceMbid;
      const connectedNode = nodes.find(n => n.mbid === connectedMbid);
      return connectedNode ? { node: connectedNode, score: l.fusedScore } : null;
    })
    .filter((item): item is { node: ForceNode; score: number } => item !== null)
    .sort((a, b) => b.score - a.score);

  // External links
  const externalLinks = buildExternalLinks(node);

  // Fan count formatting
  const fanCount = node.metadata?.nb_fan;
  const fanCountFormatted = fanCount !== undefined
    ? fanCount.toLocaleString()
    : null;

  const isCurrentlyExpanding = isExpanding && expandingMbid === node.mbid;
  const expansionEligibility = getExpansionEligibility(node, engine, 'detail-panel');

  return (
    <div className={`detail-panel${isPanelOpen ? ' detail-panel--open' : ''}`}>
      <div className="detail-panel-header">
        <div>
          <div className="detail-panel-label">Artist</div>
          <h2 className="detail-panel-name">{node.name}</h2>
        </div>
        <button
          type="button"
          className="detail-panel-icon-button"
          onClick={() => setPanelOpen(false)}
          aria-label="Minimize details"
        >
          {'>'}
        </button>
      </div>

      {/* Artist image */}
      {node.metadata?.imageUrl && (
        <img
          className="detail-panel-image"
          src={node.metadata.imageUrl}
          alt={node.name}
        />
      )}

      {/* Artist name */}
      {node.disambiguation && (
        <div className="detail-panel-disambiguation">{node.disambiguation}</div>
      )}

      {/* Genre tags */}
      {node.tags !== undefined && node.tags.length > 0 && (
        <div className="detail-panel-section">
          <div className="detail-panel-label">Genres</div>
          <div>
            {node.tags.slice(0, 8).map((tag) => {
              const tagName = typeof tag === 'string' ? tag : tag.name;
              const color = genreColor([tag]);
              return (
                <span
                  key={tagName}
                  className="genre-badge"
                  style={{
                    backgroundColor: color.replace('hsl(', 'hsla(').replace(')', ', 0.2)'),
                    color: color,
                  }}
                >
                  {titleCase(tagName)}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Fan count */}
      {fanCountFormatted !== null && (
        <div className="detail-panel-section">
          <div className="detail-panel-label">Fans</div>
          <div className="detail-panel-value">{fanCountFormatted}</div>
        </div>
      )}

      {/* Similarity score to seed */}
      {edgeToSeed !== null && (
        <div className="detail-panel-section">
          <div className="detail-panel-label">Similarity to {seedName}</div>
          <div className="detail-panel-value">
            {Math.round(edgeToSeed.fusedScore * 100)}%
          </div>
        </div>
      )}

      {/* Provider source badges */}
      {node.sources.length > 0 && (
        <div className="detail-panel-section">
          <div className="detail-panel-label">Sources</div>
          <div>
            {node.sources.map((source) => (
              <span key={source} className="provider-badge">
                {source}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* External links */}
      {externalLinks.length > 0 && (
        <div className="detail-panel-section">
          <div className="detail-panel-label">Links</div>
          <div className="external-links">
            {externalLinks.map((link) => (
              <a
                key={link.url}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="external-link"
              >
                {link.name}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Connected artists */}
      {connectedNodes.length > 0 && (
        <div className="detail-panel-section">
          <p className="connected-heading">Connected artists</p>
          {connectedNodes.map(({ node: connNode, score }) => (
            <div
              key={connNode.mbid}
              className="connected-artist"
              onClick={() => selectNode(connNode)}
            >
              <span
                className="connected-dot"
                style={{ background: genreColor(connNode.tags ?? []) }}
              />
              <span className="connected-artist-name">{connNode.name}</span>
              <span className="connected-artist-score">
                {Math.round(score * 100)}%
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Expand button */}
      <button
        className="expand-button"
        onClick={() => void handleExpand()}
        disabled={isExpanding || !expansionEligibility.expandable}
        title={expansionEligibility.message ?? 'Expand this artist'}
      >
        {isCurrentlyExpanding ? 'Expanding...' : expansionEligibility.expandable ? 'Expand' : 'Cannot expand'}
      </button>
    </div>
  );
}
