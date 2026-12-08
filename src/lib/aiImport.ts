import { z } from 'zod';
import {
  INGREDIENT_CATEGORIES,
  type ExternalLink,
  type IngredientCategory,
  type RecipeIngredientInput,
  type RecipeInput,
} from '../types/recipe';

export type AiPromptMode = 'single' | 'bulk';

export interface AiRecipeValidationIssue {
  path: string;
  message: string;
}

export type AiRecipeParseResult =
  | {
      ok: true;
      data: RecipeInput;
      warnings: string[];
    }
  | {
      ok: false;
      error: string;
      issues: AiRecipeValidationIssue[];
    };

export interface BulkValidRecipeItem {
  index: number;
  data: RecipeInput;
  warnings: string[];
}

export interface BulkInvalidRecipeItem {
  index: number;
  titleHint: string;
  rawJson: string;
  error: string;
  issues: AiRecipeValidationIssue[];
}

export type AiImportPayloadResult =
  | {
      ok: true;
      mode: 'single';
      data: RecipeInput;
      warnings: string[];
    }
  | {
      ok: true;
      mode: 'multi';
      valid: BulkValidRecipeItem[];
      invalid: BulkInvalidRecipeItem[];
    }
  | {
      ok: false;
      error: string;
      issues: AiRecipeValidationIssue[];
    };

export const AI_RECIPE_IMPORT_PROMPT = `Extract the recipe from the provided text or image (photo of handwritten notes, cookbook page, screenshot, or social media caption) and return ONLY a single valid JSON object.

Rules:
1. Keep the recipe title, description, ingredient names, units, instructions, and notes in the original language (typically Italian or English).
2. Output strictly valid JSON matching the schema below — no markdown code fences if avoidable, and no conversational text before or after the JSON.
3. For every ingredient:
   - "base_name": lowercase SINGULAR core ingredient name used for pantry search, without adjectives or prep instructions (e.g. "pomodoro", "uovo", "spaghetto", "aglio", "tomato", "egg", "garlic").
   - "detail": preparation, cut, variety, or state (e.g. "tritato finemente", "San Marzano", "diced", "room temperature"), or null.
   - "quantity": positive decimal number (use "." for decimals, convert fractions like "1/2" to 0.5), OR null for "q.b.", "quanto basta", "to taste", "a piacere", or unspecified amounts.
   - "unit": short unit string ("g", "kg", "ml", "l", "tbsp", "tsp", "cup", "cucchiaio", "spicchio", "q.b.", "to taste"), or null.
   - "category": MUST be one of: "produce", "dairy", "meat_seafood", "pantry", "bakery", "spices_herbs", "frozen", "beverages", "other".
4. "instructions": ordered array of clear step strings (do not prefix with "1.", "2.", etc.).
5. "external_links": include any source URLs as {"label": "...", "url": "https://..."} objects, or [].
6. "suggested_groups": 1 to 3 short collection tags (e.g. ["Primi", "Tradizione"] or ["Pasta", "Weeknight"]), or [].

JSON Schema:
{
  "title": "string (required)",
  "description": "string | null",
  "servings": "number | null",
  "prep_time_minutes": "integer | null",
  "cook_time_minutes": "integer | null",
  "source_language": "it | en | string | null",
  "ingredients": [
    {
      "base_name": "string (required, lowercase singular)",
      "detail": "string | null",
      "quantity": "number | null",
      "unit": "string | null",
      "category": "produce | dairy | meat_seafood | pantry | bakery | spices_herbs | frozen | beverages | other"
    }
  ],
  "instructions": ["string"],
  "notes": "string | null",
  "external_links": [{ "label": "string", "url": "https://..." }],
  "suggested_groups": ["string"]
}`;

export const AI_BULK_RECIPE_IMPORT_PROMPT = `You are in MULTI-IMPORT COLLECTION MODE for a recipe manager app (supporting both Italian and English recipes).

Workflow:
1. I will send you multiple recipes across one or more messages (photos of handwritten cards, cookbook pages, screenshots, or pasted text).
2. DO NOT output JSON yet while I am still sending recipes. After each message I send:
   - Extract and remember the recipe(s) internally.
   - Reply briefly with the numbered list of recipe titles captured so far (e.g. "Captured so far: 1. Carbonara, 2. Tiramisù").
   - Ask me to send the next recipe, or tell me to reply DONE (or FINITO) when finished.
3. ONLY when I explicitly say "DONE", "FINITO", or ask for the final JSON, output ONLY a single valid JSON object in Multi-Import format (no markdown code fences if avoidable, and no extra commentary):

{
  "mode": "multi",
  "recipes": [
    {
      "title": "string (required)",
      "description": "string | null",
      "servings": "number | null",
      "prep_time_minutes": "integer | null",
      "cook_time_minutes": "integer | null",
      "source_language": "it | en | string | null",
      "ingredients": [
        {
          "base_name": "string (required, lowercase singular without prep adjectives, e.g. pomodoro, uovo, garlic)",
          "detail": "string | null",
          "quantity": "number | null (use . for decimals; null for q.b. / to taste / unspecified)",
          "unit": "string | null (g, ml, tbsp, q.b., to taste, etc.)",
          "category": "produce | dairy | meat_seafood | pantry | bakery | spices_herbs | frozen | beverages | other"
        }
      ],
      "instructions": ["string (ordered steps without numbering prefixes)"],
      "notes": "string | null",
      "external_links": [{ "label": "string", "url": "https://..." }],
      "suggested_groups": ["string (1-3 short collection tags)"]
    }
  ]
}

Important rules:
- Keep every recipe in its original language (Italian or English).
- Include every collected recipe in "recipes" in the order received.`;

