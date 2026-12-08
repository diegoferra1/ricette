import type {
  FilteredRecipeMatch,
  RecipeFilterCriteria,
  RecipeWithRelations,
} from '../types/recipe';
import { normalizeBaseName } from './aiImport';

export function extractIngredientSuggestions(
  recipes: RecipeWithRelations[],
): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();

  for (const recipe of recipes) {
    const seenInRecipe = new Set<string>();
    for (const ing of recipe.ingredients) {
      const normalized = normalizeBaseName(ing.base_name);
      if (!normalized || seenInRecipe.has(normalized)) continue;
      seenInRecipe.add(normalized);
      counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name);
    });
}

export function filterRecipes(
  recipes: RecipeWithRelations[],
  criteria: RecipeFilterCriteria,
): FilteredRecipeMatch[] {
  const normalizedQuery = criteria.query.trim().toLowerCase();

  const seenTerms = new Set<string>();
  const terms: string[] = [];
  for (const rawTerm of criteria.ingredients) {
    const normalized = normalizeBaseName(rawTerm);
    if (normalized && !seenTerms.has(normalized)) {
      seenTerms.add(normalized);
      terms.push(normalized);
    }
  }

  const matches: FilteredRecipeMatch[] = [];

  for (const recipe of recipes) {
    if (criteria.favoritesOnly && !recipe.is_favorite) {
      continue;
    }

    if (
      criteria.groupId &&
      !recipe.groups.some((group) => group.id === criteria.groupId)
    ) {
      continue;
    }

    if (normalizedQuery) {
      const inTitle = recipe.title.toLowerCase().includes(normalizedQuery);
      const inDescription =
        recipe.description?.toLowerCase().includes(normalizedQuery) ?? false;
      const inNotes =
        recipe.notes?.toLowerCase().includes(normalizedQuery) ?? false;
      const inIngredients = recipe.ingredients.some(
        (ing) =>
          normalizeBaseName(ing.base_name).includes(normalizedQuery) ||
          (ing.detail?.toLowerCase().includes(normalizedQuery) ?? false),
      );

      if (!inTitle && !inDescription && !inNotes && !inIngredients) {
        continue;
      }
    }

    const matchedIngredients: string[] = [];
    if (terms.length > 0) {
      const normalizedIngNames = recipe.ingredients.map((ing) =>
        normalizeBaseName(ing.base_name),
      );

      for (const term of terms) {
        const matched = normalizedIngNames.some(
          (base) => base === term || base.includes(term),
        );
        if (matched) {
          matchedIngredients.push(term);
        }
      }

      if (criteria.ingredientMatchMode === 'all') {
        if (matchedIngredients.length !== terms.length) {
          continue;
        }
      } else if (matchedIngredients.length === 0) {
        continue;
      }
    }

    matches.push({ recipe, matchedIngredients });
  }

  matches.sort((a, b) => {
    if (b.matchedIngredients.length !== a.matchedIngredients.length) {
      return b.matchedIngredients.length - a.matchedIngredients.length;
    }
    const timeDiff =
      Date.parse(b.recipe.updated_at) - Date.parse(a.recipe.updated_at);
    if (!Number.isNaN(timeDiff) && timeDiff !== 0) {
      return timeDiff;
    }
    return b.recipe.updated_at.localeCompare(a.recipe.updated_at);
  });

  return matches;
}
