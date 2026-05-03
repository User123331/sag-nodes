import type { ProviderError, ProviderId } from '../../types/errors.js';

const DEFAULT_TIMEOUT_MS = 12_000;

export interface ProviderFetchOptions {
  readonly provider: ProviderId;
  readonly url: string;
  readonly fetchFn: typeof fetch;
  readonly init?: RequestInit;
  readonly timeoutMs?: number;
  readonly notFoundQuery?: string;
  readonly rateLimitHeaders?: readonly string[];
}

export function parseRetryAfterMs(value: string | null | undefined, now: () => number = Date.now): number | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;

  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.ceil(seconds * 1000);
  }

  const retryAt = Date.parse(trimmed);
  if (!Number.isNaN(retryAt)) {
    return Math.max(0, retryAt - now());
  }

  return undefined;
}

export async function fetchProviderResponse(options: ProviderFetchOptions): Promise<Response> {
  const { provider, url, fetchFn, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const init = options.init ?? {};
  const controller = init.signal === undefined ? new AbortController() : null;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  if (controller !== null) {
    timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  }

  try {
    const response = await fetchFn(url, {
      ...init,
      ...(controller !== null ? { signal: controller.signal } : {}),
    });

    if (response.status === 401 || response.status === 403) {
      throw { kind: 'AuthError', provider } satisfies ProviderError;
    }

    if (response.status === 404) {
      throw { kind: 'NotFoundError', provider, query: options.notFoundQuery ?? url } satisfies ProviderError;
    }

    if (response.status === 429 || response.status === 503) {
      const retryAfterMs = firstRetryAfterMs(response.headers, options.rateLimitHeaders);
      const error: ProviderError = retryAfterMs !== undefined
        ? { kind: 'RateLimitError', provider, retryAfterMs }
        : { kind: 'RateLimitError', provider };
      throw error;
    }

    if (!response.ok) {
      throw {
        kind: 'NetworkError',
        provider,
        message: `HTTP ${response.status}: ${response.statusText}`,
        category: 'http',
        status: response.status,
      } satisfies ProviderError;
    }

    return response;
  } catch (e: unknown) {
    if (isProviderError(e)) throw e;
    throw toFetchProviderError(e, provider);
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
}

export async function fetchProviderJson<T>(options: ProviderFetchOptions): Promise<T> {
  const response = await fetchProviderResponse(options);
  try {
    return await response.json() as T;
  } catch (e: unknown) {
    throw {
      kind: 'ParseError',
      provider: options.provider,
      message: e instanceof Error ? e.message : 'Response was not valid JSON',
    } satisfies ProviderError;
  }
}

function firstRetryAfterMs(headers: Headers, headerNames: readonly string[] | undefined): number | undefined {
  const names = headerNames ?? ['Retry-After'];
  for (const name of names) {
    const retryAfterMs = parseRetryAfterMs(headers.get(name));
    if (retryAfterMs !== undefined) return retryAfterMs;
  }
  return undefined;
}

function isProviderError(e: unknown): e is ProviderError {
  return typeof e === 'object' && e !== null && 'kind' in e && 'provider' in e;
}

function toFetchProviderError(e: unknown, provider: ProviderId): ProviderError {
  if (isAbortLikeError(e)) {
    return {
      kind: 'NetworkError',
      provider,
      message: 'Request timed out',
      category: 'timeout',
      originalError: e,
    };
  }

  const browserBlocked = e instanceof TypeError && 'window' in globalThis;
  return {
    kind: 'NetworkError',
    provider,
    message: browserBlocked
      ? 'Browser blocked the request or the network is unavailable'
      : e instanceof Error ? e.message : String(e),
    category: browserBlocked ? 'browser-blocked' : 'network',
    originalError: e,
  };
}

function isAbortLikeError(e: unknown): boolean {
  return typeof e === 'object' &&
    e !== null &&
    'name' in e &&
    (e as { name?: unknown }).name === 'AbortError';
}
