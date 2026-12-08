import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { parseBackupJson } from '../src/lib/backupImport';
import {
  buildPerUserBackups,
  buildSupabaseHeaders,
  fetchAllTableRows,
  normalizeSupabaseUrl,
  runSupabaseBackup,
  sanitizeRelativeStoragePath,
} from './supabaseBackup.mjs';

const tempRoots: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ricette-backup-test-'));
  tempRoots.push(dir);
  return dir;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function bytesResponse(bytes: Uint8Array, contentType = 'image/webp'): Response {
  return new Response(Buffer.from(bytes), {
    status: 200,
    headers: { 'Content-Type': contentType },
  });
}

afterEach(async () => {
  while (tempRoots.length > 0) {
    const dir = tempRoots.pop();
    if (dir) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }
});

describe('normalizeSupabaseUrl', () => {
  it('accepts HTTPS URLs and strips trailing slashes', () => {
    expect(normalizeSupabaseUrl(' https://abcxyz.supabase.co/// ')).toBe(
      'https://abcxyz.supabase.co',
    );
  });

  it('allows localhost and 127.0.0.1 HTTP URLs for local testing', () => {
    expect(normalizeSupabaseUrl('http://127.0.0.1:54321/')).toBe(
      'http://127.0.0.1:54321',
    );
    expect(normalizeSupabaseUrl('http://localhost:54321')).toBe(
      'http://localhost:54321',
    );
  });

  it('rejects non-HTTPS remote URLs, query params, and embedded credentials', () => {
    expect(() => normalizeSupabaseUrl('http://example.supabase.co')).toThrow(
      /HTTPS/i,
    );
    expect(() =>
      normalizeSupabaseUrl('https://user:pass@example.supabase.co'),
    ).toThrow(/credentials/i);
    expect(() =>
      normalizeSupabaseUrl('https://example.supabase.co?foo=bar'),
    ).toThrow(/query/i);
  });
});

describe('buildSupabaseHeaders', () => {
  it('sends only apikey and non-browser User-Agent for new sb_secret_ keys (omits Authorization)', () => {
    const headers = buildSupabaseHeaders('sb_secret_test_1234567890');
    expect(headers).toEqual({
      apikey: 'sb_secret_test_1234567890',
      'User-Agent': 'ricette-backup/1.0',
    });
    expect('Authorization' in headers).toBe(false);
  });

  it('sends both apikey and Authorization Bearer for legacy JWT service_role keys', () => {
    const legacyJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.sig';
    const headers = buildSupabaseHeaders(legacyJwt);
    expect(headers).toEqual({
      apikey: legacyJwt,
      Authorization: `Bearer ${legacyJwt}`,
      'User-Agent': 'ricette-backup/1.0',
    });
  });

  it('rejects sb_publishable_ and empty keys', () => {
    expect(() => buildSupabaseHeaders('sb_publishable_abc123')).toThrow(
      /Publishable keys/i,
    );
    expect(() => buildSupabaseHeaders('   ')).toThrow(/Missing/i);
  });
});

describe('sanitizeRelativeStoragePath', () => {
  it('accepts safe relative photo paths and rejects traversal or external URLs', () => {
    expect(
      sanitizeRelativeStoragePath('user-1/recipe-1-1700000000000.webp'),
    ).toBe('user-1/recipe-1-1700000000000.webp');
    expect(sanitizeRelativeStoragePath('../etc/passwd')).toBeNull();
    expect(sanitizeRelativeStoragePath('user-1/../secret.webp')).toBeNull();
    expect(sanitizeRelativeStoragePath('/etc/passwd')).toBeNull();
    expect(sanitizeRelativeStoragePath('user-1\\photo.webp')).toBeNull();
    expect(sanitizeRelativeStoragePath('https://evil.example/photo.webp')).toBeNull();
    expect(sanitizeRelativeStoragePath('data:image/png;base64,AAA')).toBeNull();
    expect(sanitizeRelativeStoragePath('')).toBeNull();
  });
});

