import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChefHat,
  Clock,
  Edit3,
  ExternalLink as ExternalLinkIcon,
  Globe,
  Minus,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react';
import {
  QUICK_SCALE_MULTIPLIERS,
  computeScaleFactor,
  formatScaledQuantity,
  formatServingsValue,
  stepServings,
} from '../lib/servingsScale';
import type {
  IngredientCategory,
  RecipeWithRelations,
  SharedRecipe,
} from '../types/recipe';

interface RecipeDetailProps {
  recipe: RecipeWithRelations | SharedRecipe;
  photoUrl?: string;
  onBack: () => void;
  onEdit?: () => void;
  onDelete?: () => Promise<void>;
  deleting?: boolean;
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

const CATEGORY_LABELS: Record<IngredientCategory, string> = {
  produce: 'Produce',
  dairy: 'Dairy & Eggs',
  meat_seafood: 'Meat & Seafood',
  pantry: 'Pantry',
  bakery: 'Bakery',
  spices_herbs: 'Spices & Herbs',
  frozen: 'Frozen',
  beverages: 'Beverages',
  other: 'Other',
};

export default function RecipeDetail({
  recipe,
  photoUrl,
  onBack,
  onEdit,
  onDelete,
  deleting = false,
  onFilterByIngredient,
  onSelectGroup,
  onStartCookMode,
  onOpenShare,
  isShared = false,
  readOnly = false,
  hideOwnerActions = false,
}: RecipeDetailProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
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
    <div className="space-y-6">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          id="detail-back-btn"
          type="button"
          onClick={onBack}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-sand"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to recipes</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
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
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-terracotta px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-terracotta-dark"
            >
              <ChefHat className="h-4 w-4" />
              <span>Cook Mode</span>
            </button>
          )}

          {!hideOwnerActions && onOpenShare && (
            <button
              id="detail-share-btn"
              type="button"
              disabled={readOnly}
              onClick={onOpenShare}
              title={
                readOnly
                  ? 'Sharing is available when back online'
                  : 'Create or manage a friend share link'
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                readOnly
                  ? 'cursor-not-allowed border-border-warm bg-paper text-muted opacity-55'
                  : isShared
                    ? 'cursor-pointer border-olive/35 bg-olive/10 text-olive hover:bg-olive/15'
                    : 'cursor-pointer border-border-warm bg-surface text-ink hover:bg-sand'
              }`}
            >
              <Share2 className="h-4 w-4" />
              <span>{isShared ? 'Shared' : 'Share'}</span>
            </button>
          )}

          {!hideOwnerActions && onEdit && (
            <button
              id="detail-edit-btn"
              type="button"
              disabled={readOnly}
              onClick={onEdit}
              title={readOnly ? 'Editing resumes when back online' : 'Edit recipe'}
              className={`inline-flex items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-sm font-semibold text-ink transition ${
                readOnly
                  ? 'cursor-not-allowed opacity-55'
                  : 'cursor-pointer hover:bg-sand'
              }`}
            >
              <Edit3 className="h-4 w-4 text-terracotta" />
              <span>Edit</span>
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
                title={
                  readOnly ? 'Deleting resumes when back online' : 'Delete recipe'
                }
                className={`inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-surface px-3.5 py-2 text-sm font-semibold text-red-700 transition ${
                  readOnly
                    ? 'cursor-not-allowed opacity-55'
                    : 'cursor-pointer hover:bg-red-50'
                }`}
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5">
                <span className="text-xs font-semibold text-red-900">
                  Delete permanently?
                </span>
                <button
                  id="detail-confirm-delete-btn"
                  type="button"
                  disabled={deleting}
                  onClick={onDelete}
                  className="cursor-pointer rounded-lg bg-red-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                >
                  {deleting ? 'Deleting...' : 'Confirm'}
                </button>
                <button
                  id="detail-cancel-delete-btn"
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-red-900 hover:bg-red-100"
                >
                  Cancel
                </button>
              </div>
            ))}
        </div>
      </div>

      {/* Main Cookbook Article */}
      <article className="overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-xs">
        {photoUrl && (
          <div className="max-h-96 w-full overflow-hidden border-b border-border-warm bg-sand">
            <img
              src={photoUrl}
              alt={recipe.title}
              className="h-full max-h-96 w-full object-cover"
            />
          </div>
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
                  <Clock className="h-3.5 w-3.5 text-terracotta" />
                  Prep {recipe.prep_time_minutes}m
                </span>
              )}
              {recipe.cook_time_minutes !== null && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-paper px-3 py-1.5 font-medium text-ink">
                  <Utensils className="h-3.5 w-3.5 text-terracotta" />
                  Cook {recipe.cook_time_minutes}m
                </span>
              )}
              {totalMinutes > 0 &&
                recipe.prep_time_minutes !== null &&
                recipe.cook_time_minutes !== null && (
                  <span className="inline-flex items-center rounded-lg bg-sand px-3 py-1.5 font-semibold text-ink">
                    Total {totalMinutes}m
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
                  <Users className="h-3.5 w-3.5 text-terracotta" />
                  <button
                    id="detail-servings-dec"
                    type="button"
                    onClick={() =>
                      setTargetServings((prev) =>
                        stepServings(prev ?? recipe.servings ?? 1, -1),
                      )
                    }
                    aria-label="Decrease servings"
                    className="cursor-pointer rounded-md p-1 text-muted hover:bg-sand hover:text-ink"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-20 text-center font-mono font-semibold text-ink">
                    {formatServingsValue(targetServings ?? recipe.servings)}{' '}
                    servings
                  </span>
                  <button
                    id="detail-servings-inc"
                    type="button"
                    onClick={() =>
                      setTargetServings((prev) =>
                        stepServings(prev ?? recipe.servings ?? 1, 1),
                      )
                    }
                    aria-label="Increase servings"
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
                      title="Reset to original servings"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted hover:bg-sand hover:text-ink"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset</span>
                    </button>
                  )}
                </>
              ) : (
                <>
                  <span className="font-medium text-muted">Scale:</span>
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
                    Ingredients
                  </h3>
                  {isScaled && (
                    <span className="rounded-full bg-terracotta/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-terracotta-dark">
                      {formatServingsValue(scaleFactor)}×
                    </span>
                  )}
                </div>
                {checkedIngredientIds.size > 0 ? (
                  <button
                    type="button"
                    onClick={() => setCheckedIngredientIds(new Set())}
                    className="cursor-pointer text-xs font-medium text-terracotta hover:underline"
                  >
                    Clear checks ({checkedIngredientIds.size})
                  </button>
                ) : onFilterByIngredient ? (
                  <span className="text-xs text-muted">
                    Click ingredient to search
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
                        aria-label={`Mark ${ing.base_name} as ready`}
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
                          <span className="min-w-16 font-mono text-xs font-semibold text-terracotta">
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
                              className="cursor-pointer rounded-md bg-sand px-2 py-0.5 font-mono text-xs font-medium text-ink transition hover:bg-olive/15 hover:text-olive"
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
                        {CATEGORY_LABELS[ing.category]}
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
                  Preparation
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
                    No preparation steps recorded yet.
                  </p>
                )}
              </div>

              {recipe.notes && (
                <div className="rounded-2xl border border-border-warm bg-sand/60 p-5">
                  <h4 className="text-xs font-semibold tracking-wider text-muted uppercase">
                    Kitchen Notes
                  </h4>
                  <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-ink">
                    {recipe.notes}
                  </p>
                </div>
              )}

              {recipe.external_links.length > 0 && (
                <div className="border-t border-border-warm pt-5">
                  <h4 className="text-xs font-semibold tracking-wider text-muted uppercase">
                    External Links
                  </h4>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {recipe.external_links.map((link, idx) => (
                      <a
                        key={`${link.url}-${idx}`}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-terracotta/50 hover:text-terracotta"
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
    </div>
  );
}