export function normalizeBaseName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

const CATEGORY_SET = new Set<string>(INGREDIENT_CATEGORIES);

const CATEGORY_ALIASES: Record<string, IngredientCategory> = {
  produce: 'produce',
  vegetable: 'produce',
  vegetables: 'produce',
  veggies: 'produce',
  fruit: 'produce',
  fruits: 'produce',
  fresh_produce: 'produce',
  verdura: 'produce',
  verdure: 'produce',
  frutta: 'produce',
  ortaggi: 'produce',
  ortofrutta: 'produce',

  dairy: 'dairy',
  cheese: 'dairy',
  milk: 'dairy',
  egg: 'dairy',
  eggs: 'dairy',
  latticini: 'dairy',
  formaggi: 'dairy',
  formaggio: 'dairy',
  uova: 'dairy',
  latte: 'dairy',
  burro: 'dairy',

  meat_seafood: 'meat_seafood',
  meat: 'meat_seafood',
  seafood: 'meat_seafood',
  fish: 'meat_seafood',
  poultry: 'meat_seafood',
  charcuterie: 'meat_seafood',
  carne: 'meat_seafood',
  carni: 'meat_seafood',
  pesce: 'meat_seafood',
  frutti_di_mare: 'meat_seafood',
  salumi: 'meat_seafood',
  affettati: 'meat_seafood',

  pantry: 'pantry',
  dry_goods: 'pantry',
  grains: 'pantry',
  grain: 'pantry',
  pasta: 'pantry',
  canned: 'pantry',
  condiment: 'pantry',
  condiments: 'pantry',
  oil: 'pantry',
  oils: 'pantry',
  baking: 'pantry',
  dispensa: 'pantry',
  cereali: 'pantry',
  farine: 'pantry',
  legumi: 'pantry',
  olio: 'pantry',
  conserve: 'pantry',

  bakery: 'bakery',
  bread: 'bakery',
  pastry: 'bakery',
  pane: 'bakery',
  panetteria: 'bakery',
  forno: 'bakery',
  lievitati: 'bakery',

  spices_herbs: 'spices_herbs',
  spices: 'spices_herbs',
  spice: 'spices_herbs',
  herbs: 'spices_herbs',
  herb: 'spices_herbs',
  seasoning: 'spices_herbs',
  seasonings: 'spices_herbs',
  aromatics: 'spices_herbs',
  spezie: 'spices_herbs',
  erbe: 'spices_herbs',
  erbe_aromatiche: 'spices_herbs',
  aromi: 'spices_herbs',
  odori: 'spices_herbs',

  frozen: 'frozen',
  surgelati: 'frozen',
  surgelato: 'frozen',
  congelati: 'frozen',

  beverages: 'beverages',
  beverage: 'beverages',
  drink: 'beverages',
  drinks: 'beverages',
  wine: 'beverages',
  bevande: 'beverages',
  bevanda: 'beverages',
  bibite: 'beverages',
  vino: 'beverages',

  other: 'other',
  misc: 'other',
  miscellaneous: 'other',
  altro: 'other',
  varie: 'other',
};

export function resolveIngredientCategory(raw: unknown): {
  category: IngredientCategory;
  recognized: boolean;
} {
  if (raw === null || raw === undefined) {
    return { category: 'other', recognized: true };
  }
  if (typeof raw !== 'string') {
    return { category: 'other', recognized: false };
  }

  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/[\s/&]+/g, '_')
    .replace(/-+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (!normalized) {
    return { category: 'other', recognized: true };
  }
  if (CATEGORY_SET.has(normalized)) {
    return { category: normalized as IngredientCategory, recognized: true };
  }
  const alias = CATEGORY_ALIASES[normalized];
  if (alias) {
    return { category: alias, recognized: true };
  }
  return { category: 'other', recognized: false };
}

const UNICODE_FRACTIONS: Record<string, number> = {
  '½': 0.5,
  '¼': 0.25,
  '¾': 0.75,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '⅕': 0.2,
  '⅖': 0.4,
  '⅗': 0.6,
  '⅘': 0.8,
  '⅙': 1 / 6,
  '⅚': 5 / 6,
  '⅛': 0.125,
  '⅜': 0.375,
  '⅝': 0.625,
  '⅞': 0.875,
};

