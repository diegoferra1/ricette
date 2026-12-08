import type {
  ExternalLink,
  Group,
  RecipeIngredientInput,
  RecipeWithRelations,
} from '../types/recipe';
import {
  externalLinkSchema,
  normalizeBaseName,
  resolveIngredientCategory,
} from './aiImport';

export type BackupRestoreMode = 'skip-duplicates' | 'import-all';

export interface BackupGroupDraft {
  originalId: string | null;
  name: string;
  description: string | null;
  color: string | null;
}

export interface BackupRecipeDraft {
  originalId: string | null;
  title: string;
  description: string | null;
  servings: number | null;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  source_language: string | null;
  is_favorite: boolean;
  ingredients: RecipeIngredientInput[];
  instructions: string[];
  notes: string | null;
  external_links: ExternalLink[];
  groupNames: string[];
  hadPhoto: boolean;
}

export interface ParsedBackup {
  schemaVersion: 1;
  exportedAt: string | null;
  groups: BackupGroupDraft[];
  recipes: BackupRecipeDraft[];
  recipesWithPhotosCount: number;
}

export type BackupParseResult =
  | { ok: true; data: ParsedBackup }
  | { ok: false; error: string };

export interface BackupRestorePlan {
  groupsToCreate: BackupGroupDraft[];
  reusedGroupNames: string[];
  recipesToImport: BackupRecipeDraft[];
  skippedRecipes: BackupRecipeDraft[];
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asPositiveNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function asNonNegativeIntOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : null;
}

function parseGroupDraft(raw: unknown): BackupGroupDraft | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const name = asNonEmptyString(obj.name);
  if (!name) return null;

  const rawColor = asNonEmptyString(obj.color);
  const color = rawColor && rawColor.length <= 32 ? rawColor : null;

  return {
    originalId: asNonEmptyString(obj.id),
    name,
    description: asNonEmptyString(obj.description),
    color,
  };
}

function upsertGroupDraft(
  mapByLowerName: Map<string, BackupGroupDraft>,
  draft: BackupGroupDraft,
): string {
  const key = draft.name.toLowerCase();
  const existing = mapByLowerName.get(key);
  if (!existing) {
    mapByLowerName.set(key, draft);
    return draft.name;
  }
  if (!existing.description && draft.description) {
    existing.description = draft.description;
  }
  if (!existing.color && draft.color) {
    existing.color = draft.color;
  }
  if (!existing.originalId && draft.originalId) {
    existing.originalId = draft.originalId;
  }
  return existing.name;
}

