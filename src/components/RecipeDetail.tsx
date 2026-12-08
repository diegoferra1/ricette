import { useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Edit3,
  ExternalLink as ExternalLinkIcon,
  Globe,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react';
import type { IngredientCategory, RecipeWithRelations } from '../types/recipe';

interface RecipeDetailProps {
  recipe: RecipeWithRelations;
  photoUrl?: string;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
  deleting: boolean;
  onFilterByIngredient: (baseName: string) => void;
  onSelectGroup: (groupId: string) => void;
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

function formatQuantity(
  quantity: number | null,
  unit: string | null,
  scale = 1,
): string {
  if (quantity === null && unit === null) {
    return '—';
  }
  if (quantity === null) {
    return unit ?? '—';
  }
  const scaled = quantity * scale;
  const formatted = Number.isInteger(scaled)
    ? String(scaled)
    : scaled.toFixed(2).replace(/\.?0+$/, '');
  return unit ? `${formatted} ${unit}` : formatted;
}

export default function RecipeDetail({
  recipe,
  photoUrl,
  onBack,
  onEdit,
  onDelete,
  deleting,
  onFilterByIngredient,
  onSelectGroup,
}: RecipeDetailProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const totalMinutes =
    (recipe.prep_time_minutes ?? 0) + (recipe.cook_time_minutes ?? 0);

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
          <button
            id="detail-edit-btn"
            type="button"
            onClick={onEdit}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-sm font-semibold text-ink transition hover:bg-sand"
          >
            <Edit3 className="h-4 w-4 text-terracotta" />
            <span>Edit</span>
          </button>

          {!confirmDelete ? (
            <button
              id="detail-delete-btn"
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-red-200 bg-surface px-3.5 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50"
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
          )}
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
              {recipe.groups.map((group) => (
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
              ))}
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

          {/* Meta badges */}
          <div className="mt-5 flex flex-wrap gap-2.5 border-b border-border-warm pb-6 text-xs">
            {recipe.servings !== null && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-paper px-3 py-1.5 font-medium text-ink">
                <Users className="h-3.5 w-3.5 text-terracotta" />
                {recipe.servings} servings
              </span>
            )}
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

          {/* 2-Column Cookbook Grid */}
          <div className="mt-8 grid gap-8 lg:grid-cols-12">
            {/* Ingredients Column */}
            <div className="lg:col-span-5">
              <div className="flex items-baseline justify-between">
                <h3 className="font-serif text-xl font-semibold text-ink">
                  Ingredients
                </h3>
                <span className="text-xs text-muted">
                  Click ingredient to search
                </span>
              </div>

              <ul className="mt-4 divide-y divide-border-warm rounded-2xl border border-border-warm bg-paper/55">
                {recipe.ingredients.map((ing) => (
                  <li
                    key={ing.id}
                    className="flex items-start justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="min-w-16 font-mono text-xs font-semibold text-terracotta">
                          {formatQuantity(ing.quantity, ing.unit)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onFilterByIngredient(ing.base_name)}
                          className="cursor-pointer rounded-md bg-sand px-2 py-0.5 font-mono text-xs font-medium text-ink transition hover:bg-olive/15 hover:text-olive"
                        >
                          {ing.base_name}
                        </button>
                      </div>
                      {ing.detail && (
                        <p className="mt-1 text-xs text-muted">{ing.detail}</p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-full border border-border-warm bg-surface px-2 py-0.5 text-[10px] font-medium text-muted">
                      {CATEGORY_LABELS[ing.category]}
                    </span>
                  </li>
                ))}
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
