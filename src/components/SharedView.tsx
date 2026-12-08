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
import { useI18n } from '../hooks/useI18n';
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
import PreferenceControls from './PreferenceControls';
import RecipeDetail from './RecipeDetail';

interface SharedViewProps {
  token: string;
  selectedRecipeId: string | null;
  isCookMode: boolean;
  canSaveToLibrary: boolean;
  onSelectGroupRecipe: (recipeId: string) => void;
  onBackToCollection: () => void;
  onStartCookMode: (recipeId: string | null) => void;
  onExitCookMode: () => void;
  onInvalidRecipeId: () => void;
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
  selectedRecipeId,
  isCookMode,
  canSaveToLibrary,
  onSelectGroupRecipe,
  onBackToCollection,
  onStartCookMode,
  onExitCookMode,
  onInvalidRecipeId,
  onSaveRecipeToLibrary,
  onSaveCollectionToLibrary,
  onExitShare,
}: SharedViewProps) {
  const { t } = useI18n();
  const [loadedState, setLoadedState] = useState<{
    token: string;
    payload: SharedResourcePayload | null;
    error: string | null;
    photoUrls: Record<string, string>;
  } | null>(null);
  const [cookScaleState, setCookScaleState] = useState<{
    recipeId: string;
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
              : t.sharedView.errorTitle,
          photoUrls: {},
        });
      });

    return () => {
      cancelled = true;
    };
  }, [token, t.sharedView.errorTitle]);

  const loading = loadedState?.token !== token;
  const payload = loading ? null : loadedState.payload;
  const error = loading ? null : loadedState.error;
  const photoUrls = loading ? {} : loadedState.photoUrls;

  useEffect(() => {
    if (
      !loading &&
      payload?.resource_type === 'group' &&
      selectedRecipeId &&
      !payload.recipes.some((r) => r.id === selectedRecipeId)
    ) {
      onInvalidRecipeId();
    }
  }, [loading, payload, selectedRecipeId, onInvalidRecipeId]);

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
          : t.app.loadErrorFallback,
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
          ? t.sharedView.collectionSavedWithSkipped(
              group.name,
              result.imported,
              result.skipped,
            )
          : t.sharedView.collectionSaved(group.name, result.imported),
      );
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : t.app.loadErrorFallback,
      );
    } finally {
      setSavingCollection(false);
    }
  }

  const activeRecipe: SharedRecipe | null =
    payload?.resource_type === 'recipe'
      ? payload.recipe
      : payload?.resource_type === 'group' && selectedRecipeId
        ? payload.recipes.find((r) => r.id === selectedRecipeId) ?? null
        : null;

  if (isCookMode && activeRecipe) {
    const scaleForRecipe =
      cookScaleState && cookScaleState.recipeId === activeRecipe.id
        ? cookScaleState
        : {
            targetServings: activeRecipe.servings,
            multiplier: 1,
          };

    return (
      <CookModeView
        recipe={activeRecipe}
        photoUrl={
          activeRecipe.photo_path
            ? photoUrls[activeRecipe.photo_path]
            : undefined
        }
        initialServings={scaleForRecipe.targetServings}
        initialMultiplier={scaleForRecipe.multiplier}
        onExit={onExitCookMode}
      />
    );
  }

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
                <span className="inline-flex items-center gap-1 rounded-full border border-olive/25 bg-olive/10 px-2.5 py-0.5 text-[11px] font-semibold text-olive-accent">
                  <Share2 className="h-3 w-3" />
                  <span>{t.sharedView.sharedWithYou}</span>
                </span>
              </div>
              <p className="text-[11px] text-muted">{t.sharedView.subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PreferenceControls />

            <button
              id="shared-exit-btn"
              type="button"
              onClick={onExitShare}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-warm bg-paper px-3.5 py-2 text-xs font-semibold text-ink transition hover:bg-sand sm:text-sm"
            >
              <BookOpen className="h-4 w-4 text-terracotta-accent" />
              <span>
                {canSaveToLibrary
                  ? t.sharedView.myRecipeBook
                  : t.sharedView.openRicetteSignIn}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 lg:py-9">
        {loading && (
          <div className="flex items-center justify-center py-20">
            <div className="flex items-center gap-3 rounded-2xl border border-border-warm bg-surface px-6 py-4 shadow-xs">
              <Loader2 className="h-5 w-5 animate-spin text-terracotta-accent" />
              <span className="font-serif text-base font-medium">
                {t.sharedView.loadingShared}
              </span>
            </div>
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="mx-auto max-w-lg rounded-2xl border border-danger-border bg-danger-bg p-6 text-center text-danger-text"
          >
            <AlertCircle className="mx-auto h-7 w-7 text-danger-accent" />
            <h2 className="mt-3 font-serif text-xl font-semibold">
              {t.sharedView.errorTitle}
            </h2>
            <p className="mt-1.5 text-sm">{error}</p>
            <button
              type="button"
              onClick={onExitShare}
              className="mt-5 cursor-pointer rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-paper hover:bg-ink/90"
            >
              {t.sharedView.goToRicette}
            </button>
          </div>
        )}

        {!loading && !error && !payload && (
          <div className="mx-auto max-w-lg rounded-2xl border border-border-warm bg-surface p-8 text-center shadow-xs">
            <Share2 className="mx-auto h-8 w-8 text-muted" />
            <h2 className="mt-3 font-serif text-2xl font-semibold text-ink">
              {t.sharedView.unavailableTitle}
            </h2>
            <p className="mt-2 text-sm text-muted">
              {t.sharedView.unavailableDesc}
            </p>
            <button
              type="button"
              onClick={onExitShare}
              className="mt-5 cursor-pointer rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white hover:bg-terracotta-dark"
            >
              {t.sharedView.openRicette}
            </button>
          </div>
        )}

        {!loading && !error && payload && (
          <div className="space-y-5">
            {saveError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-danger-border bg-danger-bg px-4 py-3 text-xs text-danger-text"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-danger-accent" />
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
                        ? t.sharedView.savePromptSignedIn
                        : t.sharedView.savePromptSignedOut}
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
                            ? 'border border-olive/35 bg-olive/10 text-olive-accent'
                            : 'bg-ink text-paper hover:bg-ink/90'
                        } disabled:cursor-default disabled:opacity-80`}
                      >
                        {savedRecipeIds.has(activeRecipe.id) ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>{t.sharedView.savedToBook}</span>
                          </>
                        ) : savingRecipeId === activeRecipe.id ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>{t.sharedView.saving}</span>
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="h-3.5 w-3.5" />
                            <span>{t.sharedView.saveToMyBook}</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onExitShare}
                        className="cursor-pointer rounded-xl border border-border-warm bg-paper px-3.5 py-2 text-xs font-semibold text-ink hover:bg-sand"
                      >
                        {t.sharedView.signInToSave}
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
                      onBackToCollection();
                    } else {
                      onExitShare();
                    }
                  }}
                  onStartCookMode={(scaleState) => {
                    setCookScaleState({
                      recipeId: activeRecipe.id,
                      ...scaleState,
                    });
                    onStartCookMode(
                      payload.resource_type === 'group' ? activeRecipe.id : null,
                    );
                  }}
                  hideOwnerActions
                />

                {payload.resource_type === 'group' && (
                  <div>
                    <button
                      type="button"
                      onClick={onBackToCollection}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-terracotta-accent hover:underline"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>
                        {t.sharedView.backToCollection(payload.group.name)}
                      </span>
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
                        <FolderHeart className="h-3.5 w-3.5 text-terracotta-accent" />
                        <span>{t.sharedView.sharedCollection}</span>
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
                        {t.sharedView.recipeCount(payload.recipes.length)}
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
                                <span>{t.sharedView.savingCollection}</span>
                              </>
                            ) : (
                              <>
                                <BookmarkPlus className="h-4 w-4" />
                                <span>{t.sharedView.saveCollectionCta}</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={onExitShare}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-warm bg-paper px-4 py-2 text-xs font-semibold text-ink hover:bg-sand"
                          >
                            {t.sharedView.signInToSaveCollection}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {collectionSavedBanner && (
                    <div className="mt-4 flex items-center gap-2 rounded-xl border border-olive/30 bg-olive/10 px-3.5 py-2.5 text-xs font-medium text-olive-accent">
                      <Check className="h-4 w-4 shrink-0" />
                      <span>{collectionSavedBanner}</span>
                    </div>
                  )}
                </div>

                {payload.recipes.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border-warm bg-surface p-10 text-center text-sm text-muted">
                    {t.sharedView.emptyCollection}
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
                          onClick={() => onSelectGroupRecipe(recipe.id)}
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
                              <Utensils className="h-5 w-5 text-terracotta-accent/65" />
                            </div>
                          )}

                          <div className="flex flex-1 flex-col p-5">
                            <h3 className="font-serif text-xl font-semibold text-ink transition group-hover:text-terracotta-accent">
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
                                  <Users className="h-3.5 w-3.5 text-terracotta-accent" />
                                  {t.sharedView.servShort(recipe.servings)}
                                </span>
                              )}
                              {totalMins > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3.5 w-3.5 text-terracotta-accent" />
                                  {t.sharedView.minShort(totalMins)}
                                </span>
                              )}
                              <span>
                                {t.sharedView.ingredientsCount(
                                  recipe.ingredients.length,
                                )}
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
