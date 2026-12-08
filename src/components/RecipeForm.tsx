import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ImagePlus,
  Link2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { normalizeBaseName } from '../lib/aiImport';
import { inferLinkLabel, validateExternalLink } from '../lib/externalLinks';
import {
  compressRecipePhoto,
  fileToDataUrl,
  formatByteSize,
  type CompressedPhotoResult,
} from '../lib/imageCompression';
import {
  GROUP_COLOR_SWATCHES,
  INGREDIENT_CATEGORIES,
  type ExternalLink,
  type Group,
  type GroupInput,
  type IngredientCategory,
  type RecipeIngredientInput,
  type RecipeInput,
  type RecipeSaveInput,
  type RecipeWithRelations,
} from '../types/recipe';
import AiImportModal from './AiImportModal';

interface IngredientDraft {
  key: string;
  quantityText: string;
  unit: string;
  base_name: string;
  detail: string;
  category: IngredientCategory;
}

interface LinkDraft {
  key: string;
  label: string;
  url: string;
}

interface RecipeFormProps {
  initialRecipe?: RecipeWithRelations | null;
  initialPhotoUrl?: string;
  initialAiImport?: { data: RecipeInput; warnings: string[] } | null;
  initialDraft?: RecipeSaveInput | null;
  initialDraftPhotoPreview?: string | null;
  initialUnmatchedGroups?: string[];
  headingTitle?: string;
  submitLabel?: string;
  allowAiImportButton?: boolean;
  groups: Group[];
  onQuickCreateGroup: (input: GroupInput) => Promise<Group>;
  onSave: (input: RecipeSaveInput) => Promise<void>;
  onCancel: () => void;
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

function makeRowKey(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function emptyIngredientDraft(): IngredientDraft {
  return {
    key: makeRowKey('ing'),
    quantityText: '',
    unit: '',
    base_name: '',
    detail: '',
    category: 'other',
  };
}

function fromIngredientInput(ing: RecipeIngredientInput): IngredientDraft {
  return {
    key: makeRowKey('ing'),
    quantityText: ing.quantity === null ? '' : String(ing.quantity),
    unit: ing.unit ?? '',
    base_name: ing.base_name,
    detail: ing.detail ?? '',
    category: ing.category,
  };
}

function emptyLinkDraft(): LinkDraft {
  return {
    key: makeRowKey('link'),
    label: '',
    url: '',
  };
}

function parseOptionalNumericInput(raw: string): number | null | 'invalid' {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return null;
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(trimmed)) return 'invalid';
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : 'invalid';
}

export default function RecipeForm({
  initialRecipe,
  initialPhotoUrl,
  initialAiImport,
  initialDraft,
  initialDraftPhotoPreview,
  initialUnmatchedGroups,
  headingTitle,
  submitLabel,
  allowAiImportButton = true,
  groups,
  onQuickCreateGroup,
  onSave,
  onCancel,
}: RecipeFormProps) {
  const isEditing = Boolean(initialRecipe);

  const [title, setTitle] = useState(
    initialRecipe?.title ??
      initialDraft?.title ??
      initialAiImport?.data.title ??
      '',
  );
  const [description, setDescription] = useState(
    initialRecipe?.description ??
      initialDraft?.description ??
      initialAiImport?.data.description ??
      '',
  );
  const [servingsText, setServingsText] = useState(() => {
    const s =
      initialRecipe?.servings ??
      initialDraft?.servings ??
      initialAiImport?.data.servings ??
      null;
    return s === null ? '' : String(s);
  });
  const [prepMinutesText, setPrepMinutesText] = useState(() => {
    const p =
      initialRecipe?.prep_time_minutes ??
      initialDraft?.prep_time_minutes ??
      initialAiImport?.data.prep_time_minutes ??
      null;
    return p === null ? '' : String(p);
  });
  const [cookMinutesText, setCookMinutesText] = useState(() => {
    const c =
      initialRecipe?.cook_time_minutes ??
      initialDraft?.cook_time_minutes ??
      initialAiImport?.data.cook_time_minutes ??
      null;
    return c === null ? '' : String(c);
  });
  const [sourceLanguage, setSourceLanguage] = useState(
    initialRecipe?.source_language ??
      initialDraft?.source_language ??
      initialAiImport?.data.source_language ??
      '',
  );
  const [notes, setNotes] = useState(
    initialRecipe?.notes ??
      initialDraft?.notes ??
      initialAiImport?.data.notes ??
      '',
  );

  const [ingredients, setIngredients] = useState<IngredientDraft[]>(() => {
    const source =
      initialRecipe?.ingredients ??
      initialDraft?.ingredients ??
      initialAiImport?.data.ingredients ??
      [];
    return source.length > 0
      ? source.map(fromIngredientInput)
      : [emptyIngredientDraft()];
  });

  const [instructions, setInstructions] = useState<string[]>(() => {
    const source =
      initialRecipe?.instructions ??
      initialDraft?.instructions ??
      initialAiImport?.data.instructions ??
      [];
    return source.length > 0 ? [...source] : [''];
  });

  const [externalLinks, setExternalLinks] = useState<LinkDraft[]>(() => {
    const source =
      initialRecipe?.external_links ??
      initialDraft?.external_links ??
      initialAiImport?.data.external_links ??
      [];
    return source.map((link) => ({
      key: makeRowKey('link'),
      label: link.label,
      url: link.url,
    }));
  });

  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>(() => {
    if (initialRecipe) {
      return initialRecipe.groups.map((g) => g.id);
    }
    if (initialDraft) {
      return [...initialDraft.group_ids];
    }
    if (initialAiImport?.data.suggested_groups.length) {
      const wanted = new Set(
        initialAiImport.data.suggested_groups.map((g) => g.toLowerCase()),
      );
      return groups
        .filter((g) => wanted.has(g.name.toLowerCase()))
        .map((g) => g.id);
    }
    return [];
  });

  const [unmatchedSuggestedGroups, setUnmatchedSuggestedGroups] = useState<
    string[]
  >(() => {
    if (initialUnmatchedGroups?.length) {
      const existing = new Set(groups.map((g) => g.name.toLowerCase()));
      return initialUnmatchedGroups.filter(
        (name) => !existing.has(name.toLowerCase()),
      );
    }
    if (!initialAiImport?.data.suggested_groups.length) return [];
    const existing = new Set(groups.map((g) => g.name.toLowerCase()));
    return initialAiImport.data.suggested_groups.filter(
      (name) => !existing.has(name.toLowerCase()),
    );
  });

  const [importWarnings, setImportWarnings] = useState<string[]>(
    initialAiImport?.warnings ?? [],
  );

  // Quick inline group creation
  const [quickGroupName, setQuickGroupName] = useState('');
  const [creatingQuickGroup, setCreatingQuickGroup] = useState(false);

  // Photo compression & preview state
  const [compressedPhoto, setCompressedPhoto] =
    useState<CompressedPhotoResult | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(
    initialPhotoUrl ?? initialDraftPhotoPreview ?? null,
  );
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [compressingPhoto, setCompressingPhoto] = useState(false);

  // AI Import Modal inside form
  const [aiModalOpen, setAiModalOpen] = useState(false);

  // Save / Validation state
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function applyAiImportData(parsed: RecipeInput, warnings: string[]) {
    setTitle(parsed.title);
    setDescription(parsed.description ?? '');
    setServingsText(parsed.servings === null ? '' : String(parsed.servings));
    setPrepMinutesText(
      parsed.prep_time_minutes === null ? '' : String(parsed.prep_time_minutes),
    );
    setCookMinutesText(
      parsed.cook_time_minutes === null ? '' : String(parsed.cook_time_minutes),
    );
    setSourceLanguage(parsed.source_language ?? '');
    setNotes(parsed.notes ?? '');
    setIngredients(
      parsed.ingredients.length > 0
        ? parsed.ingredients.map(fromIngredientInput)
        : [emptyIngredientDraft()],
    );
    setInstructions(
      parsed.instructions.length > 0 ? [...parsed.instructions] : [''],
    );
    setExternalLinks(
      parsed.external_links.map((link) => ({
        key: makeRowKey('link'),
        label: link.label,
        url: link.url,
      })),
    );

    if (parsed.suggested_groups.length > 0) {
      const existingByLower = new Map(
        groups.map((g) => [g.name.toLowerCase(), g.id]),
      );
      const matchedIds: string[] = [];
      const unmatched: string[] = [];
      for (const suggested of parsed.suggested_groups) {
        const foundId = existingByLower.get(suggested.toLowerCase());
        if (foundId) {
          matchedIds.push(foundId);
        } else {
          unmatched.push(suggested);
        }
      }
      setSelectedGroupIds((prev) => Array.from(new Set([...prev, ...matchedIds])));
      setUnmatchedSuggestedGroups(unmatched);
    } else {
      setUnmatchedSuggestedGroups([]);
    }

    setImportWarnings(warnings);
    setAiModalOpen(false);
    setFormError(null);
  }

  async function handlePhotoSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setFormError(null);
    setCompressingPhoto(true);
    try {
      const compressed = await compressRecipePhoto(file);
      const dataUrl = await fileToDataUrl(compressed.file);
      setCompressedPhoto(compressed);
      setPhotoPreviewUrl(dataUrl);
      setRemoveExistingPhoto(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Could not compress photo.',
      );
    } finally {
      setCompressingPhoto(false);
    }
  }

