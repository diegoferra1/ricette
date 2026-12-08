import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RECIPE_PHOTOS_BUCKET = 'recipe-photos';

export const TABLES = [
  { name: 'groups', order: 'id.asc' },
  { name: 'recipes', order: 'id.asc' },
  { name: 'recipe_ingredients', order: 'recipe_id.asc,sort_order.asc,id.asc' },
  { name: 'recipe_groups', order: 'recipe_id.asc,group_id.asc' },
  { name: 'share_links', order: 'id.asc' },
];

const MAX_PAGINATION_PAGES = 500;
const IMMUTABLE_PHOTO_PATH_PATTERN = /^[^/]+\/[^/]+-\d+\.(webp|jpg|jpeg|png)$/i;
const VALID_CATEGORIES = new Set([
  'produce',
  'dairy',
  'meat_seafood',
  'pantry',
  'bakery',
  'spices_herbs',
  'frozen',
  'beverages',
  'other',
]);

function compareStrings(a, b) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function normalizeSupabaseUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    throw new Error('Missing SUPABASE_URL configuration.');
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Missing SUPABASE_URL configuration.');
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('SUPABASE_URL must be a valid URL.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('SUPABASE_URL must not contain embedded credentials.');
  }

  if (parsed.search || parsed.hash) {
    throw new Error('SUPABASE_URL must not include query parameters or fragments.');
  }

  const isLocalHost =
    parsed.hostname === 'localhost' ||
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname === '[::1]';

  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocalHost)) {
    throw new Error('SUPABASE_URL must use HTTPS.');
  }

  const normalizedPath = parsed.pathname.replace(/\/+$/, '');
  return `${parsed.origin}${normalizedPath}`;
}

export function buildSupabaseHeaders(apiKey) {
  if (typeof apiKey !== 'string') {
    throw new Error('Missing SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).');
  }
  const trimmed = apiKey.trim();
  if (!trimmed) {
    throw new Error('Missing SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).');
  }
  if (trimmed.startsWith('sb_publishable_')) {
    throw new Error(
      'Publishable keys (sb_publishable_...) cannot be used for database backups. Provide SUPABASE_SECRET_KEY.',
    );
  }

  const headers = {
    apikey: trimmed,
    'User-Agent': 'ricette-backup/1.0',
  };

  if (!trimmed.startsWith('sb_secret_')) {
    headers.Authorization = `Bearer ${trimmed}`;
  }

  return headers;
}

export function sanitizeRelativeStoragePath(rawPath) {
  if (typeof rawPath !== 'string') return null;
  const trimmed = rawPath.trim();
  if (!trimmed) return null;
  if (trimmed.includes('\0') || trimmed.includes('\\') || trimmed.includes(':')) {
    return null;
  }
  if (trimmed.startsWith('/') || trimmed.endsWith('/')) {
    return null;
  }

  const segments = trimmed.split('/');
  for (const segment of segments) {
    if (!segment || segment === '.' || segment === '..') {
      return null;
    }
  }

  return segments.join('/');
}

export function canonicalizeJson(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeJson(item));
  }
  if (typeof value === 'object') {
    const out = {};
    const keys = Object.keys(value).sort(compareStrings);
    for (const key of keys) {
      const nextValue = value[key];
      if (nextValue === undefined) continue;
      out[key] = canonicalizeJson(nextValue);
    }
    return out;
  }
  return null;
}

export function serializeJson(value) {
  return `${JSON.stringify(canonicalizeJson(value), null, 2)}\n`;
}

