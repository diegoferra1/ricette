import { describe, expect, it } from 'vitest';
import { detectInitialLocale, en, it as itDict } from './i18n';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const key of Object.keys(obj).sort()) {
    const val = obj[key];
    const path = prefix ? `${prefix}.${key}` : key;
    if (Array.isArray(val)) {
      val.forEach((item, idx) => {
        if (item && typeof item === 'object') {
          keys.push(...collectKeys(item as Record<string, unknown>, `${path}[${idx}]`));
        } else {
          keys.push(`${path}[${idx}]`);
        }
      });
    } else if (val && typeof val === 'object') {
      keys.push(...collectKeys(val as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys;
}

function assertNonEmptyLeaves(obj: Record<string, unknown>, prefix = ''): void {
  for (const [key, val] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof val === 'string') {
      expect(val.trim().length, `Empty string at ${path}`).toBeGreaterThan(0);
    } else if (typeof val === 'function') {
      const sampleArgs = Array.from({ length: Math.max(1, val.length) }, (_, i) =>
        i === 0 ? 'Test' : 2,
      );
      const rendered = (val as (...args: unknown[]) => unknown)(...sampleArgs);
      expect(typeof rendered, `Function return type at ${path}`).toBe('string');
      expect(
        String(rendered).trim().length,
        `Empty function result at ${path}`,
      ).toBeGreaterThan(0);
    } else if (Array.isArray(val)) {
      val.forEach((item, idx) => {
        if (item && typeof item === 'object') {
          assertNonEmptyLeaves(item as Record<string, unknown>, `${path}[${idx}]`);
        }
      });
    } else if (val && typeof val === 'object') {
      assertNonEmptyLeaves(val as Record<string, unknown>, path);
    }
  }
}

describe('i18n', () => {
  it('detects initial locale from explicit stored preference or navigator language', () => {
    expect(detectInitialLocale('it', 'en-US')).toBe('it');
    expect(detectInitialLocale('en', 'it-IT')).toBe('en');
    expect(detectInitialLocale('fr', 'it-IT')).toBe('it');
    expect(detectInitialLocale(null, 'it')).toBe('it');
    expect(detectInitialLocale(null, 'IT-ch')).toBe('it');
    expect(detectInitialLocale(null, 'en-GB')).toBe('en');
    expect(detectInitialLocale(null, '')).toBe('en');
    expect(detectInitialLocale(null, null)).toBe('en');
  });

  it('keeps English and Italian dictionaries structurally identical and non-empty', () => {
    const enKeys = collectKeys(en as unknown as Record<string, unknown>);
    const itKeys = collectKeys(itDict as unknown as Record<string, unknown>);
    expect(itKeys).toEqual(enKeys);

    assertNonEmptyLeaves(en as unknown as Record<string, unknown>);
    assertNonEmptyLeaves(itDict as unknown as Record<string, unknown>);
  });
});