function roundQuantity(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function parseTastePhrase(trimmed: string): string | null {
  if (/^q\.?\s*b\.?$/i.test(trimmed) || /^quanto\s+basta$/i.test(trimmed)) {
    return 'q.b.';
  }
  if (/^to\s+taste$/i.test(trimmed)) {
    return 'to taste';
  }
  if (/^a\s+piacere$/i.test(trimmed)) {
    return 'a piacere';
  }
  if (/^as\s+needed$/i.test(trimmed)) {
    return 'as needed';
  }
  return null;
}

function parseQuantityValue(raw: unknown):
  | { ok: true; quantity: number | null; tasteCue: string | null }
  | { ok: false; message: string } {
  if (raw === null || raw === undefined) {
    return { ok: true, quantity: null, tasteCue: null };
  }

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) {
      return { ok: false, message: 'Quantity must be greater than zero' };
    }
    return { ok: true, quantity: roundQuantity(raw), tasteCue: null };
  }

  if (typeof raw !== 'string') {
    return { ok: false, message: 'Quantity must be a number, fraction, or null' };
  }

  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) {
    return { ok: true, quantity: null, tasteCue: null };
  }

  const tasteCue = parseTastePhrase(trimmed);
  if (tasteCue) {
    return { ok: true, quantity: null, tasteCue };
  }

  if (trimmed in UNICODE_FRACTIONS) {
    return {
      ok: true,
      quantity: roundQuantity(UNICODE_FRACTIONS[trimmed]),
      tasteCue: null,
    };
  }

  const mixedUnicode = /^(\d+)\s*([½¼¾⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])$/.exec(trimmed);
  if (mixedUnicode) {
    const whole = Number(mixedUnicode[1]);
    const frac = UNICODE_FRACTIONS[mixedUnicode[2]];
    const total = whole + frac;
    if (total <= 0) {
      return { ok: false, message: 'Quantity must be greater than zero' };
    }
    return { ok: true, quantity: roundQuantity(total), tasteCue: null };
  }

  const mixedAscii = /^(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(trimmed);
  if (mixedAscii) {
    const whole = Number(mixedAscii[1]);
    const num = Number(mixedAscii[2]);
    const den = Number(mixedAscii[3]);
    if (den <= 0) {
      return { ok: false, message: 'Fraction denominator must be greater than zero' };
    }
    const total = whole + num / den;
    if (!Number.isFinite(total) || total <= 0) {
      return { ok: false, message: 'Quantity must be greater than zero' };
    }
    return { ok: true, quantity: roundQuantity(total), tasteCue: null };
  }

  const simpleFraction = /^([+-]?\d+(?:[.,]\d+)?)\s*\/\s*([+-]?\d+(?:[.,]\d+)?)$/.exec(trimmed);
  if (simpleFraction) {
    const num = Number(simpleFraction[1].replace(',', '.'));
    const den = Number(simpleFraction[2].replace(',', '.'));
    if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) {
      return { ok: false, message: 'Invalid fraction quantity' };
    }
    const total = num / den;
    if (!Number.isFinite(total) || total <= 0) {
      return { ok: false, message: 'Quantity must be greater than zero' };
    }
    return { ok: true, quantity: roundQuantity(total), tasteCue: null };
  }

  if (/^[+-]?\d+(?:[.,]\d+)?$/.test(trimmed)) {
    const parsed = Number(trimmed.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return { ok: false, message: 'Quantity must be greater than zero' };
    }
    return { ok: true, quantity: roundQuantity(parsed), tasteCue: null };
  }

  return {
    ok: false,
    message: `Could not parse quantity "${trimmed}"`,
  };
}

function optionalTrimmedString(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

const nullableTextSchema = z.preprocess(
  (value) => (value === undefined ? null : optionalTrimmedString(value)),
  z.string().nullable(),
);

function parseOptionalPositiveNumber(
  raw: unknown,
  integerOnly: boolean,
  allowZero: boolean,
): { ok: true; value: number | null } | { ok: false; message: string } {
  if (raw === null || raw === undefined || raw === '') {
    return { ok: true, value: null };
  }
  let num: number;
  if (typeof raw === 'number') {
    num = raw;
  } else if (typeof raw === 'string') {
    const cleaned = raw.trim().replace(',', '.');
    if (!cleaned) return { ok: true, value: null };
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(cleaned)) {
      return { ok: false, message: `Expected a numeric value, received "${raw.trim()}"` };
    }
    num = Number(cleaned);
  } else {
    return { ok: false, message: 'Expected a number or null' };
  }

  if (!Number.isFinite(num)) {
    return { ok: false, message: 'Expected a finite number' };
  }
  if (allowZero ? num < 0 : num <= 0) {
    return {
      ok: false,
      message: allowZero ? 'Value cannot be negative' : 'Value must be greater than zero',
    };
  }
  if (integerOnly && !Number.isInteger(num)) {
    return { ok: false, message: 'Value must be a whole number of minutes' };
  }
  return { ok: true, value: num };
}

