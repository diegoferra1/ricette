import { describe, expect, it } from 'vitest';
import {
  AI_BULK_RECIPE_IMPORT_PROMPT,
  AI_RECIPE_IMPORT_PROMPT,
  SAMPLE_AI_BULK_OUTPUT,
  SAMPLE_AI_OUTPUT_EN,
  SAMPLE_AI_OUTPUT_IT,
  extractJsonCandidate,
  normalizeBaseName,
  parseAiImportPayload,
  parseAiRecipeJson,
} from './aiImport';

describe('AI_RECIPE_IMPORT_PROMPT', () => {
  it('documents bilingual support and all core schema fields', () => {
    expect(AI_RECIPE_IMPORT_PROMPT).toContain('Italian');
    expect(AI_RECIPE_IMPORT_PROMPT).toContain('English');
    expect(AI_RECIPE_IMPORT_PROMPT).toContain('"base_name"');
    expect(AI_RECIPE_IMPORT_PROMPT).toContain('"quantity"');
    expect(AI_RECIPE_IMPORT_PROMPT).toContain('"q.b."');
    expect(AI_RECIPE_IMPORT_PROMPT).toContain('"external_links"');
    expect(AI_RECIPE_IMPORT_PROMPT).toContain('"suggested_groups"');
  });
});

describe('normalizeBaseName', () => {
  it('trims, collapses whitespace, and lowercases ingredient names', () => {
    expect(normalizeBaseName('  Pomodoro   San Marzano  ')).toBe(
      'pomodoro san marzano',
    );
    expect(normalizeBaseName('EXTRA Virgin   Olive Oil')).toBe(
      'extra virgin olive oil',
    );
  });
});

