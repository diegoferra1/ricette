import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChefHat,
  Clock,
  Eye,
  EyeOff,
  ListChecks,
  Minus,
  Plus,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import { useWakeLock } from '../hooks/useWakeLock';
import {
  QUICK_SCALE_MULTIPLIERS,
  computeScaleFactor,
  formatScaledQuantity,
  formatServingsValue,
  stepServings,
} from '../lib/servingsScale';
import type { RecipeWithRelations, SharedRecipe } from '../types/recipe';

interface CookModeViewProps {
  recipe: RecipeWithRelations | SharedRecipe;
  photoUrl?: string;
  initialServings: number | null;
  initialMultiplier: number;
  onExit: () => void;
}

export default function CookModeView({
  recipe,
  photoUrl,
  initialServings,
  initialMultiplier,
  onExit,
}: CookModeViewProps) {
  const [targetServings, setTargetServings] = useState<number | null>(
    initialServings ?? recipe.servings,
  );
  const [fallbackMultiplier, setFallbackMultiplier] = useState<number>(
    initialMultiplier > 0 ? initialMultiplier : 1,
  );
  const [checkedIngredientIds, setCheckedIngredientIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [checkedSteps, setCheckedSteps] = useState<Set<number>>(
    () => new Set(),
  );
  const [stepViewMode, setStepViewMode] = useState<'focused' | 'all'>(
    'focused',
  );
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [mobileTab, setMobileTab] = useState<'steps' | 'ingredients'>('steps');

  const wakeLock = useWakeLock({ autoEnable: true });

  const scaleFactor = computeScaleFactor(
    recipe.servings,
    targetServings,
    fallbackMultiplier,
  );
  const totalSteps = recipe.instructions.length;
  const clampedStepIndex =
    totalSteps > 0 ? Math.min(activeStepIndex, totalSteps - 1) : 0;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onExit();
        return;
      }

      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (stepViewMode === 'focused' && totalSteps > 1) {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          setActiveStepIndex((prev) => Math.min(totalSteps - 1, prev + 1));
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          setActiveStepIndex((prev) => Math.max(0, prev - 1));
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onExit, stepViewMode, totalSteps]);

  function toggleIngredient(ingredientId: string) {
    setCheckedIngredientIds((prev) => {
      const next = new Set(prev);
      if (next.has(ingredientId)) {
        next.delete(ingredientId);
      } else {
        next.add(ingredientId);
      }
      return next;
    });
  }

  function toggleStep(stepIndex: number) {
    setCheckedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(stepIndex)) {
        next.delete(stepIndex);
      } else {
        next.add(stepIndex);
      }
      return next;
    });
  }

  function completeCurrentStepAndAdvance() {
    setCheckedSteps((prev) => {
      const next = new Set(prev);
      next.add(clampedStepIndex);
      return next;
    });
    if (clampedStepIndex < totalSteps - 1) {
      setActiveStepIndex(clampedStepIndex + 1);
    }
  }

  function resetAllProgress() {
    setCheckedIngredientIds(new Set());
    setCheckedSteps(new Set());
    setActiveStepIndex(0);
  }

  function resetScale() {
    setTargetServings(recipe.servings);
    setFallbackMultiplier(1);
  }

  const hasAnyProgress =
    checkedIngredientIds.size > 0 || checkedSteps.size > 0;
  const isScaled = Math.abs(scaleFactor - 1) > 0.001;
  const currentStepText = recipe.instructions[clampedStepIndex] ?? '';
  const isCurrentStepChecked = checkedSteps.has(clampedStepIndex);
  const totalMinutes =
    (recipe.prep_time_minutes ?? 0) + (recipe.cook_time_minutes ?? 0);

  return (
    <div
      id="cook-mode-view"
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-paper text-ink"
    >
      {/* Top Sticky Kitchen Header */}
      <header className="sticky top-0 z-20 border-b border-border-warm bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              id="cook-exit-btn"
              type="button"
              onClick={onExit}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-3 py-2 text-xs font-semibold text-ink transition hover:bg-sand sm:text-sm"
            >
              <X className="h-4 w-4" />
              <span>Exit Cook Mode</span>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <ChefHat className="h-4 w-4 shrink-0 text-terracotta" />
                <h2 className="truncate font-serif text-lg font-semibold text-ink sm:text-xl">
                  {recipe.title}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                <span>
                  {checkedIngredientsLabel(
                    checkedIngredientIds.size,
                    recipe.ingredients.length,
                  )}
                </span>
                {totalSteps > 0 && (
                  <span>
                    {checkedSteps.size}/{totalSteps} steps done
                  </span>
                )}
                {totalMinutes > 0 && (
                  <span className="hidden items-center gap-1 sm:inline-flex">
                    <Clock className="h-3 w-3 text-terracotta" />
                    {totalMinutes}m total
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Servings Scaler + Wake Lock Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {recipe.servings !== null ? (
              <div
                aria-label="Cook mode servings scaler"
                className="inline-flex items-center gap-1 rounded-xl border border-border-warm bg-paper px-2 py-1 text-xs font-semibold text-ink"
              >
                <Users className="mr-0.5 h-3.5 w-3.5 text-terracotta" />
                <button
                  id="cook-servings-dec"
                  type="button"
                  onClick={() =>
                    setTargetServings((prev) =>
                      stepServings(prev ?? recipe.servings ?? 1, -1),
                    )
                  }
                  aria-label="Decrease servings"
                  className="cursor-pointer rounded-lg p-1 text-muted hover:bg-sand hover:text-ink"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-20 text-center font-mono">
                  {formatServingsValue(targetServings ?? recipe.servings)}{' '}
                  servings
                </span>
                <button
                  id="cook-servings-inc"
                  type="button"
                  onClick={() =>
                    setTargetServings((prev) =>
                      stepServings(prev ?? recipe.servings ?? 1, 1),
                    )
                  }
                  aria-label="Increase servings"
                  className="cursor-pointer rounded-lg p-1 text-muted hover:bg-sand hover:text-ink"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                {isScaled && (
                  <button
                    type="button"
                    onClick={resetScale}
                    title="Reset servings"
                    className="ml-1 cursor-pointer rounded-lg bg-sand px-2 py-0.5 text-[11px] text-ink hover:bg-border-warm"
                  >
                    1×
                  </button>
                )}
              </div>
            ) : (
              <div className="inline-flex items-center gap-1 rounded-xl border border-border-warm bg-paper p-1">
                {QUICK_SCALE_MULTIPLIERS.map((mult) => {
                  const active = Math.abs(scaleFactor - mult) < 0.01;
                  return (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => setFallbackMultiplier(mult)}
                      className={`cursor-pointer rounded-lg px-2 py-1 font-mono text-xs font-semibold transition ${
                        active
                          ? 'bg-terracotta text-white'
                          : 'text-muted hover:bg-sand hover:text-ink'
                      }`}
                    >
                      {mult === 0.5 ? '½×' : `${mult}×`}
                    </button>
                  );
                })}
              </div>
            )}

            {wakeLock.supported ? (
              <button
                id="cook-wakelock-toggle"
                type="button"
                onClick={() => {
                  void wakeLock.toggle();
                }}
                title={
                  wakeLock.active
                    ? 'Screen Wake Lock active — click to allow screen sleep'
                    : 'Keep screen awake while cooking'
                }
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  wakeLock.active
                    ? 'border-olive/35 bg-olive/12 text-olive'
                    : 'border-border-warm bg-paper text-muted hover:bg-sand hover:text-ink'
                }`}
              >
                {wakeLock.active ? (
                  <Eye className="h-3.5 w-3.5" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" />
                )}
                <span>
                  Screen Awake {wakeLock.active ? 'ON' : 'OFF'}
                </span>
              </button>
            ) : (
              <span
                title="Screen Wake Lock is not supported in this browser"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-3 py-2 text-xs text-muted"
              >
                <EyeOff className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Wake Lock N/A</span>
              </span>
            )}

            {hasAnyProgress && (
              <button
                id="cook-reset-progress-btn"
                type="button"
                onClick={resetAllProgress}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-3 py-2 text-xs font-medium text-muted hover:bg-sand hover:text-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset checks</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="mx-auto flex max-w-6xl gap-2 border-t border-border-warm/60 px-4 py-2 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab('steps')}
            className={`flex-1 cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
              mobileTab === 'steps'
                ? 'bg-ink text-paper'
                : 'bg-paper text-muted hover:bg-sand'
            }`}
          >
            Steps ({checkedSteps.size}/{totalSteps})
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('ingredients')}
            className={`flex-1 cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
              mobileTab === 'ingredients'
                ? 'bg-ink text-paper'
                : 'bg-paper text-muted hover:bg-sand'
            }`}
          >
            Ingredients ({checkedIngredientIds.size}/{recipe.ingredients.length})
          </button>
        </div>
      </header>

      {/* Main Kitchen Workspace */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Ingredients Checklist Column */}
          <section
            className={`lg:col-span-5 ${
              mobileTab === 'ingredients' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="rounded-2xl border border-border-warm bg-surface p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ListChecks className="h-5 w-5 text-olive" />
                  <h3 className="font-serif text-xl font-semibold text-ink">
                    Ingredients
                  </h3>
                </div>
                {isScaled && (
                  <span className="rounded-full bg-terracotta/12 px-2.5 py-0.5 font-mono text-xs font-semibold text-terracotta-dark">
                    {formatServingsValue(scaleFactor)}× scaled
                  </span>
                )}
              </div>

              {recipe.ingredients.length === 0 ? (
                <p className="mt-4 text-sm text-muted">
                  No structured ingredients recorded for this recipe.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-border-warm">
                  {recipe.ingredients.map((ing) => {
                    const checked = checkedIngredientIds.has(ing.id);
                    return (
                      <li key={ing.id}>
                        <button
                          type="button"
                          onClick={() => toggleIngredient(ing.id)}
                          className="flex min-h-12 w-full cursor-pointer items-start gap-3 py-3 text-left transition hover:bg-paper/60"
                        >
                          <span
                            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
                              checked
                                ? 'border-olive bg-olive text-white'
                                : 'border-border-warm bg-paper text-transparent'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </span>
                          <div
                            className={`min-w-0 flex-1 transition ${
                              checked ? 'opacity-55 line-through' : ''
                            }`}
                          >
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="font-mono text-sm font-semibold text-terracotta">
                                {formatScaledQuantity(
                                  ing.quantity,
                                  ing.unit,
                                  scaleFactor,
                                )}
                              </span>
                              <span className="text-base font-medium text-ink">
                                {ing.base_name}
                              </span>
                            </div>
                            {ing.detail && (
                              <p className="mt-0.5 text-xs text-muted">
                                {ing.detail}
                              </p>
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {photoUrl && (
                <div className="mt-5 overflow-hidden rounded-xl border border-border-warm bg-sand">
                  <img
                    src={photoUrl}
                    alt={recipe.title}
                    className="max-h-48 w-full object-cover"
                  />
                </div>
              )}
            </div>
          </section>

          {/* Preparation Steps Column */}
          <section
            className={`space-y-5 lg:col-span-7 ${
              mobileTab === 'steps' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="rounded-2xl border border-border-warm bg-surface p-5 shadow-xs sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-warm pb-4">
                <h3 className="font-serif text-xl font-semibold text-ink sm:text-2xl">
                  Preparation
                </h3>

                {totalSteps > 1 && (
                  <div className="inline-flex rounded-xl border border-border-warm bg-paper p-1 text-xs font-semibold">
                    <button
                      id="cook-mode-focused-tab"
                      type="button"
                      onClick={() => setStepViewMode('focused')}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 transition ${
                        stepViewMode === 'focused'
                          ? 'bg-terracotta text-white'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      Focus Step
                    </button>
                    <button
                      id="cook-mode-all-tab"
                      type="button"
                      onClick={() => setStepViewMode('all')}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 transition ${
                        stepViewMode === 'all'
                          ? 'bg-terracotta text-white'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      All Steps
                    </button>
                  </div>
                )}
              </div>

              {totalSteps === 0 ? (
                <p className="mt-5 text-base text-muted">
                  No preparation steps recorded for this recipe.
                </p>
              ) : stepViewMode === 'focused' ? (
                <div className="mt-6 space-y-6">
                  {/* Step progress dots */}
                  <div className="flex flex-wrap items-center gap-2">
                    {recipe.instructions.map((_, idx) => {
                      const isActive = idx === clampedStepIndex;
                      const isDone = checkedSteps.has(idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActiveStepIndex(idx)}
                          className={`inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-full px-2 font-mono text-xs font-semibold transition ${
                            isActive
                              ? 'bg-terracotta text-white shadow-xs'
                              : isDone
                                ? 'bg-olive/15 text-olive ring-1 ring-olive/30'
                                : 'bg-paper text-muted hover:bg-sand hover:text-ink'
                          }`}
                        >
                          {isDone && !isActive ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            idx + 1
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Focused step content card */}
                  <div
                    className={`rounded-2xl border p-6 sm:p-7 ${
                      isCurrentStepChecked
                        ? 'border-olive/35 bg-olive/5'
                        : 'border-border-warm bg-paper/65'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold tracking-wider text-terracotta uppercase">
                        Step {clampedStepIndex + 1} of {totalSteps}
                      </span>
                      {isCurrentStepChecked && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-olive/15 px-2.5 py-0.5 text-xs font-semibold text-olive">
                          <Check className="h-3.5 w-3.5" />
                          Done
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-4 text-lg leading-relaxed sm:text-2xl sm:leading-relaxed ${
                        isCurrentStepChecked
                          ? 'text-muted line-through'
                          : 'text-ink'
                      }`}
                    >
                      {currentStepText}
                    </p>
                  </div>

                  {/* Step navigation buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      id="cook-prev-step-btn"
                      type="button"
                      disabled={clampedStepIndex === 0}
                      onClick={() =>
                        setActiveStepIndex((prev) => Math.max(0, prev - 1))
                      }
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-sand disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>Previous</span>
                    </button>

                    <button
                      id="cook-complete-step-btn"
                      type="button"
                      onClick={completeCurrentStepAndAdvance}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-olive px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-olive/90"
                    >
                      <Check className="h-4 w-4" />
                      <span>
                        {clampedStepIndex < totalSteps - 1
                          ? 'Done & Next Step'
                          : 'Mark Step Done'}
                      </span>
                    </button>

                    <button
                      id="cook-next-step-btn"
                      type="button"
                      disabled={clampedStepIndex >= totalSteps - 1}
                      onClick={() =>
                        setActiveStepIndex((prev) =>
                          Math.min(totalSteps - 1, prev + 1),
                        )
                      }
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-sand disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <span>Next</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <ol className="mt-5 space-y-3">
                  {recipe.instructions.map((step, index) => {
                    const checked = checkedSteps.has(index);
                    return (
                      <li key={index}>
                        <button
                          type="button"
                          onClick={() => toggleStep(index)}
                          className={`flex w-full cursor-pointer items-start gap-4 rounded-2xl border p-4 text-left transition ${
                            checked
                              ? 'border-olive/30 bg-olive/5 opacity-75'
                              : 'border-border-warm bg-paper/55 hover:bg-sand/40'
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${
                              checked
                                ? 'bg-olive text-white'
                                : 'bg-sand text-ink'
                            }`}
                          >
                            {checked ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              index + 1
                            )}
                          </span>
                          <p
                            className={`text-base leading-relaxed sm:text-lg ${
                              checked ? 'text-muted line-through' : 'text-ink'
                            }`}
                          >
                            {step}
                          </p>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            {recipe.notes && (
              <div className="rounded-2xl border border-border-warm bg-sand/70 p-5">
                <h4 className="text-xs font-semibold tracking-wider text-muted uppercase">
                  Kitchen Notes
                </h4>
                <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-ink sm:text-base">
                  {recipe.notes}
                </p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

function checkedIngredientsLabel(checked: number, total: number): string {
  return `${checked}/${total} ingredients`;
}