function createOptionalNumberSchema(options: {
  integerOnly: boolean;
  allowZero: boolean;
}) {
  return z.unknown().transform((raw, ctx): number | null => {
    const res = parseOptionalPositiveNumber(
      raw,
      options.integerOnly,
      options.allowZero,
    );
    if (!res.ok) {
      ctx.addIssue({
        code: 'custom',
        message: res.message,
      });
      return z.NEVER;
    }
    return res.value;
  });
}

export const externalLinkSchema: z.ZodType<ExternalLink> = z.object({
  label: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length > 0, { message: 'Link label cannot be empty' }),
  url: z
    .string()
    .transform((s) => s.trim())
    .superRefine((val, ctx) => {
      try {
        const parsed = new URL(val);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          ctx.addIssue({
            code: 'custom',
            message: 'URL must use http:// or https://',
          });
        }
      } catch {
        ctx.addIssue({
          code: 'custom',
          message: 'Invalid URL',
        });
      }
    }),
});

export const aiIngredientSchema: z.ZodType<RecipeIngredientInput> = z
  .object({
    base_name: z
      .string()
      .transform(normalizeBaseName)
      .refine((s) => s.length > 0, {
        message: 'Ingredient base_name cannot be empty',
      }),
    detail: nullableTextSchema.optional().default(null),
    quantity: z.unknown().optional().default(null),
    unit: nullableTextSchema.optional().default(null),
    category: z.unknown().optional().default('other'),
  })
  .transform((item, ctx): RecipeIngredientInput => {
    const parsedQty = parseQuantityValue(item.quantity);
    if (!parsedQty.ok) {
      ctx.addIssue({
        code: 'custom',
        path: ['quantity'],
        message: parsedQty.message,
      });
      return z.NEVER;
    }

    const { category } = resolveIngredientCategory(item.category);
    const resolvedUnit =
      item.unit ?? (parsedQty.quantity === null ? parsedQty.tasteCue : null);

    return {
      base_name: item.base_name,
      detail: item.detail ?? null,
      quantity: parsedQty.quantity,
      unit: resolvedUnit,
      category,
    };
  });

const instructionsSchema = z
  .unknown()
  .optional()
  .default([])
  .transform((raw, ctx): string[] => {
    if (raw === null || raw === undefined) {
      return [];
    }
    if (typeof raw === 'string') {
      return raw
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
    }
    if (!Array.isArray(raw)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Instructions must be an array of steps',
      });
      return z.NEVER;
    }

    const steps: string[] = [];
    for (let i = 0; i < raw.length; i++) {
      const entry = raw[i];
      if (typeof entry === 'string') {
        const trimmed = entry.trim();
        if (trimmed) steps.push(trimmed);
        continue;
      }
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const obj = entry as Record<string, unknown>;
        const candidate =
          typeof obj.instruction === 'string'
            ? obj.instruction
            : typeof obj.text === 'string'
              ? obj.text
              : typeof obj.description === 'string'
                ? obj.description
                : typeof obj.step === 'string'
                  ? obj.step
                  : null;
        if (candidate !== null) {
          const trimmed = candidate.trim();
          if (trimmed) steps.push(trimmed);
          continue;
        }
      }
      ctx.addIssue({
        code: 'custom',
        path: [i],
        message: 'Instruction step must be a string',
      });
      return z.NEVER;
    }
    return steps;
  });

const suggestedGroupsSchema = z
  .unknown()
  .optional()
  .default([])
  .transform((raw, ctx): string[] => {
    if (raw === null || raw === undefined) {
      return [];
    }
    if (!Array.isArray(raw)) {
      ctx.addIssue({
        code: 'custom',
        message: 'suggested_groups must be an array of strings',
      });
      return z.NEVER;
    }

    const seen = new Set<string>();
    const result: string[] = [];
    for (let i = 0; i < raw.length; i++) {
      const item = raw[i];
      if (typeof item !== 'string') {
        ctx.addIssue({
          code: 'custom',
          path: [i],
          message: 'Group name must be a string',
        });
        return z.NEVER;
      }
      const trimmed = item.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(trimmed);
      }
    }
    return result;
  });

const sourceLanguageSchema = z
  .unknown()
  .optional()
  .default(null)
  .transform((raw, ctx): string | null => {
    if (raw === null || raw === undefined) return null;
    if (typeof raw !== 'string') {
      ctx.addIssue({
        code: 'custom',
        message: 'source_language must be a string or null',
      });
      return z.NEVER;
    }
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed) return null;
    if (trimmed.length < 2 || trimmed.length > 10) {
      ctx.addIssue({
        code: 'custom',
        message: 'source_language must be between 2 and 10 characters',
      });
      return z.NEVER;
    }
    return trimmed;
  });