export async function fetchAllTableRows({
  supabaseUrl,
  apiKey,
  table,
  order,
  pageSize = 1000,
  fetchImpl = fetch,
}) {
  const baseUrl = normalizeSupabaseUrl(supabaseUrl);
  const authHeaders = buildSupabaseHeaders(apiKey);
  const effectivePageSize = Math.max(1, Math.floor(pageSize));
  const allRows = [];

  for (let page = 0; page < MAX_PAGINATION_PAGES; page++) {
    const offset = page * effectivePageSize;
    const endpoint = new URL(`${baseUrl}/rest/v1/${encodeURIComponent(table)}`);
    endpoint.searchParams.set('select', '*');
    if (order) {
      endpoint.searchParams.set('order', order);
    }
    endpoint.searchParams.set('limit', String(effectivePageSize));
    endpoint.searchParams.set('offset', String(offset));

    const response = await fetchImpl(endpoint.toString(), {
      method: 'GET',
      headers: {
        ...authHeaders,
        Accept: 'application/json',
        Prefer: 'count=none',
      },
      redirect: 'error',
    });

    if (!response.ok) {
      throw new Error(
        `Supabase table export failed for "${table}" (HTTP ${response.status}).`,
      );
    }

    const batch = await response.json();
    if (!Array.isArray(batch)) {
      throw new Error(
        `Supabase table export returned unexpected non-array payload for "${table}".`,
      );
    }

    allRows.push(...batch);
    if (batch.length < effectivePageSize) {
      return allRows;
    }
  }

  throw new Error(
    `Supabase pagination limit exceeded while exporting "${table}".`,
  );
}

export async function listBucketPhotoPaths({
  supabaseUrl,
  apiKey,
  bucket = RECIPE_PHOTOS_BUCKET,
  pageSize = 100,
  fetchImpl = fetch,
}) {
  const baseUrl = normalizeSupabaseUrl(supabaseUrl);
  const authHeaders = buildSupabaseHeaders(apiKey);
  const effectivePageSize = Math.max(1, Math.floor(pageSize));
  const objects = new Map();
  const visitedPrefixes = new Set();
  const pendingPrefixes = [''];

  while (pendingPrefixes.length > 0) {
    const prefix = pendingPrefixes.shift();
    if (prefix === undefined || visitedPrefixes.has(prefix)) continue;
    visitedPrefixes.add(prefix);

    for (let page = 0; page < MAX_PAGINATION_PAGES; page++) {
      const offset = page * effectivePageSize;
      const endpoint = `${baseUrl}/storage/v1/object/list/${encodeURIComponent(bucket)}`;
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          prefix,
          limit: effectivePageSize,
          offset,
          sortBy: { column: 'name', order: 'asc' },
        }),
        redirect: 'error',
      });

      if (!response.ok) {
        if (prefix === '' && page === 0 && (response.status === 400 || response.status === 404)) {
          return {
            ok: false,
            status: response.status,
            objects: new Map(),
          };
        }
        throw new Error(
          `Supabase storage list failed (HTTP ${response.status}).`,
        );
      }

      const entries = await response.json();
      if (!Array.isArray(entries)) {
        throw new Error('Supabase storage list returned non-array payload.');
      }

      for (const entry of entries) {
        if (!entry || typeof entry !== 'object') continue;
        const entryName = typeof entry.name === 'string' ? entry.name.trim() : '';
        if (!entryName || entryName === '.emptyFolderPlaceholder') continue;

        const cleanEntryName = entryName.replace(/^\/+|\/+$/g, '');
        const candidatePath = prefix ? `${prefix}/${cleanEntryName}` : cleanEntryName;
        const safePath = sanitizeRelativeStoragePath(candidatePath);
        if (!safePath) continue;

        const isFolder = entry.id === null || entry.id === undefined;
        if (isFolder && !entry.metadata) {
          if (!visitedPrefixes.has(safePath)) {
            pendingPrefixes.push(safePath);
          }
          continue;
        }

        const metadata =
          entry.metadata && typeof entry.metadata === 'object' ? entry.metadata : {};
        objects.set(safePath, {
          updated_at:
            typeof entry.updated_at === 'string' && entry.updated_at.trim()
              ? entry.updated_at.trim()
              : null,
          size:
            typeof metadata.size === 'number' && Number.isFinite(metadata.size)
              ? metadata.size
              : null,
          mimetype:
            typeof metadata.mimetype === 'string' && metadata.mimetype.trim()
              ? metadata.mimetype.trim()
              : null,
        });
      }

      if (entries.length < effectivePageSize) {
        break;
      }

      if (page === MAX_PAGINATION_PAGES - 1) {
        throw new Error('Supabase storage list pagination limit exceeded.');
      }
    }
  }

  return {
    ok: true,
    status: 200,
    objects,
  };
}