export function parseBackupJson(rawText: string): BackupParseResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'The selected backup file is empty.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Invalid JSON file: ${err.message}`
          : 'Could not parse JSON backup file.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Backup file must contain a JSON object exported by Ricette.',
    };
  }

  const root = parsed as Record<string, unknown>;

  if (root.schema_version === undefined) {
    if (
      (typeof root.title === 'string' && Array.isArray(root.ingredients)) ||
      (root.mode === 'multi' && Array.isArray(root.recipes))
    ) {
      return {
        ok: false,
        error:
          'This looks like an AI recipe import JSON rather than a Ricette backup file. Use Import AI for AI-generated JSON.',
      };
    }
    return {
      ok: false,
      error: 'Missing "schema_version". Please select a valid Ricette backup JSON.',
    };
  }

  if (root.schema_version !== 1) {
    return {
      ok: false,
      error: `Unsupported backup schema version (${String(root.schema_version)}). Expected version 1.`,
    };
  }

  if (!Array.isArray(root.recipes)) {
    return {
      ok: false,
      error: 'Backup file is missing the "recipes" array.',
    };
  }

  const groupsByLowerName = new Map<string, BackupGroupDraft>();
  const groupNameById = new Map<string, string>();

  if (Array.isArray(root.groups)) {
    for (const rawGroup of root.groups) {
      const draft = parseGroupDraft(rawGroup);
      if (!draft) continue;
      const canonicalName = upsertGroupDraft(groupsByLowerName, draft);
      if (draft.originalId) {
        groupNameById.set(draft.originalId, canonicalName);
      }
    }
  }

  const recipes: BackupRecipeDraft[] = [];
  let recipesWithPhotosCount = 0;

  for (let idx = 0; idx < root.recipes.length; idx++) {
    const rawRecipe = root.recipes[idx];
    if (!rawRecipe || typeof rawRecipe !== 'object' || Array.isArray(rawRecipe)) {
      return {
        ok: false,
        error: `Recipe #${idx + 1} in the backup is malformed.`,
      };
    }

    const r = rawRecipe as Record<string, unknown>;
    const title = asNonEmptyString(r.title);
    if (!title) {
      return {
        ok: false,
        error: `Recipe #${idx + 1} in the backup is missing a title.`,
      };
    }

    const ingredients: RecipeIngredientInput[] = [];
    if (Array.isArray(r.ingredients)) {
      for (const rawIng of r.ingredients) {
        if (!rawIng || typeof rawIng !== 'object' || Array.isArray(rawIng)) {
          continue;
        }
        const ing = rawIng as Record<string, unknown>;
        const rawBaseName = asNonEmptyString(ing.base_name);
        if (!rawBaseName) continue;
        const { category } = resolveIngredientCategory(ing.category);
        ingredients.push({
          base_name: normalizeBaseName(rawBaseName),
          detail: asNonEmptyString(ing.detail),
          quantity: asPositiveNumberOrNull(ing.quantity),
          unit: asNonEmptyString(ing.unit),
          category,
        });
      }
    }

    const instructions: string[] = Array.isArray(r.instructions)
      ? r.instructions
          .filter((step): step is string => typeof step === 'string')
          .map((step) => step.trim())
          .filter((step) => step.length > 0)
      : [];

    const externalLinks: ExternalLink[] = [];
    if (Array.isArray(r.external_links)) {
      for (const rawLink of r.external_links) {
        const checked = externalLinkSchema.safeParse(rawLink);
        if (checked.success) {
          externalLinks.push(checked.data);
        }
      }
    }

    const groupNamesSet = new Set<string>();
    if (Array.isArray(r.groups)) {
      for (const nestedGroup of r.groups) {
        const draft = parseGroupDraft(nestedGroup);
        if (!draft) continue;
        const canonicalName = upsertGroupDraft(groupsByLowerName, draft);
        if (draft.originalId) {
          groupNameById.set(draft.originalId, canonicalName);
        }
        groupNamesSet.add(canonicalName);
      }
    }
    if (Array.isArray(r.group_ids)) {
      for (const rawGroupId of r.group_ids) {
        const gid = asNonEmptyString(rawGroupId);
        if (!gid) continue;
        const resolvedName = groupNameById.get(gid);
        if (resolvedName) {
          groupNamesSet.add(resolvedName);
        }
      }
    }

    const hadPhoto = Boolean(asNonEmptyString(r.photo_path));
    if (hadPhoto) {
      recipesWithPhotosCount += 1;
    }

    const rawLang = asNonEmptyString(r.source_language);
    const sourceLanguage =
      rawLang && rawLang.length >= 2 && rawLang.length <= 10 ? rawLang : null;

    recipes.push({
      originalId: asNonEmptyString(r.id),
      title,
      description: asNonEmptyString(r.description),
      servings: asPositiveNumberOrNull(r.servings),
      prep_time_minutes: asNonNegativeIntOrNull(r.prep_time_minutes),
      cook_time_minutes: asNonNegativeIntOrNull(r.cook_time_minutes),
      source_language: sourceLanguage,
      is_favorite: r.is_favorite === true,
      ingredients,
      instructions,
      notes: asNonEmptyString(r.notes),
      external_links: externalLinks,
      groupNames: Array.from(groupNamesSet),
      hadPhoto,
    });
  }

  return {
    ok: true,
    data: {
      schemaVersion: 1,
      exportedAt: asNonEmptyString(root.exported_at),
      groups: Array.from(groupsByLowerName.values()),
      recipes,
      recipesWithPhotosCount,
    },
  };
}

export function planBackupRestore(
  parsed: ParsedBackup,
  existingGroups: Group[],
  existingRecipes: RecipeWithRelations[],
  mode: BackupRestoreMode,
): BackupRestorePlan {
  const existingGroupMap = new Map<string, Group>();
  for (const group of existingGroups) {
    existingGroupMap.set(group.name.trim().toLowerCase(), group);
  }

  const groupsToCreate: BackupGroupDraft[] = [];
  const reusedGroupNames: string[] = [];

  for (const draft of parsed.groups) {
    const existing = existingGroupMap.get(draft.name.toLowerCase());
    if (existing) {
      reusedGroupNames.push(existing.name);
    } else {
      groupsToCreate.push(draft);
    }
  }

  const existingTitleSet = new Set(
    existingRecipes.map((recipe) => recipe.title.trim().toLowerCase()),
  );

  const recipesToImport: BackupRecipeDraft[] = [];
  const skippedRecipes: BackupRecipeDraft[] = [];

  for (const recipe of parsed.recipes) {
    if (
      mode === 'skip-duplicates' &&
      existingTitleSet.has(recipe.title.trim().toLowerCase())
    ) {
      skippedRecipes.push(recipe);
    } else {
      recipesToImport.push(recipe);
    }
  }

  return {
    groupsToCreate,
    reusedGroupNames,
    recipesToImport,
    skippedRecipes,
  };
}
