import { describe, expect, it } from 'vitest';
import type { Group, RecipeWithRelations } from '../types/recipe';
import { createBackupPayload } from './backupExport';
import { parseBackupJson, planBackupRestore } from './backupImport';

function makeSampleData() {
  const groupGrandma: Group = {
    id: 'g-1',
    user_id: 'u-1',
    name: "Grandma's Recipes",
    description: 'Family classics',
    color: '#C25934',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
  const groupWeeknight: Group = {
    id: 'g-2',
    user_id: 'u-1',
    name: 'Weeknight',
    description: null,
    color: '#4A6B4E',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
  const recipe: RecipeWithRelations = {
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
        base_name: 'Cavolo Nero',
        detail: 'chopped',
        quantity: 300,
        unit: 'g',
        category: 'produce',
        sort_order: 0,
        created_at: '2026-01-01T00:00:00Z',
      },
    ],
    groups: [groupGrandma],
  };
  return { groups: [groupGrandma, groupWeeknight], recipes: [recipe] };
}

describe('backupImport', () => {
  it('round-trips a payload exported by createBackupPayload including is_favorite', () => {
    const { groups, recipes } = makeSampleData();
    const exported = createBackupPayload(
      groups,
      recipes,
      new Date('2026-12-08T14:30:00.000Z'),
    );
    const parsed = parseBackupJson(JSON.stringify(exported));

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.data.schemaVersion).toBe(1);
    expect(parsed.data.exportedAt).toBe('2026-12-08T14:30:00.000Z');
    expect(parsed.data.groups).toHaveLength(2);
    expect(parsed.data.recipes).toHaveLength(1);
    expect(parsed.data.recipesWithPhotosCount).toBe(1);
    expect(parsed.data.recipes[0].is_favorite).toBe(true);
    expect(parsed.data.recipes[0].ingredients[0].base_name).toBe('cavolo nero');
    expect(parsed.data.recipes[0].groupNames).toEqual(["Grandma's Recipes"]);
  });

  it('defaults missing is_favorite to false in older v1 backups', () => {
    const legacyV1Backup = {
      schema_version: 1,
      exported_at: '2026-10-01T10:00:00.000Z',
      groups: [],
      recipes: [
        {
          id: 'legacy-1',
          title: 'Legacy Pasta',
          description: null,
          servings: 2,
          prep_time_minutes: 5,
          cook_time_minutes: 10,
          instructions: ['Boil water'],
          notes: null,
          external_links: [],
          photo_path: null,
          source_language: 'en',
          ingredients: [
            {
              base_name: 'pasta',
              detail: null,
              quantity: 200,
              unit: 'g',
              category: 'pantry',
            },
          ],
          groups: [],
        },
      ],
    };

    const parsed = parseBackupJson(JSON.stringify(legacyV1Backup));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.recipes[0].is_favorite).toBe(false);
  });

  it('rejects malformed JSON, wrong schema versions, and AI import payloads with clear messages', () => {
    expect(parseBackupJson('')).toEqual({
      ok: false,
      error: 'The selected backup file is empty.',
    });

    const aiPayload = JSON.stringify({
      title: 'Pasta',
      ingredients: [{ base_name: 'pasta', quantity: 100, unit: 'g' }],
    });
    const aiRes = parseBackupJson(aiPayload);
    expect(aiRes.ok).toBe(false);
    if (!aiRes.ok) {
      expect(aiRes.error).toContain('Import AI');
    }

    const v2Res = parseBackupJson(
      JSON.stringify({ schema_version: 2, groups: [], recipes: [] }),
    );
    expect(v2Res.ok).toBe(false);
    if (!v2Res.ok) {
      expect(v2Res.error).toContain('Unsupported backup schema version');
    }
  });

  it('plans duplicate skipping vs import-all and reuses case-matched existing groups', () => {
    const { groups, recipes } = makeSampleData();
    const exported = createBackupPayload(groups, recipes);
    const parsed = parseBackupJson(JSON.stringify(exported));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const existingGroups: Group[] = [
      {
        ...groups[0],
        id: 'existing-g-1',
        name: "grandma's recipes",
      },
    ];

    const skipPlan = planBackupRestore(
      parsed.data,
      existingGroups,
      recipes,
      'skip-duplicates',
    );
    expect(skipPlan.reusedGroupNames).toEqual(["grandma's recipes"]);
    expect(skipPlan.groupsToCreate.map((g) => g.name)).toEqual(['Weeknight']);
    expect(skipPlan.recipesToImport).toHaveLength(0);
    expect(skipPlan.skippedRecipes).toHaveLength(1);

    const importAllPlan = planBackupRestore(
      parsed.data,
      existingGroups,
      recipes,
      'import-all',
    );
    expect(importAllPlan.recipesToImport).toHaveLength(1);
    expect(importAllPlan.skippedRecipes).toHaveLength(0);
  });
});
