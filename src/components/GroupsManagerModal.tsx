import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Edit3,
  FolderPlus,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import {
  GROUP_COLOR_SWATCHES,
  type Group,
  type GroupInput,
} from '../types/recipe';

interface GroupsManagerModalProps {
  isOpen: boolean;
  groups: Group[];
  groupCounts: Record<string, number>;
  sharedGroupIds?: Set<string>;
  readOnly?: boolean;
  onClose: () => void;
  onShareGroup?: (group: Group) => void;
  onCreateGroup: (input: GroupInput) => Promise<Group>;
  onUpdateGroup: (groupId: string, input: GroupInput) => Promise<Group>;
  onDeleteGroup: (groupId: string) => Promise<void>;
}

export default function GroupsManagerModal({
  isOpen,
  groups,
  groupCounts,
  sharedGroupIds,
  readOnly = false,
  onClose,
  onShareGroup,
  onCreateGroup,
  onUpdateGroup,
  onDeleteGroup,
}: GroupsManagerModalProps) {
  const { t } = useI18n();
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newColor, setNewColor] = useState<string>(GROUP_COLOR_SWATCHES[0]);
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editColor, setEditColor] = useState<string>(GROUP_COLOR_SWATCHES[0]);
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  async function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const trimmed = newName.trim();
    if (!trimmed) {
      setError(t.groupsModal.nameRequired);
      return;
    }

    setCreating(true);
    try {
      await onCreateGroup({
        name: trimmed,
        description: newDescription.trim() || null,
        color: newColor,
      });
      setNewName('');
      setNewDescription('');
      setNewColor(GROUP_COLOR_SWATCHES[0]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t.groupsModal.nameRequired,
      );
    } finally {
      setCreating(false);
    }
  }

  function startEdit(group: Group) {
    setError(null);
    setConfirmDeleteId(null);
    setEditingId(group.id);
    setEditName(group.name);
    setEditDescription(group.description ?? '');
    setEditColor(group.color ?? GROUP_COLOR_SWATCHES[0]);
  }

  async function handleSaveEdit(groupId: string) {
    setError(null);
    const trimmed = editName.trim();
    if (!trimmed) {
      setError(t.groupsModal.nameEmpty);
      return;
    }
    setSavingEdit(true);
    try {
      await onUpdateGroup(groupId, {
        name: trimmed,
        description: editDescription.trim() || null,
        color: editColor,
      });
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.groupsModal.nameEmpty);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(groupId: string) {
    setError(null);
    setDeletingId(groupId);
    try {
      await onDeleteGroup(groupId);
      setConfirmDeleteId(null);
      if (editingId === groupId) setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.app.loadErrorFallback);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="groups-manager-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-backdrop p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border-warm bg-paper px-5 py-4 sm:px-6">
          <div>
            <h2
              id="groups-manager-title"
              className="font-serif text-xl font-semibold text-ink"
            >
              {t.groupsModal.title}
            </h2>
            <p className="text-xs text-muted">{t.groupsModal.subtitle}</p>
          </div>
          <button
            id="groups-modal-close-btn"
            type="button"
            onClick={onClose}
            aria-label={t.groupsModal.closeAria}
            className="cursor-pointer rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 overflow-y-auto p-5 sm:p-6">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-danger-border bg-danger-bg px-3.5 py-2.5 text-xs text-danger-text"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger-accent" />
              <span>{error}</span>
            </div>
          )}

          {/* Offline Read-Only Banner */}
          {readOnly && (
            <div className="rounded-xl border border-warning-border bg-warning-bg px-3.5 py-2.5 text-xs text-warning-text">
              {t.groupsModal.offlineNotice}
            </div>
          )}

          {/* Create New Group */}
          <form
            onSubmit={handleCreateSubmit}
            className="rounded-xl border border-border-warm bg-paper p-4"
          >
            <p className="text-xs font-semibold tracking-wider text-muted uppercase">
              {t.groupsModal.createHeading}
            </p>
            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
              <input
                id="new-group-name-input"
                type="text"
                disabled={readOnly || creating}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t.groupsModal.namePlaceholder}
                className="rounded-xl border border-border-warm bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/65 focus:border-terracotta focus:outline-none disabled:opacity-55"
              />
              <input
                id="new-group-desc-input"
                type="text"
                disabled={readOnly || creating}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder={t.groupsModal.descPlaceholder}
                className="rounded-xl border border-border-warm bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/65 focus:border-terracotta focus:outline-none disabled:opacity-55"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted">
                  {t.groupsModal.colorLabel}
                </span>
                {GROUP_COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    disabled={readOnly || creating}
                    onClick={() => setNewColor(swatch)}
                    aria-label={t.groupsModal.selectColorAria(swatch)}
                    className={`h-6 w-6 cursor-pointer rounded-full border-2 transition disabled:cursor-not-allowed ${
                      newColor === swatch
                        ? 'scale-110 border-ink'
                        : 'border-transparent opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: swatch }}
                  />
                ))}
              </div>

              <button
                id="create-group-submit-btn"
                type="submit"
                disabled={readOnly || creating || !newName.trim()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-terracotta px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-terracotta-dark disabled:cursor-not-allowed disabled:opacity-55"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                <span>
                  {creating
                    ? t.groupsModal.creating
                    : t.groupsModal.createGroup}
                </span>
              </button>
            </div>
          </form>

          {/* Existing Groups List */}
          <div>
            <p className="text-xs font-semibold tracking-wider text-muted uppercase">
              {t.groupsModal.yourGroups(groups.length)}
            </p>
            {groups.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-border-warm p-5 text-center text-xs text-muted">
                {t.groupsModal.emptyGroups}
              </p>
            ) : (
              <ul className="mt-2.5 divide-y divide-border-warm rounded-xl border border-border-warm bg-paper/45">
                {groups.map((group) => {
                  const isEditing = editingId === group.id;
                  const isConfirmDelete = confirmDeleteId === group.id;
                  const count = groupCounts[group.id] ?? 0;
                  const isShared = sharedGroupIds?.has(group.id) ?? false;

                  return (
                    <li key={group.id} className="p-3.5">
                      {isEditing ? (
                        <div className="space-y-2.5">
                          <div className="grid gap-2 sm:grid-cols-2">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="rounded-lg border border-border-warm bg-surface px-3 py-1.5 text-sm text-ink focus:border-terracotta focus:outline-none"
                            />
                            <input
                              type="text"
                              value={editDescription}
                              onChange={(e) =>
                                setEditDescription(e.target.value)
                              }
                              placeholder={t.groupsModal.descPlaceholder}
                              className="rounded-lg border border-border-warm bg-surface px-3 py-1.5 text-sm text-ink focus:border-terracotta focus:outline-none"
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              {GROUP_COLOR_SWATCHES.map((swatch) => (
                                <button
                                  key={swatch}
                                  type="button"
                                  onClick={() => setEditColor(swatch)}
                                  aria-label={t.groupsModal.selectColorAria(
                                    swatch,
                                  )}
                                  className={`h-5 w-5 cursor-pointer rounded-full border-2 ${
                                    editColor === swatch
                                      ? 'border-ink'
                                      : 'border-transparent opacity-75'
                                  }`}
                                  style={{ backgroundColor: swatch }}
                                />
                              ))}
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium text-muted hover:bg-sand"
                              >
                                {t.common.cancel}
                              </button>
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={() => handleSaveEdit(group.id)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-ink px-3 py-1 text-xs font-semibold text-paper hover:bg-ink/90 disabled:opacity-55"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>
                                  {savingEdit
                                    ? t.common.saving
                                    : t.common.save}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="h-3 w-3 shrink-0 rounded-full"
                                style={{
                                  backgroundColor: group.color ?? '#C25934',
                                }}
                              />
                              <span className="font-semibold text-ink">
                                {group.name}
                              </span>
                              <span className="rounded-full bg-sand px-2 py-0.5 text-[11px] font-medium text-muted">
                                {t.groupsModal.recipeCount(count)}
                              </span>
                              {isShared && (
                                <span className="rounded-full border border-olive/30 bg-olive/10 px-2 py-0.5 text-[10px] font-semibold text-olive-accent">
                                  {t.groupsModal.sharedBadge}
                                </span>
                              )}
                            </div>
                            {group.description && (
                              <p className="mt-1 pl-5 text-xs text-muted">
                                {group.description}
                              </p>
                            )}
                          </div>

                          {isConfirmDelete ? (
                            <div className="flex items-center gap-2 rounded-lg border border-danger-border bg-danger-bg px-2.5 py-1 text-xs">
                              <span className="text-danger-text">
                                {t.groupsModal.deleteConfirmPrompt}
                              </span>
                              <button
                                type="button"
                                disabled={deletingId === group.id}
                                onClick={() => handleDelete(group.id)}
                                className="cursor-pointer rounded bg-danger-btn px-2 py-0.5 font-semibold text-white hover:bg-danger-btn-hover disabled:opacity-55"
                              >
                                {deletingId === group.id
                                  ? '...'
                                  : t.common.yes}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="cursor-pointer px-1 text-danger-text hover:underline"
                              >
                                {t.common.no}
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1">
                              {onShareGroup && (
                                <button
                                  type="button"
                                  disabled={readOnly}
                                  onClick={() => onShareGroup(group)}
                                  aria-label={t.groupsModal.shareGroupAria(
                                    group.name,
                                  )}
                                  title={
                                    readOnly
                                      ? t.groupsModal.shareOnlineOnly
                                      : t.groupsModal.shareCollectionTitle(
                                          group.name,
                                        )
                                  }
                                  className={`rounded-lg p-1.5 transition ${
                                    readOnly
                                      ? 'cursor-not-allowed text-muted/45'
                                      : isShared
                                        ? 'cursor-pointer text-olive-accent hover:bg-olive/10'
                                        : 'cursor-pointer text-muted hover:bg-sand hover:text-ink'
                                  }`}
                                >
                                  <Share2 className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={readOnly}
                                onClick={() => startEdit(group)}
                                aria-label={t.groupsModal.editGroupAria(
                                  group.name,
                                )}
                                className="rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                disabled={readOnly}
                                onClick={() => {
                                  setEditingId(null);
                                  setConfirmDeleteId(group.id);
                                }}
                                aria-label={t.groupsModal.deleteGroupAria(
                                  group.name,
                                )}
                                className="rounded-lg p-1.5 text-muted hover:bg-danger-bg hover:text-danger-accent disabled:cursor-not-allowed disabled:opacity-45"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
