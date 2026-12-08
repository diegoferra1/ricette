import type {
  Group,
  GroupInput,
  RecipeSaveInput,
  RecipeWithRelations,
} from '../types/recipe';

export interface DataStore {
  fetchAll(): Promise<{ recipes: RecipeWithRelations[]; groups: Group[] }>;
  createRecipe(input: RecipeSaveInput): Promise<RecipeWithRelations>;
  updateRecipe(
    recipeId: string,
    existingPhotoPath: string | null,
    input: RecipeSaveInput,
  ): Promise<RecipeWithRelations>;
  deleteRecipe(recipeId: string, photoPath: string | null): Promise<void>;
  toggleFavorite(recipeId: string, isFavorite: boolean): Promise<boolean>;
  createGroup(input: GroupInput): Promise<Group>;
  updateGroup(groupId: string, input: GroupInput): Promise<Group>;
  deleteGroup(groupId: string): Promise<void>;
  resolvePhotoUrls(photoPaths: string[]): Promise<Record<string, string>>;
}
