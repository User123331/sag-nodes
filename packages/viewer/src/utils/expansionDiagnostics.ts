import type { Engine, ProviderError } from '@similar-artists-graph/engine';
import type { ForceNode } from '../types/graph.js';

const MBID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ExpansionSource = 'detail-panel' | 'graph-canvas';

export type ExpansionFailureKind =
  | 'graph-not-ready'
  | 'invalid-id'
  | 'stale-node'
  | 'not-found'
  | 'rate-limited'
  | 'network'
  | 'auth'
  | 'parse'
  | 'circuit-open'
  | 'unexpected';

export interface ExpansionDiagnostics {
  readonly source: ExpansionSource;
  readonly nodeMbid: string;
  readonly nodeName: string;
  readonly validMbid: boolean;
  readonly engineHasNode: boolean | null;
  readonly failureKind: ExpansionFailureKind;
  readonly provider?: ProviderError['provider'];
  readonly providerErrorKind?: ProviderError['kind'];
  readonly exceptionName?: string;
  readonly exceptionMessage?: string;
  readonly exceptionStack?: string;
}

export interface ExpansionEligibility {
  readonly expandable: boolean;
  readonly message: string | null;
  readonly diagnostics: ExpansionDiagnostics;
}

export interface ExpansionFailure {
  readonly kind: ExpansionFailureKind;
  readonly message: string;
  readonly diagnostics: ExpansionDiagnostics;
}

type EngineWithExpansionProbe = Engine & {
  readonly canExpand?: (mbid: string) => boolean;
};

declare global {
  interface Window {
    __SAG_LAST_EXPANSION_FAILURE__?: ExpansionFailure;
  }
}

export function isValidMbid(value: string): boolean {
  return MBID_REGEX.test(value);
}

export function getExpansionEligibility(
  node: ForceNode,
  engine: Engine | null,
  source: ExpansionSource,
): ExpansionEligibility {
  const validMbid = isValidMbid(node.mbid);
  const engineHasNode = engine !== null && validMbid ? canEngineExpand(engine, node.mbid) : null;

  if (engine === null) {
    return eligibility(false, 'Graph is not ready for expansion yet.', 'graph-not-ready', node, source, validMbid, engineHasNode);
  }

  if (!validMbid) {
    return eligibility(false, `${node.name} cannot be expanded because it does not have a MusicBrainz ID.`, 'invalid-id', node, source, validMbid, engineHasNode);
  }

  if (engineHasNode === false) {
    return eligibility(false, `${node.name} is no longer in the current graph. Select it again from the visible graph.`, 'stale-node', node, source, validMbid, engineHasNode);
  }

  return eligibility(true, null, 'unexpected', node, source, validMbid, engineHasNode);
}

export function describeExpansionFailure(args: {
  readonly node: ForceNode;
  readonly engine: Engine | null;
  readonly source: ExpansionSource;
  readonly error?: ProviderError;
  readonly exception?: unknown;
}): ExpansionFailure {
  const { node, engine, source, error, exception } = args;
  const preflight = getExpansionEligibility(node, engine, source);
  if (!preflight.expandable) {
    return {
      kind: preflight.diagnostics.failureKind,
      message: preflight.message ?? 'This artist cannot be expanded.',
      diagnostics: preflight.diagnostics,
    };
  }

  const base = {
    source,
    nodeMbid: node.mbid,
    nodeName: node.name,
    validMbid: isValidMbid(node.mbid),
    engineHasNode: engine !== null ? canEngineExpand(engine, node.mbid) : null,
  };

  if (exception !== undefined) {
    const exceptionDetails = getExceptionDiagnostics(exception);
    return {
      kind: 'unexpected',
      message: 'Expansion stopped unexpectedly. Try again.',
      diagnostics: {
        ...base,
        failureKind: 'unexpected',
        ...exceptionDetails,
      },
    };
  }

  if (error === undefined) {
    return {
      kind: 'unexpected',
      message: 'Expansion stopped unexpectedly. Try again.',
      diagnostics: {
        ...base,
        failureKind: 'unexpected',
      },
    };
  }

  const mapped = messageForProviderError(error, node.name);
  return {
    kind: mapped.kind,
    message: mapped.message,
    diagnostics: {
      ...base,
      failureKind: mapped.kind,
      provider: error.provider,
      providerErrorKind: error.kind,
    },
  };
}

export function logExpansionFailure(failure: ExpansionFailure): void {
  if (typeof window !== 'undefined') {
    window.__SAG_LAST_EXPANSION_FAILURE__ = failure;
  }
  console.warn('[similar-artists-graph] Expansion failed', failure.diagnostics);
}

function getExceptionDiagnostics(exception: unknown): Pick<ExpansionDiagnostics, 'exceptionName' | 'exceptionMessage' | 'exceptionStack'> {
  if (exception instanceof Error) {
    const diagnostics = {
      exceptionName: exception.name,
      exceptionMessage: exception.message,
    };
    if (exception.stack !== undefined) {
      return {
        ...diagnostics,
        exceptionStack: exception.stack,
      };
    }
    return diagnostics;
  }

  return {
    exceptionMessage: String(exception),
  };
}

function canEngineExpand(engine: Engine, mbid: string): boolean {
  const probe = (engine as EngineWithExpansionProbe).canExpand;
  return typeof probe === 'function' ? probe.call(engine, mbid) : true;
}

function eligibility(
  expandable: boolean,
  message: string | null,
  failureKind: ExpansionFailureKind,
  node: ForceNode,
  source: ExpansionSource,
  validMbid: boolean,
  engineHasNode: boolean | null,
): ExpansionEligibility {
  return {
    expandable,
    message,
    diagnostics: {
      source,
      nodeMbid: node.mbid,
      nodeName: node.name,
      validMbid,
      engineHasNode,
      failureKind,
    },
  };
}

function messageForProviderError(error: ProviderError, artistName: string): { kind: ExpansionFailureKind; message: string } {
  switch (error.kind) {
    case 'NotFoundError':
      return {
        kind: 'not-found',
        message: `No provider match was found for ${artistName}.`,
      };
    case 'RateLimitError':
      return {
        kind: 'rate-limited',
        message: error.retryAfterMs !== undefined
          ? `Expansion is rate limited. Try again in ${Math.ceil(error.retryAfterMs / 1000)} seconds.`
          : 'Expansion is rate limited. Try again shortly.',
      };
    case 'NetworkError':
      return {
        kind: 'network',
        message: error.category === 'browser-blocked'
          ? 'Expansion request was blocked by the browser or proxy.'
          : 'Expansion could not reach a provider. Check your connection and try again.',
      };
    case 'AuthError':
      return {
        kind: 'auth',
        message: 'Provider credentials were rejected during expansion.',
      };
    case 'ParseError':
      return {
        kind: 'parse',
        message: 'A provider returned unreadable expansion data.',
      };
    case 'CircuitOpenError':
      return {
        kind: 'circuit-open',
        message: `A provider is paused until ${new Date(error.reopensAt).toLocaleTimeString()}.`,
      };
  }
}