export async function downloadBucketPhoto({
  supabaseUrl,
  apiKey,
  bucket = RECIPE_PHOTOS_BUCKET,
  objectPath,
  fetchImpl = fetch,
}) {
  const safePath = sanitizeRelativeStoragePath(objectPath);
  if (!safePath) {
    throw new Error('Invalid storage photo path encountered.');
  }

  const baseUrl = normalizeSupabaseUrl(supabaseUrl);
  const authHeaders = buildSupabaseHeaders(apiKey);
  const encodedPath = safePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const endpoint = `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`;

  const response = await fetchImpl(endpoint, {
    method: 'GET',
    headers: {
      ...authHeaders,
    },
    redirect: 'error',
  });

  if (response.status === 404) {
    return { ok: false, status: 404 };
  }

  if (response.status === 400) {
    try {
      const errBody = await response.json();
      if (
        errBody &&
        typeof errBody === 'object' &&
        (errBody.statusCode === '404' || errBody.statusCode === 404)
      ) {
        return { ok: false, status: 404 };
      }
    } catch {
      // Ignore non-JSON error body and throw generic HTTP error below.
    }
  }

  if (!response.ok) {
    throw new Error(`Supabase storage download failed (HTTP ${response.status}).`);
  }

  const arrayBuffer = await response.arrayBuffer();
  return {
    ok: true,
    status: response.status,
    buffer: Buffer.from(arrayBuffer),
    contentType: response.headers.get('content-type') || null,
  };
}

function toNullableNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function toNullableInt(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? Math.round(num) : null;
}

function toStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === 'string');
}

function toExternalLinks(value) {
  if (!Array.isArray(value)) return [];
  const links = [];
  for (const item of value) {
    if (
      item &&
      typeof item === 'object' &&
      !Array.isArray(item) &&
      typeof item.label === 'string' &&
      typeof item.url === 'string'
    ) {
      links.push({
        label: item.label,
        url: item.url,
      });
    }
  }
  return links;
}

function normalizeCategory(raw) {
  if (typeof raw !== 'string') return 'other';
  const normalized = raw.trim().toLowerCase();
  return VALID_CATEGORIES.has(normalized) ? normalized : 'other';
}

function normalizeGroup(row) {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    name: typeof row.name === 'string' ? row.name : '',
    description: typeof row.description === 'string' ? row.description : null,
    color: typeof row.color === 'string' ? row.color : null,
    created_at:
      typeof row.created_at === 'string'
        ? row.created_at
        : '1970-01-01T00:00:00.000Z',
    updated_at:
      typeof row.updated_at === 'string'
        ? row.updated_at
        : typeof row.created_at === 'string'
          ? row.created_at
          : '1970-01-01T00:00:00.000Z',
  };
}

function normalizeIngredient(row) {
  return {
    id: String(row.id),
    recipe_id: String(row.recipe_id),
    base_name: typeof row.base_name === 'string' ? row.base_name : '',
    detail: typeof row.detail === 'string' ? row.detail : null,
    quantity: toNullableNumber(row.quantity),
    unit: typeof row.unit === 'string' ? row.unit : null,
    category: normalizeCategory(row.category),
    sort_order:
      typeof row.sort_order === 'number' && Number.isFinite(row.sort_order)
        ? Math.max(0, Math.round(row.sort_order))
        : 0,
    created_at:
      typeof row.created_at === 'string'
        ? row.created_at
        : '1970-01-01T00:00:00.000Z',
  };
}

function computeDeterministicExportedAt(groups, recipes) {
  let maxMs = -Infinity;
  const candidates = [];
  for (const group of groups) {
    candidates.push(group.updated_at, group.created_at);
  }
  for (const recipe of recipes) {
    candidates.push(recipe.updated_at, recipe.created_at);
  }

  for (const rawTs of candidates) {
    if (typeof rawTs !== 'string' || !rawTs) continue;
    const ms = Date.parse(rawTs);
    if (Number.isFinite(ms) && ms > maxMs) {
      maxMs = ms;
    }
  }

  return Number.isFinite(maxMs)
    ? new Date(maxMs).toISOString()
    : '1970-01-01T00:00:00.000Z';
}