export const aiRecipeImportSchema: z.ZodType<RecipeInput> = z.object({
  title: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length > 0, { message: 'Recipe title is required' }),
  description: nullableTextSchema.optional().default(null),
  servings: createOptionalNumberSchema({
    integerOnly: false,
    allowZero: false,
  })
    .optional()
    .default(null),
  prep_time_minutes: createOptionalNumberSchema({
    integerOnly: true,
    allowZero: true,
  })
    .optional()
    .default(null),
  cook_time_minutes: createOptionalNumberSchema({
    integerOnly: true,
    allowZero: true,
  })
    .optional()
    .default(null),
  source_language: sourceLanguageSchema,
  ingredients: z
    .array(aiIngredientSchema)
    .min(1, { message: 'At least one ingredient is required' }),
  instructions: instructionsSchema,
  notes: nullableTextSchema.optional().default(null),
  external_links: z
    .array(externalLinkSchema)
    .nullish()
    .transform((val) => val ?? []),
  suggested_groups: suggestedGroupsSchema,
});

function scanTopLevelJsonContainers(
  text: string,
  allowArrays: boolean,
): string[] {
  const results: string[] = [];
  let inString = false;
  let escaped = false;
  const stack: string[] = [];
  let startIndex = -1;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }

    if (ch === '{' || (ch === '[' && (allowArrays || stack.length > 0))) {
      if (stack.length === 0) {
        startIndex = i;
      }
      stack.push(ch === '{' ? '}' : ']');
    } else if (ch === '}' || ch === ']') {
      if (stack.length > 0 && stack[stack.length - 1] === ch) {
        stack.pop();
        if (stack.length === 0 && startIndex !== -1) {
          results.push(text.slice(startIndex, i + 1));
          startIndex = -1;
        }
      }
    }
  }

  return results;
}

function sanitizeJsonLikeString(input: string): string {
  // Strip single-line // and multi-line /* */ comments outside strings
  let withoutComments = '';
  let inString = false;
  let escaped = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inLineComment) {
      if (ch === '\n' || ch === '\r') {
        inLineComment = false;
        withoutComments += ch;
      }
      continue;
    }

    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }

    if (inString) {
      withoutComments += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      withoutComments += ch;
      continue;
    }

    if (ch === '/' && next === '/') {
      inLineComment = true;
      i++;
      continue;
    }

    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i++;
      continue;
    }

    withoutComments += ch;
  }

  // Strip trailing commas before } or ] outside strings
  let cleaned = '';
  inString = false;
  escaped = false;

  for (let i = 0; i < withoutComments.length; i++) {
    const ch = withoutComments[i];

    if (inString) {
      cleaned += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      cleaned += ch;
      continue;
    }

    if (ch === ',') {
      let j = i + 1;
      while (j < withoutComments.length && /\s/.test(withoutComments[j])) {
        j++;
      }
      const nextToken = withoutComments[j];
      if (nextToken === '}' || nextToken === ']') {
        continue;
      }
    }

    cleaned += ch;
  }

  return cleaned;
}

function tryParseJsonObject(candidate: string): {
  ok: true;
  value: unknown;
} | {
  ok: false;
  error: string;
} {
  try {
    return { ok: true, value: JSON.parse(candidate) };
  } catch (rawErr) {
    try {
      const sanitized = sanitizeJsonLikeString(candidate);
      return { ok: true, value: JSON.parse(sanitized) };
    } catch {
      return {
        ok: false,
        error:
          rawErr instanceof Error
            ? rawErr.message
            : 'Invalid JSON syntax',
      };
    }
  }
}

function collectJsonCandidates(rawText: string, allowArrays = false): string[] {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];

  const candidates: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: string) => {
    const trimmed = item.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      candidates.push(trimmed);
    }
  };

  // 1. Check markdown code fences first (e.g. ```json ... ``` or ``` ... ```)
  const fenceRegex = /```(?:[a-zA-Z0-9_-]+)?\s*([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(cleaned)) !== null) {
    const inner = match[1].trim();
    for (const container of scanTopLevelJsonContainers(inner, allowArrays)) {
      pushUnique(container);
    }
    if (inner.startsWith('{') || (allowArrays && inner.startsWith('['))) {
      pushUnique(inner);
    }
  }

  // 2. Scan the full raw input for balanced top-level containers
  for (const container of scanTopLevelJsonContainers(cleaned, allowArrays)) {
    pushUnique(container);
  }

  return candidates;
}

export function extractJsonCandidate(rawText: string): string | null {
  const candidates = collectJsonCandidates(rawText, false);
  if (candidates.length === 0) return null;

  for (const candidate of candidates) {
    if (tryParseJsonObject(candidate).ok) {
      return candidate;
    }
  }

  return candidates[0];
}

function collectCategoryWarnings(rawObject: Record<string, unknown>): string[] {
  const warnings: string[] = [];
  const ingredients = rawObject.ingredients;
  if (!Array.isArray(ingredients)) return warnings;

  for (let i = 0; i < ingredients.length; i++) {
    const ing = ingredients[i];
    if (!ing || typeof ing !== 'object' || Array.isArray(ing)) continue;
    const rawCat = (ing as Record<string, unknown>).category;
    const { recognized } = resolveIngredientCategory(rawCat);
    if (!recognized) {
      warnings.push(
        `Ingredient #${i + 1}: unrecognized category "${String(rawCat)}" defaulted to "other".`,
      );
    }
  }
  return warnings;
}

