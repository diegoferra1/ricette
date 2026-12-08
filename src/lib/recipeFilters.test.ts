import { describe, expect, it } from 'vitest';
import type { Group, RecipeWithRelations } from '../types/recipe';
import {
  extractIngredientSuggestions,
  filterRecipes,
} from './recipeFilters';

const groupGrandma: Group = {
  id: 'g-grandma',
  user_id: 'u-1',
  name: "Grandma's Recipes",
  description: null,
  color: '#C25934',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const groupWeeknight: Group = {
  id: 'g-weeknight',
  user_id: 'u-1',
  name: 'Weeknight',
  description: null,
  color: '#4A6B4E',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

function makeRecipe(
  overrides: Partial<RecipeWithRelations> & { id: string; title: string },
): RecipeWithRelations {
  return {
    user_id: 'u-1',
    description: null,
    servings: 2,
    prep_time_minutes: 10,
    cook_time_minutes: 15,
    instructions: ['Cook.'],
    notes: null,
    external_links: [],
    photo_path: null,
    source_language: 'it',
    is_favorite: false,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ingredients: [],
    groups: [],
    ...overrides,
  };
}

const sampleRecipes: RecipeWithRelations[] = [
  makeRecipe({
    id: 'r-1',
    title: 'Pasta al Pomodoro',
    description: 'Fresh summer sauce with basil.',
    notes: 'Use sweet ripe tomatoes.',
    is_favorite: true,
    updated_at: '2026-01-03T10:00:00Z',
    groups: [groupGrandma, groupWeeknight],
    ingredients: [
      {
        id: 'i-1',
        recipe_id: 'r-1',
        base_name: 'pomodoro san marzano',
        detail: 'pelato',
        quantity: 400,
        unit: 'g',
        category: 'produce',
        sort_order: 0,
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'i-2',
        recipe_id: 'r-1',
        base_name: 'aglio',
        detail: 'spicchio',
        quantity: 2,
        unit: 'cloves',
        category: 'produce',
        sort_order: 1,
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'i-3',
        recipe_id: 'r-1',
        base_name: 'basilico',
        detail: null,
        quantity: null,
        unit: 'q.b.',
        category: 'spices_herbs',
        sort_order: 2,
        created_at: '2026-01-01T00:00:00Z',
      },
    ],
  }),
  makeRecipe({
    id: 'r-2',
    title: 'Spaghetti Aglio e Olio',
    description: 'Midnight pantry staple.',
    notes: 'Do not burn the garlic.',
    is_favorite: false,
    updated_at: '2026-01-05T10:00:00Z',
    groups: [groupWeeknight],
    ingredients: [
      {
        id: 'i-4',
        recipe_id: 'r-2',
        base_name: 'aglio',
        detail: 'sliced thin',
        quantity: 3,
        unit: 'cloves',
        category: 'produce',
        sort_order: 0,
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'i-5',
        recipe_id: 'r-2',
        base_name: 'aglio',
        detail: 'extra garnish',
        quantity: 1,
        unit: 'clove',
        category: 'produce',
        sort_order: 1,
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'i-6',
        recipe_id: 'r-2',
        base_name: 'peperoncino',
        detail: null,
        quantity: 1,
        unit: null,
        category: 'spices_herbs',
        sort_order: 2,
        created_at: '2026-01-01T00:00:00Z',
      },
    ],
  }),
  makeRecipe({
    id: 'r-3',
    title: 'Tiramisù della Nonna',
    description: 'Classic mascarpone dessert.',
    notes: 'Chill overnight.',
    is_favorite: true,
    updated_at: '2026-01-02T10:00:00Z',
    groups: [groupGrandma],
    ingredients: [
      {
        id: 'i-7',
        recipe_id: 'r-3',
        base_name: 'mascarpone',
        detail: null,
        quantity: 500,
        unit: 'g',
        category: 'dairy',
        sort_order: 0,
        created_at: '2026-01-01T00:00:00Z',
      },
    ],
  }),
];

describe('extractIngredientSuggestions', () => {
  it('counts unique ingredients per recipe and sorts by frequency then name', () => {
    const suggestions = extractIngredientSuggestions(sampleRecipes);
    expect(suggestions[0]).toEqual({ name: 'aglio', count: 2 });
    expect(suggestions.map((s) => s.name)).toEqual([
      'aglio',
      'basilico',
      'mascarpone',
      'peperoncino',
      'pomodoro san marzano',
    ]);
  });
});

describe('filterRecipes', () => {
  it('filters by title, description, notes, or ingredient text', () => {
    const byTitle = filterRecipes(sampleRecipes, {
      query: 'tiramisù',
      groupId: null,
      favoritesOnly: false,
      ingredients: [],
      ingredientMatchMode: 'all',
    });
    expect(byTitle.map((m) => m.recipe.id)).toEqual(['r-3']);

    const byNotes = filterRecipes(sampleRecipes, {
      query: 'burn the garlic',
      groupId: null,
      favoritesOnly: false,
      ingredients: [],
      ingredientMatchMode: 'all',
    });
    expect(byNotes.map((m) => m.recipe.id)).toEqual(['r-2']);

    const byIngDetail = filterRecipes(sampleRecipes, {
      query: 'pelato',
      groupId: null,
      favoritesOnly: false,
      ingredients: [],
      ingredientMatchMode: 'all',
    });
    expect(byIngDetail.map((m) => m.recipe.id)).toEqual(['r-1']);
  });

  it('filters by group membership', () => {
    const res = filterRecipes(sampleRecipes, {
      query: '',
      groupId: 'g-grandma',
      favoritesOnly: false,
      ingredients: [],
      ingredientMatchMode: 'all',
    });
    expect(res.map((m) => m.recipe.id)).toEqual(['r-1', 'r-3']);
  });

  it('filters by favoritesOnly alone and composed with group, query, and ingredients', () => {
    const onlyFavs = filterRecipes(sampleRecipes, {
      query: '',
      groupId: null,
      favoritesOnly: true,
      ingredients: [],
      ingredientMatchMode: 'all',
    });
    expect(onlyFavs.map((m) => m.recipe.id)).toEqual(['r-1', 'r-3']);

    const favsInWeeknight = filterRecipes(sampleRecipes, {
      query: '',
      groupId: 'g-weeknight',
      favoritesOnly: true,
      ingredients: [],
      ingredientMatchMode: 'all',
    });
    expect(favsInWeeknight.map((m) => m.recipe.id)).toEqual(['r-1']);

    const favsWithAglio = filterRecipes(sampleRecipes, {
      query: '',
      groupId: null,
      favoritesOnly: true,
      ingredients: ['aglio'],
      ingredientMatchMode: 'all',
    });
    expect(favsWithAglio.map((m) => m.recipe.id)).toEqual(['r-1']);
  });

  it('supports multi-ingredient ALL mode with partial substring matching', () => {
    const res = filterRecipes(sampleRecipes, {
      query: '',
      groupId: null,
      favoritesOnly: false,
      ingredients: ['  Pomodoro ', 'AGLIO'],
      ingredientMatchMode: 'all',
    });
    expect(res).toHaveLength(1);
    expect(res[0].recipe.id).toBe('r-1');
    expect(res[0].matchedIngredients).toEqual(['pomodoro', 'aglio']);
  });

  it('supports multi-ingredient ANY mode and ranks by matched ingredient count desc then updated_at desc', () => {
    const res = filterRecipes(sampleRecipes, {
      query: '',
      groupId: null,
      favoritesOnly: false,
      ingredients: ['pomodoro', 'aglio'],
      ingredientMatchMode: 'any',
    });
    expect(res.map((m) => m.recipe.id)).toEqual(['r-1', 'r-2']);
    expect(res[0].matchedIngredients).toEqual(['pomodoro', 'aglio']);
    expect(res[1].matchedIngredients).toEqual(['aglio']);
  });

  it('combines group, query, and ingredient filters together', () => {
    const res = filterRecipes(sampleRecipes, {
      query: 'pasta',
      groupId: 'g-weeknight',
      favoritesOnly: false,
      ingredients: ['aglio'],
      ingredientMatchMode: 'all',
    });
    expect(res.map((m) => m.recipe.id)).toEqual(['r-1']);
  });
});
