import type {
  Group,
  GroupInput,
  RecipeIngredient,
  RecipeSaveInput,
  RecipeWithRelations,
} from '../types/recipe';
import { normalizeBaseName } from './aiImport';
import type { DataStore } from './dataStore';
import { compressRecipePhoto, fileToDataUrl } from './imageCompression';

const DEMO_STORAGE_KEY = 'ricette_demo_v1';
const DEMO_USER_ID = 'demo-user';

interface DemoStoredRecipe {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  servings: number | null;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  instructions: string[];
  notes: string | null;
  external_links: { label: string; url: string }[];
  photo_path: string | null;
  source_language: string | null;
  is_favorite?: boolean;
  created_at: string;
  updated_at: string;
  ingredients: RecipeIngredient[];
  group_ids: string[];
}

interface DemoDatabase {
  groups: Group[];
  recipes: DemoStoredRecipe[];
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `demo-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createInitialDemoDatabase(): DemoDatabase {
  const now = '2026-12-01T12:00:00.000Z';
  const gGrandmaId = 'demo-group-grandma';
  const gTikTokId = 'demo-group-tiktok';
  const gWeeknightId = 'demo-group-weeknight';

  const groups: Group[] = [
    {
      id: gGrandmaId,
      user_id: DEMO_USER_ID,
      name: "Grandma's Recipes",
      description: 'Handwritten family classics passed down on recipe cards.',
      color: '#C25934',
      created_at: now,
      updated_at: now,
    },
    {
      id: gTikTokId,
      user_id: DEMO_USER_ID,
      name: 'TikTok',
      description: 'Saved video recipes & quick viral ideas.',
      color: '#3F6A78',
      created_at: now,
      updated_at: now,
    },
    {
      id: gWeeknightId,
      user_id: DEMO_USER_ID,
      name: 'Weeknight',
      description: '30-minute pantry staples for busy evenings.',
      color: '#4A6B4E',
      created_at: now,
      updated_at: now,
    },
  ];

  const recipes: DemoStoredRecipe[] = [
    {
      id: 'demo-recipe-carbonara',
      user_id: DEMO_USER_ID,
      title: 'Spaghetti alla Carbonara della Nonna',
      description:
        'Creamy Roman carbonara made with crisp guanciale, egg yolks, Pecorino Romano, and freshly cracked black pepper.',
      servings: 4,
      prep_time_minutes: 10,
      cook_time_minutes: 15,
      instructions: [
        'Bring a large pot of lightly salted water to a boil and cook the spaghetti until al dente.',
        'Sauté the guanciale strips in a wide pan over medium-low heat until crisp, then turn off the heat and reserve some rendered fat.',
        'Whisk egg yolks with grated Pecorino Romano and generous black pepper in a bowl until smooth.',
        'Transfer pasta to the pan off the heat with a splash of pasta water, stir in the egg cream quickly so it turns glossy without scrambling.',
      ],
      notes: 'Always toss off direct heat so the eggs stay silky and never curdle.',
      external_links: [
        {
          label: 'TikTok',
          url: 'https://www.tiktok.com/@cucina/video/123456789',
        },
      ],
      photo_path: null,
      source_language: 'it',
      is_favorite: true,
      created_at: '2026-12-01T12:00:00.000Z',
      updated_at: '2026-12-07T18:00:00.000Z',
      group_ids: [gGrandmaId, gTikTokId],
      ingredients: [
        {
          id: 'demo-ing-1',
          recipe_id: 'demo-recipe-carbonara',
          base_name: 'spaghetto',
          detail: 'trafilati al bronzo',
          quantity: 380,
          unit: 'g',
          category: 'pantry',
          sort_order: 0,
          created_at: now,
        },
        {
          id: 'demo-ing-2',
          recipe_id: 'demo-recipe-carbonara',
          base_name: 'guanciale',
          detail: 'cut into strips',
          quantity: 150,
          unit: 'g',
          category: 'meat_seafood',
          sort_order: 1,
          created_at: now,
        },
        {
          id: 'demo-ing-3',
          recipe_id: 'demo-recipe-carbonara',
          base_name: 'uovo',
          detail: 'fresh yolks',
          quantity: 4,
          unit: null,
          category: 'dairy',
          sort_order: 2,
          created_at: now,
        },
        {
          id: 'demo-ing-4',
          recipe_id: 'demo-recipe-carbonara',
          base_name: 'pecorino romano',
          detail: 'finely grated',
          quantity: 60,
          unit: 'g',
          category: 'dairy',
          sort_order: 3,
          created_at: now,
        },
        {
          id: 'demo-ing-5',
          recipe_id: 'demo-recipe-carbonara',
          base_name: 'pepe nero',
          detail: 'freshly cracked',
          quantity: null,
          unit: 'q.b.',
          category: 'spices_herbs',
          sort_order: 4,
          created_at: now,
        },
      ],
    },
    {
      id: 'demo-recipe-confit',
      user_id: DEMO_USER_ID,
      title: 'Roasted Garlic & Tomato Confit Pasta',
      description:
        'Sweet blistered cherry tomatoes slow-roasted with garlic and olive oil, tossed with al dente rigatoni and torn basil.',
      servings: 2,
      prep_time_minutes: 10,
      cook_time_minutes: 35,
      instructions: [
        'Heat oven to 200°C (400°F) and toss cherry tomatoes and whole peeled garlic cloves with olive oil and a pinch of salt.',
        'Roast for 30 minutes until the tomatoes burst and the garlic turns golden and jammy.',
        'Boil rigatoni until al dente, reserve 1/2 cup pasta water, and toss everything together with torn basil.',
      ],
      notes: 'Add burrata or toasted sourdough breadcrumbs before serving.',
      external_links: [
        {
          label: 'Food Blog',
          url: 'https://example.com/tomato-confit-pasta',
        },
      ],
      photo_path: null,
      source_language: 'en',
      created_at: '2026-12-01T12:00:00.000Z',
      updated_at: '2026-12-06T12:00:00.000Z',
      group_ids: [gWeeknightId, gTikTokId],
      ingredients: [
        {
          id: 'demo-ing-6',
          recipe_id: 'demo-recipe-confit',
          base_name: 'pomodoro',
          detail: 'cherry tomatoes, halved',
          quantity: 400,
          unit: 'g',
          category: 'produce',
          sort_order: 0,
          created_at: now,
        },
        {
          id: 'demo-ing-7',
          recipe_id: 'demo-recipe-confit',
          base_name: 'aglio',
          detail: 'whole peeled cloves',
          quantity: 4,
          unit: 'cloves',
          category: 'produce',
          sort_order: 1,
          created_at: now,
        },
        {
          id: 'demo-ing-8',
          recipe_id: 'demo-recipe-confit',
          base_name: 'olio extravergine',
          detail: null,
          quantity: 60,
          unit: 'ml',
          category: 'pantry',
          sort_order: 2,
          created_at: now,
        },
        {
          id: 'demo-ing-9',
          recipe_id: 'demo-recipe-confit',
          base_name: 'rigatoni',
          detail: null,
          quantity: 220,
          unit: 'g',
          category: 'pantry',
          sort_order: 3,
          created_at: now,
        },
        {
          id: 'demo-ing-10',
          recipe_id: 'demo-recipe-confit',
          base_name: 'basilico',
          detail: 'fresh leaves, torn',
          quantity: null,
          unit: 'to taste',
          category: 'spices_herbs',
          sort_order: 4,
          created_at: now,
        },
      ],
    },
    {
      id: 'demo-recipe-tiramisu',
      user_id: DEMO_USER_ID,
      title: 'Tiramisù Classico della Casa',
      description:
        'Layered savoiardi dipped in espresso with whipped mascarpone cream and bitter cocoa powder.',
      servings: 6,
      prep_time_minutes: 25,
      cook_time_minutes: 0,
      instructions: [
        'Brew strong espresso and let it cool completely in a shallow dish.',
        'Whisk egg yolks with sugar until pale, then gently fold in mascarpone until velvety.',
        'Whip egg whites to stiff peaks and fold carefully into the mascarpone cream.',
        'Dip savoiardi briefly in coffee, layer with cream in a dish, dust with cocoa powder, and chill at least 4 hours.',
      ],
      notes: 'Tastes even better the next morning once the biscuits soften evenly.',
      external_links: [],
      photo_path: null,
      source_language: 'it',
      created_at: '2026-12-01T12:00:00.000Z',
      updated_at: '2026-12-05T12:00:00.000Z',
      group_ids: [gGrandmaId],
      ingredients: [
        {
          id: 'demo-ing-11',
          recipe_id: 'demo-recipe-tiramisu',
          base_name: 'mascarpone',
          detail: 'cold',
          quantity: 500,
          unit: 'g',
          category: 'dairy',
          sort_order: 0,
          created_at: now,
        },
        {
          id: 'demo-ing-12',
          recipe_id: 'demo-recipe-tiramisu',
          base_name: 'uovo',
          detail: 'separated',
          quantity: 4,
          unit: null,
          category: 'dairy',
          sort_order: 1,
          created_at: now,
        },
        {
          id: 'demo-ing-13',
          recipe_id: 'demo-recipe-tiramisu',
          base_name: 'savoiardo',
          detail: null,
          quantity: 300,
          unit: 'g',
          category: 'bakery',
          sort_order: 2,
          created_at: now,
        },
        {
          id: 'demo-ing-14',
          recipe_id: 'demo-recipe-tiramisu',
          base_name: 'caffè espresso',
          detail: 'unsweetened, cooled',
          quantity: 250,
          unit: 'ml',
          category: 'beverages',
          sort_order: 3,
          created_at: now,
        },
        {
          id: 'demo-ing-15',
          recipe_id: 'demo-recipe-tiramisu',
          base_name: 'cacao amaro',
          detail: 'for dusting',
          quantity: null,
          unit: 'q.b.',
          category: 'pantry',
          sort_order: 4,
          created_at: now,
        },
      ],
    },
  ];

  return { groups, recipes };
}

function loadDemoDatabase(): DemoDatabase {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      const seeded = createInitialDemoDatabase();
      saveDemoDatabase(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as DemoDatabase;
    if (!Array.isArray(parsed.groups) || !Array.isArray(parsed.recipes)) {
      throw new Error('Corrupt demo store');
    }
    return parsed;
  } catch {
    const seeded = createInitialDemoDatabase();
    saveDemoDatabase(seeded);
    return seeded;
  }
}

function saveDemoDatabase(db: DemoDatabase): void {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
}

function hydrateDemoRecipe(
  recipe: DemoStoredRecipe,
  groupsById: Map<string, Group>,
): RecipeWithRelations {
  const groups: Group[] = [];
  for (const gid of recipe.group_ids) {
    const group = groupsById.get(gid);
    if (group) groups.push(group);
  }
  groups.sort((a, b) => a.name.localeCompare(b.name));

  return {
    id: recipe.id,
    user_id: recipe.user_id,
    title: recipe.title,
    description: recipe.description,
    servings: recipe.servings,
    prep_time_minutes: recipe.prep_time_minutes,
    cook_time_minutes: recipe.cook_time_minutes,
    instructions: recipe.instructions,
    notes: recipe.notes,
    external_links: recipe.external_links,
    photo_path: recipe.photo_path,
    source_language: recipe.source_language,
    is_favorite: Boolean(recipe.is_favorite),
    created_at: recipe.created_at,
    updated_at: recipe.updated_at,
    ingredients: [...recipe.ingredients].sort(
      (a, b) => a.sort_order - b.sort_order,
    ),
    groups,
  };
}

export function resetDemoData(): void {
  const seeded = createInitialDemoDatabase();
  saveDemoDatabase(seeded);
}

export function createLocalDemoStore(): DataStore {
  return {
    async fetchAll() {
      const db = loadDemoDatabase();
      const groups = [...db.groups].sort((a, b) => a.name.localeCompare(b.name));
      const groupsById = new Map(groups.map((g) => [g.id, g]));
      const recipes = db.recipes
        .map((r) => hydrateDemoRecipe(r, groupsById))
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      return { recipes, groups };
    },

    async createRecipe(input: RecipeSaveInput) {
      const db = loadDemoDatabase();
      const now = new Date().toISOString();
      const recipeId = createId();

      let photoPath: string | null = null;
      if (input.photo_file) {
        const compressed = await compressRecipePhoto(input.photo_file);
        photoPath = await fileToDataUrl(compressed.file);
      }

      const ingredients: RecipeIngredient[] = input.ingredients.map(
        (ing, idx) => ({
          id: createId(),
          recipe_id: recipeId,
          base_name: normalizeBaseName(ing.base_name),
          detail: ing.detail?.trim() || null,
          quantity: ing.quantity,
          unit: ing.unit?.trim() || null,
          category: ing.category,
          sort_order: idx,
          created_at: now,
        }),
      );

      const stored: DemoStoredRecipe = {
        id: recipeId,
        user_id: DEMO_USER_ID,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        servings: input.servings,
        prep_time_minutes: input.prep_time_minutes,
        cook_time_minutes: input.cook_time_minutes,
        instructions: input.instructions,
        notes: input.notes?.trim() || null,
        external_links: input.external_links,
        photo_path: photoPath,
        source_language: input.source_language?.trim() || null,
        is_favorite: Boolean(input.is_favorite),
        created_at: now,
        updated_at: now,
        ingredients,
        group_ids: Array.from(new Set(input.group_ids)),
      };

      db.recipes.unshift(stored);
      saveDemoDatabase(db);

      const groupsById = new Map(db.groups.map((g) => [g.id, g]));
      return hydrateDemoRecipe(stored, groupsById);
    },

    async updateRecipe(
      recipeId: string,
      existingPhotoPath: string | null,
      input: RecipeSaveInput,
    ) {
      const db = loadDemoDatabase();
      const idx = db.recipes.findIndex((r) => r.id === recipeId);
      if (idx === -1) {
        throw new Error('Recipe not found.');
      }

      let nextPhotoPath = existingPhotoPath;
      if (input.photo_file) {
        const compressed = await compressRecipePhoto(input.photo_file);
        nextPhotoPath = await fileToDataUrl(compressed.file);
      } else if (input.remove_photo) {
        nextPhotoPath = null;
      }

      const now = new Date().toISOString();
      const existing = db.recipes[idx];
      const updated: DemoStoredRecipe = {
        ...existing,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        servings: input.servings,
        prep_time_minutes: input.prep_time_minutes,
        cook_time_minutes: input.cook_time_minutes,
        instructions: input.instructions,
        notes: input.notes?.trim() || null,
        external_links: input.external_links,
        photo_path: nextPhotoPath,
        source_language: input.source_language?.trim() || null,
        is_favorite:
          input.is_favorite !== undefined
            ? Boolean(input.is_favorite)
            : Boolean(existing.is_favorite),
        updated_at: now,
        group_ids: Array.from(new Set(input.group_ids)),
        ingredients: input.ingredients.map((ing, i) => ({
          id: createId(),
          recipe_id: recipeId,
          base_name: normalizeBaseName(ing.base_name),
          detail: ing.detail?.trim() || null,
          quantity: ing.quantity,
          unit: ing.unit?.trim() || null,
          category: ing.category,
          sort_order: i,
          created_at: now,
        })),
      };

      db.recipes[idx] = updated;
      saveDemoDatabase(db);

      const groupsById = new Map(db.groups.map((g) => [g.id, g]));
      return hydrateDemoRecipe(updated, groupsById);
    },

    async deleteRecipe(recipeId: string) {
      const db = loadDemoDatabase();
      db.recipes = db.recipes.filter((r) => r.id !== recipeId);
      saveDemoDatabase(db);
    },

    async toggleFavorite(recipeId: string, isFavorite: boolean) {
      const db = loadDemoDatabase();
      const idx = db.recipes.findIndex((r) => r.id === recipeId);
      if (idx === -1) {
        throw new Error('Recipe not found.');
      }
      db.recipes[idx] = {
        ...db.recipes[idx],
        is_favorite: Boolean(isFavorite),
      };
      saveDemoDatabase(db);
      return Boolean(isFavorite);
    },

    async createGroup(input: GroupInput) {
      const db = loadDemoDatabase();
      const cleanName = input.name.trim();
      const duplicate = db.groups.some(
        (g) => g.name.trim().toLowerCase() === cleanName.toLowerCase(),
      );
      if (duplicate) {
        throw new Error('A group with this name already exists.');
      }

      const now = new Date().toISOString();
      const group: Group = {
        id: createId(),
        user_id: DEMO_USER_ID,
        name: cleanName,
        description: input.description?.trim() || null,
        color: input.color || null,
        created_at: now,
        updated_at: now,
      };
      db.groups.push(group);
      saveDemoDatabase(db);
      return group;
    },

    async updateGroup(groupId: string, input: GroupInput) {
      const db = loadDemoDatabase();
      const idx = db.groups.findIndex((g) => g.id === groupId);
      if (idx === -1) {
        throw new Error('Group not found.');
      }
      const cleanName = input.name.trim();
      const duplicate = db.groups.some(
        (g) =>
          g.id !== groupId &&
          g.name.trim().toLowerCase() === cleanName.toLowerCase(),
      );
      if (duplicate) {
        throw new Error('A group with this name already exists.');
      }

      const updated: Group = {
        ...db.groups[idx],
        name: cleanName,
        description: input.description?.trim() || null,
        color: input.color || null,
        updated_at: new Date().toISOString(),
      };
      db.groups[idx] = updated;
      saveDemoDatabase(db);
      return updated;
    },

    async deleteGroup(groupId: string) {
      const db = loadDemoDatabase();
      db.groups = db.groups.filter((g) => g.id !== groupId);
      db.recipes = db.recipes.map((r) => ({
        ...r,
        group_ids: r.group_ids.filter((id) => id !== groupId),
      }));
      saveDemoDatabase(db);
    },

    async resolvePhotoUrls(photoPaths: string[]) {
      const map: Record<string, string> = {};
      for (const p of photoPaths) {
        if (p) map[p] = p;
      }
      return map;
    },
  };
}
