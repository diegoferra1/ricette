export const INGREDIENT_CATEGORIES = [
  'produce',
  'dairy',
  'meat_seafood',
  'pantry',
  'bakery',
  'spices_herbs',
  'frozen',
  'beverages',
  'other',
] as const;

export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

export interface ExternalLink {
  label: string;
  url: string;
}

export interface RecipeIngredientInput {
  base_name: string;
  detail: string | null;
  quantity: number | null;
  unit: string | null;
  category: IngredientCategory;
}

export interface RecipeIngredient extends RecipeIngredientInput {
  id: string;
  recipe_id: string;
  sort_order: number;
  created_at: string;
}

export interface RecipeInput {
  title: string;
  description: string | null;
  servings: number | null;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  source_language: string | null;
  ingredients: RecipeIngredientInput[];
  instructions: string[];
  notes: string | null;
  external_links: ExternalLink[];
  suggested_groups: string[];
}

export interface Recipe {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  servings: number | null;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  instructions: string[];
  notes: string | null;
  external_links: ExternalLink[];
  photo_path: string | null;
  source_language: string | null;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
}

export interface Group {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  color: string | null;
  created_at: string;
  updated_at: string;
}

export interface RecipeWithRelations extends Recipe {
  ingredients: RecipeIngredient[];
  groups: Group[];
}

export interface RecipeBackupExport {
  schema_version: 1;
  exported_at: string;
  groups: Group[];
  recipes: RecipeWithRelations[];
}

export const GROUP_COLOR_SWATCHES = [
  '#C25934',
  '#4A6B4E',
  '#B8791A',
  '#7C5233',
  '#3F6A78',
  '#8C4A5A',
] as const;

export interface RecipeSaveInput {
  title: string;
  description: string | null;
  servings: number | null;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  source_language: string | null;
  ingredients: RecipeIngredientInput[];
  instructions: string[];
  notes: string | null;
  external_links: ExternalLink[];
  group_ids: string[];
  is_favorite?: boolean;
  photo_file?: File | null;
  remove_photo?: boolean;
}

export interface GroupInput {
  name: string;
  description: string | null;
  color: string | null;
}

export type IngredientMatchMode = 'all' | 'any';

export interface RecipeFilterCriteria {
  query: string;
  groupId: string | null;
  favoritesOnly: boolean;
  ingredients: string[];
  ingredientMatchMode: IngredientMatchMode;
}

export interface FilteredRecipeMatch {
  recipe: RecipeWithRelations;
  matchedIngredients: string[];
}

export type ShareResourceType = 'recipe' | 'group';

export interface ShareLink {
  id: string;
  token: string;
  resource_type: ShareResourceType;
  recipe_id: string | null;
  group_id: string | null;
  allow_copy: boolean;
  created_at: string;
  expires_at: string | null;
}

export interface SharedGroupSummary {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
}

export interface SharedRecipe {
  id: string;
  title: string;
  description: string | null;
  servings: number | null;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  instructions: string[];
  notes: string | null;
  external_links: ExternalLink[];
  photo_path: string | null;
  source_language: string | null;
  created_at: string;
  updated_at: string;
  ingredients: RecipeIngredient[];
  groups: SharedGroupSummary[];
}

export type SharedResourcePayload =
  | {
      resource_type: 'recipe';
      allow_copy: boolean;
      created_at: string;
      recipe: SharedRecipe;
    }
  | {
      resource_type: 'group';
      allow_copy: boolean;
      created_at: string;
      group: SharedGroupSummary;
      recipes: SharedRecipe[];
    };