export function buildPerUserBackups({
  groups,
  recipes,
  recipeIngredients,
  recipeGroups,
}) {
  const userIds = new Set();
  const normalizedGroupsByUser = new Map();
  const groupById = new Map();

  for (const rawGroup of groups) {
    if (!rawGroup || typeof rawGroup !== 'object') continue;
    if (typeof rawGroup.user_id !== 'string' || !rawGroup.user_id) continue;
    const group = normalizeGroup(rawGroup);
    userIds.add(group.user_id);
    groupById.set(group.id, group);
    if (!normalizedGroupsByUser.has(group.user_id)) {
      normalizedGroupsByUser.set(group.user_id, []);
    }
    normalizedGroupsByUser.get(group.user_id).push(group);
  }

  const ingredientsByRecipe = new Map();
  for (const rawIng of recipeIngredients) {
    if (!rawIng || typeof rawIng !== 'object') continue;
    if (typeof rawIng.recipe_id !== 'string' || !rawIng.recipe_id) continue;
    const ing = normalizeIngredient(rawIng);
    if (!ingredientsByRecipe.has(ing.recipe_id)) {
      ingredientsByRecipe.set(ing.recipe_id, []);
    }
    ingredientsByRecipe.get(ing.recipe_id).push(ing);
  }

  for (const ingList of ingredientsByRecipe.values()) {
    ingList.sort(
      (a, b) => a.sort_order - b.sort_order || compareStrings(a.id, b.id),
    );
  }

  const groupIdsByRecipe = new Map();
  for (const link of recipeGroups) {
    if (!link || typeof link !== 'object') continue;
    if (typeof link.recipe_id !== 'string' || typeof link.group_id !== 'string') {
      continue;
    }
    if (!groupIdsByRecipe.has(link.recipe_id)) {
      groupIdsByRecipe.set(link.recipe_id, new Set());
    }
    groupIdsByRecipe.get(link.recipe_id).add(link.group_id);
  }

  const recipesByUser = new Map();
  for (const rawRecipe of recipes) {
    if (!rawRecipe || typeof rawRecipe !== 'object') continue;
    if (typeof rawRecipe.user_id !== 'string' || !rawRecipe.user_id) continue;
    const userId = rawRecipe.user_id;
    userIds.add(userId);

    const recipeId = String(rawRecipe.id);
    const linkedGroupIds = groupIdsByRecipe.get(recipeId) ?? new Set();
    const linkedGroups = [];
    for (const gid of linkedGroupIds) {
      const grp = groupById.get(gid);
      if (grp && grp.user_id === userId) {
        linkedGroups.push(grp);
      }
    }
    linkedGroups.sort(
      (a, b) => compareStrings(a.name, b.name) || compareStrings(a.id, b.id),
    );

    const normalizedRecipe = {
      id: recipeId,
      user_id: userId,
      title: typeof rawRecipe.title === 'string' ? rawRecipe.title : '',
      description:
        typeof rawRecipe.description === 'string' ? rawRecipe.description : null,
      servings: toNullableNumber(rawRecipe.servings),
      prep_time_minutes: toNullableInt(rawRecipe.prep_time_minutes),
      cook_time_minutes: toNullableInt(rawRecipe.cook_time_minutes),
      instructions: toStringArray(rawRecipe.instructions),
      notes: typeof rawRecipe.notes === 'string' ? rawRecipe.notes : null,
      external_links: toExternalLinks(rawRecipe.external_links),
      photo_path:
        typeof rawRecipe.photo_path === 'string' ? rawRecipe.photo_path : null,
      source_language:
        typeof rawRecipe.source_language === 'string'
          ? rawRecipe.source_language
          : null,
      is_favorite: Boolean(rawRecipe.is_favorite),
      created_at:
        typeof rawRecipe.created_at === 'string'
          ? rawRecipe.created_at
          : '1970-01-01T00:00:00.000Z',
      updated_at:
        typeof rawRecipe.updated_at === 'string'
          ? rawRecipe.updated_at
          : typeof rawRecipe.created_at === 'string'
            ? rawRecipe.created_at
            : '1970-01-01T00:00:00.000Z',
      ingredients: ingredientsByRecipe.get(recipeId) ?? [],
      groups: linkedGroups,
    };

    if (!recipesByUser.has(userId)) {
      recipesByUser.set(userId, []);
    }
    recipesByUser.get(userId).push(normalizedRecipe);
  }

  const result = new Map();
  const sortedUserIds = Array.from(userIds).sort(compareStrings);
  for (const userId of sortedUserIds) {
    const userGroups = [...(normalizedGroupsByUser.get(userId) ?? [])].sort(
      (a, b) => compareStrings(a.name, b.name) || compareStrings(a.id, b.id),
    );
    const userRecipes = [...(recipesByUser.get(userId) ?? [])].sort((a, b) =>
      compareStrings(a.id, b.id),
    );

    result.set(userId, {
      schema_version: 1,
      exported_at: computeDeterministicExportedAt(userGroups, userRecipes),
      groups: userGroups,
      recipes: userRecipes,
    });
  }

  return result;
}

