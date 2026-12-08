import type {
  ExternalLink,
  Group,
  RecipeIngredient,
  RecipeWithRelations,
  ShareLink,
  ShareResourceType,
  SharedGroupSummary,
  SharedRecipe,
  SharedResourcePayload,
} from '../types/recipe';
import {
  externalLinkSchema,
  normalizeBaseName,
  resolveIngredientCategory,
} from './aiImport';
import { resolveSignedPhotoUrls } from './photoStorage';
import { getSupabaseClient, supabase } from './supabase';

const DEMO_STORAGE_KEY = 'ricette_demo_v1';
const DEMO_SHARES_KEY = 'ricette_demo_shares_v1';

export type ShareTarget =
  | { resourceType: 'recipe'; recipeId: string }
  | { resourceType: 'group'; groupId: string };

export interface ShareStore {
  listShareLinks(): Promise<ShareLink[]>;
  getOrCreateShareLink(target: ShareTarget): Promise<ShareLink>;
  regenerateShareLink(shareId: string, target: ShareTarget): Promise<ShareLink>;
  revokeShareLink(shareId: string): Promise<void>;
}

interface DbShareLinkRow {
  id: string;
  user_id?: string;
  token: string;
  resource_type: ShareResourceType;
  recipe_id: string | null;
  group_id: string | null;
  allow_copy: boolean;
  created_at: string;
  expires_at: string | null;
}

interface StoredDemoShare extends ShareLink {
  user_id: string;
}

interface DemoStoredRecipeRaw {
  id: string;
  title: string;
  description: string | null;
  servings: number | null;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  instructions: string[];
  notes: string | null;
  external_links: ExternalLink[];
  photo_path: string | null;
  source_language: string | null;
  created_at: string;
  updated_at: string;
  ingredients: RecipeIngredient[];
  group_ids: string[];
}

interface DemoDbRaw {
  groups: Group[];
  recipes: DemoStoredRecipeRaw[];
}

function getRuntimeBaseUrl(): string {
  try {
    const meta = import.meta as unknown as { env?: { BASE_URL?: string } };
    return meta.env?.BASE_URL ?? '/';
  } catch {
    return '/';
  }
}

function normalizeShareBasePath(rawBase: string): string {
  const trimmed = rawBase.trim();
  if (!trimmed || trimmed === '/' || trimmed === '.') {
    return '/';
  }
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

export function buildShareUrl(
  token: string,
  origin?: string,
  basePath?: string,
): string {
  const resolvedOrigin =
    origin !== undefined
      ? origin.replace(/\/+$/, '')
      : typeof window !== 'undefined'
        ? window.location.origin
        : '';
  const resolvedBase = normalizeShareBasePath(basePath ?? getRuntimeBaseUrl());
  return `${resolvedOrigin}${resolvedBase}?share=${encodeURIComponent(token)}`;
}

export function parseShareTokenFromSearch(search: string): string | null {
  try {
    const raw = new URLSearchParams(search).get('share')?.trim() ?? '';
    if (!/^[a-zA-Z0-9_-]{6,128}$/.test(raw)) {
      return null;
    }
    return raw;
  } catch {
    return null;
  }
}

export function clearShareParamFromUrl(): void {
  if (typeof window === 'undefined' || typeof window.history === 'undefined') {
    return;
  }
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('share')) return;
    url.searchParams.delete('share');
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignore history API issues
  }
}

function mapShareLinkRow(row: DbShareLinkRow): ShareLink {
  return {
    id: row.id,
    token: row.token,
    resource_type: row.resource_type,
    recipe_id: row.recipe_id ?? null,
    group_id: row.group_id ?? null,
    allow_copy: Boolean(row.allow_copy),
    created_at: row.created_at,
    expires_at: row.expires_at ?? null,
  };
}

function isMissingSharingSchemaError(error: {
  code?: string;
  message?: string;
}): boolean {
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42883' ||
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    msg.includes('share_links') ||
    msg.includes('get_shared_resource')
  );
}

function formatShareError(
  prefix: string,
  error: { code?: string; message?: string },
): Error {
  if (isMissingSharingSchemaError(error)) {
    return new Error(
      'Sharing requires the latest Supabase schema. Please run the updated supabase/schema.sql in your Supabase SQL Editor.',
    );
  }
  return new Error(`${prefix}: ${error.message ?? 'Unknown error'}`);
}

