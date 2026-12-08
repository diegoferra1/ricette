import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLocalDemoStore } from './localDemoStore';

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

describe('localDemoStore favorites', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('toggles is_favorite without modifying ingredients or groups and handles legacy stored records', async () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);

    const store = createLocalDemoStore();
    const initial = await store.fetchAll();
    const target = initial.recipes.find((r) => !r.is_favorite);
    expect(target).toBeDefined();
    if (!target) return;

    const originalIngredients = target.ingredients.map((i) => i.id);
    const originalGroups = target.groups.map((g) => g.id);

    const toggledTrue = await store.toggleFavorite(target.id, true);
    expect(toggledTrue).toBe(true);

    const afterTrue = await store.fetchAll();
    const reloaded = afterTrue.recipes.find((r) => r.id === target.id);
    expect(reloaded?.is_favorite).toBe(true);
    expect(reloaded?.ingredients.map((i) => i.id)).toEqual(originalIngredients);
    expect(reloaded?.groups.map((g) => g.id)).toEqual(originalGroups);

    // Simulate legacy stored demo recipe missing is_favorite
    const rawDb = JSON.parse(storage.getItem('ricette_demo_v1') ?? '{}') as {
      groups: unknown[];
      recipes: Array<Record<string, unknown>>;
    };
    delete rawDb.recipes[0].is_favorite;
    storage.setItem('ricette_demo_v1', JSON.stringify(rawDb));

    const afterLegacy = await store.fetchAll();
    expect(afterLegacy.recipes.every((r) => typeof r.is_favorite === 'boolean')).toBe(
      true,
    );

    const toggledFalse = await store.toggleFavorite(target.id, false);
    expect(toggledFalse).toBe(false);
    const afterFalse = await store.fetchAll();
    expect(
      afterFalse.recipes.find((r) => r.id === target.id)?.is_favorite,
    ).toBe(false);
  });

  it('preserves is_favorite when restoring/creating and editing recipes', async () => {
    vi.stubGlobal('localStorage', createMemoryStorage());
    const store = createLocalDemoStore();

    const created = await store.createRecipe({
      title: 'Restored Favorite',
      description: null,
      servings: 2,
      prep_time_minutes: 5,
      cook_time_minutes: 10,
      source_language: 'en',
      ingredients: [
        {
          base_name: 'tomato',
          detail: null,
          quantity: 2,
          unit: null,
          category: 'produce',
        },
      ],
      instructions: ['Simmer 10 min.'],
      notes: null,
      external_links: [],
      group_ids: [],
      is_favorite: true,
    });

    expect(created.is_favorite).toBe(true);

    const updated = await store.updateRecipe(created.id, null, {
      title: 'Restored Favorite Updated',
      description: null,
      servings: 4,
      prep_time_minutes: 5,
      cook_time_minutes: 10,
      source_language: 'en',
      ingredients: [
        {
          base_name: 'tomato',
          detail: null,
          quantity: 4,
          unit: null,
          category: 'produce',
        },
      ],
      instructions: ['Simmer 12 min.'],
      notes: null,
      external_links: [],
      group_ids: [],
    });

    expect(updated.is_favorite).toBe(true);
  });
});
