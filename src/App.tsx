import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Plus,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import AiImportModal from './components/AiImportModal';
import AuthView from './components/AuthView';
import BulkImportReview from './components/BulkImportReview';
import GroupsManagerModal from './components/GroupsManagerModal';
import Header from './components/Header';
import RecipeCard from './components/RecipeCard';
import RecipeDetail from './components/RecipeDetail';
import RecipeForm from './components/RecipeForm';
import SearchFilterBar from './components/SearchFilterBar';
import { useAuth } from './hooks/useAuth';
import type {
  BulkInvalidRecipeItem,
  BulkValidRecipeItem,
} from './lib/aiImport';
import { downloadBackupJson } from './lib/backupExport';
import type { DataStore } from './lib/dataStore';
import { createLocalDemoStore, resetDemoData } from './lib/localDemoStore';
import {
  extractIngredientSuggestions,
  filterRecipes,
} from './lib/recipeFilters';
import { createSupabaseStore } from './lib/supabaseStore';
import type {
  Group,
  GroupInput,
  RecipeFilterCriteria,
  RecipeInput,
  RecipeSaveInput,
  RecipeWithRelations,
} from './types/recipe';

type AppView = 'library' | 'detail' | 'create' | 'edit' | 'bulk-review';

const INITIAL_FILTERS: RecipeFilterCriteria = {
  query: '',
  groupId: null,
  ingredients: [],
  ingredientMatchMode: 'all',
};

export default function App() {
  const { mode, user, signOut, exitDemoMode } = useAuth();

  if (mode === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper text-ink">
        <div className="flex items-center gap-3 rounded-2xl border border-border-warm bg-surface px-6 py-4 shadow-xs">
          <BookOpen className="h-5 w-5 animate-pulse text-terracotta" />
          <span className="font-serif text-base font-medium">
            Opening your recipe book...
          </span>
        </div>
      </div>
    );
  }

  if (mode === 'unauthenticated') {
    return <AuthView />;
  }

  const isDemo = mode === 'demo';
  const modeLabel = isDemo
    ? 'Local Demo'
    : (user?.email ?? 'Signed in');

  return (
    <AuthenticatedWorkspace
      key={isDemo ? 'demo' : (user?.id ?? 'supabase')}
      isDemo={isDemo}
      modeLabel={modeLabel}
      userId={user?.id ?? null}
      onSignOut={isDemo ? exitDemoMode : signOut}
    />
  );
}