describe('fetchAllTableRows', () => {
  it('paginates across multiple pages with redirect=error and throws sanitized HTTP errors', async () => {
    const requests: Array<{ url: string; redirect: RequestRedirect | undefined }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      requests.push({ url, redirect: init?.redirect });
      const parsed = new URL(url);
      const offset = Number(parsed.searchParams.get('offset'));
      if (offset === 0) {
        return jsonResponse([{ id: '1' }, { id: '2' }]);
      }
      if (offset === 2) {
        return jsonResponse([{ id: '3' }, { id: '4' }]);
      }
      return jsonResponse([{ id: '5' }]);
    };

    const rows = await fetchAllTableRows({
      supabaseUrl: 'https://proj.supabase.co',
      apiKey: 'sb_secret_secretvalue_never_log',
      table: 'recipes',
      order: 'id.asc',
      pageSize: 2,
      fetchImpl: mockFetch,
    });

    expect(rows.map((r: { id: string }) => r.id)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
    ]);
    expect(requests).toHaveLength(3);
    expect(requests.every((r) => r.redirect === 'error')).toBe(true);

    const errorFetch: typeof fetch = async () =>
      new Response('SENSITIVE_DB_INTERNAL_ROW_OR_KEY sb_secret_secretvalue', {
        status: 500,
      });

    await expect(
      fetchAllTableRows({
        supabaseUrl: 'https://proj.supabase.co',
        apiKey: 'sb_secret_secretvalue',
        table: 'recipes',
        order: 'id.asc',
        fetchImpl: errorFetch,
      }),
    ).rejects.toThrow('Supabase table export failed for "recipes" (HTTP 500).');
  });
});

