import type {
  ExternalLink,
  Group,
  GroupInput,
  Recipe,
  RecipeIngredient,
  RecipeSaveInput,
  RecipeWithRelations,
} from '../types/recipe';
import { normalizeBaseName, resolveIngredientCategory } from './aiImport';
import type { DataStore } from './dataStore';
import { compressRecipePhoto } from './imageCompression';
import {
  removeRecipePhoto,
  resolveSignedPhotoUrls,
  uploadRecipePhoto,
} from './photoStorage';
import { getSupabaseClient } from './supabase';

interface DbGroupRow {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  color: string | null;
  created_at: string;
  updated_at: string;
}

interface DbIngredientRow {
  id: string;
  recipe_id: string;
  base_name: string;
  detail: string | null;
  quantity: number | string | null;
  unit: string | null;
  category: string | null;
  sort_order: number;
  created_at: string;
}

interface DbRecipeGroupRow {
  group_id: string;
}

interface DbRecipeRow {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  servings: number | string | null;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  instructions: unknown;
  notes: string | null;
  external_links: unknown;
  photo_path: string | null;
  source_language: string | null;
  is_favorite?: boolean | null;
  created_at: string;
  updated_at: string;
  recipe_ingredients?: DbIngredientRow[];
  recipe_groups?: DbRecipeGroupRow[];
}

function parseInstructions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === 'string');
}

function parseExternalLinks(raw: unknown): ExternalLink[] {
  if (!Array.isArray(raw)) return [];
  const links: ExternalLink[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === 'object' &&
      !Array.isArray(item) &&
      typeof (item as Record<string, unknown>).label === 'string' &&
      typeof (item as Record<string, unknown>).url === 'string'
    ) {
      links.push({
        label: (item as Record<string, string>).label,
        url: (item as Record<string, string>).url,
      });
    }
  }
  return links;
}