function formatIssuePath(path: readonly PropertyKey[]): string {
  if (path.length === 0) return 'root';
  return path
    .map((segment) =>
      typeof segment === 'number' ? `[${segment}]` : String(segment),
    )
    .join('.')
    .replace(/\.\[/g, '[');
}

function validateSingleRecipeObject(rawValue: unknown): AiRecipeParseResult {
  if (!rawValue || typeof rawValue !== 'object' || Array.isArray(rawValue)) {
    return {
      ok: false,
      error: 'Expected a JSON recipe object at the top level.',
      issues: [],
    };
  }

  const validation = aiRecipeImportSchema.safeParse(rawValue);
  if (!validation.success) {
    const issues: AiRecipeValidationIssue[] = validation.error.issues.map(
      (issue) => ({
        path: formatIssuePath(issue.path),
        message: issue.message,
      }),
    );

    return {
      ok: false,
      error:
        issues.length === 1
          ? `${issues[0].path}: ${issues[0].message}`
          : `Recipe JSON has ${issues.length} validation issues.`,
      issues,
    };
  }

  const warnings = collectCategoryWarnings(rawValue as Record<string, unknown>);
  return {
    ok: true,
    data: validation.data,
    warnings,
  };
}

export function parseAiRecipeJson(rawText: string): AiRecipeParseResult {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return {
      ok: false,
      error: 'Paste JSON from your AI assistant before importing.',
      issues: [],
    };
  }

  const candidate = extractJsonCandidate(rawText);
  if (!candidate) {
    return {
      ok: false,
      error: 'No JSON object ({ ... }) was found in the pasted text.',
      issues: [],
    };
  }

  const parsedResult = tryParseJsonObject(candidate);
  if (!parsedResult.ok) {
    return {
      ok: false,
      error: `Invalid JSON syntax: ${parsedResult.error}`,
      issues: [],
    };
  }

  return validateSingleRecipeObject(parsedResult.value);
}

export function parseAiImportPayload(rawText: string): AiImportPayloadResult {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return {
      ok: false,
      error: 'Paste JSON from your AI assistant before importing.',
      issues: [],
    };
  }

  const candidates = collectJsonCandidates(rawText, true);
  if (candidates.length === 0) {
    return {
      ok: false,
      error: 'No JSON object ({ ... }) or recipe array ([ ... ]) was found in the pasted text.',
      issues: [],
    };
  }

  let parsedResult:
    | { ok: true; value: unknown }
    | { ok: false; error: string } = { ok: false, error: 'Invalid JSON syntax' };

  for (const cand of candidates) {
    const attempt = tryParseJsonObject(cand);
    if (attempt.ok && attempt.value !== null && typeof attempt.value === 'object') {
      parsedResult = attempt;
      break;
    }
    if (!parsedResult.ok && !attempt.ok) {
      parsedResult = attempt;
    }
  }

  if (!parsedResult.ok) {
    return {
      ok: false,
      error: `Invalid JSON syntax: ${parsedResult.error}`,
      issues: [],
    };
  }

  const rawValue = parsedResult.value;
  let rawRecipesList: unknown[] | null = null;

  if (Array.isArray(rawValue)) {
    rawRecipesList = rawValue;
  } else if (
    rawValue &&
    typeof rawValue === 'object' &&
    Array.isArray((rawValue as Record<string, unknown>).recipes)
  ) {
    rawRecipesList = (rawValue as Record<string, unknown>).recipes as unknown[];
  }

  if (rawRecipesList !== null) {
    if (rawRecipesList.length === 0) {
      return {
        ok: false,
        error: 'The recipes list is empty.',
        issues: [{ path: 'recipes', message: 'At least one recipe is required' }],
      };
    }

    const valid: BulkValidRecipeItem[] = [];
    const invalid: BulkInvalidRecipeItem[] = [];

    for (let i = 0; i < rawRecipesList.length; i++) {
      const item = rawRecipesList[i];
      const itemRes = validateSingleRecipeObject(item);
      if (itemRes.ok) {
        valid.push({
          index: i,
          data: itemRes.data,
          warnings: itemRes.warnings,
        });
      } else {
        const rawTitle =
          item &&
          typeof item === 'object' &&
          !Array.isArray(item) &&
          typeof (item as Record<string, unknown>).title === 'string' &&
          (item as Record<string, string>).title.trim()
            ? (item as Record<string, string>).title.trim()
            : `Recipe #${i + 1}`;
        invalid.push({
          index: i,
          titleHint: rawTitle,
          rawJson: JSON.stringify(item, null, 2) ?? 'null',
          error: itemRes.error,
          issues: itemRes.issues,
        });
      }
    }

    if (valid.length === 0) {
      const flattened: AiRecipeValidationIssue[] = [];
      for (const bad of invalid) {
        if (bad.issues.length === 0) {
          flattened.push({ path: `recipes[${bad.index}]`, message: bad.error });
        } else {
          for (const issue of bad.issues) {
            const suffix = issue.path === 'root' ? '' : `.${issue.path}`;
            flattened.push({
              path: `recipes[${bad.index}]${suffix}`,
              message: issue.message,
            });
          }
        }
      }
      return {
        ok: false,
        error: 'None of the recipes in the batch passed validation.',
        issues: flattened,
      };
    }

    return {
      ok: true,
      mode: 'multi',
      valid,
      invalid,
    };
  }

  const single = validateSingleRecipeObject(rawValue);
  if (!single.ok) {
    return single;
  }

  return {
    ok: true,
    mode: 'single',
    data: single.data,
    warnings: single.warnings,
  };
}