function AuthenticatedWorkspace({
  isDemo,
  modeLabel,
  userId,
  onSignOut,
}: {
  isDemo: boolean;
  modeLabel: string;
  userId: string | null;
  onSignOut: () => Promise<void> | void;
}) {
  const store: DataStore = useMemo(
    () =>
      !isDemo && userId ? createSupabaseStore(userId) : createLocalDemoStore(),
    [isDemo, userId],
  );

  const [recipes, setRecipes] = useState<RecipeWithRelations[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});

  const [loadingData, setLoadingData] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [view, setView] = useState<AppView>('library');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [bulkReviewKey, setBulkReviewKey] = useState(0);
  const [pendingAiImport, setPendingAiImport] = useState<{
    data: RecipeInput;
    warnings: string[];
  } | null>(null);
  const [pendingBulkImport, setPendingBulkImport] = useState<{
    valid: BulkValidRecipeItem[];
    invalid: BulkInvalidRecipeItem[];
  } | null>(null);

  const [filters, setFilters] = useState<RecipeFilterCriteria>(INITIAL_FILTERS);
  const [headerAiModalOpen, setHeaderAiModalOpen] = useState(false);
  const [groupsModalOpen, setGroupsModalOpen] = useState(false);
  const [deletingRecipe, setDeletingRecipe] = useState(false);

  const [toast, setToast] = useState<{
    message: string;
    tone: 'success' | 'error';
  } | null>(null);

  const showToast = useCallback(
    (message: string, tone: 'success' | 'error' = 'success') => {
      setToast({ message, tone });
    },
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const hydrateLibrary = useCallback(async () => {
    setLoadingData(true);
    setLoadError(null);
    try {
      const data = await store.fetchAll();
      setRecipes(data.recipes);
      setGroups(data.groups);

      const paths = data.recipes
        .map((r) => r.photo_path)
        .filter((p): p is string => Boolean(p));
      if (paths.length > 0) {
        const resolved = await store.resolvePhotoUrls(paths);
        setPhotoUrls(resolved);
      } else {
        setPhotoUrls({});
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Could not load your recipes.',
      );
    } finally {
      setLoadingData(false);
    }
  }, [store]);

  useEffect(() => {
    let cancelled = false;
    store
      .fetchAll()
      .then(async (data) => {
        if (cancelled) return;
        setRecipes(data.recipes);
        setGroups(data.groups);
        const paths = data.recipes
          .map((r) => r.photo_path)
          .filter((p): p is string => Boolean(p));
        const resolved =
          paths.length > 0 ? await store.resolvePhotoUrls(paths) : {};
        if (cancelled) return;
        setPhotoUrls(resolved);
        setLoadError(null);
        setLoadingData(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(
          err instanceof Error ? err.message : 'Could not load your recipes.',
        );
        setLoadingData(false);
      });
    return () => {
      cancelled = true;
    };
  }, [store]);

  const selectedRecipe = useMemo(
    () => recipes.find((r) => r.id === selectedRecipeId) ?? null,
    [recipes, selectedRecipeId],
  );

  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const recipe of recipes) {
      for (const group of recipe.groups) {
        counts[group.id] = (counts[group.id] ?? 0) + 1;
      }
    }
    return counts;
  }, [recipes]);

  const ingredientSuggestions = useMemo(
    () => extractIngredientSuggestions(recipes),
    [recipes],
  );

  const filteredMatches = useMemo(
    () => filterRecipes(recipes, filters),
    [recipes, filters],
  );

  async function resolveSinglePhoto(photoPath: string | null) {
    if (!photoPath) return;
    const resolved = await store.resolvePhotoUrls([photoPath]);
    if (resolved[photoPath]) {
      setPhotoUrls((prev) => ({ ...prev, ...resolved }));
    }
  }

  function openNewRecipe(aiImport: { data: RecipeInput; warnings: string[] } | null = null) {
    setPendingAiImport(aiImport);
    setFormKey((k) => k + 1);
    setView('create');
  }

  async function handleSaveNewRecipe(input: RecipeSaveInput) {
    const created = await store.createRecipe(input);
    setRecipes((prev) => [created, ...prev]);
    await resolveSinglePhoto(created.photo_path);
    setPendingAiImport(null);
    setSelectedRecipeId(created.id);
    setView('detail');
    showToast(`Saved "${created.title}".`);
  }

  async function handleSaveBulkRecipeItem(input: RecipeSaveInput) {
    const created = await store.createRecipe(input);
    setRecipes((prev) => [created, ...prev]);
    await resolveSinglePhoto(created.photo_path);
  }

  async function handleSaveEditedRecipe(input: RecipeSaveInput) {
    if (!selectedRecipe) return;
    const updated = await store.updateRecipe(
      selectedRecipe.id,
      selectedRecipe.photo_path,
      input,
    );
    setRecipes((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
    await resolveSinglePhoto(updated.photo_path);
    setSelectedRecipeId(updated.id);
    setView('detail');
    showToast(`Updated "${updated.title}".`);
  }

  async function handleDeleteSelectedRecipe() {
    if (!selectedRecipe) return;
    setDeletingRecipe(true);
    try {
      await store.deleteRecipe(selectedRecipe.id, selectedRecipe.photo_path);
      const removedTitle = selectedRecipe.title;
      setRecipes((prev) => prev.filter((item) => item.id !== selectedRecipe.id));
      setSelectedRecipeId(null);
      setView('library');
      showToast(`Deleted "${removedTitle}".`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not delete recipe.',
        'error',
      );
    } finally {
      setDeletingRecipe(false);
    }
  }

  async function handleCreateGroup(input: GroupInput): Promise<Group> {
    const created = await store.createGroup(input);
    setGroups((prev) =>
      [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
    );
    showToast(`Group "${created.name}" created.`);
    return created;
  }

  async function handleUpdateGroup(
    groupId: string,
    input: GroupInput,
  ): Promise<Group> {
    const updated = await store.updateGroup(groupId, input);
    setGroups((prev) =>
      prev
        .map((g) => (g.id === groupId ? updated : g))
        .sort((a, b) => a.name.localeCompare(b.name)),
    );
    setRecipes((prev) =>
      prev.map((recipe) => ({
        ...recipe,
        groups: recipe.groups
          .map((g) => (g.id === groupId ? updated : g))
          .sort((a, b) => a.name.localeCompare(b.name)),
      })),
    );
    showToast(`Updated group "${updated.name}".`);
    return updated;
  }

  async function handleDeleteGroup(groupId: string): Promise<void> {
    await store.deleteGroup(groupId);
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
    setRecipes((prev) =>
      prev.map((recipe) => ({
        ...recipe,
        groups: recipe.groups.filter((g) => g.id !== groupId),
      })),
    );
    setFilters((prev) =>
      prev.groupId === groupId ? { ...prev, groupId: null } : prev,
    );
    showToast('Group deleted (recipes kept safely).');
  }

  function handleExportJson() {
    downloadBackupJson(groups, recipes);
    showToast(
      `Exported ${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'} to JSON.`,
    );
  }

  async function handleResetDemo() {
    resetDemoData();
    setFilters(INITIAL_FILTERS);
    setSelectedRecipeId(null);
    setView('library');
    await hydrateLibrary();
    showToast('Demo cookbook restored.');
  }

  function handleFilterByIngredientFromDetail(baseName: string) {
    setFilters((prev) => ({
      ...prev,
      ingredients: prev.ingredients.includes(baseName)
        ? prev.ingredients
        : [...prev.ingredients, baseName],
    }));
    setView('library');
  }

  function handleSelectGroupFromDetail(groupId: string) {
    setFilters((prev) => ({ ...prev, groupId }));
    setView('library');
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Header
        modeLabel={modeLabel}
        isDemo={isDemo}
        recipeCount={recipes.length}
        onGoHome={() => {
          setPendingAiImport(null);
          setPendingBulkImport(null);
          setView('library');
        }}
        onOpenAiImport={() => setHeaderAiModalOpen(true)}
        onNewRecipe={() => openNewRecipe(null)}
        onExportJson={handleExportJson}
        onSignOut={onSignOut}
      />

      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 lg:py-9">
        {loadError && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={hydrateLibrary}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {view === 'create' && (
          <RecipeForm
            key={`create-${formKey}`}
            initialAiImport={pendingAiImport}
            groups={groups}
            onQuickCreateGroup={handleCreateGroup}
            onSave={handleSaveNewRecipe}
            onCancel={() => {
              setPendingAiImport(null);
              setView('library');
            }}
          />
        )}

        {view === 'edit' && selectedRecipe && (
          <RecipeForm
            key={`edit-${selectedRecipe.id}`}
            initialRecipe={selectedRecipe}
            initialPhotoUrl={
              selectedRecipe.photo_path
                ? photoUrls[selectedRecipe.photo_path]
                : undefined
            }
            groups={groups}
            onQuickCreateGroup={handleCreateGroup}
            onSave={handleSaveEditedRecipe}
            onCancel={() => setView('detail')}
          />
        )}

        {view === 'detail' && selectedRecipe && (
          <RecipeDetail
            recipe={selectedRecipe}
            photoUrl={
              selectedRecipe.photo_path
                ? photoUrls[selectedRecipe.photo_path]
                : undefined
            }
            onBack={() => setView('library')}
            onEdit={() => setView('edit')}
            onDelete={handleDeleteSelectedRecipe}
            deleting={deletingRecipe}
            onFilterByIngredient={handleFilterByIngredientFromDetail}
            onSelectGroup={handleSelectGroupFromDetail}
          />
        )}

        {view === 'bulk-review' && pendingBulkImport && (
          <BulkImportReview
            key={`bulk-${bulkReviewKey}`}
            initialValid={pendingBulkImport.valid}
            initialInvalid={pendingBulkImport.invalid}
            groups={groups}
            existingRecipeTitles={recipes.map((r) => r.title)}
            onQuickCreateGroup={handleCreateGroup}
            onSaveRecipe={handleSaveBulkRecipeItem}
            onCancel={() => {
              setPendingBulkImport(null);
              setView('library');
            }}
            onComplete={(savedCount) => {
              setPendingBulkImport(null);
              setView('library');
              showToast(
                `Imported ${savedCount} ${savedCount === 1 ? 'recipe' : 'recipes'} into your library.`,
              );
            }}
          />
        )}

        {(view === 'library' ||
          ((view === 'detail' || view === 'edit') && !selectedRecipe) ||
          (view === 'bulk-review' && !pendingBulkImport)) && (
          <div className="space-y-6">
            <SearchFilterBar
              criteria={filters}
              onChange={setFilters}
              groups={groups}
              groupCounts={groupCounts}
              totalRecipesCount={recipes.length}
              filteredCount={filteredMatches.length}
              ingredientSuggestions={ingredientSuggestions}
              onOpenGroupsManager={() => setGroupsModalOpen(true)}
            />

            {loadingData ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((skeleton) => (
                  <div
                    key={skeleton}
                    className="h-72 animate-pulse rounded-2xl border border-border-warm bg-surface/60"
                  />
                ))}
              </div>
            ) : recipes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border-warm bg-surface/75 p-10 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sand text-terracotta">
                  <BookOpen className="h-6 w-6" />
                </div>
                <h2 className="mt-4 font-serif text-2xl font-semibold text-ink">
                  Your recipe book is empty
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-muted">
                  Add your first recipe manually or import one in seconds using
                  our zero-cost ChatGPT/Gemini/Claude prompt.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setHeaderAiModalOpen(true)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-warm bg-paper px-4 py-2.5 text-sm font-semibold text-ink hover:bg-sand"
                  >
                    <Sparkles className="h-4 w-4 text-terracotta" />
                    <span>Import from AI JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openNewRecipe(null)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-terracotta px-4 py-2.5 text-sm font-semibold text-white hover:bg-terracotta-dark"
                  >
                    <Plus className="h-4 w-4" />
                    <span>New Recipe</span>
                  </button>
                  {isDemo && (
                    <button
                      type="button"
                      onClick={handleResetDemo}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-warm bg-surface px-4 py-2.5 text-sm font-medium text-muted hover:bg-sand hover:text-ink"
                    >
                      <RefreshCw className="h-4 w-4" />
                      <span>Restore Demo Recipes</span>
                    </button>
                  )}
                </div>
              </div>
            ) : filteredMatches.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border-warm bg-surface/75 p-10 text-center">
                <h2 className="font-serif text-xl font-semibold text-ink">
                  No recipes match these filters
                </h2>
                <p className="mt-2 text-sm text-muted">
                  Try removing an ingredient chip, switching from Match ALL to
                  Match ANY, or clearing your search query.
                </p>
                <button
                  type="button"
                  onClick={() => setFilters(INITIAL_FILTERS)}
                  className="mt-4 cursor-pointer rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-paper hover:bg-ink/90"
                >
                  Clear all filters
                </button>
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredMatches.map(({ recipe, matchedIngredients }) => (
                  <RecipeCard
                    key={recipe.id}
                    recipe={recipe}
                    photoUrl={
                      recipe.photo_path
                        ? photoUrls[recipe.photo_path]
                        : undefined
                    }
                    matchedIngredients={matchedIngredients}
                    onSelect={(chosen) => {
                      setSelectedRecipeId(chosen.id);
                      setView('detail');
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <AiImportModal
        isOpen={headerAiModalOpen}
        onClose={() => setHeaderAiModalOpen(false)}
        onImportSuccess={(data, warnings) => {
          setHeaderAiModalOpen(false);
          openNewRecipe({ data, warnings });
        }}
        onBulkImportSuccess={(valid, invalid) => {
          setHeaderAiModalOpen(false);
          setPendingAiImport(null);
          setPendingBulkImport({ valid, invalid });
          setBulkReviewKey((k) => k + 1);
          setView('bulk-review');
        }}
      />

      <GroupsManagerModal
        isOpen={groupsModalOpen}
        groups={groups}
        groupCounts={groupCounts}
        onClose={() => setGroupsModalOpen(false)}
        onCreateGroup={handleCreateGroup}
        onUpdateGroup={handleUpdateGroup}
        onDeleteGroup={handleDeleteGroup}
      />

      {toast && (
        <div
          role="status"
          className={`fixed right-5 bottom-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
            toast.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-olive/30 bg-surface text-ink'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 text-red-700" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-olive" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 cursor-pointer rounded p-0.5 text-muted hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
