import { Check, Clock, Star, Users, Utensils } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import type { RecipeWithRelations } from '../types/recipe';

interface RecipeCardProps {
  recipe: RecipeWithRelations;
  photoUrl?: string;
  matchedIngredients: string[];
  onSelect: (recipe: RecipeWithRelations) => void;
  onToggleFavorite?: (recipe: RecipeWithRelations) => void;
  togglingFavorite?: boolean;
  readOnly?: boolean;
}

export default function RecipeCard({
  recipe,
  photoUrl,
  matchedIngredients,
  onSelect,
  onToggleFavorite,
  togglingFavorite = false,
  readOnly = false,
}: RecipeCardProps) {
  const { t } = useI18n();
  const totalTime =
    (recipe.prep_time_minutes ?? 0) + (recipe.cook_time_minutes ?? 0);
  const visibleGroups = recipe.groups.slice(0, 3);
  const extraGroupCount = Math.max(0, recipe.groups.length - 3);
  const accentColor = recipe.groups[0]?.color ?? '#C25934';

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-terracotta/40 hover:shadow-md">
      {onToggleFavorite && (
        <button
          type="button"
          disabled={readOnly || togglingFavorite}
          onClick={(event) => {
            event.stopPropagation();
            onToggleFavorite(recipe);
          }}
          aria-label={
            recipe.is_favorite
              ? t.card.removeFavoriteAria(recipe.title)
              : t.card.addFavoriteAria(recipe.title)
          }
          aria-pressed={recipe.is_favorite}
          title={
            readOnly
              ? t.detail.onlineOnlyFavorite
              : recipe.is_favorite
                ? t.card.removeFavoriteAria(recipe.title)
                : t.card.addFavoriteAria(recipe.title)
          }
          className={`absolute top-3 right-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border shadow-xs backdrop-blur-xs transition ${
            recipe.is_favorite
              ? 'border-favorite/45 bg-surface/95 text-favorite'
              : 'border-border-warm bg-surface/90 text-muted hover:text-favorite'
          } ${
            readOnly || togglingFavorite
              ? 'cursor-not-allowed opacity-60'
              : 'cursor-pointer hover:scale-105'
          }`}
        >
          <Star
            className={`h-4 w-4 ${recipe.is_favorite ? 'fill-current' : ''}`}
          />
        </button>
      )}

      <button
        type="button"
        onClick={() => onSelect(recipe)}
        className="flex h-full cursor-pointer flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
      >
        {/* Cover Image or Warm Editorial Cover */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-sand">
          {photoUrl ? (
            <>
              <img
                src={photoUrl}
                alt={recipe.title}
                loading="lazy"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
              />
              {recipe.source_language && (
                <span className="absolute top-3 left-3 rounded-md bg-surface/90 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-ink shadow-xs backdrop-blur-xs">
                  {recipe.source_language}
                </span>
              )}
            </>
          ) : (
            <div className="flex h-full w-full flex-col justify-between p-4">
              <div className="flex items-center gap-2 pr-10">
                {recipe.source_language && (
                  <span className="rounded-md bg-surface/90 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-ink shadow-xs backdrop-blur-xs">
                    {recipe.source_language}
                  </span>
                )}
                <div
                  className="h-1.5 w-14 rounded-full"
                  style={{ backgroundColor: accentColor }}
                />
              </div>
              <div className="flex items-end justify-between gap-2">
                <span className="line-clamp-2 font-serif text-lg font-medium text-ink/75">
                  {recipe.title}
                </span>
                <Utensils className="h-6 w-6 shrink-0 text-muted/35" />
              </div>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col p-4 sm:p-5">
          {visibleGroups.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {visibleGroups.map((group) => (
                <span
                  key={group.id}
                  className="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-0.5 text-[11px] font-medium text-muted"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: group.color ?? '#C25934' }}
                  />
                  {group.name}
                </span>
              ))}
              {extraGroupCount > 0 && (
                <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-medium text-muted">
                  +{extraGroupCount}
                </span>
              )}
            </div>
          )}

          <h2 className="font-serif text-lg font-semibold leading-snug text-ink transition group-hover:text-terracotta-accent">
            {recipe.title}
          </h2>

          {recipe.description && (
            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted sm:text-sm">
              {recipe.description}
            </p>
          )}

          {matchedIngredients.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {matchedIngredients.map((term) => (
                <span
                  key={term}
                  className="inline-flex items-center gap-1 rounded-full bg-olive/10 px-2 py-0.5 font-mono text-[11px] font-medium text-olive-accent"
                >
                  <Check className="h-3 w-3" />
                  {term}
                </span>
              ))}
            </div>
          )}

          <div className="mt-auto flex flex-wrap items-center gap-3 pt-4 text-xs text-muted">
            {recipe.servings !== null && (
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-terracotta-accent/85" />
                {recipe.servings}
              </span>
            )}
            {totalTime > 0 && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-terracotta-accent/85" />
                {totalTime}m
              </span>
            )}
            <span className="ml-auto font-mono text-[11px]">
              {t.card.ingredientCount(recipe.ingredients.length)}
            </span>
          </div>
        </div>
      </button>
    </article>
  );
}