  function handleRemovePhoto() {
    setCompressedPhoto(null);
    setPhotoPreviewUrl(null);
    if (initialRecipe?.photo_path || initialDraft?.photo_file) {
      setRemoveExistingPhoto(true);
    }
  }

  function toggleGroup(groupId: string) {
    setSelectedGroupIds((prev) =>
      prev.includes(groupId)
        ? prev.filter((id) => id !== groupId)
        : [...prev, groupId],
    );
  }

  async function handleCreateSuggestedGroup(name: string) {
    setFormError(null);
    try {
      const existing = groups.find(
        (g) => g.name.trim().toLowerCase() === name.trim().toLowerCase(),
      );
      const targetGroup =
        existing ??
        (await onQuickCreateGroup({
          name: name.trim(),
          description: null,
          color:
            GROUP_COLOR_SWATCHES[groups.length % GROUP_COLOR_SWATCHES.length],
        }));
      setSelectedGroupIds((prev) =>
        prev.includes(targetGroup.id) ? prev : [...prev, targetGroup.id],
      );
      setUnmatchedSuggestedGroups((prev) =>
        prev.filter((item) => item.toLowerCase() !== name.toLowerCase()),
      );
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Could not create group.',
      );
    }
  }

  async function handleQuickAddGroup() {
    const trimmed = quickGroupName.trim();
    if (!trimmed) return;
    setFormError(null);
    setCreatingQuickGroup(true);
    try {
      const created = await onQuickCreateGroup({
        name: trimmed,
        description: null,
        color:
          GROUP_COLOR_SWATCHES[groups.length % GROUP_COLOR_SWATCHES.length],
      });
      setSelectedGroupIds((prev) =>
        prev.includes(created.id) ? prev : [...prev, created.id],
      );
      setQuickGroupName('');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Could not create group.',
      );
    } finally {
      setCreatingQuickGroup(false);
    }
  }

  function moveIngredient(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= ingredients.length) return;
    setIngredients((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function moveInstruction(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= instructions.length) return;
    setInstructions((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function handleLinkUrlBlur(key: string) {
    setExternalLinks((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        if (row.label.trim().length > 0) return row;
        const inferred = inferLinkLabel(row.url);
        return inferred ? { ...row, label: inferred } : row;
      }),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError('Please enter a recipe title.');
      return;
    }

    const parsedServings = parseOptionalNumericInput(servingsText);
    if (
      parsedServings === 'invalid' ||
      (parsedServings !== null && parsedServings <= 0)
    ) {
      setFormError('Servings must be a positive number (or leave blank).');
      return;
    }

    const parsedPrep = parseOptionalNumericInput(prepMinutesText);
    if (
      parsedPrep === 'invalid' ||
      (parsedPrep !== null && (!Number.isInteger(parsedPrep) || parsedPrep < 0))
    ) {
      setFormError('Prep time must be a whole number of minutes (0 or more).');
      return;
    }

    const parsedCook = parseOptionalNumericInput(cookMinutesText);
    if (
      parsedCook === 'invalid' ||
      (parsedCook !== null && (!Number.isInteger(parsedCook) || parsedCook < 0))
    ) {
      setFormError('Cook time must be a whole number of minutes (0 or more).');
      return;
    }

    const cleanLanguage = sourceLanguage.trim().toLowerCase() || null;
    if (cleanLanguage && (cleanLanguage.length < 2 || cleanLanguage.length > 10)) {
      setFormError('Language code should be 2–10 characters (e.g. it, en).');
      return;
    }

    const validatedIngredients: RecipeIngredientInput[] = [];
    for (let i = 0; i < ingredients.length; i++) {
      const row = ingredients[i];
      const base = normalizeBaseName(row.base_name);
      const hasAnyValue =
        base.length > 0 ||
        row.quantityText.trim().length > 0 ||
        row.unit.trim().length > 0 ||
        row.detail.trim().length > 0;
      if (!hasAnyValue) continue;

      if (!base) {
        setFormError(`Ingredient #${i + 1} needs a base name.`);
        return;
      }

      const qty = parseOptionalNumericInput(row.quantityText);
      if (qty === 'invalid' || (qty !== null && qty <= 0)) {
        setFormError(
          `Ingredient "${base}": quantity must be a positive number (or leave blank for to taste / q.b.).`,
        );
        return;
      }

      validatedIngredients.push({
        base_name: base,
        detail: row.detail.trim() || null,
        quantity: qty,
        unit: row.unit.trim() || null,
        category: row.category,
      });
    }

    if (validatedIngredients.length === 0) {
      setFormError('Please add at least one ingredient.');
      return;
    }

    const validatedLinks: ExternalLink[] = [];
    for (let i = 0; i < externalLinks.length; i++) {
      const row = externalLinks[i];
      if (!row.label.trim() && !row.url.trim()) continue;
      const inferredLabel = row.label.trim() || inferLinkLabel(row.url);
      const checked = validateExternalLink(inferredLabel, row.url);
      if (!checked.ok) {
        setFormError(`External link #${i + 1}: ${checked.error}`);
        return;
      }
      validatedLinks.push(checked.link);
    }

    const cleanInstructions = instructions
      .map((step) => step.trim())
      .filter((step) => step.length > 0);

    setSaving(true);
    try {
      await onSave({
        title: cleanTitle,
        description: description.trim() || null,
        servings: parsedServings,
        prep_time_minutes: parsedPrep,
        cook_time_minutes: parsedCook,
        source_language: cleanLanguage,
        ingredients: validatedIngredients,
        instructions: cleanInstructions,
        notes: notes.trim() || null,
        external_links: validatedLinks,
        group_ids: selectedGroupIds,
        photo_file:
          compressedPhoto?.file ??
          (removeExistingPhoto ? null : (initialDraft?.photo_file ?? null)),
        remove_photo: removeExistingPhoto,
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Could not save recipe.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Form Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            id="form-cancel-btn"
            type="button"
            onClick={onCancel}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-sand"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            {headingTitle ?? (isEditing ? 'Edit Recipe' : 'New Recipe')}
          </h2>
        </div>

        {allowAiImportButton && (
          <div className="flex items-center gap-2">
            <button
              id="form-open-ai-import-btn"
              type="button"
              onClick={() => setAiModalOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-sm font-semibold text-ink transition hover:bg-sand"
            >
              <Sparkles className="h-4 w-4 text-terracotta" />
              <span>Import from AI JSON</span>
            </button>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            <span>{formError}</span>
          </div>
        )}

        {importWarnings.length > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
            <p className="font-semibold">Imported with minor normalization:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {importWarnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {unmatchedSuggestedGroups.length > 0 && (
          <div className="rounded-2xl border border-border-warm bg-sand/75 p-4 text-xs">
            <p className="font-semibold text-ink">
              AI suggested new collections not in your groups yet:
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {unmatchedSuggestedGroups.map((groupName) => (
                <button
                  key={groupName}
                  type="button"
                  onClick={() => handleCreateSuggestedGroup(groupName)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-terracotta/30 bg-surface px-3 py-1 font-medium text-ink transition hover:border-terracotta hover:text-terracotta"
                >
                  <Plus className="h-3.5 w-3.5 text-terracotta" />
                  <span>Create &amp; assign &ldquo;{groupName}&rdquo;</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Basic Info + Photo */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-border-warm bg-surface p-5 shadow-xs sm:p-6 lg:col-span-7">
            <div>
              <label
                htmlFor="recipe-title-input"
                className="block text-xs font-semibold tracking-wide text-muted uppercase"
              >
                Title *
              </label>
              <input
                id="recipe-title-input"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Spaghetti alla Carbonara della Nonna"
                className="mt-1.5 w-full rounded-xl border border-border-warm bg-paper px-3.5 py-2.5 font-serif text-lg font-medium text-ink placeholder:text-muted/60 focus:border-terracotta focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="recipe-description-input"
                className="block text-xs font-semibold tracking-wide text-muted uppercase"
              >
                Description
              </label>
              <textarea
                id="recipe-description-input"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary or story behind this dish..."
                className="mt-1.5 w-full resize-y rounded-xl border border-border-warm bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/60 focus:border-terracotta focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label
                  htmlFor="recipe-servings-input"
                  className="block text-xs font-semibold tracking-wide text-muted uppercase"
                >
                  Servings
                </label>
                <input
                  id="recipe-servings-input"
                  type="text"
                  inputMode="decimal"
                  value={servingsText}
                  onChange={(e) => setServingsText(e.target.value)}
                  placeholder="4"
                  className="mt-1.5 w-full rounded-xl border border-border-warm bg-paper px-3 py-2 text-sm text-ink focus:border-terracotta focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="recipe-prep-input"
                  className="block text-xs font-semibold tracking-wide text-muted uppercase"
                >
                  Prep (min)
                </label>
                <input
                  id="recipe-prep-input"
                  type="text"
                  inputMode="numeric"
                  value={prepMinutesText}
                  onChange={(e) => setPrepMinutesText(e.target.value)}
                  placeholder="15"
                  className="mt-1.5 w-full rounded-xl border border-border-warm bg-paper px-3 py-2 text-sm text-ink focus:border-terracotta focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="recipe-cook-input"
                  className="block text-xs font-semibold tracking-wide text-muted uppercase"
                >
                  Cook (min)
                </label>
                <input
                  id="recipe-cook-input"
                  type="text"
                  inputMode="numeric"
                  value={cookMinutesText}
                  onChange={(e) => setCookMinutesText(e.target.value)}
                  placeholder="25"
                  className="mt-1.5 w-full rounded-xl border border-border-warm bg-paper px-3 py-2 text-sm text-ink focus:border-terracotta focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="recipe-lang-input"
                  className="block text-xs font-semibold tracking-wide text-muted uppercase"
                >
                  Language
                </label>
                <input
                  id="recipe-lang-input"
                  type="text"
                  value={sourceLanguage}
                  onChange={(e) => setSourceLanguage(e.target.value)}
                  placeholder="it / en"
                  className="mt-1.5 w-full rounded-xl border border-border-warm bg-paper px-3 py-2 font-mono text-sm uppercase text-ink focus:border-terracotta focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Compressed Photo Uploader */}
          <div className="flex flex-col justify-between rounded-2xl border border-border-warm bg-surface p-5 shadow-xs sm:p-6 lg:col-span-5">
            <div>
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                Recipe Photo
              </p>
              <p className="mt-1 text-xs text-muted">
                Compressed automatically in browser (~150 KB WebP, max 1080px).
              </p>
            </div>

            <div className="mt-3">
              {photoPreviewUrl ? (
                <div className="relative overflow-hidden rounded-xl border border-border-warm bg-sand">
                  <img
                    src={photoPreviewUrl}
                    alt="Recipe preview"
                    className="h-44 w-full object-cover"
                  />
                  <button
                    id="remove-photo-btn"
                    type="button"
                    onClick={handleRemovePhoto}
                    className="absolute top-2.5 right-2.5 inline-flex cursor-pointer items-center gap-1 rounded-lg bg-ink/80 px-2.5 py-1 text-xs font-semibold text-white hover:bg-ink"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="recipe-photo-input"
                  className="flex h-44 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border-warm bg-paper px-4 text-center transition hover:border-terracotta/60 hover:bg-sand/40"
                >
                  <ImagePlus className="h-7 w-7 text-terracotta" />
                  <span className="mt-2 text-sm font-semibold text-ink">
                    {compressingPhoto
                      ? 'Compressing photo...'
                      : 'Choose a photo'}
                  </span>
                  <span className="mt-0.5 text-xs text-muted">
                    JPEG, PNG, or WebP
                  </span>
                </label>
              )}

              <input
                id="recipe-photo-input"
                type="file"
                accept="image/*"
                disabled={compressingPhoto}
                onChange={handlePhotoSelected}
                className="sr-only"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              {compressedPhoto ? (
                <span className="font-mono text-olive">
                  {formatByteSize(compressedPhoto.originalBytes)} &rarr;{' '}
                  {formatByteSize(compressedPhoto.compressedBytes)} ·{' '}
                  {compressedPhoto.mimeType.replace('image/', '').toUpperCase()}
                </span>
              ) : (
                <span className="text-muted">Private per-user storage</span>
              )}

              {photoPreviewUrl && (
                <label
                  htmlFor="recipe-photo-input"
                  className="cursor-pointer font-semibold text-terracotta hover:underline"
                >
                  {compressingPhoto ? 'Compressing...' : 'Replace photo'}
                </label>
              )}
            </div>
          </div>
        </div>

        {/* Groups Multi-Select */}
        <section className="rounded-2xl border border-border-warm bg-surface p-5 shadow-xs sm:p-6">
          <h3 className="font-serif text-lg font-semibold text-ink">
            Groups &amp; Collections
          </h3>
          <p className="mt-1 text-xs text-muted">
            Assign one or more collections to this recipe.
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            {groups.map((group) => {
              const selected = selectedGroupIds.includes(group.id);
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    selected
                      ? 'border-terracotta bg-terracotta text-white'
                      : 'border-border-warm bg-paper text-ink hover:bg-sand'
                  }`}
                >
                  {selected ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: group.color ?? '#C25934' }}
                    />
                  )}
                  <span>{group.name}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex max-w-sm items-center gap-2">
            <input
              id="quick-create-group-input"
              type="text"
              value={quickGroupName}
              onChange={(e) => setQuickGroupName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleQuickAddGroup();
                }
              }}
              placeholder="Quick-create a new group..."
              className="flex-1 rounded-xl border border-border-warm bg-paper px-3 py-1.5 text-xs text-ink placeholder:text-muted/65 focus:border-terracotta focus:outline-none"
            />
            <button
              id="quick-create-group-btn"
              type="button"
              disabled={creatingQuickGroup || !quickGroupName.trim()}
              onClick={handleQuickAddGroup}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-border-warm bg-paper px-3 py-1.5 text-xs font-semibold text-ink hover:bg-sand disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5 text-terracotta" />
              <span>{creatingQuickGroup ? 'Adding...' : 'Add Group'}</span>
            </button>
          </div>
        </section>

        {/* Structured Ingredients Editor */}
        <section className="rounded-2xl border border-border-warm bg-surface p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-lg font-semibold text-ink">
                Ingredients *
              </h3>
              <p className="text-xs text-muted">
                Use lowercase singular <code className="font-mono">base_name</code>{' '}
                (e.g. <code className="font-mono">pomodoro</code>,{' '}
                <code className="font-mono">garlic</code>) for fridge search.
                Leave quantity blank for &ldquo;to taste&rdquo; /{' '}
                <code className="font-mono">q.b.</code>
              </p>
            </div>
            <button
              id="add-ingredient-row-btn"
              type="button"
              onClick={() =>
                setIngredients((prev) => [...prev, emptyIngredientDraft()])
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-3 py-1.5 text-xs font-semibold text-ink hover:bg-sand"
            >
              <Plus className="h-3.5 w-3.5 text-terracotta" />
              <span>Add ingredient</span>
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {ingredients.map((row, idx) => (
              <div
                key={row.key}
                className="grid gap-2 rounded-xl border border-border-warm bg-paper/60 p-3 sm:grid-cols-12 sm:items-center"
              >
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-semibold text-muted uppercase sm:hidden">
                    Qty
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={row.quantityText}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((item) =>
                          item.key === row.key
                            ? { ...item, quantityText: e.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder="Qty (opt)"
                    className="w-full rounded-lg border border-border-warm bg-surface px-2.5 py-1.5 font-mono text-xs text-ink focus:border-terracotta focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-semibold text-muted uppercase sm:hidden">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={row.unit}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((item) =>
                          item.key === row.key
                            ? { ...item, unit: e.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder="g, ml, q.b."
                    className="w-full rounded-lg border border-border-warm bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-terracotta focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[10px] font-semibold text-muted uppercase sm:hidden">
                    Base name *
                  </label>
                  <input
                    type="text"
                    value={row.base_name}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((item) =>
                          item.key === row.key
                            ? { ...item, base_name: e.target.value }
                            : item,
                        ),
                      )
                    }
                    onBlur={() =>
                      setIngredients((prev) =>
                        prev.map((item) =>
                          item.key === row.key
                            ? {
                                ...item,
                                base_name: normalizeBaseName(item.base_name),
                              }
                            : item,
                        ),
                      )
                    }
                    placeholder="base_name *"
                    className="w-full rounded-lg border border-border-warm bg-surface px-2.5 py-1.5 font-mono text-xs text-ink focus:border-terracotta focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-semibold text-muted uppercase sm:hidden">
                    Detail
                  </label>
                  <input
                    type="text"
                    value={row.detail}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((item) =>
                          item.key === row.key
                            ? { ...item, detail: e.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder="diced, ripe..."
                    className="w-full rounded-lg border border-border-warm bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-terracotta focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <select
                    value={row.category}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((item) =>
                          item.key === row.key
                            ? {
                                ...item,
                                category: e.target.value as IngredientCategory,
                              }
                            : item,
                        ),
                      )
                    }
                    aria-label="Ingredient category"
                    className="w-full rounded-lg border border-border-warm bg-surface px-2 py-1.5 text-xs text-ink focus:border-terracotta focus:outline-none"
                  >
                    {INGREDIENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-end gap-1 sm:col-span-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveIngredient(idx, -1)}
                    aria-label="Move ingredient up"
                    className="cursor-pointer rounded p-1 text-muted hover:bg-sand disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === ingredients.length - 1}
                    onClick={() => moveIngredient(idx, 1)}
                    aria-label="Move ingredient down"
                    className="cursor-pointer rounded p-1 text-muted hover:bg-sand disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={ingredients.length === 1}
                    onClick={() =>
                      setIngredients((prev) =>
                        prev.filter((item) => item.key !== row.key),
                      )
                    }
                    aria-label="Remove ingredient"
                    className="cursor-pointer rounded p-1 text-muted hover:bg-red-50 hover:text-red-700 disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Instructions Editor */}
        <section className="rounded-2xl border border-border-warm bg-surface p-5 shadow-xs sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif text-lg font-semibold text-ink">
              Preparation Steps
            </h3>
            <button
              id="add-instruction-step-btn"
              type="button"
              onClick={() => setInstructions((prev) => [...prev, ''])}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-3 py-1.5 text-xs font-semibold text-ink hover:bg-sand"
            >
              <Plus className="h-3.5 w-3.5 text-terracotta" />
              <span>Add step</span>
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {instructions.map((step, idx) => (
              <div key={idx} className="flex items-start gap-2.5">
                <span className="mt-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sand font-mono text-xs font-semibold text-ink">
                  {idx + 1}
                </span>
                <textarea
                  rows={2}
                  value={step}
                  onChange={(e) =>
                    setInstructions((prev) =>
                      prev.map((s, i) => (i === idx ? e.target.value : s)),
                    )
                  }
                  placeholder={`Step ${idx + 1}...`}
                  className="flex-1 resize-y rounded-xl border border-border-warm bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-terracotta focus:outline-none"
                />
                <div className="flex flex-col gap-1 pt-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveInstruction(idx, -1)}
                    aria-label="Move step up"
                    className="cursor-pointer rounded p-1 text-muted hover:bg-sand disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === instructions.length - 1}
                    onClick={() => moveInstruction(idx, 1)}
                    aria-label="Move step down"
                    className="cursor-pointer rounded p-1 text-muted hover:bg-sand disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={instructions.length === 1}
                    onClick={() =>
                      setInstructions((prev) =>
                        prev.filter((_, i) => i !== idx),
                      )
                    }
                    aria-label="Remove step"
                    className="cursor-pointer rounded p-1 text-muted hover:bg-red-50 hover:text-red-700 disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Notes & External Links */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-border-warm bg-surface p-5 shadow-xs sm:p-6">
            <label
              htmlFor="recipe-notes-input"
              className="font-serif text-lg font-semibold text-ink"
            >
              Kitchen Notes
            </label>
            <textarea
              id="recipe-notes-input"
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Substitutions, oven quirks, storage tips..."
              className="mt-3 w-full resize-y rounded-xl border border-border-warm bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/60 focus:border-terracotta focus:outline-none"
            />
          </section>

          <section className="rounded-2xl border border-border-warm bg-surface p-5 shadow-xs sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-terracotta" />
                <h3 className="font-serif text-lg font-semibold text-ink">
                  External Links
                </h3>
              </div>
              <button
                id="add-external-link-btn"
                type="button"
                onClick={() =>
                  setExternalLinks((prev) => [...prev, emptyLinkDraft()])
                }
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-border-warm bg-paper px-3 py-1.5 text-xs font-semibold text-ink hover:bg-sand"
              >
                <Plus className="h-3.5 w-3.5 text-terracotta" />
                <span>Add link</span>
              </button>
            </div>

            {externalLinks.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-border-warm p-4 text-center text-xs text-muted">
                Save TikTok, Instagram, YouTube, or food blog references here.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {externalLinks.map((row) => (
                  <div
                    key={row.key}
                    className="flex flex-col gap-2 rounded-xl border border-border-warm bg-paper/60 p-2.5 sm:flex-row sm:items-center"
                  >
                    <input
                      type="url"
                      value={row.url}
                      onBlur={() => handleLinkUrlBlur(row.key)}
                      onChange={(e) =>
                        setExternalLinks((prev) =>
                          prev.map((item) =>
                            item.key === row.key
                              ? { ...item, url: e.target.value }
                              : item,
                          ),
                        )
                      }
                      placeholder="https://..."
                      className="flex-1 rounded-lg border border-border-warm bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-terracotta focus:outline-none"
                    />
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) =>
                        setExternalLinks((prev) =>
                          prev.map((item) =>
                            item.key === row.key
                              ? { ...item, label: e.target.value }
                              : item,
                          ),
                        )
                      }
                      placeholder="Label (auto-filled)"
                      className="w-full rounded-lg border border-border-warm bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-terracotta focus:outline-none sm:w-36"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setExternalLinks((prev) =>
                          prev.filter((item) => item.key !== row.key),
                        )
                      }
                      aria-label="Remove external link"
                      className="self-end cursor-pointer rounded p-1.5 text-muted hover:bg-red-50 hover:text-red-700 sm:self-center"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Sticky Bottom Save Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-border-warm pt-4">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded-xl border border-border-warm bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-sand"
          >
            Cancel
          </button>
          <button
            id="save-recipe-submit-btn"
            type="submit"
            disabled={saving || compressingPhoto}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-terracotta-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>
              {saving
                ? 'Saving...'
                : (submitLabel ?? (isEditing ? 'Save Changes' : 'Save Recipe'))}
            </span>
          </button>
        </div>
      </form>

      <AiImportModal
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        onImportSuccess={applyAiImportData}
      />
    </div>
  );
}