describe('runSupabaseBackup end-to-end', () => {
  interface MockDbState {
    groups: Array<Record<string, unknown>>;
    recipes: Array<Record<string, unknown>>;
    recipe_ingredients: Array<Record<string, unknown>>;
    recipe_groups: Array<Record<string, unknown>>;
    share_links: Array<Record<string, unknown>>;
    storageObjects: Map<
      string,
      { bytes: Uint8Array; updated_at: string; mimetype: string }
    >;
    failStorageListWith400?: boolean;
    failTable?: string;
  }

  function createMockSupabaseFetch(state: MockDbState) {
    const calls: Array<{ method: string; url: string; headers: Headers }> = [];

    const fetchImpl: typeof fetch = async (input, init) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      const parsed = new URL(urlStr);
      const headers = new Headers(init?.headers);
      const method = (init?.method ?? 'GET').toUpperCase();
      calls.push({ method, url: urlStr, headers });

      expect(init?.redirect).toBe('error');

      if (parsed.pathname.startsWith('/rest/v1/')) {
        const table = decodeURIComponent(parsed.pathname.slice('/rest/v1/'.length));
        if (state.failTable === table) {
          return new Response('SECRET_RECIPE_ERROR_BODY', { status: 503 });
        }
        const rowsMap: Record<string, Array<Record<string, unknown>>> = {
          groups: state.groups,
          recipes: state.recipes,
          recipe_ingredients: state.recipe_ingredients,
          recipe_groups: state.recipe_groups,
          share_links: state.share_links,
        };
        const rows = rowsMap[table] ?? [];
        const offset = Number(parsed.searchParams.get('offset') ?? '0');
        const limit = Number(parsed.searchParams.get('limit') ?? '1000');
        return jsonResponse(rows.slice(offset, offset + limit));
      }

      if (parsed.pathname === '/storage/v1/object/list/recipe-photos') {
        if (state.failStorageListWith400) {
          return new Response('Bad Request', { status: 400 });
        }
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          prefix?: string;
          limit?: number;
          offset?: number;
        };
        const prefix = body.prefix ?? '';
        const folderEntries = new Map<string, Record<string, unknown>>();
        for (const [objPath, meta] of state.storageObjects.entries()) {
          if (prefix) {
            if (!objPath.startsWith(`${prefix}/`)) continue;
            const remainder = objPath.slice(prefix.length + 1);
            if (!remainder.includes('/')) {
              folderEntries.set(remainder, {
                id: `obj-${objPath}`,
                name: remainder,
                updated_at: meta.updated_at,
                metadata: { size: meta.bytes.byteLength, mimetype: meta.mimetype },
              });
            } else {
              const childFolder = remainder.split('/')[0];
              if (!folderEntries.has(childFolder)) {
                folderEntries.set(childFolder, {
                  id: null,
                  name: childFolder,
                  updated_at: null,
                  metadata: null,
                });
              }
            }
          } else {
            const firstSegment = objPath.split('/')[0];
            if (objPath.includes('/')) {
              if (!folderEntries.has(firstSegment)) {
                folderEntries.set(firstSegment, {
                  id: null,
                  name: firstSegment,
                  updated_at: null,
                  metadata: null,
                });
              }
            } else {
              folderEntries.set(firstSegment, {
                id: `obj-${objPath}`,
                name: firstSegment,
                updated_at: meta.updated_at,
                metadata: { size: meta.bytes.byteLength, mimetype: meta.mimetype },
              });
            }
          }
        }
        const sorted = Array.from(folderEntries.values());
        const offset = body.offset ?? 0;
        const limit = body.limit ?? 100;
        return jsonResponse(sorted.slice(offset, offset + limit));
      }

      if (parsed.pathname.startsWith('/storage/v1/object/recipe-photos/')) {
        const encodedObjPath = parsed.pathname.slice(
          '/storage/v1/object/recipe-photos/'.length,
        );
        const objPath = encodedObjPath
          .split('/')
          .map((s) => decodeURIComponent(s))
          .join('/');
        const item = state.storageObjects.get(objPath);
        if (!item) {
          return new Response(
            JSON.stringify({ statusCode: '404', error: 'not_found' }),
            { status: 404 },
          );
        }
        return bytesResponse(item.bytes, item.mimetype);
      }

      return new Response('Not Found', { status: 404 });
    };

    return { fetchImpl, calls };
  }

  it('refuses to run when requirePrivateRepo is true and repoIsPrivate is false', async () => {
    const tmpDir = await makeTempDir();
    let fetchCalled = false;
    const mockFetch: typeof fetch = async () => {
      fetchCalled = true;
      return jsonResponse([]);
    };

    await expect(
      runSupabaseBackup({
        supabaseUrl: 'https://proj.supabase.co',
        apiKey: 'sb_secret_supersecret_key',
        backupDir: path.join(tmpDir, 'backup'),
        requirePrivateRepo: true,
        repoIsPrivate: false,
        fetchImpl: mockFetch,
      }),
    ).rejects.toThrow(/private/i);
    expect(fetchCalled).toBe(false);
  });

  it('exports tables, app-restorable v1 per-user backups, incremental photos, and deterministic manifests without exposing data in logs', async () => {
    const tmpDir = await makeTempDir();
    const backupDir = path.join(tmpDir, 'backup');
    const photo1 = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x01, 0x02]);
    const photo2 = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x03, 0x04, 0x05]);

    const state: MockDbState = {
      groups: [
        {
          id: 'g-1',
          user_id: 'user-alpha',
          name: 'Italian Classics',
          description: 'Family dishes',
          color: '#C25934',
          created_at: '2026-10-01T10:00:00.000Z',
          updated_at: '2026-10-02T10:00:00.000Z',
        },
        {
          id: 'g-2',
          user_id: 'user-beta',
          name: 'Desserts',
          description: null,
          color: '#4A6B4E',
          created_at: '2026-10-05T10:00:00.000Z',
          updated_at: '2026-10-05T10:00:00.000Z',
        },
      ],
      recipes: [
        {
          id: 'r-1',
          user_id: 'user-alpha',
          title: 'Secret Family Carbonara',
          description: 'Creamy roman pasta',
          servings: '4.00',
          prep_time_minutes: 10,
          cook_time_minutes: 15,
          instructions: ['Boil salted pasta water.', 'Toss off heat.'],
          notes: 'Private family secret note',
          external_links: [
            { label: 'Video', url: 'https://example.com/carbonara' },
          ],
          photo_path: 'user-alpha/r-1-1700000000000.webp',
          source_language: 'en',
          is_favorite: true,
          created_at: '2026-10-01T12:00:00.000Z',
          updated_at: '2026-11-01T08:30:00.000Z',
        },
        {
          id: 'r-2',
          user_id: 'user-beta',
          title: 'Tiramisu',
          description: null,
          servings: 6,
          prep_time_minutes: 30,
          cook_time_minutes: 0,
          instructions: ['Layer savoiardi and mascarpone.'],
          notes: null,
          external_links: [],
          photo_path: 'user-beta/r-2-1700000000001.webp',
          source_language: 'it',
          is_favorite: false,
          created_at: '2026-10-06T12:00:00.000Z',
          updated_at: '2026-10-06T12:00:00.000Z',
        },
      ],
      recipe_ingredients: [
        {
          id: 'i-2',
          recipe_id: 'r-1',
          base_name: 'guanciale',
          detail: 'diced',
          quantity: '150.000',
          unit: 'g',
          category: 'meat_seafood',
          sort_order: 1,
          created_at: '2026-10-01T12:00:00.000Z',
        },
        {
          id: 'i-1',
          recipe_id: 'r-1',
          base_name: 'rigatoni',
          detail: null,
          quantity: 400,
          unit: 'g',
          category: 'pantry',
          sort_order: 0,
          created_at: '2026-10-01T12:00:00.000Z',
        },
      ],
      recipe_groups: [{ recipe_id: 'r-1', group_id: 'g-1' }],
      share_links: [
        {
          id: 's-1',
          user_id: 'user-alpha',
          token: 'SECRET_SHARE_TOKEN_999',
          resource_type: 'recipe',
          recipe_id: 'r-1',
          group_id: null,
          allow_copy: true,
          created_at: '2026-10-02T12:00:00.000Z',
          expires_at: null,
        },
      ],
      storageObjects: new Map([
        [
          'user-alpha/r-1-1700000000000.webp',
          {
            bytes: photo1,
            updated_at: '2026-11-01T08:30:00.000Z',
            mimetype: 'image/webp',
          },
        ],
        [
          'user-beta/r-2-1700000000001.webp',
          {
            bytes: photo2,
            updated_at: '2026-10-06T12:00:00.000Z',
            mimetype: 'image/webp',
          },
        ],
      ]),
    };

    const logs: string[] = [];
    const logger = {
      log: (msg: string) => logs.push(msg),
    };

    const run1Mock = createMockSupabaseFetch(state);
    const summary1 = await runSupabaseBackup({
      supabaseUrl: 'https://proj.supabase.co',
      apiKey: 'sb_secret_supersecret_key_value',
      backupDir,
      requirePrivateRepo: true,
      repoIsPrivate: true,
      fetchImpl: run1Mock.fetchImpl,
      logger,
    });

    expect(summary1.usersCount).toBe(2);
    expect(summary1.photosCount).toBe(2);
    expect(summary1.photosDownloadedCount).toBe(2);
    expect(summary1.photosReusedCount).toBe(0);

    // Every request must send apikey header without Authorization Bearer for sb_secret_ keys.
    expect(
      run1Mock.calls.every(
        (c) =>
          c.headers.get('apikey') === 'sb_secret_supersecret_key_value' &&
          !c.headers.has('Authorization') &&
          c.headers.get('User-Agent') === 'ricette-backup/1.0',
      ),
    ).toBe(true);

    // Per-user export must be directly parseable by the app's parseBackupJson().
    const alphaRaw = await fs.readFile(
      path.join(backupDir, 'users', 'user-alpha', 'ricette-backup.json'),
      'utf8',
    );
    const parsedAlpha = parseBackupJson(alphaRaw);
    expect(parsedAlpha.ok).toBe(true);
    if (parsedAlpha.ok) {
      expect(parsedAlpha.data.exportedAt).toBe('2026-11-01T08:30:00.000Z');
      expect(parsedAlpha.data.groups).toHaveLength(1);
      expect(parsedAlpha.data.recipes).toHaveLength(1);
      expect(parsedAlpha.data.recipes[0].title).toBe('Secret Family Carbonara');
      expect(parsedAlpha.data.recipes[0].is_favorite).toBe(true);
      expect(parsedAlpha.data.recipes[0].servings).toBe(4);
      expect(parsedAlpha.data.recipes[0].hadPhoto).toBe(true);
      expect(parsedAlpha.data.recipes[0].ingredients.map((i) => i.base_name)).toEqual([
        'rigatoni',
        'guanciale',
      ]);
    }

    // Verify photos were saved to disk with exact bytes.
    const savedPhoto1 = await fs.readFile(
      path.join(backupDir, 'photos', 'user-alpha', 'r-1-1700000000000.webp'),
    );
    expect(Buffer.from(savedPhoto1).equals(Buffer.from(photo1))).toBe(true);

    const manifest1Raw = await fs.readFile(
      path.join(backupDir, 'manifest.json'),
      'utf8',
    );

    // Logs must never contain user data, secrets, share tokens, or user IDs.
    const joinedLogs = logs.join('\n');
    expect(joinedLogs).not.toContain('Secret Family Carbonara');
    expect(joinedLogs).not.toContain('Private family secret note');
    expect(joinedLogs).not.toContain('SECRET_SHARE_TOKEN_999');
    expect(joinedLogs).not.toContain('sb_secret_supersecret_key_value');
    expect(joinedLogs).not.toContain('user-alpha');

    // Run 2 with identical DB & storage: 0 photo downloads, byte-for-byte identical manifest!
    const run2Mock = createMockSupabaseFetch(state);
    const summary2 = await runSupabaseBackup({
      supabaseUrl: 'https://proj.supabase.co',
      apiKey: 'sb_secret_supersecret_key_value',
      backupDir,
      requirePrivateRepo: true,
      repoIsPrivate: true,
      fetchImpl: run2Mock.fetchImpl,
      logger,
    });

    expect(summary2.photosDownloadedCount).toBe(0);
    expect(summary2.photosReusedCount).toBe(2);
    expect(summary2.contentSha256).toBe(summary1.contentSha256);
    const downloadCallsRun2 = run2Mock.calls.filter(
      (c) =>
        c.method === 'GET' &&
        c.url.includes('/storage/v1/object/recipe-photos/'),
    );
    expect(downloadCallsRun2).toHaveLength(0);

    const manifest2Raw = await fs.readFile(
      path.join(backupDir, 'manifest.json'),
      'utf8',
    );
    expect(manifest2Raw).toBe(manifest1Raw);

    // Run 3: Delete user-beta's recipe & photo, verify clean pruning!
    state.recipes = state.recipes.filter((r) => r.id !== 'r-2');
    state.storageObjects.delete('user-beta/r-2-1700000000001.webp');

    const run3Mock = createMockSupabaseFetch(state);
    const summary3 = await runSupabaseBackup({
      supabaseUrl: 'https://proj.supabase.co',
      apiKey: 'sb_secret_supersecret_key_value',
      backupDir,
      requirePrivateRepo: true,
      repoIsPrivate: true,
      fetchImpl: run3Mock.fetchImpl,
      logger,
    });

    expect(summary3.photosCount).toBe(1);
    expect(summary3.contentSha256).not.toBe(summary1.contentSha256);
    await expect(
      fs.access(
        path.join(backupDir, 'photos', 'user-beta', 'r-2-1700000000001.webp'),
      ),
    ).rejects.toThrow();

    // Run 4: Transient failure preserves existing backup untouched (atomic staging)!
    state.failTable = 'share_links';
    const failMock = createMockSupabaseFetch(state);
    await expect(
      runSupabaseBackup({
        supabaseUrl: 'https://proj.supabase.co',
        apiKey: 'sb_secret_supersecret_key_value',
        backupDir,
        requirePrivateRepo: true,
        repoIsPrivate: true,
        fetchImpl: failMock.fetchImpl,
        logger,
      }),
    ).rejects.toThrow('Supabase table export failed for "share_links" (HTTP 503).');

    const stillPresentAlpha = await fs.readFile(
      path.join(backupDir, 'users', 'user-alpha', 'ricette-backup.json'),
      'utf8',
    );
    expect(stillPresentAlpha).toBe(alphaRaw);
  });

  it('falls back to recipe photo_path references when storage bucket listing returns 400', async () => {
    const tmpDir = await makeTempDir();
    const backupDir = path.join(tmpDir, 'backup');
    const photoBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x99]);

    const state: MockDbState = {
      groups: [],
      recipes: [
        {
          id: 'r-1',
          user_id: 'u-1',
          title: 'Fallback Pasta',
          description: null,
          servings: 2,
          prep_time_minutes: 5,
          cook_time_minutes: 10,
          instructions: ['Cook pasta.'],
          notes: null,
          external_links: [],
          photo_path: 'u-1/r-1-1700000000009.webp',
          source_language: 'en',
          is_favorite: false,
          created_at: '2026-10-01T00:00:00.000Z',
          updated_at: '2026-10-01T00:00:00.000Z',
        },
        {
          id: 'r-2',
          user_id: 'u-1',
          title: 'Missing Orphan Photo Pasta',
          description: null,
          servings: 2,
          prep_time_minutes: 5,
          cook_time_minutes: 10,
          instructions: ['Cook pasta.'],
          notes: null,
          external_links: [],
          photo_path: 'u-1/missing-1700000000010.webp',
          source_language: 'en',
          is_favorite: false,
          created_at: '2026-10-01T00:00:00.000Z',
          updated_at: '2026-10-01T00:00:00.000Z',
        },
        {
          id: 'r-3',
          user_id: 'u-1',
          title: 'External URL Photo Pasta',
          description: null,
          servings: 2,
          prep_time_minutes: 5,
          cook_time_minutes: 10,
          instructions: ['Cook pasta.'],
          notes: null,
          external_links: [],
          photo_path: 'https://cdn.example/external.webp',
          source_language: 'en',
          is_favorite: false,
          created_at: '2026-10-01T00:00:00.000Z',
          updated_at: '2026-10-01T00:00:00.000Z',
        },
      ],
      recipe_ingredients: [],
      recipe_groups: [],
      share_links: [],
      storageObjects: new Map([
        [
          'u-1/r-1-1700000000009.webp',
          {
            bytes: photoBytes,
            updated_at: '2026-10-01T00:00:00.000Z',
            mimetype: 'image/webp',
          },
        ],
      ]),
      failStorageListWith400: true,
    };

    const { fetchImpl, calls } = createMockSupabaseFetch(state);
    const summary = await runSupabaseBackup({
      supabaseUrl: 'https://proj.supabase.co',
      apiKey: 'sb_secret_fallback_test',
      backupDir,
      requirePrivateRepo: true,
      repoIsPrivate: true,
      fetchImpl,
      logger: { log: () => {} },
    });

    expect(summary.storageListFallback).toBe(true);
    expect(summary.photosCount).toBe(1);
    expect(summary.photosDownloadedCount).toBe(1);
    expect(summary.photosMissingCount).toBe(1);
    expect(calls.some((c) => c.url.includes('cdn.example'))).toBe(false);

    const saved = await fs.readFile(
      path.join(backupDir, 'photos', 'u-1', 'r-1-1700000000009.webp'),
    );
    expect(Buffer.from(saved).equals(Buffer.from(photoBytes))).toBe(true);
  });

  it('produces deterministic per-user backups sorted cleanly', () => {
    const perUser = buildPerUserBackups({
      groups: [
        {
          id: 'g-2',
          user_id: 'u-1',
          name: 'Weeknight',
          description: null,
          color: null,
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'g-1',
          user_id: 'u-1',
          name: 'Appetizers',
          description: null,
          color: null,
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-02T00:00:00.000Z',
        },
      ],
      recipes: [],
      recipeIngredients: [],
      recipeGroups: [],
    });

    const user1 = perUser.get('u-1');
    expect(user1?.exported_at).toBe('2026-01-02T00:00:00.000Z');
    expect(user1?.groups.map((g: { name: string }) => g.name)).toEqual([
      'Appetizers',
      'Weeknight',
    ]);
  });
});