export const SAMPLE_AI_OUTPUT_IT = `Ecco la ricetta trascritta dagli appunti della nonna! Fammi sapere se vuoi modificarla:

\`\`\`json
{
  "title": "Spaghetti alla Carbonara della Nonna",
  "description": "Classica carbonara romana cremosa senza panna, con guanciale croccante e Pecorino Romano.",
  "servings": 4,
  "prep_time_minutes": 10,
  "cook_time_minutes": 15,
  "source_language": "it",
  "ingredients": [
    {
      "base_name": "spaghetto",
      "detail": "trafilati al bronzo",
      "quantity": 380,
      "unit": "g",
      "category": "dispensa"
    },
    {
      "base_name": "guanciale",
      "detail": "tagliato a listarelle",
      "quantity": 150,
      "unit": "g",
      "category": "salumi"
    },
    {
      "base_name": "tuorlo",
      "detail": "di uova fresche",
      "quantity": 4,
      "unit": null,
      "category": "uova"
    },
    {
      "base_name": "pecorino romano",
      "detail": "grattugiato fine",
      "quantity": "60",
      "unit": "g",
      "category": "dairy"
    },
    {
      "base_name": "pepe nero",
      "detail": "macinato fresco al momento",
      "quantity": "q.b.",
      "unit": null,
      "category": "spezie"
    }
  ],
  "instructions": [
    "Metti a bollire abbondante acqua leggermente salata per gli spaghetti.",
    "Rosola il guanciale in padella a fuoco dolce finché diventa croccante, poi tieni da parte il grasso sciolto.",
    "In una ciotola mescola i tuorli con il pecorino e abbondante pepe nero fino a ottenere una crema.",
    "Scola la pasta al dente tenendo da parte un mestolo di acqua di cottura, uniscila al guanciale fuori dal fuoco e manteca con la crema di uova."
  ],
  "notes": "Mantecare sempre lontano dal fuoco diretto per evitare l'effetto frittata.",
  "external_links": [
    {
      "label": "Video TikTok di riferimento",
      "url": "https://www.tiktok.com/@cucina/video/123456789"
    }
  ],
  "suggested_groups": ["Primi", "Grandma's Recipes", "TikTok"]
}
\`\`\`

Buon appetito!`;

export const SAMPLE_AI_OUTPUT_EN = `Sure! Here is the structured recipe extracted from that cookbook page:

{
  "title": "Roasted Garlic & Tomato Confit Pasta",
  "description": "Sweet blistered cherry tomatoes slow-roasted with garlic and olive oil, tossed with al dente rigatoni.",
  "servings": 2,
  "prep_time_minutes": 10,
  "cook_time_minutes": 35,
  "source_language": "en",
  "ingredients": [
    {
      "base_name": "Cherry Tomato",
      "detail": "halved",
      "quantity": 400,
      "unit": "g",
      "category": "produce"
    },
    {
      "base_name": "garlic",
      "detail": "whole cloves, peeled",
      "quantity": 4,
      "unit": "cloves",
      "category": "produce"
    },
    {
      "base_name": "olive oil",
      "detail": "extra virgin",
      "quantity": "1/3",
      "unit": "cup",
      "category": "pantry"
    },
    {
      "base_name": "rigatoni",
      "detail": null,
      "quantity": 220,
      "unit": "g",
      "category": "pantry"
    },
    {
      "base_name": "basil",
      "detail": "fresh leaves, torn",
      "quantity": "to taste",
      "unit": null,
      "category": "spices_herbs"
    }
  ],
  "instructions": [
    "Heat oven to 200°C (400°F) and toss cherry tomatoes and garlic cloves with olive oil and a pinch of salt.",
    "Roast for 30 minutes until tomatoes burst and caramelize.",
    "Boil rigatoni until al dente, reserve 1/2 cup pasta water, and toss with the roasted tomatoes and basil."
  ],
  "notes": "Great with burrata or toasted sourdough breadcrumbs on top.",
  "external_links": [
    {
      "label": "Original Blog Post",
      "url": "https://example.com/tomato-confit-pasta"
    }
  ],
  "suggested_groups": ["Weeknight Dinners", "Vegetarian"]
}`;

