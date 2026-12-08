import { describe, expect, it } from 'vitest';
import type { RecipeWithRelations } from '../types/recipe';
import {
  clearOfflineCacheForUser,
  formatCachedTimestamp,
  hasOfflineSnapshot,
  isIndexedDbAvailable,
  normalizeOfflineRecipes,
  readOfflinePhotoUrls,
  readOfflineSnapshot,
  writeOfflineSnapshot,
} from './offlineCache';

describe('offlineCache', () => {
  it('formats cached timestamps across relative and calendar windows in EN and IT', () => {
    const now = new Date('2026-12-08T15:00:00.000Z');
    expect(formatCachedTimestamp(null, now)).toBe('unknown time');
    expect(formatCachedTimestamp('not-a-date', now)).toBe('unknown time');
    expect(formatCachedTimestamp('2026-12-08T14:59:35.000Z', now)).toBe(
      'just now',
    );
    expect(formatCachedTimestamp('2026-12-08T14:48:00.000Z', now)).toBe(
      '12m ago',
    );
    expect(formatCachedTimestamp('2026-12-08T12:00:00.000Z', now)).toBe(
      '3h ago',
    );
    expect(formatCachedTimestamp('2026-12-05T10:00:00.000Z', now)).toBe(
      'Dec 5',
    );

    expect(formatCachedTimestamp(null, now, 'it')).toBe('data sconosciuta');
    expect(formatCachedTimestamp('2026-12-08T14:59:35.000Z', now, 'it')).toBe(
      'poco fa',
    );
    expect(formatCachedTimestamp('2026-12-08T14:48:00.000Z', now, 'it')).toBe(
      '12m fa',
    );
    expect(formatCachedTimestamp('2026-12-08T12:00:00.000Z', now, 'it')).toBe(
      '3h fa',
    );
  });

  it('defaults missing is_favorite to false when normalizing legacy cached snapshots', () => {
    const legacyRecipes = [
      {
        id: 'r-1',
        user_id: 'u-1',
        title: 'Legacy Cached',
        description: null,
        servings: 2,
        prep_time_minutes: 5,
        cook_time_minutes: 10,
        instructions: [],
        notes: null,
        external_links: [],
        photo_path: null,
        source_language: 'it',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
        ingredients: [],
        groups: [],
      },
      {
        id: 'r-2',
        user_id: 'u-1',
        title: 'Favorited Cached',
        description: null,
        servings: 2,
        prep_time_minutes: 5,
        cook_time_minutes: 10,
        instructions: [],
        notes: null,
        external_links: [],
        photo_path: null,
        source_language: 'en',
        is_favorite: true,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
        ingredients: [],
        groups: [],
      },
    ] as unknown as RecipeWithRelations[];

    const normalized = normalizeOfflineRecipes(legacyRecipes);
    expect(normalized[0].is_favorite).toBe(false);
    expect(normalized[1].is_favorite).toBe(true);
  });

  it('degrades gracefully when IndexedDB is unavailable in Node environments', async () => {
    expect(isIndexedDbAvailable()).toBe(false);
    await expect(readOfflineSnapshot('user-1')).resolves.toBeNull();
    await expect(hasOfflineSnapshot('user-1')).resolves.toBe(false);
    await expect(writeOfflineSnapshot('user-1', [], [])).resolves.toBeNull();
    const photoResult = await readOfflinePhotoUrls('user-1', ['user-1/a.webp']);
    expect(photoResult.urls).toEqual({});
    expect(() => photoResult.revokeAll()).not.toThrow();
    await expect(clearOfflineCacheForUser('user-1')).resolves.toBeUndefined();
  });
});
