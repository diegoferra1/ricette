import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileJson,
  Info,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import {
  parseBackupJson,
  planBackupRestore,
  type BackupRestoreMode,
} from '../lib/backupImport';
import type {
  Group,
  GroupInput,
  RecipeSaveInput,
  RecipeWithRelations,
} from '../types/recipe';

interface BackupRestoreModalProps {
  isOpen: boolean;
  existingGroups: Group[];
  existingRecipes: RecipeWithRelations[];
  onClose: () => void;
  onCreateGroup: (input: GroupInput) => Promise<Group>;
  onCreateRecipe: (input: RecipeSaveInput) => Promise<RecipeWithRelations>;
  onComplete: (summary: {
    createdGroups: number;
    importedRecipes: number;
    skippedRecipes: number;
    failedRecipes: number;
  }) => void;
}

export default function BackupRestoreModal({
  isOpen,
  existingGroups,
  existingRecipes,
  onClose,
  onCreateGroup,
  onCreateRecipe,
  onComplete,
}: BackupRestoreModalProps) {
  const { t } = useI18n();
  const [rawJson, setRawJson] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [showPaste, setShowPaste] = useState(false);
  const [mode, setMode] = useState<BackupRestoreMode>('skip-duplicates');

  const [restoring, setRestoring] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const parsedResult = useMemo(() => {
    if (!rawJson.trim()) return null;
    return parseBackupJson(rawJson);
  }, [rawJson]);

  const plan = useMemo(() => {
    if (!parsedResult || !parsedResult.ok) return null;
    return planBackupRestore(
      parsedResult.data,
      existingGroups,
      existingRecipes,
      mode,
    );
  }, [parsedResult, existingGroups, existingRecipes, mode]);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !restoring) {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, restoring, onClose]);

  if (!isOpen) return null;

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setRestoreError(null);
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setFileName(file.name);
      setRawJson(content);
    } catch {
      setRestoreError(t.backupModal.readFileError);
    } finally {
      event.target.value = '';
    }
  }

  async function handleRestore() {
    if (!parsedResult || !parsedResult.ok || !plan) return;
    if (plan.recipesToImport.length === 0 && plan.groupsToCreate.length === 0) {
      return;
    }

    setRestoring(true);
    setRestoreError(null);

    const groupIdByLowerName = new Map<string, string>();
    for (const group of existingGroups) {
      groupIdByLowerName.set(group.name.trim().toLowerCase(), group.id);
    }

    let createdGroups = 0;
    let importedRecipes = 0;
    let failedRecipes = 0;
    const failureNotes: string[] = [];

    try {
      if (plan.groupsToCreate.length > 0) {
        setProgressText(
          t.backupModal.creatingGroupsProgress(plan.groupsToCreate.length),
        );
      }

      for (const groupDraft of plan.groupsToCreate) {
        const key = groupDraft.name.trim().toLowerCase();
        if (groupIdByLowerName.has(key)) continue;
        try {
          const created = await onCreateGroup({
            name: groupDraft.name,
            description: groupDraft.description,
            color: groupDraft.color,
          });
          groupIdByLowerName.set(created.name.trim().toLowerCase(), created.id);
          createdGroups += 1;
        } catch (err) {
          failureNotes.push(
            `${groupDraft.name}: ${err instanceof Error ? err.message : 'failed'}`,
          );
        }
      }

      const totalRecipes = plan.recipesToImport.length;
      for (let i = 0; i < totalRecipes; i++) {
        const recipe = plan.recipesToImport[i];
        setProgressText(
          t.backupModal.restoringRecipeProgress(i + 1, totalRecipes),
        );

        const resolvedGroupIds: string[] = [];
        for (const groupName of recipe.groupNames) {
          const gid = groupIdByLowerName.get(groupName.trim().toLowerCase());
          if (gid && !resolvedGroupIds.includes(gid)) {
            resolvedGroupIds.push(gid);
          }
        }

        try {
          await onCreateRecipe({
            title: recipe.title,
            description: recipe.description,
            servings: recipe.servings,
            prep_time_minutes: recipe.prep_time_minutes,
            cook_time_minutes: recipe.cook_time_minutes,
            source_language: recipe.source_language,
            is_favorite: recipe.is_favorite,
            ingredients: recipe.ingredients,
            instructions: recipe.instructions,
            notes: recipe.notes,
            external_links: recipe.external_links,
            group_ids: resolvedGroupIds,
          });
          importedRecipes += 1;
        } catch (err) {
          failedRecipes += 1;
          failureNotes.push(
            `"${recipe.title}": ${err instanceof Error ? err.message : 'failed'}`,
          );
        }
      }

      if (failedRecipes > 0 && importedRecipes === 0 && createdGroups === 0) {
        setRestoreError(
          failureNotes.slice(0, 2).join(' • ') ||
            t.app.loadErrorFallback,
        );
        return;
      }

      onComplete({
        createdGroups,
        importedRecipes,
        skippedRecipes: plan.skippedRecipes.length,
        failedRecipes,
      });
    } finally {
      setRestoring(false);
      setProgressText('');
    }
  }

  const canStartRestore =
    Boolean(plan) &&
    !restoring &&
    ((plan?.recipesToImport.length ?? 0) > 0 ||
      (plan?.groupsToCreate.length ?? 0) > 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-restore-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-backdrop p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !restoring) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border-warm bg-paper px-5 py-4 sm:px-6">
          <div>
            <h2
              id="backup-restore-title"
              className="font-serif text-xl font-semibold text-ink"
            >
              {t.backupModal.title}
            </h2>
            <p className="text-xs text-muted">{t.backupModal.subtitle}</p>
          </div>
          <button
            id="backup-restore-close-btn"
            type="button"
            disabled={restoring}
            onClick={onClose}
            aria-label={t.backupModal.closeAria}
            className="cursor-pointer rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 overflow-y-auto p-5 sm:p-6">
          {/* File Dropzone */}
          <div className="rounded-2xl border-2 border-dashed border-border-warm bg-paper/70 p-5 text-center">
            <input
              ref={fileInputRef}
              id="backup-file-input"
              type="file"
              accept=".json,application/json"
              disabled={restoring}
              onChange={handleFileChange}
              className="sr-only"
            />
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-sand text-terracotta-accent">
              <FileJson className="h-5 w-5" />
            </div>
            <p className="mt-2.5 text-sm font-semibold text-ink">
              {fileName ?? t.backupModal.chooseFileDefault}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {t.backupModal.schemaHint}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                id="backup-choose-file-btn"
                type="button"
                disabled={restoring}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-paper transition hover:bg-ink/90 disabled:opacity-55"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {fileName
                    ? t.backupModal.chooseAnother
                    : t.backupModal.selectFile}
                </span>
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={() => setShowPaste((prev) => !prev)}
                className="cursor-pointer rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-sand disabled:opacity-55"
              >
                {showPaste
                  ? t.backupModal.hideJsonBox
                  : t.backupModal.orPasteJson}
              </button>
            </div>
          </div>

          {showPaste && (
            <div>
              <label
                htmlFor="backup-paste-textarea"
                className="block text-xs font-semibold tracking-wider text-muted uppercase"
              >
                {t.backupModal.pasteLabel}
              </label>
              <textarea
                id="backup-paste-textarea"
                rows={5}
                disabled={restoring}
                value={rawJson}
                onChange={(e) => {
                  setFileName(null);
                  setRestoreError(null);
                  setRawJson(e.target.value);
                }}
                placeholder='{"schema_version": 1, "groups": [...], "recipes": [...]}'
                className="mt-1.5 w-full rounded-xl border border-border-warm bg-paper p-3 font-mono text-xs text-ink focus:border-terracotta focus:outline-none"
              />
            </div>
          )}

          {parsedResult && !parsedResult.ok && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-danger-border bg-danger-bg px-3.5 py-2.5 text-xs text-danger-text"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger-accent" />
              <span>{parsedResult.error}</span>
            </div>
          )}

          {restoreError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-danger-border bg-danger-bg px-3.5 py-2.5 text-xs text-danger-text"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger-accent" />
              <span>{restoreError}</span>
            </div>
          )}

          {/* Plan Summary */}
          {parsedResult?.ok && plan && (
            <div className="space-y-4 rounded-2xl border border-border-warm bg-paper p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-warm pb-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-olive-accent">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t.backupModal.validBackup}</span>
                </div>
                {parsedResult.data.exportedAt && (
                  <span className="text-[11px] text-muted">
                    {t.backupModal.exportedOn(
                      parsedResult.data.exportedAt.slice(0, 10),
                    )}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-border-warm bg-surface p-2.5">
                  <div className="font-serif text-lg font-semibold text-ink">
                    {plan.recipesToImport.length}
                  </div>
                  <div className="text-[11px] text-muted">
                    {t.backupModal.toImport}
                  </div>
                </div>
                <div className="rounded-xl border border-border-warm bg-surface p-2.5">
                  <div className="font-serif text-lg font-semibold text-ink">
                    {plan.groupsToCreate.length}
                  </div>
                  <div className="text-[11px] text-muted">
                    {t.backupModal.newGroups}
                  </div>
                </div>
                <div className="rounded-xl border border-border-warm bg-surface p-2.5">
                  <div className="font-serif text-lg font-semibold text-muted">
                    {plan.skippedRecipes.length}
                  </div>
                  <div className="text-[11px] text-muted">
                    {t.backupModal.skipped}
                  </div>
                </div>
              </div>

              {/* Duplicate Handling Strategy */}
              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-wider text-muted uppercase">
                  {t.backupModal.duplicateHandling}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={restoring}
                    onClick={() => setMode('skip-duplicates')}
                    className={`cursor-pointer rounded-xl border px-3 py-2 text-left text-xs transition ${
                      mode === 'skip-duplicates'
                        ? 'border-terracotta bg-terracotta/10 font-semibold text-ink'
                        : 'border-border-warm bg-surface text-muted hover:bg-sand'
                    }`}
                  >
                    <div>{t.backupModal.skipMatchingTitle}</div>
                    <div className="mt-0.5 text-[11px] font-normal text-muted">
                      {t.backupModal.skipMatchingDesc}
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={restoring}
                    onClick={() => setMode('import-all')}
                    className={`cursor-pointer rounded-xl border px-3 py-2 text-left text-xs transition ${
                      mode === 'import-all'
                        ? 'border-terracotta bg-terracotta/10 font-semibold text-ink'
                        : 'border-border-warm bg-surface text-muted hover:bg-sand'
                    }`}
                  >
                    <div>{t.backupModal.importAllTitle}</div>
                    <div className="mt-0.5 text-[11px] font-normal text-muted">
                      {t.backupModal.importAllDesc}
                    </div>
                  </button>
                </div>
              </div>

              {parsedResult.data.recipesWithPhotosCount > 0 && (
                <div className="flex items-start gap-2 rounded-xl border border-border-warm bg-sand/60 px-3 py-2 text-xs text-muted">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-accent" />
                  <span>
                    {t.backupModal.photosNotice(
                      parsedResult.data.recipesWithPhotosCount,
                    )}
                  </span>
                </div>
              )}

              {/* Preview of recipes to import */}
              {plan.recipesToImport.length > 0 ? (
                <div>
                  <p className="text-xs font-semibold tracking-wider text-muted uppercase">
                    {t.backupModal.readyToRestore}
                  </p>
                  <ul className="mt-2 max-h-36 divide-y divide-border-warm overflow-y-auto rounded-xl border border-border-warm bg-surface text-xs">
                    {plan.recipesToImport.slice(0, 8).map((r, idx) => (
                      <li
                        key={`${r.title}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-2"
                      >
                        <span className="truncate font-medium text-ink">
                          {r.title}
                        </span>
                        <span className="shrink-0 text-[11px] text-muted">
                          {t.backupModal.ingCount(r.ingredients.length)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {plan.recipesToImport.length > 8 && (
                    <p className="mt-1.5 text-[11px] text-muted">
                      {t.backupModal.moreRecipes(
                        plan.recipesToImport.length - 8,
                      )}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted">
                  {t.backupModal.allExistNotice}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-border-warm bg-paper px-5 py-3.5 sm:px-6">
          <div className="text-xs text-muted">
            {restoring && (
              <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-terracotta-accent" />
                <span>{progressText || t.backupModal.restoring}</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={restoring}
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-border-warm bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-sand disabled:opacity-50"
            >
              {t.common.cancel}
            </button>
            <button
              id="backup-confirm-restore-btn"
              type="button"
              disabled={!canStartRestore}
              onClick={() => {
                void handleRestore();
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-terracotta px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-terracotta-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              {restoring ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{t.backupModal.restoring}</span>
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" />
                  <span>{t.backupModal.restoreBackup}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
