import { describe, expect, it } from 'vitest';
import type { Group, RecipeWithRelations } from '../types/recipe';
import { buildBackupFilename, createBackupPayload } from './backupExport';

describe('backupExport', () => {
  it('creates a schema_version 1 payload preserving groups and recipes', () => {
    const fixedDate = new Date('2026-12-08T14:30:00.000Z');
    const groups: Group[] = [
      {
        id: 'g-1',
        user_id: 'u-1',
        name: "Grandma's Recipes",
        description: 'Family classics',
        color: '#C25934',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ];
    const recipes: RecipeWithRelations[] = [
      {
        id: 'r-1',
        user_id: 'u-1',
        title: 'Ribollita',
        description: 'Tuscan bread soup',
        servings: 4,
        prep_time_minutes: 20,
        cook_time_minutes: 45,
        instructions: ['Simmer beans and greens.'],
        notes: 'Better the next day.',
        external_links: [{ label: 'Blog', url: 'https://example.com/ribollita' }],
        photo_path: 'u-1/r-1.webp',
        source_language: 'it',
        is_favorite: true,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-02T00:00:00Z',
        ingredients: [
          {
            id: 'i-1',
            recipe_id: 'r-1',
            base_name: 'cavolo nero',
            detail: 'chopped',
            quantity: 300,
            unit: 'g',
            category: 'produce',
            sort_order: 0,
            created_at: '2026-01-01T00:00:00Z',
          },
        ],
        groups,
      },
    ];

    const payload = createBackupPayload(groups, recipes, fixedDate);
    expect(payload.schema_version).toBe(1);
    expect(payload.exported_at).toBe('2026-12-08T14:30:00.000Z');
    expect(payload.groups).toEqual(groups);
    expect(payload.recipes).toEqual(recipes);
    expect(payload.recipes[0].is_favorite).toBe(true);
    expect(buildBackupFilename(fixedDate)).toBe('ricette-backup-2026-12-08.json');
  });
});
