import type { Group, RecipeWithRelations } from '../types/recipe';
import type { Locale } from './i18n';

const DB_NAME = 'ricette_offline_cache_v1';
const DB_VERSION = 1;
const SNAPSHOTS_STORE = 'snapshots';
const PHOTOS_STORE = 'photos';
const MAX_CACHED_PHOTOS = 100;

export interface OfflineLibrarySnapshot {
  userId: string;
  recipes: RecipeWithRelations[];
  groups: Group[];
  cachedAt: string;
}

interface OfflinePhotoEntry {
  photoPath: string;
  userId: string;
  blob: Blob;
  cachedAt: string;
}

export function normalizeOfflineRecipes(
  recipes: RecipeWithRelations[],
): RecipeWithRelations[] {
  return recipes.map((recipe) => ({
    ...recipe,
    is_favorite: Boolean(recipe.is_favorite),
  }));
}

export function isIndexedDbAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}

function isDirectUrl(path: string): boolean {
  return (
    path.startsWith('data:') ||
    path.startsWith('blob:') ||
    path.startsWith('http://') ||
    path.startsWith('https://')
  );
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(SNAPSHOTS_STORE)) {
          db.createObjectStore(SNAPSHOTS_STORE, { keyPath: 'userId' });
        }
        if (!db.objectStoreNames.contains(PHOTOS_STORE)) {
          const photoStore = db.createObjectStore(PHOTOS_STORE, {
            keyPath: 'photoPath',
          });
          photoStore.createIndex('by_user', 'userId', { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function withDatabase<T>(
  work: (db: IDBDatabase) => Promise<T>,
  fallback: T,
): Promise<T> {
  const db = await openCacheDb();
  if (!db) return fallback;
  try {
    return await work(db);
  } catch {
    return fallback;
  } finally {
    try {
      db.close();
    } catch {
      // Ignore close errors
    }
  }
}

function runRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IDB request failed'));
  });
}

function waitTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IDB transaction aborted'));
  });
}

export async function readOfflineSnapshot(
  userId: string,
): Promise<OfflineLibrarySnapshot | null> {
  if (!userId) return null;
  return withDatabase<OfflineLibrarySnapshot | null>(async (db) => {
    const tx = db.transaction(SNAPSHOTS_STORE, 'readonly');
    const store = tx.objectStore(SNAPSHOTS_STORE);
    const result = (await runRequest(
      store.get(userId),
    )) as OfflineLibrarySnapshot | undefined;
    if (
      !result ||
      !Array.isArray(result.recipes) ||
      !Array.isArray(result.groups) ||
      typeof result.cachedAt !== 'string'
    ) {
      return null;
    }
    return {
      ...result,
      recipes: normalizeOfflineRecipes(result.recipes),
    };
  }, null);
}

export async function hasOfflineSnapshot(userId: string): Promise<boolean> {
  const snapshot = await readOfflineSnapshot(userId);
  return snapshot !== null;
}

export async function writeOfflineSnapshot(
  userId: string,
  recipes: RecipeWithRelations[],
  groups: Group[],
): Promise<string | null> {
  if (!userId) return null;
  const cachedAt = new Date().toISOString();
  const ok = await withDatabase<boolean>(async (db) => {
    const tx = db.transaction(SNAPSHOTS_STORE, 'readwrite');
    const store = tx.objectStore(SNAPSHOTS_STORE);
    const payload: OfflineLibrarySnapshot = {
      userId,
      recipes,
      groups,
      cachedAt,
    };
    store.put(payload);
    await waitTransaction(tx);
    return true;
  }, false);

  return ok ? cachedAt : null;
}

export async function cacheOfflinePhotos(
  userId: string,
  photoUrls: Record<string, string>,
): Promise<void> {
  if (!userId || !isIndexedDbAvailable() || typeof fetch !== 'function') {
    return;
  }

  const entries = Object.entries(photoUrls)
    .filter(([path, url]) => path && url && !isDirectUrl(path))
    .slice(0, MAX_CACHED_PHOTOS);

  if (entries.length === 0) return;

  const existingPaths = await withDatabase<Set<string>>(async (db) => {
    const tx = db.transaction(PHOTOS_STORE, 'readonly');
    const index = tx.objectStore(PHOTOS_STORE).index('by_user');
    const keys = (await runRequest(
      index.getAllKeys(IDBKeyRange.only(userId)),
    )) as IDBValidKey[];
    return new Set(keys.filter((k): k is string => typeof k === 'string'));
  }, new Set());

  const missing = entries.filter(([path]) => !existingPaths.has(path));
  if (missing.length === 0) return;

  const fetched: OfflinePhotoEntry[] = [];
  const cachedAt = new Date().toISOString();

  for (const [photoPath, signedUrl] of missing) {
    try {
      const response = await fetch(signedUrl);
      if (!response.ok) continue;
      const blob = await response.blob();
      if (blob.size === 0) continue;
      fetched.push({
        photoPath,
        userId,
        blob,
        cachedAt,
      });
    } catch {
      // Ignore individual photo download failures
    }
  }

  if (fetched.length === 0) return;

  await withDatabase<void>(async (db) => {
    const tx = db.transaction(PHOTOS_STORE, 'readwrite');
    const store = tx.objectStore(PHOTOS_STORE);
    for (const item of fetched) {
      store.put(item);
    }
    await waitTransaction(tx);
  }, undefined);
}