function mapDbGroup(row: DbGroupRow): Group {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    description: row.description ?? null,
    color: row.color ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapDbIngredient(row: DbIngredientRow): RecipeIngredient {
  const { category } = resolveIngredientCategory(row.category);
  return {
    id: row.id,
    recipe_id: row.recipe_id,
    base_name: normalizeBaseName(row.base_name),
    detail: row.detail ?? null,
    quantity:
      row.quantity === null || row.quantity === undefined
        ? null
        : Number(row.quantity),
    unit: row.unit ?? null,
    category,
    sort_order: row.sort_order ?? 0,
    created_at: row.created_at,
  };
}

function mapDbRecipeBase(row: DbRecipeRow): Recipe {
  return {
    id: row.id,
    user_id: row.user_id,
    title: row.title,
    description: row.description ?? null,
    servings:
      row.servings === null || row.servings === undefined
        ? null
        : Number(row.servings),
    prep_time_minutes: row.prep_time_minutes ?? null,
    cook_time_minutes: row.cook_time_minutes ?? null,
    instructions: parseInstructions(row.instructions),
    notes: row.notes ?? null,
    external_links: parseExternalLinks(row.external_links),
    photo_path: row.photo_path ?? null,
    source_language: row.source_language ?? null,
    is_favorite: Boolean(row.is_favorite),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapDbRecipeWithRelations(
  row: DbRecipeRow,
  groupsById: Map<string, Group>,
): RecipeWithRelations {
  const ingredients = (row.recipe_ingredients ?? [])
    .map(mapDbIngredient)
    .sort((a, b) => a.sort_order - b.sort_order);

  const groups: Group[] = [];
  for (const link of row.recipe_groups ?? []) {
    const group = groupsById.get(link.group_id);
    if (group) {
      groups.push(group);
    }
  }
  groups.sort((a, b) => a.name.localeCompare(b.name));

  return {
    ...mapDbRecipeBase(row),
    ingredients,
    groups,
  };
}

async function fetchGroupsMap(): Promise<Map<string, Group>> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('groups')
    .select('*')
    .order('name', { ascending: true });

  if (error) {
    throw new Error(`Failed to load groups: ${error.message}`);
  }

  const map = new Map<string, Group>();
  for (const row of (data ?? []) as DbGroupRow[]) {
    const mapped = mapDbGroup(row);
    map.set(mapped.id, mapped);
  }
  return map;
}

async function fetchRecipeById(recipeId: string): Promise<RecipeWithRelations> {
  const supabase = getSupabaseClient();
  const [groupsById, recipeResult] = await Promise.all([
    fetchGroupsMap(),
    supabase
      .from('recipes')
      .select('*, recipe_ingredients(*), recipe_groups(group_id)')
      .eq('id', recipeId)
      .single(),
  ]);

  if (recipeResult.error || !recipeResult.data) {
    throw new Error(
      `Failed to load saved recipe: ${recipeResult.error?.message ?? 'Not found'}`,
    );
  }

  return mapDbRecipeWithRelations(
    recipeResult.data as DbRecipeRow,
    groupsById,
  );
}

export async function searchRecipesByIngredientsRpc(
  ingredientNames: string[],
  matchAll = true,
): Promise<Recipe[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('search_recipes_by_ingredients', {
    ingredient_names: ingredientNames,
    match_all: matchAll,
  });

  if (error) {
    throw new Error(`Ingredient search failed: ${error.message}`);
  }

  return ((data ?? []) as DbRecipeRow[]).map(mapDbRecipeBase);
}

function formatGroupError(prefix: string, error: { code?: string; message: string }): Error {
  if (error.code === '23505') {
    return new Error('A group with this name already exists.');
  }
  return new Error(`${prefix}: ${error.message}`);
}

export function createSupabaseStore(userId: string): DataStore {
  return {
    async fetchAll() {
      const supabase = getSupabaseClient();
      const [groupsRes, recipesRes] = await Promise.all([
        supabase.from('groups').select('*').order('name', { ascending: true }),
        supabase
          .from('recipes')
          .select('*, recipe_ingredients(*), recipe_groups(group_id)')
          .order('updated_at', { ascending: false }),
      ]);

      if (groupsRes.error) {
        throw new Error(`Failed to load groups: ${groupsRes.error.message}`);
      }
      if (recipesRes.error) {
        throw new Error(`Failed to load recipes: ${recipesRes.error.message}`);
      }

      const groups = ((groupsRes.data ?? []) as DbGroupRow[]).map(mapDbGroup);
      const groupsById = new Map<string, Group>(
        groups.map((g) => [g.id, g]),
      );

      const recipes = ((recipesRes.data ?? []) as DbRecipeRow[]).map((row) =>
        mapDbRecipeWithRelations(row, groupsById),
      );

      return { recipes, groups };
    },

    async createRecipe(input: RecipeSaveInput) {
      const supabase = getSupabaseClient();
      const { data: insertedRecipe, error: insertError } = await supabase
        .from('recipes')
        .insert({
          user_id: userId,
          title: input.title.trim(),
          description: input.description?.trim() || null,
          servings: input.servings,
          prep_time_minutes: input.prep_time_minutes,
          cook_time_minutes: input.cook_time_minutes,
          instructions: input.instructions,
          notes: input.notes?.trim() || null,
          external_links: input.external_links,
          photo_path: null,
          source_language: input.source_language?.trim() || null,
          ...(input.is_favorite !== undefined
            ? { is_favorite: Boolean(input.is_favorite) }
            : {}),
        })
        .select('id')
        .single();

      if (insertError || !insertedRecipe) {
        throw new Error(
          `Could not create recipe: ${insertError?.message ?? 'Unknown error'}`,
        );
      }

      const recipeId = (insertedRecipe as { id: string }).id;
      let uploadedPhotoPath: string | null = null;

      try {
        if (input.photo_file) {
          const compressed = await compressRecipePhoto(input.photo_file);
          uploadedPhotoPath = await uploadRecipePhoto(
            userId,
            recipeId,
            compressed.file,
          );
          const { error: photoUpdateError } = await supabase
            .from('recipes')
            .update({ photo_path: uploadedPhotoPath })
            .eq('id', recipeId);
          if (photoUpdateError) {
            throw new Error(
              `Could not save recipe photo reference: ${photoUpdateError.message}`,
            );
          }
        }

        if (input.ingredients.length > 0) {
          const ingredientRows = input.ingredients.map((ing, idx) => ({
            recipe_id: recipeId,
            base_name: normalizeBaseName(ing.base_name),
            detail: ing.detail?.trim() || null,
            quantity: ing.quantity,
            unit: ing.unit?.trim() || null,
            category: ing.category,
            sort_order: idx,
          }));

          const { error: ingError } = await supabase
            .from('recipe_ingredients')
            .insert(ingredientRows);
          if (ingError) {
            throw new Error(
              `Could not save recipe ingredients: ${ingError.message}`,
            );
          }
        }

        const uniqueGroupIds = Array.from(new Set(input.group_ids));
        if (uniqueGroupIds.length > 0) {
          const groupLinks = uniqueGroupIds.map((groupId) => ({
            recipe_id: recipeId,
            group_id: groupId,
          }));
          const { error: groupError } = await supabase
            .from('recipe_groups')
            .insert(groupLinks);
          if (groupError) {
            throw new Error(
              `Could not assign recipe groups: ${groupError.message}`,
            );
          }
        }
      } catch (err) {
        if (uploadedPhotoPath) {
          await removeRecipePhoto(uploadedPhotoPath);
        }
        await supabase.from('recipes').delete().eq('id', recipeId);
        throw err;
      }

      return fetchRecipeById(recipeId);
    },

    async updateRecipe(
      recipeId: string,
      existingPhotoPath: string | null,
      input: RecipeSaveInput,
    ) {
      const supabase = getSupabaseClient();
      let nextPhotoPath = existingPhotoPath;
      let pathToCleanup: string | null = null;
      let newlyUploadedPath: string | null = null;

      if (input.photo_file) {
        const compressed = await compressRecipePhoto(input.photo_file);
        newlyUploadedPath = await uploadRecipePhoto(
          userId,
          recipeId,
          compressed.file,
        );
        nextPhotoPath = newlyUploadedPath;
        pathToCleanup = existingPhotoPath;
      } else if (input.remove_photo) {
        nextPhotoPath = null;
        pathToCleanup = existingPhotoPath;
      }

      try {
        const { error: updateError } = await supabase
          .from('recipes')
          .update({
            title: input.title.trim(),
            description: input.description?.trim() || null,
            servings: input.servings,
            prep_time_minutes: input.prep_time_minutes,
            cook_time_minutes: input.cook_time_minutes,
            instructions: input.instructions,
            notes: input.notes?.trim() || null,
            external_links: input.external_links,
            photo_path: nextPhotoPath,
            source_language: input.source_language?.trim() || null,
            ...(input.is_favorite !== undefined
              ? { is_favorite: Boolean(input.is_favorite) }
              : {}),
          })
          .eq('id', recipeId);

        if (updateError) {
          throw new Error(`Could not update recipe: ${updateError.message}`);
        }

        const { error: delIngError } = await supabase
          .from('recipe_ingredients')
          .delete()
          .eq('recipe_id', recipeId);
        if (delIngError) {
          throw new Error(
            `Could not update recipe ingredients: ${delIngError.message}`,
          );
        }

        if (input.ingredients.length > 0) {
          const ingredientRows = input.ingredients.map((ing, idx) => ({
            recipe_id: recipeId,
            base_name: normalizeBaseName(ing.base_name),
            detail: ing.detail?.trim() || null,
            quantity: ing.quantity,
            unit: ing.unit?.trim() || null,
            category: ing.category,
            sort_order: idx,
          }));
          const { error: insIngError } = await supabase
            .from('recipe_ingredients')
            .insert(ingredientRows);
          if (insIngError) {
            throw new Error(
              `Could not save updated ingredients: ${insIngError.message}`,
            );
          }
        }

        const { error: delGroupError } = await supabase
          .from('recipe_groups')
          .delete()
          .eq('recipe_id', recipeId);
        if (delGroupError) {
          throw new Error(
            `Could not update recipe groups: ${delGroupError.message}`,
          );
        }

        const uniqueGroupIds = Array.from(new Set(input.group_ids));
        if (uniqueGroupIds.length > 0) {
          const groupLinks = uniqueGroupIds.map((groupId) => ({
            recipe_id: recipeId,
            group_id: groupId,
          }));
          const { error: insGroupError } = await supabase
            .from('recipe_groups')
            .insert(groupLinks);
          if (insGroupError) {
            throw new Error(
              `Could not save updated recipe groups: ${insGroupError.message}`,
            );
          }
        }
      } catch (err) {
        if (newlyUploadedPath) {
          await removeRecipePhoto(newlyUploadedPath);
        }
        throw err;
      }

      if (pathToCleanup && pathToCleanup !== nextPhotoPath) {
        await removeRecipePhoto(pathToCleanup);
      }

      return fetchRecipeById(recipeId);
    },

    async deleteRecipe(recipeId: string, photoPath: string | null) {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('recipes')
        .delete()
        .eq('id', recipeId);

      if (error) {
        throw new Error(`Could not delete recipe: ${error.message}`);
      }

      if (photoPath) {
        await removeRecipePhoto(photoPath);
      }
    },

    async toggleFavorite(recipeId: string, isFavorite: boolean) {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('recipes')
        .update({ is_favorite: isFavorite })
        .eq('id', recipeId)
        .select('is_favorite')
        .single();

      if (error) {
        const msg = (error.message ?? '').toLowerCase();
        if (
          error.code === '42703' ||
          error.code === 'PGRST204' ||
          msg.includes('is_favorite')
        ) {
          throw new Error(
            'Favorites require the latest Supabase schema. Please re-run supabase/schema.sql in your Supabase SQL Editor.',
          );
        }
        throw new Error(`Could not update favorite: ${error.message}`);
      }

      return Boolean((data as { is_favorite?: boolean } | null)?.is_favorite);
    },

    async createGroup(input: GroupInput) {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('groups')
        .insert({
          user_id: userId,
          name: input.name.trim(),
          description: input.description?.trim() || null,
          color: input.color || null,
        })
        .select('*')
        .single();

      if (error || !data) {
        throw formatGroupError(
          'Could not create group',
          error ?? { message: 'Unknown error' },
        );
      }

      return mapDbGroup(data as DbGroupRow);
    },

    async updateGroup(groupId: string, input: GroupInput) {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('groups')
        .update({
          name: input.name.trim(),
          description: input.description?.trim() || null,
          color: input.color || null,
        })
        .eq('id', groupId)
        .select('*')
        .single();

      if (error || !data) {
        throw formatGroupError(
          'Could not update group',
          error ?? { message: 'Unknown error' },
        );
      }

      return mapDbGroup(data as DbGroupRow);
    },

    async deleteGroup(groupId: string) {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('groups')
        .delete()
        .eq('id', groupId);

      if (error) {
        throw new Error(`Could not delete group: ${error.message}`);
      }
    },

    resolvePhotoUrls(photoPaths: string[]) {
      return resolveSignedPhotoUrls(photoPaths);
    },
  };
}