describe('extractJsonCandidate & parseAiRecipeJson', () => {
  it('parses clean English JSON', () => {
    const raw = JSON.stringify({
      title: 'Quick Tomato Toast',
      description: 'Simple summer snack.',
      servings: 2,
      prep_time_minutes: 5,
      cook_time_minutes: 0,
      source_language: 'en',
      ingredients: [
        {
          base_name: 'Tomato',
          detail: 'ripe, sliced',
          quantity: 2,
          unit: null,
          category: 'produce',
        },
        {
          base_name: 'Sourdough Bread',
          detail: 'thick slices',
          quantity: 2,
          unit: 'slices',
          category: 'bakery',
        },
      ],
      instructions: ['Toast bread.', 'Top with tomato and flaky salt.'],
      notes: null,
      external_links: [{ label: 'Recipe Note', url: 'https://example.com/toast' }],
      suggested_groups: ['Breakfast', 'Quick'],
    });

    const res = parseAiRecipeJson(raw);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.warnings).toEqual([]);
    expect(res.data.title).toBe('Quick Tomato Toast');
    expect(res.data.ingredients[0]).toEqual({
      base_name: 'tomato',
      detail: 'ripe, sliced',
      quantity: 2,
      unit: null,
      category: 'produce',
    });
    expect(res.data.ingredients[1].base_name).toBe('sourdough bread');
    expect(res.data.suggested_groups).toEqual(['Breakfast', 'Quick']);
  });

  it('parses fenced ```json Italian sample with prose before and after', () => {
    const res = parseAiRecipeJson(SAMPLE_AI_OUTPUT_IT);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.warnings).toEqual([]);
    expect(res.data.title).toBe('Spaghetti alla Carbonara della Nonna');
    expect(res.data.source_language).toBe('it');
    expect(res.data.servings).toBe(4);
    expect(res.data.ingredients).toHaveLength(5);
    expect(res.data.ingredients[0].category).toBe('pantry');
    expect(res.data.ingredients[1].category).toBe('meat_seafood');
    expect(res.data.ingredients[2].category).toBe('dairy');
    expect(res.data.ingredients[3].quantity).toBe(60);
    // "q.b." in quantity preserves "q.b." in unit when unit was omitted
    expect(res.data.ingredients[4].quantity).toBeNull();
    expect(res.data.ingredients[4].unit).toBe('q.b.');
    expect(res.data.ingredients[4].category).toBe('spices_herbs');
    expect(res.data.external_links).toHaveLength(1);
    expect(res.data.suggested_groups).toEqual([
      'Primi',
      "Grandma's Recipes",
      'TikTok',
    ]);
  });

  it('parses unfenced English sample surrounded by prose and fractions', () => {
    const res = parseAiRecipeJson(SAMPLE_AI_OUTPUT_EN);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.title).toBe('Roasted Garlic & Tomato Confit Pasta');
    expect(res.data.ingredients[0].base_name).toBe('cherry tomato');
    expect(res.data.ingredients[2].quantity).toBe(0.333);
    expect(res.data.ingredients[4].quantity).toBeNull();
    expect(res.data.ingredients[4].unit).toBe('to taste');
  });

  it('handles plain ``` markdown fences without language tag', () => {
    const fenced = [
      '```',
      '{"title":"Brodo Vegetale","ingredients":[{"base_name":"carota","quantity":2,"unit":null,"category":"verdure"}]}',
      '```',
    ].join('\n');

    const res = parseAiRecipeJson(fenced);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.ingredients[0].category).toBe('produce');
  });

  it('handles conversational prose containing braces before JSON and inside strings', () => {
    const messy = `Note: ignore {this placeholder} in my message!
Here is the recipe {extracted} for you:
{
  "title": "Aglio e Olio {Classic}",
  "ingredients": [
    { "base_name": "aglio", "quantity": "2", "unit": "spicchi", "category": "produce" }
  ],
  "instructions": [
    "Cook pasta in salted water {do not overcook}.",
    "Toss with garlic oil."
  ]
}
Hope that helps {enjoy}!`;

    const extracted = extractJsonCandidate(messy);
    expect(extracted).not.toBeNull();

    const res = parseAiRecipeJson(messy);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.title).toBe('Aglio e Olio {Classic}');
    expect(res.data.instructions).toEqual([
      'Cook pasta in salted water {do not overcook}.',
      'Toss with garlic oil.',
    ]);
  });

  it('handles JSONC comments and trailing commas', () => {
    const jsonWithComments = `{
      // Extracted from handwritten card
      "title": "Tiramisù",
      "servings": "6",
      "ingredients": [
        {
          "base_name": "mascarpone",
          "quantity": 500,
          "unit": "g",
          "category": "latticini", // Italian category
        },
        {
          "base_name": "caffè",
          "quantity": "1,5",
          "unit": "tazze",
          "category": "bevande",
        },
      ],
      /* Steps */
      "instructions": [
        "Prepara il caffè e lascialo raffreddare.",
      ],
    }`;

    const res = parseAiRecipeJson(jsonWithComments);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.servings).toBe(6);
    expect(res.data.ingredients[0].category).toBe('dairy');
    expect(res.data.ingredients[1].quantity).toBe(1.5);
    expect(res.data.ingredients[1].category).toBe('beverages');
  });

  it('parses fractions, mixed fractions, unicode fractions, decimal commas, and taste phrases', () => {
    const raw = JSON.stringify({
      title: 'Fraction Kitchen Test',
      ingredients: [
        { base_name: 'flour', quantity: '1 1/2', unit: 'cup', category: 'pantry' },
        { base_name: 'sugar', quantity: '½', unit: 'cup', category: 'pantry' },
        { base_name: 'milk', quantity: '1½', unit: 'cup', category: 'dairy' },
        { base_name: 'butter', quantity: '0,5', unit: 'tbsp', category: 'dairy' },
        { base_name: 'salt', quantity: 'quanto basta', unit: null, category: 'spices_herbs' },
        { base_name: 'pepper', quantity: '', unit: null, category: 'spices_herbs' },
        { base_name: 'oregano', quantity: null, unit: 'a piacere', category: 'spices_herbs' },
      ],
      instructions: ['Mix well.'],
    });

    const res = parseAiRecipeJson(raw);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.ingredients.map((i) => i.quantity)).toEqual([
      1.5,
      0.5,
      1.5,
      0.5,
      null,
      null,
      null,
    ]);
    expect(res.data.ingredients[4].unit).toBe('q.b.');
    expect(res.data.ingredients[5].unit).toBeNull();
    expect(res.data.ingredients[6].unit).toBe('a piacere');
  });

  it('accepts object-shaped instructions and deduplicates suggested_groups case-insensitively', () => {
    const raw = JSON.stringify({
      title: 'Focaccia',
      ingredients: [{ base_name: 'farina', quantity: 500, unit: 'g', category: 'pantry' }],
      instructions: [
        { step: 1, text: 'Impasta farina, acqua e lievito.' },
        { step: '2', instruction: 'Lascia lievitare 2 ore.' },
      ],
      suggested_groups: ['Forno', 'forno', 'Lievitati', '  '],
    });

    const res = parseAiRecipeJson(raw);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.instructions).toEqual([
      'Impasta farina, acqua e lievito.',
      'Lascia lievitare 2 ore.',
    ]);
    expect(res.data.suggested_groups).toEqual(['Forno', 'Lievitati']);
  });

  it('defaults unknown ingredient categories to "other" with a non-fatal warning', () => {
    const raw = JSON.stringify({
      title: 'Mystery Dish',
      ingredients: [
        { base_name: 'truffle', quantity: 10, unit: 'g', category: 'foraged_luxury' },
      ],
      instructions: ['Shave over warm pasta.'],
    });

    const res = parseAiRecipeJson(raw);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.ingredients[0].category).toBe('other');
    expect(res.warnings).toHaveLength(1);
    expect(res.warnings[0]).toContain('foraged_luxury');
  });

  it('rejects invalid quantities (negative, zero, unparseable strings)', () => {
    for (const badQty of [-5, 0, 'abc', '250g']) {
      const raw = JSON.stringify({
        title: 'Bad Quantity Recipe',
        ingredients: [
          { base_name: 'pasta', quantity: badQty, unit: 'g', category: 'pantry' },
        ],
        instructions: ['Boil.'],
      });
      const res = parseAiRecipeJson(raw);
      expect(res.ok).toBe(false);
    }
  });

  it('accepts http/https external_links and rejects javascript: or malformed URLs', () => {
    const badLink = JSON.stringify({
      title: 'Unsafe Link',
      ingredients: [{ base_name: 'water', quantity: 1, unit: 'l', category: 'beverages' }],
      external_links: [{ label: 'XSS', url: 'javascript:alert(1)' }],
    });
    const badRes = parseAiRecipeJson(badLink);
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) {
      expect(badRes.issues[0].path).toBe('external_links[0].url');
    }

    const malformed = JSON.stringify({
      title: 'Malformed Link',
      ingredients: [{ base_name: 'water', quantity: 1, unit: 'l', category: 'beverages' }],
      external_links: [{ label: 'Broken', url: 'not-a-url' }],
    });
    expect(parseAiRecipeJson(malformed).ok).toBe(false);

    const good = JSON.stringify({
      title: 'HTTP Link',
      ingredients: [{ base_name: 'water', quantity: 1, unit: 'l', category: 'beverages' }],
      external_links: [{ label: 'Blog', url: 'http://example.com/recipe' }],
    });
    expect(parseAiRecipeJson(good).ok).toBe(true);
  });

  it('returns structured errors for empty input, missing title, or empty ingredients', () => {
    expect(parseAiRecipeJson('   ').ok).toBe(false);
    expect(parseAiRecipeJson('Hello world without JSON').ok).toBe(false);

    const missingTitle = parseAiRecipeJson(
      JSON.stringify({
        title: '   ',
        ingredients: [{ base_name: 'salt', quantity: null, unit: 'q.b.' }],
      }),
    );
    expect(missingTitle.ok).toBe(false);
    if (!missingTitle.ok) {
      expect(missingTitle.issues.some((i) => i.path === 'title')).toBe(true);
    }

    const emptyIngredients = parseAiRecipeJson(
      JSON.stringify({
        title: 'No Ingredients',
        ingredients: [],
      }),
    );
    expect(emptyIngredients.ok).toBe(false);
    if (!emptyIngredients.ok) {
      expect(emptyIngredients.issues.some((i) => i.path === 'ingredients')).toBe(true);
    }
  });
});