function sha256Hex(bufferOrString) {
  return crypto.createHash('sha256').update(bufferOrString).digest('hex');
}

async function readExistingPhotosIndex(backupDir) {
  const indexPath = path.join(backupDir, 'photos-index.json');
  try {
    const raw = await fs.readFile(indexPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      parsed.photos &&
      typeof parsed.photos === 'object' &&
      !Array.isArray(parsed.photos)
    ) {
      return parsed.photos;
    }
  } catch {
    // Missing or unreadable previous index simply triggers fresh photo verification.
  }
  return {};
}

async function tryReadReusableLocalPhoto({
  backupDir,
  relPath,
  prevMeta,
  listedOk,
  listedMeta,
  forceRedownload,
}) {
  if (forceRedownload) return null;
  if (!prevMeta || typeof prevMeta !== 'object') return null;
  if (typeof prevMeta.sha256 !== 'string' || !prevMeta.sha256) return null;
  if (typeof prevMeta.size !== 'number' || !Number.isFinite(prevMeta.size)) {
    return null;
  }

  if (listedOk) {
    if (!listedMeta) return null;
    if (
      listedMeta.updated_at &&
      listedMeta.updated_at !== prevMeta.updated_at
    ) {
      return null;
    }
    if (listedMeta.size !== null && listedMeta.size !== prevMeta.size) {
      return null;
    }
  } else if (!IMMUTABLE_PHOTO_PATH_PATTERN.test(relPath)) {
    return null;
  }

  const localPath = path.join(backupDir, 'photos', ...relPath.split('/'));
  try {
    const buffer = await fs.readFile(localPath);
    if (buffer.byteLength !== prevMeta.size) {
      return null;
    }
    const digest = sha256Hex(buffer);
    if (digest !== prevMeta.sha256) {
      return null;
    }
    return buffer;
  } catch {
    return null;
  }
}

async function writeStagedFile(stagingDir, relPosixPath, content, stagedHashes) {
  const targetPath = path.join(stagingDir, ...relPosixPath.split('/'));
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, content);
  const buffer = typeof content === 'string' ? Buffer.from(content, 'utf8') : content;
  stagedHashes.set(relPosixPath, {
    size: buffer.byteLength,
    sha256: sha256Hex(buffer),
  });
}

async function swapDirectoryAtomically(stagingDir, backupDir) {
  const parentDir = path.dirname(backupDir);
  await fs.mkdir(parentDir, { recursive: true });

  let existing = false;
  try {
    await fs.lstat(backupDir);
    existing = true;
  } catch {
    existing = false;
  }

  if (!existing) {
    await fs.rename(stagingDir, backupDir);
    return;
  }

  const previousBackupDir = path.join(
    parentDir,
    `.ricette-backup-old-${crypto.randomUUID()}`,
  );
  await fs.rename(backupDir, previousBackupDir);
  try {
    await fs.rename(stagingDir, backupDir);
  } catch (err) {
    await fs.rename(previousBackupDir, backupDir).catch(() => {});
    throw err;
  }
  await fs.rm(previousBackupDir, { recursive: true, force: true });
}

