import { normalizeRouteBasePath } from './routing';

export type OAuthProvider = 'google';

export type OAuthErrorReason =
  | { kind: 'cancelled' }
  | { kind: 'provider_disabled' }
  | { kind: 'offline' }
  | { kind: 'generic'; message: string | null };

export interface ParsedAuthCallbackError {
  error: string | null;
  errorCode: string | null;
  errorDescription: string | null;
}

export class OAuthSignInError extends Error {
  readonly reason: OAuthErrorReason;

  constructor(reason: OAuthErrorReason, fallbackMessage?: string) {
    const message =
      fallbackMessage ??
      (reason.kind === 'generic' && reason.message
        ? reason.message
        : reason.kind);
    super(message);
    this.name = 'OAuthSignInError';
    this.reason = reason;
  }
}

const AUTH_ERROR_KEYS = ['error', 'error_code', 'error_description'] as const;
const SETTINGS_CHECK_TIMEOUT_MS = 4000;

export function buildAuthRedirectUrl(origin: string, basePath?: string): string {
  const normalizedBase = normalizeRouteBasePath(basePath);
  return new URL(normalizedBase, origin).href;
}

function readTrimmedParam(params: URLSearchParams, key: string): string | null {
  const raw = params.get(key);
  if (!raw) return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function parseAuthCallbackError(
  search: string,
  hash: string,
): ParsedAuthCallbackError | null {
  const normalizedSearch = search.startsWith('?') ? search.slice(1) : search;
  const normalizedHash = hash.startsWith('#') ? hash.slice(1) : hash;

  const searchParams = new URLSearchParams(normalizedSearch);
  const hashParams = new URLSearchParams(normalizedHash);

  const error =
    readTrimmedParam(searchParams, 'error') ??
    readTrimmedParam(hashParams, 'error');
  const errorCode =
    readTrimmedParam(searchParams, 'error_code') ??
    readTrimmedParam(hashParams, 'error_code');
  const errorDescription =
    readTrimmedParam(searchParams, 'error_description') ??
    readTrimmedParam(hashParams, 'error_description');

  if (!error && !errorCode && !errorDescription) {
    return null;
  }

  return {
    error,
    errorCode,
    errorDescription,
  };
}

export function stripAuthCallbackErrorFromUrl(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }

  let removedFromSearch = false;
  for (const key of AUTH_ERROR_KEYS) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      removedFromSearch = true;
    }
  }

  let removedFromHash = false;
  const rawHash = url.hash.startsWith('#') ? url.hash.slice(1) : url.hash;
  if (rawHash) {
    const hashParams = new URLSearchParams(rawHash);
    if (AUTH_ERROR_KEYS.some((key) => hashParams.has(key))) {
      for (const key of AUTH_ERROR_KEYS) {
        hashParams.delete(key);
      }
      const remaining = hashParams.toString();
      url.hash = remaining ? `#${remaining}` : '';
      removedFromHash = true;
    }
  }

  if (!removedFromSearch && !removedFromHash) {
    return null;
  }

  return `${url.pathname}${url.search}${url.hash}`;
}

export function classifyOAuthError(
  input: ParsedAuthCallbackError | string | null | undefined,
): OAuthErrorReason {
  if (!input) {
    return { kind: 'generic', message: null };
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) {
      return { kind: 'generic', message: null };
    }
    const lower = trimmed.toLowerCase();
    if (
      lower === 'access_denied' ||
      /access_denied|user denied|cancell?ed/i.test(trimmed)
    ) {
      return { kind: 'cancelled' };
    }
    if (/provider is not enabled|unsupported provider/i.test(trimmed)) {
      return { kind: 'provider_disabled' };
    }
    return { kind: 'generic', message: trimmed };
  }

  const error = input.error?.trim() ?? '';
  const errorCode = input.errorCode?.trim() ?? '';
  const errorDescription = input.errorDescription?.trim() ?? '';
  const lowerError = error.toLowerCase();
  const lowerCode = errorCode.toLowerCase();
  const combined = [error, errorCode, errorDescription]
    .filter(Boolean)
    .join(' ');

  if (
    lowerError === 'access_denied' ||
    lowerCode === 'access_denied' ||
    /access_denied|user denied|cancell?ed/i.test(errorDescription)
  ) {
    return { kind: 'cancelled' };
  }

  if (
    lowerCode === 'provider_disabled' ||
    /provider is not enabled|unsupported provider/i.test(combined)
  ) {
    return { kind: 'provider_disabled' };
  }

  return {
    kind: 'generic',
    message: errorDescription || error || null,
  };
}

export async function checkSupabaseOAuthProviderEnabled(
  supabaseUrl: string,
  anonKey: string,
  provider: OAuthProvider,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean | null> {
  const settingsUrl = `${supabaseUrl.replace(/\/+$/, '')}/auth/v1/settings`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, SETTINGS_CHECK_TIMEOUT_MS);

  try {
    const response = await fetchImpl(settingsUrl, {
      method: 'GET',
      headers: {
        apikey: anonKey,
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as {
      external?: Record<string, unknown>;
    } | null;
    const enabled = data?.external?.[provider];
    return typeof enabled === 'boolean' ? enabled : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}
