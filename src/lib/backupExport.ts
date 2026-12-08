import type {
  Group,
  RecipeBackupExport,
  RecipeWithRelations,
} from '../types/recipe';

export function createBackupPayload(
  groups: Group[],
  recipes: RecipeWithRelations[],
  now: Date = new Date(),
): RecipeBackupExport {
  return {
    schema_version: 1,
    exported_at: now.toISOString(),
    groups,
    recipes: recipes.map((recipe) => ({
      ...recipe,
      is_favorite: Boolean(recipe.is_favorite),
    })),
  };
}

export function buildBackupFilename(now: Date = new Date()): string {
  const datePart = now.toISOString().slice(0, 10);
  return `ricette-backup-${datePart}.json`;
}

export function downloadBackupJson(
  groups: Group[],
  recipes: RecipeWithRelations[],
): void {
  const now = new Date();
  const payload = createBackupPayload(groups, recipes, now);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildBackupFilename(now);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
