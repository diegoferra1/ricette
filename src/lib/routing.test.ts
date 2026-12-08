import { describe, expect, it } from 'vitest';
import {
  areRoutesEqual,
  buildRouteUrl,
  extractHistoryDepth,
  extractHistoryPrevRoute,
  normalizeRouteBasePath,
  parseRouteFromSearch,
  type AppRoute,
} from './routing';

describe('routing', () => {
  it('normalizes root and GitHub Pages subpath base URLs', () => {
    expect(normalizeRouteBasePath(undefined)).toBe('/');
    expect(normalizeRouteBasePath('')).toBe('/');
    expect(normalizeRouteBasePath('/')).toBe('/');
    expect(normalizeRouteBasePath('ricette')).toBe('/ricette/');
    expect(normalizeRouteBasePath('/ricette')).toBe('/ricette/');
    expect(normalizeRouteBasePath('/ricette/')).toBe('/ricette/');
  });

  it('round-trips all application routes across root and subpath deployments', () => {
    const routes: AppRoute[] = [
      { kind: 'library' },
      { kind: 'detail', recipeId: 'demo-recipe-carbonara' },
      { kind: 'edit', recipeId: 'recipe-123' },
      { kind: 'cook', recipeId: 'recipe-123' },
      { kind: 'create' },
      { kind: 'bulk-review' },
      { kind: 'share', token: 'abc123token', recipeId: null, cook: false },
      { kind: 'share', token: 'abc123token', recipeId: null, cook: true },
      { kind: 'share', token: 'abc123token', recipeId: 'r-99', cook: false },
      { kind: 'share', token: 'abc123token', recipeId: 'r-99', cook: true },
    ];

    for (const route of routes) {
      const url = buildRouteUrl(route, '/ricette/');
      expect(url.startsWith('/ricette/')).toBe(true);
      const queryIndex = url.indexOf('?');
      const search = queryIndex >= 0 ? url.slice(queryIndex) : '';
      expect(parseRouteFromSearch(search)).toEqual(route);
    }

    expect(
      buildRouteUrl(
        { kind: 'share', token: 'demo-123456789', recipeId: null, cook: false },
        '/ricette/',
      ),
    ).toBe('/ricette/?share=demo-123456789');
  });

  it('falls back cleanly to library for malformed or missing parameters', () => {
    expect(parseRouteFromSearch('')).toEqual({ kind: 'library' });
    expect(parseRouteFromSearch('?view=detail')).toEqual({ kind: 'library' });
    expect(parseRouteFromSearch('?view=edit&recipe=')).toEqual({
      kind: 'library',
    });
    expect(parseRouteFromSearch('?view=cook')).toEqual({ kind: 'library' });
    expect(parseRouteFromSearch('?view=unknown')).toEqual({ kind: 'library' });
    expect(parseRouteFromSearch('?share=bad')).toEqual({ kind: 'library' });
    expect(parseRouteFromSearch('?share=abc123token&cook=1')).toEqual({
      kind: 'share',
      token: 'abc123token',
      recipeId: null,
      cook: true,
    });
    expect(parseRouteFromSearch('?recipe=abc-1')).toEqual({
      kind: 'detail',
      recipeId: 'abc-1',
    });
  });

  it('compares routes and validates history depth & prevRoute state safely', () => {
    expect(
      areRoutesEqual(
        { kind: 'detail', recipeId: 'a' },
        { kind: 'detail', recipeId: 'a' },
      ),
    ).toBe(true);
    expect(
      areRoutesEqual(
        { kind: 'detail', recipeId: 'a' },
        { kind: 'edit', recipeId: 'a' },
      ),
    ).toBe(false);
    expect(
      areRoutesEqual(
        { kind: 'share', token: 'tok1234', recipeId: 'r1', cook: false },
        { kind: 'share', token: 'tok1234', recipeId: 'r1', cook: true },
      ),
    ).toBe(false);

    expect(extractHistoryDepth({ ricetteNav: true, depth: 2 })).toBe(2);
    expect(extractHistoryDepth({ ricetteNav: true, depth: 0 })).toBe(0);
    expect(extractHistoryDepth({ ricetteNav: true, depth: -1 })).toBeNull();
    expect(extractHistoryDepth(null)).toBeNull();
    expect(extractHistoryDepth({ depth: 1 })).toBeNull();

    expect(
      extractHistoryPrevRoute({
        ricetteNav: true,
        depth: 1,
        prevRoute: { kind: 'detail', recipeId: 'r-1' },
      }),
    ).toEqual({ kind: 'detail', recipeId: 'r-1' });
    expect(
      extractHistoryPrevRoute({
        ricetteNav: true,
        depth: 1,
        prevRoute: { kind: 'detail', recipeId: '' },
      }),
    ).toBeNull();
    expect(
      extractHistoryPrevRoute({
        ricetteNav: false,
        depth: 1,
        prevRoute: { kind: 'library' },
      }),
    ).toBeNull();
  });
});
