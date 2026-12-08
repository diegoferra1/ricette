import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChefHat,
  Clock,
  Edit3,
  ExternalLink as ExternalLinkIcon,
  Globe,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  Share2,
  Star,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import {
  QUICK_SCALE_MULTIPLIERS,
  computeScaleFactor,
  formatScaledQuantity,
  formatServingsValue,
  stepServings,
} from '../lib/servingsScale';
import type { RecipeWithRelations, SharedRecipe } from '../types/recipe';
import PhotoLightbox from './PhotoLightbox';

interface RecipeDetailProps {
  recipe: RecipeWithRelations | SharedRecipe;
  photoUrl?: string;
  onBack: () => void;
  onEdit?: () => void;
  onDelete?: () => Promise<void>;
  deleting?: boolean;
  onToggleFavorite?: () => void;
  togglingFavorite?: boolean;
  onFilterByIngredient?: (baseName: string) => void;
  onSelectGroup?: (groupId: string) => void;
  onStartCookMode?: (scaleState: {
    targetServings: number | null;
    multiplier: number;
  }) => void;
  onOpenShare?: () => void;
  isShared?: boolean;
  readOnly?: boolean;
  hideOwnerActions?: boolean;
}

export default function RecipeDetail({
  recipe,
  photoUrl,
  onBack,
  onEdit,
  onDelete,
  deleting = false,
  onToggleFavorite,
  togglingFavorite = false,
  onFilterByIngredient,
  onSelectGroup,
  onStartCookMode,
  onOpenShare,
  isShared = false,
  readOnly = false,
  hideOwnerActions = false,
}: RecipeDetailProps) {
  const { t } = useI18n();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [targetServings, setTargetServings] = useState<number | null>(
    recipe.servings,
  );
  const [fallbackMultiplier, setFallbackMultiplier] = useState(1);
  const [checkedIngredientIds, setCheckedIngredientIds] = useState<Set<string>>(
    () => new Set(),
  );

  const scaleFactor = computeScaleFactor(
    recipe.servings,
    targetServings,
    fallbackMultiplier,
  );
  const isScaled = Math.abs(scaleFactor - 1) > 0.001;

  const totalMinutes =
    (recipe.prep_time_minutes ?? 0) + (recipe.cook_time_minutes ?? 0);

  const hasFavoriteField = 'is_favorite' in recipe;
  const isFavorite = hasFavoriteField ? recipe.is_favorite : false;

  function toggleIngredientCheck(id: string) {
    setCheckedIngredientIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function resetScale() {
    setTargetServings(recipe.servings);
    setFallbackMultiplier(1);
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <button
          id="detail-back-btn"
          type="button"
          onClick={onBack}
          aria-label={t.detail.backToRecipes}
          title={t.detail.backToRecipes}
          className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border-warm bg-surface text-sm font-medium text-ink transition hover:bg-sand sm:h-auto sm:w-auto sm:gap-2 sm:px-3.5 sm:py-2"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">{t.detail.backToRecipes}</span>
        </button>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {onStartCookMode && (
            <button
              id="detail-cook-mode-btn"
              type="button"
              onClick={() =>
                onStartCookMode({
                  targetServings,
                  multiplier: scaleFactor,
                })
              }
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-terracotta px-3 text-xs font-semibold text-white shadow-xs transition hover:bg-terracotta-dark sm:h-auto sm:px-4 sm:py-2 sm:text-sm"
            >
              <ChefHat className="h-4 w-4 shrink-0" />
              <span className="sm:hidden">{t.detail.cookModeShort}</span>
              <span className="hidden sm:inline">{t.detail.cookMode}</span>
            </button>
          )}

          {!hideOwnerActions && hasFavoriteField && onToggleFavorite && (
            <button
              id="detail-favorite-btn"
              type="button"
              disabled={readOnly || togglingFavorite}
              onClick={onToggleFavorite}
              aria-label={
                isFavorite
                  ? t.detail.removeFavoriteAria
                  : t.detail.addFavoriteAria
              }
              aria-pressed={isFavorite}
              title={
                readOnly
                  ? t.detail.onlineOnlyFavorite
                  : isFavorite
                    ? t.detail.removeFavoriteAria
                    : t.detail.addFavoriteAria
              }
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border text-sm font-semibold transition sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3.5 sm:py-2 ${
                readOnly || togglingFavorite
                  ? 'cursor-not-allowed border-border-warm bg-paper text-muted opacity-55'
                  : isFavorite
                    ? 'cursor-pointer border-favorite/45 bg-favorite/15 text-ink hover:bg-favorite/20'
                    : 'cursor-pointer border-border-warm bg-surface text-ink hover:bg-sand'
              }`}
            >
              <Star
                className={`h-4 w-4 shrink-0 ${
                  isFavorite
                    ? 'fill-current text-favorite'
                    : 'text-favorite'
                }`}
              />
              <span className="hidden sm:inline">
                {isFavorite ? t.detail.favorited : t.detail.favorite}
              </span>
            </button>
          )}

          {!hideOwnerActions && onOpenShare && (
            <button
              id="detail-share-btn"
              type="button"
              disabled={readOnly}
              onClick={onOpenShare}
              aria-label={isShared ? t.detail.shared : t.detail.share}
              title={
                readOnly ? t.detail.onlineOnlyShare : t.detail.share
              }
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border text-sm font-semibold transition sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3.5 sm:py-2 ${
                readOnly
                  ? 'cursor-not-allowed border-border-warm bg-paper text-muted opacity-55'
                  : isShared
                    ? 'cursor-pointer border-olive/35 bg-olive/10 text-olive-accent hover:bg-olive/15'
                    : 'cursor-pointer border-border-warm bg-surface text-ink hover:bg-sand'
              }`}
            >
              <Share2 className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">
                {isShared ? t.detail.shared : t.detail.share}
              </span>
            </button>
          )}

          {!hideOwnerActions && onEdit && (
            <button
              id="detail-edit-btn"
              type="button"
              disabled={readOnly}
              onClick={onEdit}
              aria-label={t.detail.edit}
              title={readOnly ? t.detail.onlineOnlyEdit : t.detail.edit}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border-warm bg-surface text-sm font-semibold text-ink transition sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3.5 sm:py-2 ${
                readOnly
                  ? 'cursor-not-allowed opacity-55'
                  : 'cursor-pointer hover:bg-sand'
              }`}
            >
              <Edit3 className="h-4 w-4 shrink-0 text-terracotta-accent" />
              <span className="hidden sm:inline">{t.detail.edit}</span>
            </button>
          )}

          {!hideOwnerActions &&
            onDelete &&
            (!confirmDelete ? (
              <button
                id="detail-delete-btn"
                type="button"
                disabled={readOnly}
                onClick={() => setConfirmDelete(true)}
                aria-label={t.detail.delete}
                title={readOnly ? t.detail.onlineOnlyDelete : t.detail.delete}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border border-danger-border bg-surface text-sm font-semibold text-danger-accent transition sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3.5 sm:py-2 ${
                  readOnly
                    ? 'cursor-not-allowed opacity-55'
                    : 'cursor-pointer hover:bg-danger-bg'
                }`}
              >
                <Trash2 className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">{t.detail.delete}</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-danger-border bg-danger-bg px-3 py-1.5">
                <span className="text-xs font-semibold text-danger-text">
                  {t.detail.deleteConfirmPrompt}
                </span>
                <button
                  id="detail-confirm-delete-btn"
                  type="button"
                  disabled={deleting}
                  onClick={onDelete}
                  className="cursor-pointer rounded-lg bg-danger-btn px-2.5 py-1 text-xs font-semibold text-white hover:bg-danger-btn-hover disabled:opacity-60"
                >
                  {deleting ? t.detail.deleting : t.common.confirm}
                </button>
                <button
                  id="detail-cancel-delete-btn"
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-danger-text hover:bg-danger-border/40"
                >
                  {t.common.cancel}
                </button>
              </div>
            ))}
        </div>
      </div>

      {/* Main Cookbook Article */}
      <article className="overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-xs">
        {photoUrl && (
          <button
            id="detail-photo-btn"
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label={t.detail.viewFullPhoto}
            title={t.detail.viewFullPhoto}
            className="group relative block max-h-96 w-full cursor-zoom-in overflow-hidden border-b border-border-warm bg-sand text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
          >
            <img
              src={photoUrl}
              alt={recipe.title}
              className="h-full max-h-96 w-full object-cover transition duration-300 group-hover:scale-[1.01]"
            />
            <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-xs font-medium text-white shadow-xs backdrop-blur-xs transition group-hover:bg-black/80">
              <Maximize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.detail.viewFullPhoto}</span>
            </span>
          </button>
        )}

        <div className="p-6 sm:p-8 lg:p-10">
          {/* Groups */}
          {recipe.groups.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {recipe.groups.map((group) =>
                onSelectGroup ? (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => onSelectGroup(group.id)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-warm bg-paper px-3 py-1 text-xs font-medium text-ink transition hover:bg-sand"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: group.color ?? '#C25934' }}
                    />
                    <span>{group.name}</span>
                  </button>
                ) : (
                  <span
                    key={group.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-paper px-3 py-1 text-xs font-medium text-ink"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: group.color ?? '#C25934' }}
                    />
                    <span>{group.name}</span>
                  </span>
                ),
              )}
            </div>
          )}

          <h2 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {recipe.title}
          </h2>

          {recipe.description && (
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-muted">
              {recipe.description}
            </p>
          )}

          {/* Meta badges + Interactive Servings Scaler */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-border-warm pb-6 text-xs">
            <div className="flex flex-wrap gap-2.5">
              {recipe.prep_time_minutes !== null && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-paper px-3 py-1.5 font-medium text-ink">
                  <Clock className="h-3.5 w-3.5 text-terracotta-accent" />
                  {t.detail.prepTime(recipe.prep_time_minutes)}
                </span>
              )}
              {recipe.cook_time_minutes !== null && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-paper px-3 py-1.5 font-medium text-ink">
                  <Utensils className="h-3.5 w-3.5 text-terracotta-accent" />
                  {t.detail.cookTime(recipe.cook_time_minutes)}
                </span>
              )}
              {totalMinutes > 0 &&
                recipe.prep_time_minutes !== null &&
                recipe.cook_time_minutes !== null && (
                  <span className="inline-flex items-center rounded-lg bg-sand px-3 py-1.5 font-semibold text-ink">
                    {t.detail.totalTime(totalMinutes)}
                  </span>
                )}
              {recipe.source_language && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-paper px-3 py-1.5 font-mono uppercase text-muted">
                  <Globe className="h-3.5 w-3.5" />
                  {recipe.source_language}
                </span>
              )}
            </div>

            {/* Interactive Servings Scaler */}
            <div
              id="detail-servings-scaler"
              className="flex flex-wrap items-center gap-2 rounded-xl border border-border-warm bg-paper px-2.5 py-1.5"
            >
              {recipe.servings !== null ? (
                <>
                  <Users className="h-3.5 w-3.5 text-terracotta-accent" />
                  <button
                    id="detail-servings-dec"
                    type="button"
                    onClick={() =>
                      setTargetServings((prev) =>
                        stepServings(prev ?? recipe.servings ?? 1, -1),
                      )
                    }
                    aria-label={t.detail.decreaseServings}
                    className="cursor-pointer rounded-md p-1 text-muted hover:bg-sand hover:text-ink"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-20 text-center font-mono font-semibold text-ink">
                    {t.detail.servingsLabel(
                      formatServingsValue(targetServings ?? recipe.servings),
                    )}
                  </span>
                  <button
                    id="detail-servings-inc"
                    type="button"
                    onClick={() =>
                      setTargetServings((prev) =>
                        stepServings(prev ?? recipe.servings ?? 1, 1),
                      )
                    }
                    aria-label={t.detail.increaseServings}
                    className="cursor-pointer rounded-md p-1 text-muted hover:bg-sand hover:text-ink"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>

                  <span className="h-4 w-px bg-border-warm" />

                  {[0.5, 1, 2].map((mult) => {
                    const active = Math.abs(scaleFactor - mult) < 0.01;
                    return (
                      <button
                        key={mult}
                        type="button"
                        onClick={() =>
                          setTargetServings(
                            Math.max(
                              0.5,
                              Number(
                                ((recipe.servings ?? 1) * mult).toFixed(2),
                              ),
                            ),
                          )
                        }
                        className={`cursor-pointer rounded-md px-2 py-0.5 font-mono font-semibold transition ${
                          active
                            ? 'bg-terracotta text-white'
                            : 'text-muted hover:bg-sand hover:text-ink'
                        }`}
                      >
                        {mult === 0.5 ? '½×' : `${mult}×`}
                      </button>
                    );
                  })}

                  {isScaled && (
                    <button
                      type="button"
                      onClick={resetScale}
                      title={t.detail.resetServingsTitle}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted hover:bg-sand hover:text-ink"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>{t.detail.reset}</span>
                    </button>
                  )}
                </>
              ) : (
                <>
                  <span className="font-medium text-muted">
                    {t.detail.scaleLabel}
                  </span>
                  {QUICK_SCALE_MULTIPLIERS.map((mult) => {
                    const active = Math.abs(scaleFactor - mult) < 0.01;
                    return (
                      <button
                        key={mult}
                        type="button"
                        onClick={() => setFallbackMultiplier(mult)}
                        className={`cursor-pointer rounded-md px-2 py-0.5 font-mono font-semibold transition ${
                          active
                            ? 'bg-terracotta text-white'
                            : 'text-muted hover:bg-sand hover:text-ink'
                        }`}
                      >
                        {mult === 0.5 ? '½×' : `${mult}×`}
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </div>

          {/* 2-Column Cookbook Grid */}
          <div className="mt-8 grid gap-8 lg:grid-cols-12">
            {/* Ingredients Column */}
            <div className="lg:col-span-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="font-serif text-xl font-semibold text-ink">
                    {t.detail.ingredientsTitle}
                  </h3>
                  {isScaled && (
                    <span className="rounded-full bg-terracotta/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-terracotta-accent">
                      {formatServingsValue(scaleFactor)}×
                    </span>
                  )}
                </div>
                {checkedIngredientIds.size > 0 ? (
                  <button
                    type="button"
                    onClick={() => setCheckedIngredientIds(new Set())}
                    className="cursor-pointer text-xs font-medium text-terracotta-accent hover:underline"
                  >
                    {t.detail.clearChecks(checkedIngredientIds.size)}
                  </button>
                ) : onFilterByIngredient ? (
                  <span className="text-xs text-muted">
                    {t.detail.clickToSearch}
                  </span>
                ) : null}
              </div>

              <ul className="mt-4 divide-y divide-border-warm rounded-2xl border border-border-warm bg-paper/55">
                {recipe.ingredients.map((ing) => {
                  const checked = checkedIngredientIds.has(ing.id);
                  return (
                    <li
                      key={ing.id}
                      className="flex items-start justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <button
                        type="button"
                        onClick={() => toggleIngredientCheck(ing.id)}
                        aria-label={t.detail.markReadyAria(ing.base_name)}
                        className={`mt-0.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full border transition ${
                          checked
                            ? 'border-olive bg-olive text-white'
                            : 'border-border-warm bg-surface text-transparent hover:border-olive'
                        }`}
                      >
                        <Check className="h-3 w-3" />
                      </button>

                      <div
                        className={`min-w-0 flex-1 transition ${
                          checked ? 'opacity-55 line-through' : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="min-w-16 font-mono text-xs font-semibold text-terracotta-accent">
                            {formatScaledQuantity(
                              ing.quantity,
                              ing.unit,
                              scaleFactor,
                            )}
                          </span>
                          {onFilterByIngredient ? (
                            <button
                              type="button"
                              onClick={() => onFilterByIngredient(ing.base_name)}
                              className="cursor-pointer rounded-md bg-sand px-2 py-0.5 font-mono text-xs font-medium text-ink transition hover:bg-olive/15 hover:text-olive-accent"
                            >
                              {ing.base_name}
                            </button>
                          ) : (
                            <span className="rounded-md bg-sand px-2 py-0.5 font-mono text-xs font-medium text-ink">
                              {ing.base_name}
                            </span>
                          )}
                        </div>
                        {ing.detail && (
                          <p className="mt-1 text-xs text-muted">{ing.detail}</p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-full border border-border-warm bg-surface px-2 py-0.5 text-[10px] font-medium text-muted">
                        {t.categories[ing.category]}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Instructions, Notes & External Links Column */}
            <div className="space-y-6 lg:col-span-7">
              <div>
                <h3 className="font-serif text-xl font-semibold text-ink">
                  {t.detail.preparationTitle}
                </h3>
                {recipe.instructions.length > 0 ? (
                  <ol className="mt-4 space-y-4">
                    {recipe.instructions.map((step, index) => (
                      <li
                        key={index}
                        className="flex gap-3.5 text-sm leading-relaxed sm:text-base"
                      >
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sand font-mono text-xs font-semibold text-ink">
                          {index + 1}
                        </span>
                        <p className="text-ink">{step}</p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-3 text-sm text-muted">
                    {t.detail.noSteps}
                  </p>
                )}
              </div>

              {recipe.notes && (
                <div className="rounded-2xl border border-border-warm bg-sand/60 p-5">
                  <h4 className="text-xs font-semibold tracking-wider text-muted uppercase">
                    {t.detail.kitchenNotes}
                  </h4>
                  <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-ink">
                    {recipe.notes}
                  </p>
                </div>
              )}

              {recipe.external_links.length > 0 && (
                <div className="border-t border-border-warm pt-5">
                  <h4 className="text-xs font-semibold tracking-wider text-muted uppercase">
                    {t.detail.externalLinks}
                  </h4>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {recipe.external_links.map((link, idx) => (
                      <a
                        key={`${link.url}-${idx}`}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-terracotta/50 hover:text-terracotta-accent"
                      >
                        <ExternalLinkIcon className="h-3.5 w-3.5" />
                        <span>{link.label}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </article>

      {lightboxOpen && photoUrl && (
        <PhotoLightbox
          src={photoUrl}
          alt={recipe.title}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </div>
  );
}
