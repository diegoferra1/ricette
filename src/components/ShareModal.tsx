import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  RefreshCw,
  Share2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { copyTextToClipboard } from '../lib/clipboard';
import { buildShareUrl } from '../lib/sharing';
import type { ShareLink } from '../types/recipe';

export type ShareModalTarget =
  | { resourceType: 'recipe'; id: string; title: string }
  | {
      resourceType: 'group';
      id: string;
      title: string;
      recipeCount: number;
    };

interface ShareModalProps {
  isOpen: boolean;
  target: ShareModalTarget | null;
  existingLink: ShareLink | null;
  isDemo: boolean;
  onClose: () => void;
  onCreateLink: () => Promise<ShareLink>;
  onRegenerateLink: (shareId: string) => Promise<ShareLink>;
  onRevokeLink: (shareId: string) => Promise<void>;
  onPreviewLink: (token: string) => void;
}

export default function ShareModal({
  isOpen,
  target,
  existingLink,
  isDemo,
  onClose,
  onCreateLink,
  onRegenerateLink,
  onRevokeLink,
  onPreviewLink,
}: ShareModalProps) {
  const [busy, setBusy] = useState<'create' | 'reset' | 'revoke' | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, busy, onClose]);

  if (!isOpen || !target) return null;

  const shareUrl = existingLink ? buildShareUrl(existingLink.token) : '';

  async function handleCopy() {
    if (!shareUrl) return;
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      setError('Could not copy automatically — select the URL and copy it manually.');
    }
  }

  async function handleCreate() {
    setError(null);
    setBusy('create');
    try {
      await onCreateLink();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not create share link.',
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleRegenerate() {
    if (!existingLink) return;
    setError(null);
    setBusy('reset');
    try {
      await onRegenerateLink(existingLink.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not regenerate share link.',
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleRevoke() {
    if (!existingLink) return;
    setError(null);
    setBusy('revoke');
    try {
      await onRevokeLink(existingLink.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not revoke share link.',
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border-warm bg-paper px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2
              id="share-modal-title"
              className="flex items-center gap-2 font-serif text-xl font-semibold text-ink"
            >
              <Share2 className="h-5 w-5 text-terracotta" />
              <span>
                Share{' '}
                {target.resourceType === 'recipe' ? 'Recipe' : 'Collection'}
              </span>
            </h2>
            <p className="mt-0.5 truncate text-xs text-muted">
              {target.title}
              {target.resourceType === 'group'
                ? ` (${target.recipeCount} ${target.recipeCount === 1 ? 'recipe' : 'recipes'})`
                : ''}
            </p>
          </div>
          <button
            id="share-modal-close-btn"
            type="button"
            disabled={busy !== null}
            onClick={onClose}
            aria-label="Close sharing dialog"
            className="cursor-pointer rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-5 sm:p-6">
          <div className="flex items-start gap-2.5 rounded-xl border border-olive/25 bg-olive/8 p-3.5 text-xs text-ink">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-olive" />
            <div>
              <p className="font-semibold">
                Read-only link — your other recipes stay completely private
              </p>
              <p className="mt-1 text-muted">
                Friends can open this link without an account, scale servings,
                and use Cook Mode. Signed-in friends can also save a copy into
                their own cookbook.
              </p>
            </div>
          </div>

          {isDemo && (
            <div className="rounded-xl border border-border-warm bg-sand/70 px-3.5 py-2.5 text-xs text-muted">
              Demo links work locally inside this browser. Sign in with Supabase
              to create links that work across any friend&apos;s device.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              <span>{error}</span>
            </div>
          )}

          {!existingLink ? (
            <div className="rounded-xl border border-dashed border-border-warm bg-paper/60 p-6 text-center">
              <p className="text-sm font-medium text-ink">
                No active share link yet
              </p>
              <p className="mt-1 text-xs text-muted">
                Generate a private tokenized URL you can revoke anytime.
              </p>
              <button
                id="share-create-link-btn"
                type="button"
                disabled={busy !== null}
                onClick={() => {
                  void handleCreate();
                }}
                className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-terracotta px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-terracotta-dark disabled:opacity-55"
              >
                {busy === 'create' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Creating link...</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-4 w-4" />
                    <span>Create Share Link</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="share-link-url-input"
                  className="block text-xs font-semibold tracking-wider text-muted uppercase"
                >
                  Share URL
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="share-link-url-input"
                    type="text"
                    readOnly
                    value={shareUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="min-w-0 flex-1 rounded-xl border border-border-warm bg-paper px-3 py-2 font-mono text-xs text-ink focus:border-terracotta focus:outline-none"
                  />
                  <button
                    id="share-copy-link-btn"
                    type="button"
                    onClick={() => {
                      void handleCopy();
                    }}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-ink px-3.5 py-2 text-xs font-semibold text-paper transition hover:bg-ink/90"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-olive" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-warm pt-4">
                <button
                  id="share-preview-link-btn"
                  type="button"
                  disabled={busy !== null}
                  onClick={() => onPreviewLink(existingLink.token)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-3 py-2 text-xs font-semibold text-ink hover:bg-sand disabled:opacity-55"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-terracotta" />
                  <span>Preview Shared View</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    id="share-regenerate-link-btn"
                    type="button"
                    disabled={busy !== null}
                    onClick={() => {
                      void handleRegenerate();
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-sand disabled:opacity-55"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${busy === 'reset' ? 'animate-spin' : ''}`}
                    />
                    <span>Reset Link</span>
                  </button>

                  <button
                    id="share-revoke-link-btn"
                    type="button"
                    disabled={busy !== null}
                    onClick={() => {
                      void handleRevoke();
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-red-200 bg-surface px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-55"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{busy === 'revoke' ? 'Revoking...' : 'Revoke'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
