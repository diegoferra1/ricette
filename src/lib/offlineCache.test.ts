import { describe, expect, it } from 'vitest';
import {
  clearOfflineCacheForUser,
  formatCachedTimestamp,
  hasOfflineSnapshot,
  isIndexedDbAvailable,
  readOfflinePhotoUrls,
  readOfflineSnapshot,
  writeOfflineSnapshot,
} from './offlineCache';

describe('offlineCache', () => {
  it('formats cached timestamps across relative and calendar windows', () => {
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
