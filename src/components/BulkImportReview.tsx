import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  FolderPlus,
  Layers,
  Link2,
  Plus,
  Save,
  Trash2,
  Users,
} from 'lucide-react';
import {
  parseAiRecipeJson,
  type BulkInvalidRecipeItem,
  type BulkValidRecipeItem,
} from '../lib/aiImport';
import { fileToDataUrl } from '../lib/imageCompression';
import {
  GROUP_COLOR_SWATCHES,
  type Group,
  type GroupInput,
  type RecipeInput,
  type RecipeSaveInput,
} from '../types/recipe';
import RecipeForm from './RecipeForm';

interface BulkDraftItem {
  draftId: string;
  selected: boolean;
  edited: boolean;
  input: RecipeSaveInput;
  photoPreviewUrl: string | null;
  warnings: string[];
  unmatchedGroups: string[];
  saveError: string | null;
}

interface BulkInvalidDraft extends BulkInvalidRecipeItem {
  draftId: string;
  editedRawJson: string;
}

interface BulkImportReviewProps {
  initialValid: BulkValidRecipeItem[];
  initialInvalid: BulkInvalidRecipeItem[];
  groups: Group[];
  existingRecipeTitles: string[];
  onQuickCreateGroup: (input: GroupInput) => Promise<Group>;
  onSaveRecipe: (input: RecipeSaveInput) => Promise<void>;
  onCancel: () => void;
  onComplete: (savedCount: number) => void;
}