export async function readOfflinePhotoUrls(
  userId: string,
  photoPaths: string[],
): Promise<{ urls: Record<string, string>; revokeAll: () => void }> {
  const empty = {
    urls: {},
    revokeAll: () => {},
  };

  if (
    !userId ||
    photoPaths.length === 0 ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return empty;
  }

  const targetPaths = Array.from(
    new Set(photoPaths.map((p) => p.trim()).filter((p) => p && !isDirectUrl(p))),
  );
  if (targetPaths.length === 0) return empty;

  const entries = await withDatabase<OfflinePhotoEntry[]>(async (db) => {
    const tx = db.transaction(PHOTOS_STORE, 'readonly');
    const store = tx.objectStore(PHOTOS_STORE);
    const results = await Promise.all(
      targetPaths.map((path) =>
        runRequest(store.get(path)).catch(() => undefined),
      ),
    );
    return results.filter(
      (entry): entry is OfflinePhotoEntry =>
        Boolean(entry) &&
        typeof (entry as OfflinePhotoEntry).userId === 'string' &&
        (entry as OfflinePhotoEntry).userId === userId &&
        (entry as OfflinePhotoEntry).blob instanceof Blob,
    );
  }, []);

  const urls: Record<string, string> = {};
  const createdUrls: string[] = [];

  for (const entry of entries) {
    try {
      const objectUrl = URL.createObjectURL(entry.blob);
      urls[entry.photoPath] = objectUrl;
      createdUrls.push(objectUrl);
    } catch {
      // Ignore object URL errors
    }
  }

  return {
    urls,
    revokeAll: () => {
      for (const objectUrl of createdUrls) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // Ignore revoke errors
        }
      }
    },
  };
}

export async function pruneUnusedOfflinePhotos(
  userId: string,
  activePhotoPaths: string[],
): Promise<void> {
  if (!userId) return;
  const activeSet = new Set(activePhotoPaths.map((p) => p.trim()).filter(Boolean));

  await withDatabase<void>(async (db) => {
    const tx = db.transaction(PHOTOS_STORE, 'readwrite');
    const index = tx.objectStore(PHOTOS_STORE).index('by_user');

    await new Promise<void>((resolve, reject) => {
      const req = index.openCursor(IDBKeyRange.only(userId));
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve();
          return;
        }
        const entry = cursor.value as OfflinePhotoEntry | undefined;
        if (entry && !activeSet.has(entry.photoPath)) {
          cursor.delete();
        }
        cursor.continue();
      };
      req.onerror = () => reject(req.error ?? new Error('Cursor failed'));
    });

    await waitTransaction(tx);
  }, undefined);
}

export async function clearOfflineCacheForUser(userId: string): Promise<void> {
  if (!userId) return;
  await withDatabase<void>(async (db) => {
    const tx = db.transaction([SNAPSHOTS_STORE, PHOTOS_STORE], 'readwrite');
    tx.objectStore(SNAPSHOTS_STORE).delete(userId);

    const index = tx.objectStore(PHOTOS_STORE).index('by_user');
    await new Promise<void>((resolve, reject) => {
      const req = index.openCursor(IDBKeyRange.only(userId));
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve();
          return;
        }
        cursor.delete();
        cursor.continue();
      };
      req.onerror = () => reject(req.error ?? new Error('Cursor failed'));
    });

    await waitTransaction(tx);
  }, undefined);
}

export function formatCachedTimestamp(
  iso: string | null,
  now: Date = new Date(),
  locale: Locale = 'en',
): string {
  const isIt = locale === 'it';
  if (!iso) return isIt ? 'data sconosciuta' : 'unknown time';
  const parsed = new Date(iso);
  const timeMs = parsed.getTime();
  if (Number.isNaN(timeMs)) return isIt ? 'data sconosciuta' : 'unknown time';

  const diffSeconds = Math.max(0, Math.floor((now.getTime() - timeMs) / 1000));
  if (diffSeconds < 60) {
    return isIt ? 'poco fa' : 'just now';
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return isIt ? `${diffMinutes}m fa` : `${diffMinutes}m ago`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return isIt ? `${diffHours}h fa` : `${diffHours}h ago`;
  }
  return parsed.toLocaleDateString(isIt ? 'it-IT' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}
