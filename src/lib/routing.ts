import { parseShareTokenFromSearch } from './sharing';

export type AppRoute =
  | { kind: 'library' }
  | { kind: 'detail'; recipeId: string }
  | { kind: 'edit'; recipeId: string }
  | { kind: 'cook'; recipeId: string }
  | { kind: 'create' }
  | { kind: 'bulk-review' }
  | { kind: 'share'; token: string; recipeId: string | null; cook: boolean };

export interface HistoryNavState {
  ricetteNav: true;
  depth: number;
  prevRoute?: AppRoute | null;
}

export function normalizeRouteBasePath(rawBase?: string): string {
  const trimmed = rawBase?.trim() ?? '';
  if (!trimmed || trimmed === '/' || trimmed === '.') {
    return '/';
  }
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

function getRuntimeBasePath(): string {
  return normalizeRouteBasePath(import.meta.env?.BASE_URL || '/');
}

function sanitizeIdParam(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 128) return null;
  return trimmed;
}

export function parseRouteFromSearch(search: string): AppRoute {
  try {
    const params = new URLSearchParams(search);
    const shareToken = parseShareTokenFromSearch(search);
    if (shareToken) {
      const recipeId = sanitizeIdParam(params.get('recipe'));
      const cook = params.get('cook') === '1';
      return {
        kind: 'share',
        token: shareToken,
        recipeId,
        cook,
      };
    }

    const view = params.get('view')?.trim() ?? '';
    const recipeId = sanitizeIdParam(params.get('recipe') ?? params.get('id'));

    switch (view) {
      case 'detail':
        return recipeId ? { kind: 'detail', recipeId } : { kind: 'library' };
      case 'edit':
        return recipeId ? { kind: 'edit', recipeId } : { kind: 'library' };
      case 'cook':
        return recipeId ? { kind: 'cook', recipeId } : { kind: 'library' };
      case 'create':
        return { kind: 'create' };
      case 'bulk-review':
        return { kind: 'bulk-review' };
      case '':
        return recipeId ? { kind: 'detail', recipeId } : { kind: 'library' };
      default:
        return { kind: 'library' };
    }
  } catch {
    return { kind: 'library' };
  }
}

export function buildRouteUrl(route: AppRoute, basePath?: string): string {
  const base =
    basePath !== undefined
      ? normalizeRouteBasePath(basePath)
      : getRuntimeBasePath();

  switch (route.kind) {
    case 'library':
      return base;
    case 'detail':
      return `${base}?view=detail&recipe=${encodeURIComponent(route.recipeId)}`;
    case 'edit':
      return `${base}?view=edit&recipe=${encodeURIComponent(route.recipeId)}`;
    case 'cook':
      return `${base}?view=cook&recipe=${encodeURIComponent(route.recipeId)}`;
    case 'create':
      return `${base}?view=create`;
    case 'bulk-review':
      return `${base}?view=bulk-review`;
    case 'share': {
      const params = new URLSearchParams();
      params.set('share', route.token);
      if (route.recipeId) {
        params.set('recipe', route.recipeId);
      }
      if (route.cook) {
        params.set('cook', '1');
      }
      return `${base}?${params.toString()}`;
    }
  }
}

export function areRoutesEqual(a: AppRoute, b: AppRoute): boolean {
  if (a.kind !== b.kind) return false;
  switch (a.kind) {
    case 'library':
    case 'create':
    case 'bulk-review':
      return true;
    case 'detail':
    case 'edit':
    case 'cook':
      return a.recipeId === (b as typeof a).recipeId;
    case 'share': {
      const other = b as typeof a;
      return (
        a.token === other.token &&
        a.recipeId === other.recipeId &&
        a.cook === other.cook
      );
    }
  }
}

export function extractHistoryDepth(state: unknown): number | null {
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    return null;
  }
  const candidate = state as Partial<HistoryNavState>;
  if (
    candidate.ricetteNav === true &&
    typeof candidate.depth === 'number' &&
    Number.isInteger(candidate.depth) &&
    candidate.depth >= 0
  ) {
    return candidate.depth;
  }
  return null;
}

function isValidAppRoute(value: unknown): value is AppRoute {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  switch (candidate.kind) {
    case 'library':
    case 'create':
    case 'bulk-review':
      return true;
    case 'detail':
    case 'edit':
    case 'cook':
      return (
        typeof candidate.recipeId === 'string' && candidate.recipeId.length > 0
      );
    case 'share':
      return (
        typeof candidate.token === 'string' &&
        candidate.token.length > 0 &&
        (candidate.recipeId === null || typeof candidate.recipeId === 'string') &&
        typeof candidate.cook === 'boolean'
      );
    default:
      return false;
  }
}

export function extractHistoryPrevRoute(state: unknown): AppRoute | null {
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    return null;
  }
  const candidate = state as Partial<HistoryNavState>;
  if (candidate.ricetteNav !== true) {
    return null;
  }
  return isValidAppRoute(candidate.prevRoute) ? candidate.prevRoute : null;
}