function makeDraftId(prefix: string, index: number): string {
  return `${prefix}-${index}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildDraftFromRecipeInput(
  recipe: RecipeInput,
  warnings: string[],
  groups: Group[],
  index: number,
): BulkDraftItem {
  const groupsByLower = new Map(
    groups.map((g) => [g.name.toLowerCase(), g.id]),
  );
  const matchedIds: string[] = [];
  const unmatchedGroups: string[] = [];

  for (const name of recipe.suggested_groups) {
    const found = groupsByLower.get(name.toLowerCase());
    if (found) {
      if (!matchedIds.includes(found)) matchedIds.push(found);
    } else {
      unmatchedGroups.push(name);
    }
  }

  return {
    draftId: makeDraftId('bulk-draft', index),
    selected: true,
    edited: false,
    input: {
      title: recipe.title,
      description: recipe.description,
      servings: recipe.servings,
      prep_time_minutes: recipe.prep_time_minutes,
      cook_time_minutes: recipe.cook_time_minutes,
      source_language: recipe.source_language,
      ingredients: recipe.ingredients,
      instructions: recipe.instructions,
      notes: recipe.notes,
      external_links: recipe.external_links,
      group_ids: matchedIds,
      photo_file: null,
      remove_photo: false,
    },
    photoPreviewUrl: null,
    warnings,
    unmatchedGroups,
    saveError: null,
  };
}

export default function BulkImportReview({
  initialValid,
  initialInvalid,
  groups,
  existingRecipeTitles,
  onQuickCreateGroup,
  onSaveRecipe,
  onCancel,
  onComplete,
}: BulkImportReviewProps) {
  const [drafts, setDrafts] = useState<BulkDraftItem[]>(() =>
    initialValid.map((item) =>
      buildDraftFromRecipeInput(item.data, item.warnings, groups, item.index),
    ),
  );

  const [invalidItems, setInvalidItems] = useState<BulkInvalidDraft[]>(() =>
    initialInvalid.map((item) => ({
      ...item,
      draftId: makeDraftId('bulk-invalid', item.index),
      editedRawJson: item.rawJson,
    })),
  );

  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [batchGroupId, setBatchGroupId] = useState<string>(
    () => groups[0]?.id ?? '',
  );
  const [savingBatch, setSavingBatch] = useState(false);
  const [saveProgress, setSaveProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [batchBanner, setBatchBanner] = useState<{
    message: string;
    tone: 'error' | 'info';
  } | null>(null);

  const groupsById = useMemo(
    () => new Map(groups.map((g) => [g.id, g])),
    [groups],
  );

  const existingTitleSet = useMemo(
    () => new Set(existingRecipeTitles.map((t) => t.trim().toLowerCase())),
    [existingRecipeTitles],
  );

  const selectedCount = useMemo(
    () => drafts.filter((d) => d.selected).length,
    [drafts],
  );

  const allSelected = drafts.length > 0 && selectedCount === drafts.length;

  const aggregatedUnmatchedGroups = useMemo(() => {
    const existingNames = new Set(groups.map((g) => g.name.toLowerCase()));
    const map = new Map<string, { label: string; count: number }>();

    for (const draft of drafts) {
      const seenInDraft = new Set<string>();
      for (const rawName of draft.unmatchedGroups) {
        const lower = rawName.toLowerCase();
        if (existingNames.has(lower) || seenInDraft.has(lower)) continue;
        seenInDraft.add(lower);
        const current = map.get(lower);
        if (current) {
          current.count += 1;
        } else {
          map.set(lower, { label: rawName, count: 1 });
        }
      }
    }

    return Array.from(map.values());
  }, [drafts, groups]);

  const editingDraft = useMemo(
    () => drafts.find((d) => d.draftId === editingDraftId) ?? null,
    [drafts, editingDraftId],
  );

  async function handleQuickCreateFromQueueOrForm(
    input: GroupInput,
  ): Promise<Group> {
    const created = await onQuickCreateGroup(input);
    const createdLower = created.name.trim().toLowerCase();
    setDrafts((prev) =>
      prev.map((d) => {
        const wanted = d.unmatchedGroups.some(
          (u) => u.toLowerCase() === createdLower,
        );
        return {
          ...d,
          input: wanted
            ? {
                ...d.input,
                group_ids: d.input.group_ids.includes(created.id)
                  ? d.input.group_ids
                  : [...d.input.group_ids, created.id],
              }
            : d.input,
          unmatchedGroups: d.unmatchedGroups.filter(
            (u) => u.toLowerCase() !== createdLower,
          ),
        };
      }),
    );
    if (!batchGroupId) {
      setBatchGroupId(created.id);
    }
    return created;
  }

  async function handleCreateSuggestedBatchGroup(name: string) {
    setBatchBanner(null);
    try {
      const existing = groups.find(
        (g) => g.name.trim().toLowerCase() === name.trim().toLowerCase(),
      );
      if (existing) {
        const lower = existing.name.toLowerCase();
        setDrafts((prev) =>
          prev.map((d) =>
            d.unmatchedGroups.some((u) => u.toLowerCase() === lower)
              ? {
                  ...d,
                  input: {
                    ...d.input,
                    group_ids: d.input.group_ids.includes(existing.id)
                      ? d.input.group_ids
                      : [...d.input.group_ids, existing.id],
                  },
                  unmatchedGroups: d.unmatchedGroups.filter(
                    (u) => u.toLowerCase() !== lower,
                  ),
                }
              : d,
          ),
        );
        return;
      }

      await handleQuickCreateFromQueueOrForm({
        name: name.trim(),
        description: null,
        color:
          GROUP_COLOR_SWATCHES[groups.length % GROUP_COLOR_SWATCHES.length],
      });
    } catch (err) {
      setBatchBanner({
        tone: 'error',
        message:
          err instanceof Error ? err.message : 'Could not create group.',
      });
    }
  }

  function handleApplyGroupToSelected() {
    if (!batchGroupId || selectedCount === 0) return;
    setDrafts((prev) =>
      prev.map((d) =>
        d.selected && !d.input.group_ids.includes(batchGroupId)
          ? {
              ...d,
              input: {
                ...d.input,
                group_ids: [...d.input.group_ids, batchGroupId],
              },
            }
          : d,
      ),
    );
  }

  function handleToggleAll() {
    const next = !allSelected;
    setDrafts((prev) => prev.map((d) => ({ ...d, selected: next })));
  }

  function handleRevalidateInvalid(draftId: string) {
    const target = invalidItems.find((item) => item.draftId === draftId);
    if (!target) return;

    const res = parseAiRecipeJson(target.editedRawJson);
    if (!res.ok) {
      setInvalidItems((prev) =>
        prev.map((item) =>
          item.draftId === draftId
            ? { ...item, error: res.error, issues: res.issues }
            : item,
        ),
      );
      return;
    }

    const promoted = buildDraftFromRecipeInput(
      res.data,
      res.warnings,
      groups,
      target.index,
    );
    setDrafts((prev) => [...prev, promoted]);
    setInvalidItems((prev) => prev.filter((item) => item.draftId !== draftId));
  }

  async function handleSaveSelectedBatch() {
    const toSave = drafts.filter((d) => d.selected);
    if (toSave.length === 0) return;

    setSavingBatch(true);
    setBatchBanner(null);
    setSaveProgress({ done: 0, total: toSave.length });

    let savedCount = 0;
    let failedCount = 0;

    for (let i = 0; i < toSave.length; i++) {
      const draft = toSave[i];
      try {
        await onSaveRecipe(draft.input);
        savedCount += 1;
        setDrafts((prev) => prev.filter((d) => d.draftId !== draft.draftId));
      } catch (err) {
        failedCount += 1;
        const message =
          err instanceof Error ? err.message : 'Failed to save recipe.';
        setDrafts((prev) =>
          prev.map((d) =>
            d.draftId === draft.draftId ? { ...d, saveError: message } : d,
          ),
        );
      }
      setSaveProgress({ done: i + 1, total: toSave.length });
    }

    setSavingBatch(false);
    setSaveProgress(null);

    if (failedCount === 0) {
      onComplete(savedCount);
    } else {
      setBatchBanner({
        tone: 'error',
        message: `Saved ${savedCount} of ${toSave.length} recipes. Fix the highlighted item(s) below and retry.`,
      });
    }
  }

  if (editingDraft) {
    return (
      <RecipeForm
        key={editingDraft.draftId}
        initialDraft={editingDraft.input}
        initialDraftPhotoPreview={editingDraft.photoPreviewUrl}
        initialUnmatchedGroups={editingDraft.unmatchedGroups}
        headingTitle={`Review Draft: ${editingDraft.input.title}`}
        submitLabel="Apply to Batch"
        allowAiImportButton={false}
        groups={groups}
        onQuickCreateGroup={handleQuickCreateFromQueueOrForm}
        onSave={async (updatedInput) => {
          let nextPreview = editingDraft.photoPreviewUrl;
          if (
            updatedInput.photo_file &&
            updatedInput.photo_file !== editingDraft.input.photo_file
          ) {
            nextPreview = await fileToDataUrl(updatedInput.photo_file);
          } else if (updatedInput.remove_photo) {
            nextPreview = null;
          }

          const existingLower = new Set(
            groups.map((g) => g.name.toLowerCase()),
          );
          const remainingUnmatched = editingDraft.unmatchedGroups.filter(
            (name) => !existingLower.has(name.toLowerCase()),
          );

          setDrafts((prev) =>
            prev.map((d) =>
              d.draftId === editingDraft.draftId
                ? {
                    ...d,
                    selected: true,
                    edited: true,
                    input: updatedInput,
                    photoPreviewUrl: nextPreview,
                    unmatchedGroups: remainingUnmatched,
                    saveError: null,
                  }
                : d,
            ),
          );
          setEditingDraftId(null);
        }}
        onCancel={() => setEditingDraftId(null)}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Primary Batch CTA */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            id="bulk-cancel-btn"
            type="button"
            disabled={savingBatch}
            onClick={onCancel}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-sand disabled:opacity-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Discard Batch</span>
          </button>
          <div>
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-terracotta" />
              <h2 className="font-serif text-2xl font-semibold text-ink">
                Bulk Import Review
              </h2>
            </div>
            <p className="text-xs text-muted">
              Review, edit, add compressed photos, or tag groups before saving
              to your library.
            </p>
          </div>
        </div>

        <button
          id="bulk-save-selected-btn"
          type="button"
          disabled={savingBatch || selectedCount === 0}
          onClick={handleSaveSelectedBatch}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-terracotta-dark disabled:cursor-not-allowed disabled:opacity-55"
        >
          <Save className="h-4 w-4" />
          <span>
            {savingBatch && saveProgress
              ? `Saving ${saveProgress.done} / ${saveProgress.total}...`
              : `Save Selected (${selectedCount})`}
          </span>
        </button>
      </div>

      {batchBanner && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          <span>{batchBanner.message}</span>
        </div>
      )}

      {/* Batch Controls Strip */}
      {drafts.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-border-warm bg-surface p-4 shadow-xs sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                id="bulk-toggle-all-btn"
                type="button"
                onClick={handleToggleAll}
                className="cursor-pointer rounded-xl border border-border-warm bg-paper px-3 py-1.5 text-xs font-semibold text-ink hover:bg-sand"
              >
                {allSelected ? 'Deselect all' : 'Select all'}
              </button>
              <span className="text-xs text-muted">
                <strong className="text-ink">{selectedCount}</strong> of{' '}
                {drafts.length} recipes selected
              </span>
            </div>

            {groups.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  id="bulk-group-select"
                  aria-label="Group to apply to selected recipes"
                  value={batchGroupId}
                  onChange={(e) => setBatchGroupId(e.target.value)}
                  className="rounded-xl border border-border-warm bg-paper px-3 py-1.5 text-xs text-ink focus:border-terracotta focus:outline-none"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <button
                  id="bulk-apply-group-btn"
                  type="button"
                  disabled={!batchGroupId || selectedCount === 0}
                  onClick={handleApplyGroupToSelected}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-3 py-1.5 text-xs font-semibold text-ink hover:bg-sand disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <FolderPlus className="h-3.5 w-3.5 text-terracotta" />
                  <span>Apply group to selected</span>
                </button>
              </div>
            )}
          </div>

          {aggregatedUnmatchedGroups.length > 0 && (
            <div className="border-t border-border-warm pt-3">
              <p className="text-xs font-semibold text-ink">
                AI suggested collections not in your groups yet:
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {aggregatedUnmatchedGroups.map((entry) => (
                  <button
                    key={entry.label}
                    type="button"
                    onClick={() => handleCreateSuggestedBatchGroup(entry.label)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-terracotta/35 bg-paper px-3 py-1 text-xs font-medium text-ink transition hover:border-terracotta hover:text-terracotta"
                  >
                    <Plus className="h-3.5 w-3.5 text-terracotta" />
                    <span>
                      Create &amp; assign &ldquo;{entry.label}&rdquo; (
                      {entry.count})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Draft Queue Cards */}
      {drafts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-warm bg-surface p-8 text-center">
          <p className="font-serif text-lg font-semibold text-ink">
            No valid recipes left in queue
          </p>
          <p className="mt-1 text-xs text-muted">
            Repair any invalid items below or return to your library.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {drafts.map((draft, idx) => {
            const totalTime =
              (draft.input.prep_time_minutes ?? 0) +
              (draft.input.cook_time_minutes ?? 0);
            const duplicateTitle = existingTitleSet.has(
              draft.input.title.trim().toLowerCase(),
            );
            const assignedGroups = draft.input.group_ids
              .map((id) => groupsById.get(id))
              .filter((g): g is Group => Boolean(g));

            return (
              <article
                key={draft.draftId}
                className={`rounded-2xl border bg-surface p-5 shadow-xs transition ${
                  draft.selected
                    ? 'border-border-warm'
                    : 'border-border-warm/60 opacity-70'
                }`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  {/* Selection checkbox + Optional Thumbnail */}
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={draft.selected}
                      disabled={savingBatch}
                      aria-label={`Select ${draft.input.title}`}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setDrafts((prev) =>
                          prev.map((d) =>
                            d.draftId === draft.draftId
                              ? { ...d, selected: checked }
                              : d,
                          ),
                        );
                      }}
                      className="mt-1 h-4 w-4 cursor-pointer accent-terracotta"
                    />
                    {draft.photoPreviewUrl && (
                      <img
                        src={draft.photoPreviewUrl}
                        alt={draft.input.title}
                        className="h-16 w-20 shrink-0 rounded-xl border border-border-warm object-cover"
                      />
                    )}
                  </div>

                  {/* Draft Summary */}
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted">
                        #{idx + 1}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-olive/10 px-2 py-0.5 text-[11px] font-semibold text-olive">
                        <CheckCircle2 className="h-3 w-3" />
                        Ready
                      </span>
                      {draft.edited && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-[11px] font-semibold text-ink">
                          <Check className="h-3 w-3 text-terracotta" />
                          Edited
                        </span>
                      )}
                      {draft.warnings.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                          <AlertTriangle className="h-3 w-3" />
                          Normalized
                        </span>
                      )}
                      {duplicateTitle && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                          Similar title in library
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="font-serif text-xl font-semibold text-ink">
                        {draft.input.title}
                      </h3>
                      {draft.input.description && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">
                          {draft.input.description}
                        </p>
                      )}
                    </div>

                    {/* Assigned groups */}
                    {assignedGroups.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {assignedGroups.map((g) => (
                          <span
                            key={g.id}
                            className="inline-flex items-center gap-1 rounded-full border border-border-warm bg-paper px-2.5 py-0.5 text-xs font-medium text-ink"
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: g.color ?? '#C25934' }}
                            />
                            {g.name}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Meta + Ingredients preview */}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                      {draft.input.servings !== null && (
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-terracotta" />
                          {draft.input.servings} servings
                        </span>
                      )}
                      {totalTime > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-terracotta" />
                          {totalTime}m
                        </span>
                      )}
                      <span>
                        {draft.input.ingredients.length} ingredients ·{' '}
                        {draft.input.instructions.length} steps
                      </span>
                      {draft.input.external_links.length > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Link2 className="h-3.5 w-3.5" />
                          {draft.input.external_links.length} links
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {draft.input.ingredients.slice(0, 6).map((ing, i) => (
                        <span
                          key={`${ing.base_name}-${i}`}
                          className="rounded-md bg-paper px-2 py-0.5 font-mono text-[11px] text-ink"
                        >
                          {ing.base_name}
                        </span>
                      ))}
                      {draft.input.ingredients.length > 6 && (
                        <span className="px-1 text-[11px] text-muted">
                          +{draft.input.ingredients.length - 6} more
                        </span>
                      )}
                    </div>

                    {draft.saveError && (
                      <div
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900"
                      >
                        {draft.saveError}
                      </div>
                    )}
                  </div>

                  {/* Per-draft Actions */}
                  <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
                    <button
                      type="button"
                      disabled={savingBatch}
                      onClick={() => setEditingDraftId(draft.draftId)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-3 py-2 text-xs font-semibold text-ink transition hover:bg-sand disabled:opacity-50"
                    >
                      <Edit3 className="h-3.5 w-3.5 text-terracotta" />
                      <span>Review &amp; Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingBatch}
                      onClick={() =>
                        setDrafts((prev) =>
                          prev.filter((d) => d.draftId !== draft.draftId),
                        )
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-border-warm bg-surface px-3 py-2 text-xs font-medium text-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Invalid Items Inline Repair */}
      {invalidItems.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-red-200 bg-red-50/60 p-5">
          <div className="flex items-center gap-2 text-red-900">
            <AlertTriangle className="h-5 w-5 text-red-700" />
            <h3 className="font-serif text-lg font-semibold">
              {invalidItems.length}{' '}
              {invalidItems.length === 1
                ? 'recipe needs fixing'
                : 'recipes need fixing'}
            </h3>
          </div>
          <p className="text-xs text-red-800">
            Edit the JSON directly below and click &ldquo;Re-validate &amp; Add
            to Queue&rdquo; or dismiss.
          </p>

          <div className="space-y-4">
            {invalidItems.map((item) => (
              <div
                key={item.draftId}
                className="space-y-3 rounded-xl border border-red-200 bg-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-ink">{item.titleHint}</p>
                    <p className="text-xs font-medium text-red-700">
                      {item.error}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setInvalidItems((prev) =>
                        prev.filter((i) => i.draftId !== item.draftId),
                      )
                    }
                    className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium text-muted hover:bg-sand hover:text-ink"
                  >
                    Dismiss
                  </button>
                </div>

                {item.issues.length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-4 font-mono text-[11px] text-red-800">
                    {item.issues.map((iss, idx) => (
                      <li key={idx}>
                        <strong>{iss.path}:</strong> {iss.message}
                      </li>
                    ))}
                  </ul>
                )}

                <textarea
                  rows={6}
                  value={item.editedRawJson}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setInvalidItems((prev) =>
                      prev.map((it) =>
                        it.draftId === item.draftId
                          ? { ...it, editedRawJson: nextVal }
                          : it,
                      ),
                    );
                  }}
                  className="w-full rounded-xl border border-border-warm bg-paper p-3 font-mono text-xs text-ink focus:border-terracotta focus:outline-none"
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleRevalidateInvalid(item.draftId)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-ink px-3.5 py-2 text-xs font-semibold text-paper hover:bg-ink/90"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-terracotta" />
                    <span>Re-validate &amp; Add to Queue</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
