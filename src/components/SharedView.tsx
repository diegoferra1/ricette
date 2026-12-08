import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  BookmarkPlus,
  Check,
  Clock,
  FolderHeart,
  Loader2,
  Share2,
  Users,
  Utensils,
} from 'lucide-react';
import {
  fetchSharedResource,
  resolveSharedPhotoUrls,
} from '../lib/sharing';
import type {
  SharedGroupSummary,
  SharedRecipe,
  SharedResourcePayload,
} from '../types/recipe';
import BrandLogo from './BrandLogo';
import CookModeView from './CookModeView';
import RecipeDetail from './RecipeDetail';

interface SharedViewProps {
  token: string;
  canSaveToLibrary: boolean;
  onSaveRecipeToLibrary?: (
    recipe: SharedRecipe,
    photoUrl?: string,
  ) => Promise<void>;
  onSaveCollectionToLibrary?: (
    group: SharedGroupSummary,
    recipes: SharedRecipe[],
    photoUrls: Record<string, string>,
  ) => Promise<{ imported: number; skipped: number }>;
  onExitShare: () => void;
}

export default function SharedView({
  token,
  canSaveToLibrary,
  onSaveRecipeToLibrary,
  onSaveCollectionToLibrary,
  onExitShare,
}: SharedViewProps) {
  const [loadedState, setLoadedState] = useState<{
    token: string;
    payload: SharedResourcePayload | null;
    error: string | null;
    photoUrls: Record<string, string>;
  } | null>(null);
  const [selectedGroupRecipeId, setSelectedGroupRecipeId] = useState<
    string | null
  >(null);
  const [cookState, setCookState] = useState<{
    recipe: SharedRecipe;
    targetServings: number | null;
    multiplier: number;
  } | null>(null);

  const [savingRecipeId, setSavingRecipeId] = useState<string | null>(null);
  const [savedRecipeIds, setSavedRecipeIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [savingCollection, setSavingCollection] = useState(false);
  const [collectionSavedBanner, setCollectionSavedBanner] = useState<
    string | null
  >(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchSharedResource(token)
      .then(async (result) => {
        if (cancelled) return;
        setLoadedState({
          token,
          payload: result,
          error: null,
          photoUrls: {},
        });

        if (!result) return;
        const paths =
          result.resource_type === 'recipe'
            ? result.recipe.photo_path
              ? [result.recipe.photo_path]
              : []
            : result.recipes
                .map((r) => r.photo_path)
                .filter((p): p is string => Boolean(p));

        if (paths.length > 0) {
          const urls = await resolveSharedPhotoUrls(
            paths,
            token.startsWith('demo-'),
          );
          if (!cancelled) {
            setLoadedState((prev) =>
              prev && prev.token === token ? { ...prev, photoUrls: urls } : prev,
            );
          }
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadedState({
          token,
          payload: null,
          error:
            err instanceof Error
              ? err.message
              : 'Could not load this shared recipe.',
          photoUrls: {},
        });
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const loading = loadedState?.token !== token;
  const payload = loading ? null : loadedState.payload;
  const error = loading ? null : loadedState.error;
  const photoUrls = loading ? {} : loadedState.photoUrls;

  async function handleSaveSingleRecipe(recipe: SharedRecipe) {
    if (!onSaveRecipeToLibrary) return;
    setSaveError(null);
    setSavingRecipeId(recipe.id);
    try {
      await onSaveRecipeToLibrary(
        recipe,
        recipe.photo_path ? photoUrls[recipe.photo_path] : undefined,
      );
      setSavedRecipeIds((prev) => new Set(prev).add(recipe.id));
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Could not save recipe to your book.',
      );
    } finally {
      setSavingRecipeId(null);
    }
  }

  async function handleSaveCollection(
    group: SharedGroupSummary,
    recipes: SharedRecipe[],
  ) {
    if (!onSaveCollectionToLibrary) return;
    setSaveError(null);
    setSavingCollection(true);
    try {
      const result = await onSaveCollectionToLibrary(group, recipes, photoUrls);
      setCollectionSavedBanner(
        result.skipped > 0
          ? `Saved ${result.imported} new recipes to "${group.name}" (${result.skipped} matching titles skipped).`
          : `Saved collection "${group.name}" (${result.imported} recipes) to your book.`,
      );
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Could not save collection.',
      );
    } finally {
      setSavingCollection(false);
    }
  }

  if (cookState) {
    return (
      <CookModeView
        recipe={cookState.recipe}
        photoUrl={
          cookState.recipe.photo_path
            ? photoUrls[cookState.recipe.photo_path]
            : undefined
        }
        initialServings={cookState.targetServings}
        initialMultiplier={cookState.multiplier}
        onExit={() => setCookState(null)}
      />
    );
  }

  const activeRecipe: SharedRecipe | null =
    payload?.resource_type === 'recipe'
      ? payload.recipe
      : payload?.resource_type === 'group' && selectedGroupRecipeId
        ? payload.recipes.find((r) => r.id === selectedGroupRecipeId) ?? null
        : null;

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Shared Header */}
      <header className="sticky top-0 z-30 border-b border-border-warm bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-9 w-9 shrink-0 rounded-xl shadow-xs" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-xl font-semibold tracking-tight text-ink">
                  Ricette
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-olive/25 bg-olive/10 px-2.5 py-0.5 text-[11px] font-semibold text-olive">
                  <Share2 className="h-3 w-3" />
                  <span>Shared with you</span>
                </span>
              </div>
              <p className="text-[11px] text-muted">
                Read-only kitchen view with servings scaling &amp; Cook Mode
              </p>
            </div>
          </div>

          <button
            id="shared-exit-btn"
            type="button"
            onClick={onExitShare}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-warm bg-paper px-3.5 py-2 text-xs font-semibold text-ink transition hover:bg-sand sm:text-sm"
          >
            <BookOpen className="h-4 w-4 text-terracotta" />
            <span>
              {canSaveToLibrary ? 'My Recipe Book' : 'Open Ricette / Sign In'}
            </span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 lg:py-9">
        {loading && (
          <div className="flex items-center justify-center py-20">
            <div className="flex items-center gap-3 rounded-2xl border border-border-warm bg-surface px-6 py-4 shadow-xs">
              <Loader2 className="h-5 w-5 animate-spin text-terracotta" />
              <span className="font-serif text-base font-medium">
                Loading shared recipe...
              </span>
            </div>
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-red-900"
          >
            <AlertCircle className="mx-auto h-7 w-7 text-red-700" />
            <h2 className="mt-3 font-serif text-xl font-semibold">
              Could not open share link
            </h2>
            <p className="mt-1.5 text-sm">{error}</p>
            <button
              type="button"
              onClick={onExitShare}
              className="mt-5 cursor-pointer rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-paper hover:bg-ink/90"
            >
              Go to Ricette
            </button>
          </div>
        )}

        {!loading && !error && !payload && (
          <div className="mx-auto max-w-lg rounded-2xl border border-border-warm bg-surface p-8 text-center shadow-xs">
            <Share2 className="mx-auto h-8 w-8 text-muted" />
            <h2 className="mt-3 font-serif text-2xl font-semibold text-ink">
              This share link is unavailable
            </h2>
            <p className="mt-2 text-sm text-muted">
              It may have been revoked or reset by the owner, or this URL is
              incomplete.
            </p>
            <button
              type="button"
              onClick={onExitShare}
              className="mt-5 cursor-pointer rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white hover:bg-terracotta-dark"
            >
              Open Ricette
            </button>
          </div>
        )}

        {!loading && !error && payload && (
          <div className="space-y-5">
            {saveError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
                <span>{saveError}</span>
              </div>
            )}

            {/* Save banner for single recipe */}
            {activeRecipe && (
              <div className="space-y-4">
                {payload.allow_copy && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-warm bg-surface px-4 py-3 shadow-xs">
                    <span className="text-xs text-muted">
                      {canSaveToLibrary
                        ? 'Want to keep and customize this recipe in your own collection?'
                        : 'Sign in or try Demo Mode in Ricette to save a copy to your cookbook.'}
                    </span>
                    {canSaveToLibrary ? (
                      <button
                        id="shared-save-recipe-btn"
                        type="button"
                        disabled={
                          savingRecipeId === activeRecipe.id ||
                          savedRecipeIds.has(activeRecipe.id)
                        }
                        onClick={() => {
                          void handleSaveSingleRecipe(activeRecipe);
                        }}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                          savedRecipeIds.has(activeRecipe.id)
                            ? 'border border-olive/35 bg-olive/10 text-olive'
                            : 'bg-ink text-paper hover:bg-ink/90'
                        } disabled:cursor-default disabled:opacity-80`}
                      >
                        {savedRecipeIds.has(activeRecipe.id) ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Saved to your book</span>
                          </>
                        ) : savingRecipeId === activeRecipe.id ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Saving...</span>
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="h-3.5 w-3.5" />
                            <span>Save to My Recipe Book</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onExitShare}
                        className="cursor-pointer rounded-xl border border-border-warm bg-paper px-3.5 py-2 text-xs font-semibold text-ink hover:bg-sand"
                      >
                        Sign in to Save
                      </button>
                    )}
                  </div>
                )}

                <RecipeDetail
                  key={activeRecipe.id}
                  recipe={activeRecipe}
                  photoUrl={
                    activeRecipe.photo_path
                      ? photoUrls[activeRecipe.photo_path]
                      : undefined
                  }
                  onBack={() => {
                    if (payload.resource_type === 'group') {
                      setSelectedGroupRecipeId(null);
                    } else {
                      onExitShare();
                    }
                  }}
                  onStartCookMode={(scaleState) =>
                    setCookState({
                      recipe: activeRecipe,
                      ...scaleState,
                    })
                  }
                  hideOwnerActions
                />

                {payload.resource_type === 'group' && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setSelectedGroupRecipeId(null)}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-terracotta hover:underline"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Back to &ldquo;{payload.group.name}&rdquo; collection</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Collection (Group) Index View */}
            {payload.resource_type === 'group' && !activeRecipe && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-border-warm bg-surface p-6 shadow-xs sm:p-8">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="inline-flex items-center gap-2 rounded-full border border-border-warm bg-paper px-3 py-1 text-xs font-medium text-ink">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{
                            backgroundColor: payload.group.color ?? '#C25934',
                          }}
                        />
                        <FolderHeart className="h-3.5 w-3.5 text-terracotta" />
                        <span>Shared Collection</span>
                      </div>
                      <h2 className="mt-3 font-serif text-3xl font-semibold text-ink">
                        {payload.group.name}
                      </h2>
                      {payload.group.description && (
                        <p className="mt-2 max-w-2xl text-sm text-muted">
                          {payload.group.description}
                        </p>
                      )}
                      <p className="mt-2 text-xs font-medium text-muted">
                        {payload.recipes.length}{' '}
                        {payload.recipes.length === 1 ? 'recipe' : 'recipes'}
                      </p>
                    </div>

                    {payload.allow_copy && (
                      <div>
                        {canSaveToLibrary ? (
                          <button
                            id="shared-save-collection-btn"
                            type="button"
                            disabled={
                              savingCollection ||
                              payload.recipes.length === 0
                            }
                            onClick={() => {
                              void handleSaveCollection(
                                payload.group,
                                payload.recipes,
                              );
                            }}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-terracotta px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-terracotta-dark disabled:opacity-55 sm:text-sm"
                          >
                            {savingCollection ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>Saving collection...</span>
                              </>
                            ) : (
                              <>
                                <BookmarkPlus className="h-4 w-4" />
                                <span>Save Collection to My Book</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={onExitShare}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-warm bg-paper px-4 py-2 text-xs font-semibold text-ink hover:bg-sand"
                          >
                            Sign in to Save Collection
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {collectionSavedBanner && (
                    <div className="mt-4 flex items-center gap-2 rounded-xl border border-olive/30 bg-olive/10 px-3.5 py-2.5 text-xs font-medium text-olive">
                      <Check className="h-4 w-4 shrink-0" />
                      <span>{collectionSavedBanner}</span>
                    </div>
                  )}
                </div>

                {payload.recipes.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border-warm bg-surface p-10 text-center text-sm text-muted">
                    This shared collection does not have any recipes yet.
                  </div>
                ) : (
                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {payload.recipes.map((recipe) => {
                      const imgUrl = recipe.photo_path
                        ? photoUrls[recipe.photo_path]
                        : undefined;
                      const totalMins =
                        (recipe.prep_time_minutes ?? 0) +
                        (recipe.cook_time_minutes ?? 0);

                      return (
                        <button
                          key={recipe.id}
                          type="button"
                          onClick={() => setSelectedGroupRecipeId(recipe.id)}
                          className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-border-warm bg-surface text-left shadow-xs transition hover:-translate-y-0.5 hover:border-terracotta/45 hover:shadow-md"
                        >
                          {imgUrl ? (
                            <div className="aspect-16/10 w-full overflow-hidden bg-sand">
                              <img
                                src={imgUrl}
                                alt={recipe.title}
                                className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                              />
                            </div>
                          ) : (
                            <div className="flex h-28 items-end bg-linear-to-br from-sand via-paper to-sand/80 p-4">
                              <Utensils className="h-5 w-5 text-terracotta/60" />
                            </div>
                          )}

                          <div className="flex flex-1 flex-col p-5">
                            <h3 className="font-serif text-xl font-semibold text-ink transition group-hover:text-terracotta">
                              {recipe.title}
                            </h3>
                            {recipe.description && (
                              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">
                                {recipe.description}
                              </p>
                            )}
                            <div className="mt-auto flex flex-wrap gap-3 pt-4 text-xs text-muted">
                              {recipe.servings !== null && (
                                <span className="inline-flex items-center gap-1">
                                  <Users className="h-3.5 w-3.5 text-terracotta" />
                                  {recipe.servings} serv
                                </span>
                              )}
                              {totalMins > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3.5 w-3.5 text-terracotta" />
                                  {totalMins} min
                                </span>
                              )}
                              <span>
                                {recipe.ingredients.length} ingredients
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
