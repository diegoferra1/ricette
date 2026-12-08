import { Check, Clock, Users, Utensils } from 'lucide-react';
import type { RecipeWithRelations } from '../types/recipe';

interface RecipeCardProps {
  recipe: RecipeWithRelations;
  photoUrl?: string;
  matchedIngredients: string[];
  onSelect: (recipe: RecipeWithRelations) => void;
}

export default function RecipeCard({
  recipe,
  photoUrl,
  matchedIngredients,
  onSelect,
}: RecipeCardProps) {
  const totalTime =
    (recipe.prep_time_minutes ?? 0) + (recipe.cook_time_minutes ?? 0);
  const visibleGroups = recipe.groups.slice(0, 3);
  const extraGroupCount = Math.max(0, recipe.groups.length - 3);
  const accentColor = recipe.groups[0]?.color ?? '#C25934';

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-terracotta/40 hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(recipe)}
        className="flex h-full cursor-pointer flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
      >
        {/* Cover Image or Warm Editorial Cover */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-sand">
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={recipe.title}
              loading="lazy"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full flex-col justify-between p-4">
              <div
                className="h-1.5 w-14 rounded-full"
                style={{ backgroundColor: accentColor }}
              />
              <div className="flex items-end justify-between">
                <span className="font-serif text-lg font-medium text-ink/70 line-clamp-2">
                  {recipe.title}
                </span>
                <Utensils className="h-6 w-6 shrink-0 text-muted/35" />
              </div>
            </div>
          )}

          {recipe.source_language && (
            <span className="absolute top-3 right-3 rounded-md bg-surface/90 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-ink shadow-xs backdrop-blur-xs">
              {recipe.source_language}
            </span>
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

          <h2 className="font-serif text-lg font-semibold leading-snug text-ink transition group-hover:text-terracotta">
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
                  className="inline-flex items-center gap-1 rounded-full bg-olive/10 px-2 py-0.5 font-mono text-[11px] font-medium text-olive"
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
                <Users className="h-3.5 w-3.5 text-terracotta/80" />
                {recipe.servings}
              </span>
            )}
            {totalTime > 0 && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-terracotta/80" />
                {totalTime}m
              </span>
            )}
            <span className="ml-auto font-mono text-[11px]">
              {recipe.ingredients.length}{' '}
              {recipe.ingredients.length === 1 ? 'ingredient' : 'ingredients'}
            </span>
          </div>
        </div>
      </button>
    </article>
  );
}