export function createSupabaseShareStore(userId: string): ShareStore {
  return {
    async listShareLinks() {
      const client = getSupabaseClient();
      const { data, error } = await client
        .from('share_links')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) {
        if (isMissingSharingSchemaError(error)) {
          return [];
        }
        throw formatShareError('Failed to load share links', error);
      }

      return ((data ?? []) as DbShareLinkRow[]).map(mapShareLinkRow);
    },

    async getOrCreateShareLink(target: ShareTarget) {
      const client = getSupabaseClient();
      const existingQuery = client
        .from('share_links')
        .select('*')
        .eq('user_id', userId)
        .eq('resource_type', target.resourceType);

      const filteredQuery =
        target.resourceType === 'recipe'
          ? existingQuery.eq('recipe_id', target.recipeId)
          : existingQuery.eq('group_id', target.groupId);

      const { data: existingRows, error: fetchError } =
        await filteredQuery.limit(1);

      if (fetchError) {
        throw formatShareError('Could not inspect share links', fetchError);
      }

      if (existingRows && existingRows.length > 0) {
        return mapShareLinkRow(existingRows[0] as DbShareLinkRow);
      }

      const { data: inserted, error: insertError } = await client
        .from('share_links')
        .insert({
          user_id: userId,
          resource_type: target.resourceType,
          recipe_id: target.resourceType === 'recipe' ? target.recipeId : null,
          group_id: target.resourceType === 'group' ? target.groupId : null,
          allow_copy: true,
        })
        .select('*')
        .single();

      if (insertError || !inserted) {
        throw formatShareError(
          'Could not create share link',
          insertError ?? { message: 'Unknown error' },
        );
      }

      return mapShareLinkRow(inserted as DbShareLinkRow);
    },

    async regenerateShareLink(shareId: string, target: ShareTarget) {
      const client = getSupabaseClient();
      const { error: deleteError } = await client
        .from('share_links')
        .delete()
        .eq('id', shareId);

      if (deleteError) {
        throw formatShareError('Could not reset existing share link', deleteError);
      }

      const { data: inserted, error: insertError } = await client
        .from('share_links')
        .insert({
          user_id: userId,
          resource_type: target.resourceType,
          recipe_id: target.resourceType === 'recipe' ? target.recipeId : null,
          group_id: target.resourceType === 'group' ? target.groupId : null,
          allow_copy: true,
        })
        .select('*')
        .single();

      if (insertError || !inserted) {
        throw formatShareError(
          'Could not regenerate share link',
          insertError ?? { message: 'Unknown error' },
        );
      }

      return mapShareLinkRow(inserted as DbShareLinkRow);
    },

    async revokeShareLink(shareId: string) {
      const client = getSupabaseClient();
      const { error } = await client
        .from('share_links')
        .delete()
        .eq('id', shareId);

      if (error) {
        throw formatShareError('Could not revoke share link', error);
      }
    },
  };
}

function readDemoShares(): StoredDemoShare[] {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return [];
    const raw = storage.getItem(DEMO_SHARES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredDemoShare[]) : [];
  } catch {
    return [];
  }
}

function writeDemoShares(shares: StoredDemoShare[]): void {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return;
    storage.setItem(DEMO_SHARES_KEY, JSON.stringify(shares));
  } catch {
    // Ignore storage errors
  }
}

function createDemoShareToken(): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 18)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `demo-${random}`;
}

export function createDemoShareStore(): ShareStore {
  return {
    async listShareLinks() {
      return readDemoShares();
    },

    async getOrCreateShareLink(target: ShareTarget) {
      const shares = readDemoShares();
      const existing = shares.find((item) =>
        target.resourceType === 'recipe'
          ? item.resource_type === 'recipe' && item.recipe_id === target.recipeId
          : item.resource_type === 'group' && item.group_id === target.groupId,
      );
      if (existing) {
        return existing;
      }

      const created: StoredDemoShare = {
        id:
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `share-${Date.now()}`,
        user_id: 'demo-user',
        token: createDemoShareToken(),
        resource_type: target.resourceType,
        recipe_id: target.resourceType === 'recipe' ? target.recipeId : null,
        group_id: target.resourceType === 'group' ? target.groupId : null,
        allow_copy: true,
        created_at: new Date().toISOString(),
        expires_at: null,
      };
      writeDemoShares([created, ...shares]);
      return created;
    },

    async regenerateShareLink(shareId: string, target: ShareTarget) {
      const shares = readDemoShares().filter((item) => item.id !== shareId);
      const created: StoredDemoShare = {
        id:
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `share-${Date.now()}`,
        user_id: 'demo-user',
        token: createDemoShareToken(),
        resource_type: target.resourceType,
        recipe_id: target.resourceType === 'recipe' ? target.recipeId : null,
        group_id: target.resourceType === 'group' ? target.groupId : null,
        allow_copy: true,
        created_at: new Date().toISOString(),
        expires_at: null,
      };
      writeDemoShares([created, ...shares]);
      return created;
    },

    async revokeShareLink(shareId: string) {
      const shares = readDemoShares().filter((item) => item.id !== shareId);
      writeDemoShares(shares);
    },
  };
}