export const SAMPLE_AI_BULK_OUTPUT = `Perfetto! Ecco tutte le 3 ricette raccolte in formato Multi-Import:

\`\`\`json
{
  "mode": "multi",
  "recipes": [
    {
      "title": "Rigatoni all'Amatriciana Tradizionali",
      "description": "Sugo ricco con guanciale croccante, pomodori San Marzano, vino bianco e Pecorino Romano.",
      "servings": 4,
      "prep_time_minutes": 10,
      "cook_time_minutes": 25,
      "source_language": "it",
      "ingredients": [
        { "base_name": "rigatoni", "detail": "trafilati al bronzo", "quantity": 360, "unit": "g", "category": "dispensa" },
        { "base_name": "guanciale", "detail": "a listarelle", "quantity": 150, "unit": "g", "category": "salumi" },
        { "base_name": "pomodoro pelato", "detail": "San Marzano schiacciato", "quantity": 400, "unit": "g", "category": "verdure" },
        { "base_name": "pecorino romano", "detail": "grattugiato", "quantity": "70", "unit": "g", "category": "latticini" },
        { "base_name": "peperoncino", "detail": null, "quantity": "q.b.", "unit": null, "category": "spezie" }
      ],
      "instructions": [
        "Rosola il guanciale a fuoco dolce fino a renderlo croccante, poi tienilo da parte.",
        "Sfuma il grasso rimasto con poco vino bianco, aggiungi i pomodori pelati e il peperoncino e cuoci 15 minuti.",
        "Scola i rigatoni al dente e manteca nel sugo con il guanciale e il Pecorino lontano dal fuoco."
      ],
      "notes": "Versione classica senza aglio né cipolla.",
      "external_links": [
        { "label": "TikTok", "url": "https://www.tiktok.com/@cucina/video/987654321" }
      ],
      "suggested_groups": ["Primi", "Grandma's Recipes"]
    },
    {
      "title": "Pesto alla Genovese Veloce",
      "description": "Salsa fresca al basilico, pinoli, Parmigiano e aglio preparata a freddo.",
      "servings": 4,
      "prep_time_minutes": 15,
      "cook_time_minutes": 0,
      "source_language": "it",
      "ingredients": [
        { "base_name": "basilico", "detail": "foglie fresche lavate e asciugate", "quantity": 50, "unit": "g", "category": "erbe" },
        { "base_name": "pinolo", "detail": "tostati leggermente", "quantity": 30, "unit": "g", "category": "dispensa" },
        { "base_name": "parmigiano reggiano", "detail": "grattugiato", "quantity": 60, "unit": "g", "category": "formaggi" },
        { "base_name": "aglio", "detail": "privato dell'anima", "quantity": "1/2", "unit": "spicchio", "category": "verdure" },
        { "base_name": "olio extravergine", "detail": "delicato", "quantity": 100, "unit": "ml", "category": "dispensa" }
      ],
      "instructions": [
        "Pesta o frulla a impulsi brevi basilico, pinoli, aglio e un pizzico di sale.",
        "Incorpora il formaggio e l'olio extravergine a filo fino a ottenere una crema verde brillante."
      ],
      "notes": "Conserva in frigo coperto d'olio fino a 3 giorni.",
      "external_links": [],
      "suggested_groups": ["Primi", "Weeknight"]
    },
    {
      "title": "Lemon Herb Roast Chicken Thighs",
      "description": "Crispy-skinned chicken thighs roasted with lemon slices, smashed garlic, and fresh rosemary.",
      "servings": 4,
      "prep_time_minutes": 15,
      "cook_time_minutes": 40,
      "source_language": "en",
      "ingredients": [
        { "base_name": "chicken thigh", "detail": "bone-in, skin-on", "quantity": 800, "unit": "g", "category": "meat_seafood" },
        { "base_name": "lemon", "detail": "thinly sliced", "quantity": 1, "unit": null, "category": "produce" },
        { "base_name": "garlic", "detail": "smashed cloves", "quantity": 5, "unit": "cloves", "category": "produce" },
        { "base_name": "olive oil", "detail": "extra virgin", "quantity": 2, "unit": "tbsp", "category": "pantry" },
        { "base_name": "rosemary", "detail": "fresh sprigs", "quantity": "to taste", "unit": null, "category": "spices_herbs" }
      ],
      "instructions": [
        "Preheat oven to 210°C (410°F) and pat the chicken thighs completely dry.",
        "Toss chicken with olive oil, garlic, lemon slices, rosemary, salt, and pepper on a sheet pan.",
        "Roast skin-side up for 35–40 minutes until golden and crisp."
      ],
      "notes": "Delicious served with roasted potatoes.",
      "external_links": [
        { "label": "Food Blog", "url": "https://example.com/lemon-herb-chicken" }
      ],
      "suggested_groups": ["Weeknight", "Dinner Party"]
    }
  ]
}
\`\`\``;
