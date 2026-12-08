import { useState, type KeyboardEvent } from 'react';
import {
  FolderCog,
  Plus,
  Refrigerator,
  Search,
  Star,
  X,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { normalizeBaseName } from '../lib/aiImport';
import type { Group, RecipeFilterCriteria } from '../types/recipe';

interface SearchFilterBarProps {
  criteria: RecipeFilterCriteria;
  onChange: (next: RecipeFilterCriteria) => void;
  groups: Group[];
  groupCounts: Record<string, number>;
  favoritesCount: number;
  totalRecipesCount: number;
  filteredCount: number;
  ingredientSuggestions: Array<{ name: string; count: number }>;
  onOpenGroupsManager: () => void;
}

export default function SearchFilterBar({
  criteria,
  onChange,
  groups,
  groupCounts,
  favoritesCount,
  totalRecipesCount,
  filteredCount,
  ingredientSuggestions,
  onOpenGroupsManager,
}: SearchFilterBarProps) {
  const { t } = useI18n();
  const [ingredientDraft, setIngredientDraft] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const activeIngredientSet = new Set(
    criteria.ingredients.map((item) => normalizeBaseName(item)),
  );

  const normalizedDraft = normalizeBaseName(ingredientDraft);
  const matchingSuggestions = ingredientSuggestions
    .filter(
      (item) =>
        !activeIngredientSet.has(item.name) &&
        (!normalizedDraft || item.name.includes(normalizedDraft)),
    )
    .slice(0, 8);

  const hasActiveFilters =
    criteria.query.trim().length > 0 ||
    criteria.groupId !== null ||
    criteria.favoritesOnly ||
    criteria.ingredients.length > 0;

  function addIngredient(rawName: string) {
    const normalized = normalizeBaseName(rawName);
    if (!normalized) return;
    if (!activeIngredientSet.has(normalized)) {
      onChange({
        ...criteria,
        ingredients: [...criteria.ingredients, normalized],
      });
    }
    setIngredientDraft('');
    setShowSuggestions(false);
  }

  function removeIngredient(target: string) {
    onChange({
      ...criteria,
      ingredients: criteria.ingredients.filter((item) => item !== target),
    });
  }

  function handleIngredientKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (normalizedDraft) {
        addIngredient(normalizedDraft);
      }
    } else if (event.key === 'Escape') {
      setShowSuggestions(false);
    } else if (
      event.key === 'Backspace' &&
      !ingredientDraft &&
      criteria.ingredients.length > 0
    ) {
      removeIngredient(criteria.ingredients[criteria.ingredients.length - 1]);
    }
  }

  function handleClearAll() {
    setIngredientDraft('');
    onChange({
      query: '',
      groupId: null,
      favoritesOnly: false,
      ingredients: [],
      ingredientMatchMode: criteria.ingredientMatchMode,
    });
  }

  return (
    <section
      aria-label={t.search.ariaLabel}
      className="rounded-2xl border border-border-warm bg-surface p-4 shadow-xs sm:p-5"
    >
      {/* Row 1: Keyword search & Manage Groups */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            id="recipe-search-input"
            type="text"
            value={criteria.query}
            onChange={(e) =>
              onChange({ ...criteria, query: e.target.value })
            }
            placeholder={t.search.searchPlaceholder}
            className="w-full rounded-xl border border-border-warm bg-paper py-2.5 pr-9 pl-10 text-sm text-ink placeholder:text-muted/70 focus:border-terracotta focus:outline-none"
          />
          {criteria.query && (
            <button
              type="button"
              onClick={() => onChange({ ...criteria, query: '' })}
              aria-label={t.search.clearQuery}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-md p-1 text-muted hover:bg-sand hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          id="manage-groups-btn"
          type="button"
          onClick={onOpenGroupsManager}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-warm bg-paper px-3.5 py-2.5 text-xs font-semibold text-ink transition hover:bg-sand sm:text-sm"
        >
          <FolderCog className="h-4 w-4 text-terracotta-accent" />
          <span>{t.search.manageGroups}</span>
        </button>
      </div>

      {/* Group & Favorites Filter Pills */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <button
          id="group-filter-all"
          type="button"
          onClick={() =>
            onChange({ ...criteria, groupId: null, favoritesOnly: false })
          }
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
            criteria.groupId === null && !criteria.favoritesOnly
              ? 'border-ink bg-ink text-paper'
              : 'border-border-warm bg-paper text-ink hover:bg-sand'
          }`}
        >
          <span>{t.search.allPill}</span>
          <span className="opacity-75">({totalRecipesCount})</span>
        </button>

        <button
          id="favorites-filter-pill"
          type="button"
          aria-pressed={criteria.favoritesOnly}
          onClick={() =>
            onChange({ ...criteria, favoritesOnly: !criteria.favoritesOnly })
          }
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
            criteria.favoritesOnly
              ? 'border-favorite bg-favorite/15 font-semibold text-ink'
              : 'border-border-warm bg-paper text-ink hover:bg-sand'
          }`}
        >
          <Star
            className={`h-3.5 w-3.5 ${
              criteria.favoritesOnly
                ? 'fill-current text-favorite'
                : 'text-favorite'
            }`}
          />
          <span>{t.search.favoritesPill}</span>
          <span className="opacity-75">({favoritesCount})</span>
        </button>

        {groups.map((group) => {
          const active = criteria.groupId === group.id;
          const count = groupCounts[group.id] ?? 0;
          return (
            <button
              key={group.id}
              type="button"
              onClick={() =>
                onChange({
                  ...criteria,
                  groupId: active ? null : group.id,
                })
              }
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                active
                  ? 'border-terracotta bg-terracotta text-white'
                  : 'border-border-warm bg-paper text-ink hover:bg-sand'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{
                  backgroundColor: active
                    ? '#FFFFFF'
                    : (group.color ?? '#C25934'),
                }}
              />
              <span>{group.name}</span>
              <span className="opacity-75">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Row 2: What's in my fridge multi-ingredient filter */}
      <div className="mt-4 border-t border-border-warm pt-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Refrigerator className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-olive-accent" />
                <input
                  id="fridge-ingredient-input"
                  type="text"
                  value={ingredientDraft}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => {
                    window.setTimeout(() => setShowSuggestions(false), 140);
                  }}
                  onChange={(e) => {
                    setIngredientDraft(e.target.value);
                    setShowSuggestions(true);
                  }}
                  onKeyDown={handleIngredientKeyDown}
                  placeholder={t.search.fridgePlaceholder}
                  className="w-full rounded-xl border border-border-warm bg-paper py-2 pr-3 pl-10 text-sm text-ink placeholder:text-muted/70 focus:border-olive focus:outline-none"
                />
              </div>

              <button
                id="fridge-add-ingredient-btn"
                type="button"
                disabled={!normalizedDraft}
                onClick={() => addIngredient(ingredientDraft)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-border-warm bg-paper px-3 py-2 text-xs font-semibold text-ink transition hover:bg-sand disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Plus className="h-3.5 w-3.5 text-olive-accent" />
                <span>{t.search.addBtn}</span>
              </button>
            </div>

            {showSuggestions && matchingSuggestions.length > 0 && (
              <div className="absolute right-0 left-0 z-20 mt-1.5 overflow-hidden rounded-xl border border-border-warm bg-surface shadow-md">
                <div className="border-b border-border-warm bg-paper px-3 py-1.5 text-[11px] font-semibold tracking-wider text-muted uppercase">
                  {t.search.fromPantry}
                </div>
                <ul className="max-h-52 divide-y divide-border-warm/60 overflow-auto">
                  {matchingSuggestions.map((suggestion) => (
                    <li key={suggestion.name}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          addIngredient(suggestion.name);
                        }}
                        className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left text-xs transition hover:bg-sand/70"
                      >
                        <span className="font-mono font-medium text-ink">
                          {suggestion.name}
                        </span>
                        <span className="text-muted">
                          {t.search.recipeCount(suggestion.count)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {criteria.ingredients.length > 0 && (
            <div className="flex shrink-0 items-center gap-1 rounded-xl border border-border-warm bg-paper p-1">
              <button
                id="match-mode-all"
                type="button"
                onClick={() =>
                  onChange({ ...criteria, ingredientMatchMode: 'all' })
                }
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  criteria.ingredientMatchMode === 'all'
                    ? 'bg-olive text-white'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {t.search.matchAll}
              </button>
              <button
                id="match-mode-any"
                type="button"
                onClick={() =>
                  onChange({ ...criteria, ingredientMatchMode: 'any' })
                }
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  criteria.ingredientMatchMode === 'any'
                    ? 'bg-olive text-white'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {t.search.matchAny}
              </button>
            </div>
          )}
        </div>

        {/* Active ingredient chips & status */}
        {(criteria.ingredients.length > 0 || hasActiveFilters) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {criteria.ingredients.map((ing) => (
                <span
                  key={ing}
                  className="inline-flex items-center gap-1.5 rounded-full border border-olive/30 bg-olive/10 px-2.5 py-1 font-mono text-xs font-medium text-olive-accent"
                >
                  <span>{ing}</span>
                  <button
                    type="button"
                    onClick={() => removeIngredient(ing)}
                    aria-label={t.search.removeIngredientAria(ing)}
                    className="cursor-pointer rounded-full p-0.5 hover:bg-olive/20"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex items-center gap-3 text-xs text-muted">
              <span>{t.search.showingOf(filteredCount, totalRecipesCount)}</span>
              {hasActiveFilters && (
                <button
                  id="clear-all-filters-btn"
                  type="button"
                  onClick={handleClearAll}
                  className="cursor-pointer font-semibold text-terracotta-accent hover:underline"
                >
                  {t.search.clearFilters}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
