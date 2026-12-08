import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLocalDemoStore } from './localDemoStore';
import {
  buildShareUrl,
  createDemoShareStore,
  fetchSharedResource,
  parseShareTokenFromSearch,
} from './sharing';

function createMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
  };
}

describe('sharing', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds share URLs cleanly for root and subpath deployments', () => {
    expect(buildShareUrl('abc123token', 'https://example.com', '/')).toBe(
      'https://example.com/?share=abc123token',
    );
    expect(
      buildShareUrl('abc123token', 'https://diegoferra1.github.io', '/ricette/'),
    ).toBe('https://diegoferra1.github.io/ricette/?share=abc123token');
  });

  it('validates and parses share tokens from URL query strings', () => {
    expect(parseShareTokenFromSearch('?share=demo-123456789')).toBe(
      'demo-123456789',
    );
    expect(parseShareTokenFromSearch('?foo=bar&share=abcdef123456')).toBe(
      'abcdef123456',
    );
    expect(parseShareTokenFromSearch('?share=bad')).toBeNull();
    expect(parseShareTokenFromSearch('?share=bad%20spaces%21')).toBeNull();
    expect(parseShareTokenFromSearch('')).toBeNull();
  });

  it('supports demo recipe & group share creation, fetching, regeneration, and revocation', async () => {
    vi.stubGlobal('localStorage', createMemoryStorage());

    const dataStore = createLocalDemoStore();
    const { recipes, groups } = await dataStore.fetchAll();
    const firstRecipe = recipes[0];
    const firstGroup = groups[0];

    const shareStore = createDemoShareStore();

    // 1. Recipe share create & reuse
    const recipeLink1 = await shareStore.getOrCreateShareLink({
      resourceType: 'recipe',
      recipeId: firstRecipe.id,
    });
    const recipeLink2 = await shareStore.getOrCreateShareLink({
      resourceType: 'recipe',
      recipeId: firstRecipe.id,
    });
    expect(recipeLink1.token).toBe(recipeLink2.token);

    const fetchedRecipe = await fetchSharedResource(recipeLink1.token);
    expect(fetchedRecipe?.resource_type).toBe('recipe');
    if (fetchedRecipe?.resource_type === 'recipe') {
      expect(fetchedRecipe.recipe.title).toBe(firstRecipe.title);
      expect(fetchedRecipe.recipe.ingredients.length).toBeGreaterThan(0);
    }

    // 2. Group share create & fetch
    const groupLink = await shareStore.getOrCreateShareLink({
      resourceType: 'group',
      groupId: firstGroup.id,
    });
    const fetchedGroup = await fetchSharedResource(groupLink.token);
    expect(fetchedGroup?.resource_type).toBe('group');
    if (fetchedGroup?.resource_type === 'group') {
      expect(fetchedGroup.group.id).toBe(firstGroup.id);
      expect(fetchedGroup.recipes.length).toBeGreaterThan(0);
    }

    // 3. Regenerate invalidates old token and issues a new token
    const regenerated = await shareStore.regenerateShareLink(recipeLink1.id, {
      resourceType: 'recipe',
      recipeId: firstRecipe.id,
    });
    expect(regenerated.token).not.toBe(recipeLink1.token);
    await expect(fetchSharedResource(recipeLink1.token)).resolves.toBeNull();
    await expect(fetchSharedResource(regenerated.token)).resolves.not.toBeNull();

    // 4. Revoke deletes link
    await shareStore.revokeShareLink(regenerated.id);
    await expect(fetchSharedResource(regenerated.token)).resolves.toBeNull();
  });
});