function readDemoSharedResource(token: string): SharedResourcePayload | null {
  try {
    const shares = readDemoShares();
    const link = shares.find((s) => s.token === token);
    if (!link) return null;

    const storage = globalThis.localStorage;
    if (!storage) return null;
    const rawDb = storage.getItem(DEMO_STORAGE_KEY);
    if (!rawDb) return null;
    const db = JSON.parse(rawDb) as DemoDbRaw;
    if (!Array.isArray(db.groups) || !Array.isArray(db.recipes)) return null;

    const groupSummaryById = new Map<string, SharedGroupSummary>();
    for (const g of db.groups) {
      groupSummaryById.set(g.id, {
        id: g.id,
        name: g.name,
        description: g.description ?? null,
        color: g.color ?? null,
      });
    }

    const toSharedRecipe = (r: DemoStoredRecipeRaw): SharedRecipe => ({
      id: r.id,
      title: r.title,
      description: r.description ?? null,
      servings: r.servings ?? null,
      prep_time_minutes: r.prep_time_minutes ?? null,
      cook_time_minutes: r.cook_time_minutes ?? null,
      instructions: Array.isArray(r.instructions) ? r.instructions : [],
      notes: r.notes ?? null,
      external_links: Array.isArray(r.external_links) ? r.external_links : [],
      photo_path: r.photo_path ?? null,
      source_language: r.source_language ?? null,
      created_at: r.created_at,
      updated_at: r.updated_at,
      ingredients: [...(r.ingredients ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order,
      ),
      groups: (r.group_ids ?? [])
        .map((gid) => groupSummaryById.get(gid))
        .filter((g): g is SharedGroupSummary => Boolean(g))
        .sort((a, b) => a.name.localeCompare(b.name)),
    });

    if (link.resource_type === 'recipe' && link.recipe_id) {
      const found = db.recipes.find((r) => r.id === link.recipe_id);
      if (!found) return null;
      return {
        resource_type: 'recipe',
        allow_copy: link.allow_copy,
        created_at: link.created_at,
        recipe: toSharedRecipe(found),
      };
    }

    if (link.resource_type === 'group' && link.group_id) {
      const group = groupSummaryById.get(link.group_id);
      if (!group) return null;
      const recipes = db.recipes
        .filter((r) => (r.group_ids ?? []).includes(group.id))
        .map(toSharedRecipe)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      return {
        resource_type: 'group',
        allow_copy: link.allow_copy,
        created_at: link.created_at,
        group,
        recipes,
      };
    }

    return null;
  } catch {
    return null;
  }
}

function normalizeSharedGroupSummary(raw: unknown): SharedGroupSummary | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || typeof obj.name !== 'string') return null;
  return {
    id: obj.id,
    name: obj.name,
    description: typeof obj.description === 'string' ? obj.description : null,
    color: typeof obj.color === 'string' ? obj.color : null,
  };
}