describe('AI_BULK_RECIPE_IMPORT_PROMPT & parseAiImportPayload (Multi-Import Mode)', () => {
  it('documents multi-message collection, DONE/FINITO trigger, and multi JSON format', () => {
    expect(AI_BULK_RECIPE_IMPORT_PROMPT).toContain('MULTI-IMPORT');
    expect(AI_BULK_RECIPE_IMPORT_PROMPT).toContain('DONE');
    expect(AI_BULK_RECIPE_IMPORT_PROMPT).toContain('FINITO');
    expect(AI_BULK_RECIPE_IMPORT_PROMPT).toContain('"mode": "multi"');
    expect(AI_BULK_RECIPE_IMPORT_PROMPT).toContain('"recipes"');
  });

  it('parses SAMPLE_AI_BULK_OUTPUT into 3 valid recipes in multi mode', () => {
    const res = parseAiImportPayload(SAMPLE_AI_BULK_OUTPUT);
    expect(res.ok).toBe(true);
    if (!res.ok || res.mode !== 'multi') return;

    expect(res.invalid).toHaveLength(0);
    expect(res.valid).toHaveLength(3);
    expect(res.valid.map((v) => v.data.title)).toEqual([
      "Rigatoni all'Amatriciana Tradizionali",
      'Pesto alla Genovese Veloce',
      'Lemon Herb Roast Chicken Thighs',
    ]);
    expect(res.valid[0].data.ingredients[4].unit).toBe('q.b.');
    expect(res.valid[1].data.ingredients[3].quantity).toBe(0.5);
    expect(res.valid[2].data.ingredients[4].unit).toBe('to taste');
  });

  it('parses a bare top-level JSON array surrounded by prose in multi mode', () => {
    const raw = `Here are [the two] recipes you asked for:
[
  {
    "title": "Bruschetta al Pomodoro",
    "ingredients": [{ "base_name": "pane", "quantity": 4, "unit": "fette", "category": "bakery" }],
    "instructions": ["Tosta il pane."]
  },
  {
    "title": "Insalata Caprese",
    "ingredients": [{ "base_name": "mozzarella", "quantity": 250, "unit": "g", "category": "dairy" }],
    "instructions": ["Affetta pomodoro e mozzarella."]
  }
]
Enjoy!`;

    const res = parseAiImportPayload(raw);
    expect(res.ok).toBe(true);
    if (!res.ok || res.mode !== 'multi') return;
    expect(res.valid).toHaveLength(2);
    expect(res.invalid).toHaveLength(0);
  });

  it('returns partial validity with rawJson and issues for invalid items', () => {
    const raw = JSON.stringify({
      mode: 'multi',
      recipes: [
        {
          title: 'Good Recipe 1',
          ingredients: [{ base_name: 'pasta', quantity: 200, unit: 'g' }],
        },
        {
          title: 'Broken Recipe',
          ingredients: [{ base_name: 'olive oil', quantity: 1, unit: 'tbsp' }],
          external_links: [{ label: 'Bad', url: 'javascript:alert(1)' }],
        },
        {
          title: 'Good Recipe 2',
          ingredients: [{ base_name: 'rice', quantity: 150, unit: 'g' }],
        },
      ],
    });

    const res = parseAiImportPayload(raw);
    expect(res.ok).toBe(true);
    if (!res.ok || res.mode !== 'multi') return;

    expect(res.valid.map((v) => v.data.title)).toEqual([
      'Good Recipe 1',
      'Good Recipe 2',
    ]);
    expect(res.invalid).toHaveLength(1);
    expect(res.invalid[0].index).toBe(1);
    expect(res.invalid[0].titleHint).toBe('Broken Recipe');
    expect(res.invalid[0].rawJson).toContain('"Broken Recipe"');
    expect(res.invalid[0].issues[0].path).toBe('external_links[0].url');
  });

  it('rejects empty recipes arrays and batches where every recipe is invalid', () => {
    const emptyBatch = parseAiImportPayload(JSON.stringify({ mode: 'multi', recipes: [] }));
    expect(emptyBatch.ok).toBe(false);

    const allBad = parseAiImportPayload(
      JSON.stringify({
        mode: 'multi',
        recipes: [
          { title: '', ingredients: [] },
          { title: 'No Ingredients', ingredients: [] },
        ],
      }),
    );
    expect(allBad.ok).toBe(false);
    if (!allBad.ok) {
      expect(allBad.issues.some((i) => i.path.startsWith('recipes[0]'))).toBe(true);
      expect(allBad.issues.some((i) => i.path.startsWith('recipes[1]'))).toBe(true);
    }
  });

  it('parses single-recipe JSON in single mode via parseAiImportPayload', () => {
    const res = parseAiImportPayload(SAMPLE_AI_OUTPUT_IT);
    expect(res.ok).toBe(true);
    expect(res.ok && res.mode).toBe('single');
  });
});