export async function runSupabaseBackup(options = {}) {
  const requirePrivateRepo = options.requirePrivateRepo ?? true;
  if (requirePrivateRepo && options.repoIsPrivate !== true) {
    throw new Error(
      'Refusing to run backup: target repository must be explicitly verified as private (REPO_IS_PRIVATE=true).',
    );
  }

  const supabaseUrl = normalizeSupabaseUrl(options.supabaseUrl);
  const apiKey = options.apiKey;
  buildSupabaseHeaders(apiKey);

  const backupDir = path.resolve(options.backupDir ?? 'backup');
  const bucket = options.bucket ?? RECIPE_PHOTOS_BUCKET;
  const pageSize = options.pageSize ?? 1000;
  const photoPageSize = options.photoPageSize ?? 100;
  const forceRedownload = Boolean(options.forceRedownload);
  const fetchImpl = options.fetchImpl ?? fetch;
  const logger = options.logger ?? console;

  const tableRows = {};
  const tableCounts = {};
  for (const spec of TABLES) {
    const rows = await fetchAllTableRows({
      supabaseUrl,
      apiKey,
      table: spec.name,
      order: spec.order,
      pageSize,
      fetchImpl,
    });
    tableRows[spec.name] = rows;
    tableCounts[spec.name] = rows.length;
  }

  const listedPhotos = await listBucketPhotoPaths({
    supabaseUrl,
    apiKey,
    bucket,
    pageSize: photoPageSize,
    fetchImpl,
  });

  const allPhotoPaths = new Set(listedPhotos.objects.keys());
  for (const recipe of tableRows.recipes) {
    if (!recipe || typeof recipe !== 'object') continue;
    const safePath = sanitizeRelativeStoragePath(recipe.photo_path);
    if (safePath) {
      allPhotoPaths.add(safePath);
    }
  }

  const sortedPhotoPaths = Array.from(allPhotoPaths).sort(compareStrings);
  const existingPhotosIndex = await readExistingPhotosIndex(backupDir);

  await fs.mkdir(path.dirname(backupDir), { recursive: true });
  const stagingDir = await fs.mkdtemp(
    path.join(path.dirname(backupDir), '.ricette-backup-tmp-'),
  );

  let photosReusedCount = 0;
  let photosDownloadedCount = 0;
  let photosMissingCount = 0;

  try {
    await fs.mkdir(path.join(stagingDir, 'tables'), { recursive: true });
    await fs.mkdir(path.join(stagingDir, 'users'), { recursive: true });
    await fs.mkdir(path.join(stagingDir, 'photos'), { recursive: true });

    const stagedHashes = new Map();

    for (const spec of TABLES) {
      const jsonText = serializeJson(tableRows[spec.name]);
      await writeStagedFile(
        stagingDir,
        `tables/${spec.name}.json`,
        jsonText,
        stagedHashes,
      );
    }

    const perUserBackups = buildPerUserBackups({
      groups: tableRows.groups,
      recipes: tableRows.recipes,
      recipeIngredients: tableRows.recipe_ingredients,
      recipeGroups: tableRows.recipe_groups,
    });

    for (const [userId, backupPayload] of perUserBackups.entries()) {
      const safeUserId = sanitizeRelativeStoragePath(userId);
      if (!safeUserId || safeUserId.includes('/')) {
        throw new Error('Encountered unsafe user identifier during backup.');
      }
      await writeStagedFile(
        stagingDir,
        `users/${safeUserId}/ricette-backup.json`,
        serializeJson(backupPayload),
        stagedHashes,
      );
    }

    const nextPhotosIndex = {};

    for (const relPath of sortedPhotoPaths) {
      const listedMeta = listedPhotos.objects.get(relPath) ?? null;
      const prevMeta = existingPhotosIndex[relPath] ?? null;

      let buffer = await tryReadReusableLocalPhoto({
        backupDir,
        relPath,
        prevMeta,
        listedOk: listedPhotos.ok,
        listedMeta,
        forceRedownload,
      });

      let mimetype =
        listedMeta?.mimetype ??
        (typeof prevMeta?.mimetype === 'string' ? prevMeta.mimetype : null);
      let updatedAt =
        listedMeta?.updated_at ??
        (typeof prevMeta?.updated_at === 'string' ? prevMeta.updated_at : null);

      if (buffer) {
        photosReusedCount += 1;
      } else {
        const downloaded = await downloadBucketPhoto({
          supabaseUrl,
          apiKey,
          bucket,
          objectPath: relPath,
          fetchImpl,
        });

        if (!downloaded.ok) {
          if (listedPhotos.objects.has(relPath)) {
            throw new Error(
              'Listed storage photo could not be downloaded (HTTP 404).',
            );
          }
          photosMissingCount += 1;
          continue;
        }

        buffer = downloaded.buffer;
        mimetype = listedMeta?.mimetype ?? downloaded.contentType ?? mimetype;
        updatedAt = listedMeta?.updated_at ?? updatedAt;
        photosDownloadedCount += 1;
      }

      const photoRelPath = `photos/${relPath}`;
      await writeStagedFile(stagingDir, photoRelPath, buffer, stagedHashes);

      nextPhotosIndex[relPath] = {
        mimetype: mimetype ?? null,
        sha256: sha256Hex(buffer),
        size: buffer.byteLength,
        updated_at: updatedAt ?? null,
      };
    }

    await writeStagedFile(
      stagingDir,
      'photos-index.json',
      serializeJson({
        format_version: 1,
        photos: nextPhotosIndex,
      }),
      stagedHashes,
    );

    const aggregateHasher = crypto.createHash('sha256');
    const sortedStagedRelPaths = Array.from(stagedHashes.keys()).sort(
      compareStrings,
    );
    for (const relPath of sortedStagedRelPaths) {
      const meta = stagedHashes.get(relPath);
      aggregateHasher.update(`${relPath}\0${meta.size}\0${meta.sha256}\n`);
    }
    const contentSha256 = aggregateHasher.digest('hex');

    const manifest = {
      backup_format_version: 1,
      content_sha256: contentSha256,
      photos_count: Object.keys(nextPhotosIndex).length,
      tables: tableCounts,
      users_count: perUserBackups.size,
    };

    await writeStagedFile(
      stagingDir,
      'manifest.json',
      serializeJson(manifest),
      stagedHashes,
    );

    await swapDirectoryAtomically(stagingDir, backupDir);

    const summary = {
      backupDir,
      usersCount: perUserBackups.size,
      tables: tableCounts,
      photosCount: Object.keys(nextPhotosIndex).length,
      photosReusedCount,
      photosDownloadedCount,
      photosMissingCount,
      storageListFallback: !listedPhotos.ok,
      contentSha256,
    };

    logger?.log?.(
      `[backup] Completed: users=${summary.usersCount}, groups=${tableCounts.groups}, recipes=${tableCounts.recipes}, ingredients=${tableCounts.recipe_ingredients}, photos=${summary.photosCount} (reused=${summary.photosReusedCount}, downloaded=${summary.photosDownloadedCount}, missing_refs=${summary.photosMissingCount}).`,
    );

    return summary;
  } finally {
    await fs.rm(stagingDir, { recursive: true, force: true }).catch(() => {});
  }
}

function parseBooleanEnv(rawValue, defaultValue) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return defaultValue;
  }
  const normalized = String(rawValue).trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
    return true;
  }
  if (normalized === 'false' || normalized === '0' || normalized === 'no') {
    return false;
  }
  return defaultValue;
}

const isDirectExecution =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  const requirePrivateRepo = parseBooleanEnv(
    process.env.REQUIRE_PRIVATE_REPO,
    true,
  );
  const repoIsPrivate = parseBooleanEnv(process.env.REPO_IS_PRIVATE, false);
  const forceRedownload = parseBooleanEnv(
    process.env.FORCE_REDOWNLOAD_PHOTOS,
    false,
  );
  const apiKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  runSupabaseBackup({
    supabaseUrl: process.env.SUPABASE_URL,
    apiKey,
    backupDir: process.env.BACKUP_DIR || 'backup',
    requirePrivateRepo,
    repoIsPrivate,
    forceRedownload,
  }).catch((err) => {
    const safeMessage =
      err instanceof Error ? err.message : 'Supabase backup failed.';
    console.error(`[backup] Error: ${safeMessage}`);
    process.exitCode = 1;
  });
}