function normalizeSharedRecipe(raw: unknown): SharedRecipe | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || typeof obj.title !== 'string') return null;

  const ingredients: RecipeIngredient[] = Array.isArray(obj.ingredients)
    ? obj.ingredients
        .map((item, idx): RecipeIngredient | null => {
          if (!item || typeof item !== 'object' || Array.isArray(item)) {
            return null;
          }
          const ing = item as Record<string, unknown>;
          if (typeof ing.base_name !== 'string') return null;
          const { category } = resolveIngredientCategory(ing.category);
          return {
            id: typeof ing.id === 'string' ? ing.id : `${obj.id}-ing-${idx}`,
            recipe_id: obj.id as string,
            base_name: normalizeBaseName(ing.base_name),
            detail: typeof ing.detail === 'string' ? ing.detail : null,
            quantity:
              ing.quantity === null || ing.quantity === undefined
                ? null
                : Number(ing.quantity),
            unit: typeof ing.unit === 'string' ? ing.unit : null,
            category,
            sort_order:
              typeof ing.sort_order === 'number' ? ing.sort_order : idx,
            created_at:
              typeof ing.created_at === 'string'
                ? ing.created_at
                : new Date().toISOString(),
          };
        })
        .filter((item): item is RecipeIngredient => item !== null)
        .sort((a, b) => a.sort_order - b.sort_order)
    : [];

  const instructions: string[] = Array.isArray(obj.instructions)
    ? obj.instructions.filter((s): s is string => typeof s === 'string')
    : [];

  const external_links: ExternalLink[] = Array.isArray(obj.external_links)
    ? obj.external_links
        .map((item) => externalLinkSchema.safeParse(item))
        .filter((res) => res.success)
        .map((res) => res.data)
    : [];

  const groups: SharedGroupSummary[] = Array.isArray(obj.groups)
    ? obj.groups
        .map(normalizeSharedGroupSummary)
        .filter((g): g is SharedGroupSummary => g !== null)
    : [];

  return {
    id: obj.id,
    title: obj.title,
    description: typeof obj.description === 'string' ? obj.description : null,
    servings:
      obj.servings === null || obj.servings === undefined
        ? null
        : Number(obj.servings),
    prep_time_minutes:
      typeof obj.prep_time_minutes === 'number' ? obj.prep_time_minutes : null,
    cook_time_minutes:
      typeof obj.cook_time_minutes === 'number' ? obj.cook_time_minutes : null,
    instructions,
    notes: typeof obj.notes === 'string' ? obj.notes : null,
    external_links,
    photo_path: typeof obj.photo_path === 'string' ? obj.photo_path : null,
    source_language:
      typeof obj.source_language === 'string' ? obj.source_language : null,
    created_at:
      typeof obj.created_at === 'string'
        ? obj.created_at
        : new Date().toISOString(),
    updated_at:
      typeof obj.updated_at === 'string'
        ? obj.updated_at
        : new Date().toISOString(),
    ingredients,
    groups,
  };
}

export async function fetchSharedResource(
  token: string,
): Promise<SharedResourcePayload | null> {
  const cleanToken = token.trim();
  if (!cleanToken) return null;

  if (cleanToken.startsWith('demo-') || !supabase) {
    return readDemoSharedResource(cleanToken);
  }

  const { data, error } = await supabase.rpc('get_shared_resource', {
    share_token: cleanToken,
  });

  if (error) {
    throw formatShareError('Could not load shared recipe', error);
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return null;
  }

  const payload = data as Record<string, unknown>;
  const allowCopy = Boolean(payload.allow_copy ?? true);
  const createdAt =
    typeof payload.created_at === 'string'
      ? payload.created_at
      : new Date().toISOString();

  if (payload.resource_type === 'recipe') {
    const recipe = normalizeSharedRecipe(payload.recipe);
    if (!recipe) return null;
    return {
      resource_type: 'recipe',
      allow_copy: allowCopy,
      created_at: createdAt,
      recipe,
    };
  }

  if (payload.resource_type === 'group') {
    const group = normalizeSharedGroupSummary(payload.group);
    if (!group) return null;
    const recipes = Array.isArray(payload.recipes)
      ? payload.recipes
          .map(normalizeSharedRecipe)
          .filter((r): r is SharedRecipe => r !== null)
      : [];
    return {
      resource_type: 'group',
      allow_copy: allowCopy,
      created_at: createdAt,
      group,
      recipes,
    };
  }

  return null;
}

export async function resolveSharedPhotoUrls(
  photoPaths: string[],
  isDemoToken: boolean,
): Promise<Record<string, string>> {
  const cleanPaths = photoPaths.map((p) => p.trim()).filter(Boolean);
  if (cleanPaths.length === 0) return {};

  if (isDemoToken || !supabase) {
    const directMap: Record<string, string> = {};
    for (const path of cleanPaths) {
      directMap[path] = path;
    }
    return directMap;
  }

  try {
    return await resolveSignedPhotoUrls(cleanPaths);
  } catch {
    return {};
  }
}

export function sharedRecipeToRecipeWithRelations(
  shared: SharedRecipe,
): RecipeWithRelations {
  const now = new Date().toISOString();
  return {
    ...shared,
    user_id: 'shared',
    groups: shared.groups.map((g) => ({
      id: g.id,
      user_id: 'shared',
      name: g.name,
      description: g.description,
      color: g.color,
      created_at: now,
      updated_at: now,
    })),
  };
}
