import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Layers,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AI_BULK_RECIPE_IMPORT_PROMPT,
  AI_RECIPE_IMPORT_PROMPT,
  SAMPLE_AI_BULK_OUTPUT,
  SAMPLE_AI_OUTPUT_EN,
  SAMPLE_AI_OUTPUT_IT,
  parseAiImportPayload,
  parseAiRecipeJson,
  type AiImportPayloadResult,
  type AiPromptMode,
  type BulkInvalidRecipeItem,
  type BulkValidRecipeItem,
} from '../lib/aiImport';
import { copyTextToClipboard } from '../lib/clipboard';
import type { RecipeInput } from '../types/recipe';

interface AiImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (parsed: RecipeInput, warnings: string[]) => void;
  onBulkImportSuccess?: (
    valid: BulkValidRecipeItem[],
    invalid: BulkInvalidRecipeItem[],
  ) => void;
}

export default function AiImportModal({
  isOpen,
  onClose,
  onImportSuccess,
  onBulkImportSuccess,
}: AiImportModalProps) {
  const supportsBulk = Boolean(onBulkImportSuccess);

  const [promptMode, setPromptMode] = useState<AiPromptMode>('single');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copyFallbackNotice, setCopyFallbackNotice] = useState(false);
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [rawJsonInput, setRawJsonInput] = useState('');
  const [parseResult, setParseResult] = useState<AiImportPayloadResult | null>(
    null,
  );
  const promptTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activePrompt =
    supportsBulk && promptMode === 'bulk'
      ? AI_BULK_RECIPE_IMPORT_PROMPT
      : AI_RECIPE_IMPORT_PROMPT;

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function evaluateInput(text: string): AiImportPayloadResult {
    if (supportsBulk) {
      return parseAiImportPayload(text);
    }
    const single = parseAiRecipeJson(text);
    if (!single.ok) {
      return single;
    }
    return {
      ok: true,
      mode: 'single',
      data: single.data,
      warnings: single.warnings,
    };
  }

  function selectPromptTextarea() {
    window.requestAnimationFrame(() => {
      const el = promptTextareaRef.current;
      if (el) {
        el.focus();
        el.select();
        el.setSelectionRange(0, el.value.length);
      }
    });
  }

  async function handleCopyPrompt() {
    setCopyFallbackNotice(false);
    const copied = await copyTextToClipboard(activePrompt);
    if (copied) {
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2400);
    } else {
      setCopyFallbackNotice(true);
      setShowPromptPreview(true);
      selectPromptTextarea();
    }
  }

  function handleModeChange(nextMode: AiPromptMode) {
    setPromptMode(nextMode);
    setCopiedPrompt(false);
    setCopyFallbackNotice(false);
  }

  function handleLoadSample(sample: string) {
    setRawJsonInput(sample);
    setParseResult(evaluateInput(sample));
  }

  function handleClear() {
    setRawJsonInput('');
    setParseResult(null);
  }

  function handleImportClick() {
    const res = evaluateInput(rawJsonInput);
    setParseResult(res);
    if (!res.ok) return;

    if (res.mode === 'multi') {
      if (onBulkImportSuccess) {
        onBulkImportSuccess(res.valid, res.invalid);
      }
      return;
    }

    onImportSuccess(res.data, res.warnings);
  }

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      handleImportClick();
    }
  }

  const ctaLabel =
    parseResult?.ok && parseResult.mode === 'multi'
      ? `Review Batch (${parseResult.valid.length})`
      : promptMode === 'bulk' && supportsBulk
        ? 'Review Batch Import'
        : 'Import & Fill Recipe Form';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-import-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border-warm bg-paper px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-terracotta" />
            <div>
              <h2
                id="ai-import-modal-title"
                className="font-serif text-xl font-semibold text-ink"
              >
                Zero-Cost AI Recipe Import
              </h2>
              <p className="text-xs text-muted">
                Copy prompt into ChatGPT, Gemini, or Claude · Paste back JSON
              </p>
            </div>
          </div>
          <button
            id="ai-modal-close-btn"
            type="button"
            onClick={onClose}
            aria-label="Close AI import modal"
            className="cursor-pointer rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="space-y-5 overflow-y-auto p-5 sm:p-6">
          {/* Step 1: Copy AI Prompt + Single/Bulk Mode Switcher */}
          <div className="rounded-xl border border-border-warm bg-paper p-4">
            {supportsBulk && (
              <div className="mb-3 flex rounded-xl border border-border-warm bg-surface p-1">
                <button
                  id="ai-mode-single-btn"
                  type="button"
                  onClick={() => handleModeChange('single')}
                  className={`flex-1 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    promptMode === 'single'
                      ? 'bg-ink text-paper shadow-xs'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  Single Recipe
                </button>
                <button
                  id="ai-mode-bulk-btn"
                  type="button"
                  onClick={() => handleModeChange('bulk')}
                  className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    promptMode === 'bulk'
                      ? 'bg-ink text-paper shadow-xs'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5 text-terracotta" />
                  <span>Bulk Import (Multi)</span>
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-terracotta uppercase">
                  Step 1 ·{' '}
                  {supportsBulk && promptMode === 'bulk'
                    ? 'Multi-Import Mode'
                    : 'Single Recipe Mode'}
                </p>
                <p className="text-sm font-semibold text-ink">
                  {supportsBulk && promptMode === 'bulk'
                    ? 'Collect multiple recipes in one chat, then export'
                    : 'Copy standardized prompt (Italian & English)'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  id="ai-modal-copy-prompt-btn"
                  type="button"
                  onClick={handleCopyPrompt}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-terracotta px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-terracotta-dark"
                >
                  {copiedPrompt ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy AI Prompt</span>
                    </>
                  )}
                </button>
                <button
                  id="ai-modal-toggle-prompt-btn"
                  type="button"
                  onClick={() => setShowPromptPreview((prev) => !prev)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-border-warm bg-surface px-2.5 py-2 text-xs font-medium text-ink hover:bg-sand"
                >
                  <span>{showPromptPreview ? 'Hide' : 'View'}</span>
                  {showPromptPreview ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {supportsBulk && promptMode === 'bulk' && (
              <ol className="mt-3 grid gap-1.5 rounded-lg border border-border-warm bg-surface p-3 text-xs text-muted sm:grid-cols-3">
                <li>
                  <strong className="text-ink">1. Paste prompt</strong> in your
                  AI chat.
                </li>
                <li>
                  <strong className="text-ink">2. Send recipes</strong> one by
                  one (photos or text).
                </li>
                <li>
                  <strong className="text-ink">
                    3. Reply DONE / FINITO
                  </strong>{' '}
                  &amp; paste JSON below.
                </li>
              </ol>
            )}

            {copyFallbackNotice && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                <span>
                  Automatic copy was blocked by your browser — press{' '}
                  <kbd className="rounded bg-white px-1 font-mono">Ctrl+C</kbd>{' '}
                  /{' '}
                  <kbd className="rounded bg-white px-1 font-mono">⌘C</kbd> to
                  copy the selected prompt below.
                </span>
                <button
                  type="button"
                  onClick={selectPromptTextarea}
                  className="cursor-pointer font-semibold text-terracotta hover:underline"
                >
                  Select all
                </button>
              </div>
            )}

            {showPromptPreview && (
              <textarea
                ref={promptTextareaRef}
                readOnly
                aria-label="Standardized AI prompt"
                value={activePrompt}
                onFocus={(e) => {
                  e.target.select();
                  e.target.setSelectionRange(0, e.target.value.length);
                }}
                rows={8}
                className="mt-3 w-full resize-y rounded-lg border border-border-warm bg-surface p-3 font-mono text-[11px] leading-relaxed text-ink focus:border-terracotta focus:outline-none"
              />
            )}
          </div>

          {/* Step 2: Paste JSON */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="ai-modal-json-textarea"
                className="text-sm font-semibold text-ink"
              >
                Step 2 · Paste AI response (fences &amp; prose stripped
                automatically)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {supportsBulk && promptMode === 'bulk' ? (
                  <button
                    id="ai-modal-sample-bulk-btn"
                    type="button"
                    onClick={() => handleLoadSample(SAMPLE_AI_BULK_OUTPUT)}
                    className="cursor-pointer rounded-lg border border-border-warm bg-paper px-2.5 py-1 text-xs font-medium text-ink hover:bg-sand"
                  >
                    Try Bulk sample (3 recipes)
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleLoadSample(SAMPLE_AI_OUTPUT_IT)}
                      className="cursor-pointer rounded-lg border border-border-warm bg-paper px-2.5 py-1 text-xs font-medium text-ink hover:bg-sand"
                    >
                      Try Italian sample
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadSample(SAMPLE_AI_OUTPUT_EN)}
                      className="cursor-pointer rounded-lg border border-border-warm bg-paper px-2.5 py-1 text-xs font-medium text-ink hover:bg-sand"
                    >
                      Try English sample
                    </button>
                  </>
                )}
                {rawJsonInput && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border-warm bg-paper px-2.5 py-1 text-xs font-medium text-muted hover:bg-sand hover:text-ink"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            <textarea
              id="ai-modal-json-textarea"
              value={rawJsonInput}
              onChange={(e) => {
                const next = e.target.value;
                setRawJsonInput(next);
                if (parseResult) setParseResult(null);
              }}
              onKeyDown={handleTextareaKeyDown}
              rows={9}
              placeholder={
                supportsBulk && promptMode === 'bulk'
                  ? 'Paste the Multi-Import JSON ({ "mode": "multi", "recipes": [...] }) here...'
                  : 'Paste the AI output here (⌘/Ctrl + Enter to import)...'
              }
              className="mt-2.5 w-full resize-y rounded-xl border border-border-warm bg-paper p-3 font-mono text-xs leading-relaxed text-ink placeholder:text-muted/70 focus:border-terracotta focus:outline-none"
            />

            {parseResult?.ok && parseResult.mode === 'single' && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-olive/30 bg-olive/10 px-3.5 py-2.5 text-xs text-olive">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">
                    Valid recipe ready: &ldquo;{parseResult.data.title}&rdquo;
                  </p>
                  <p className="opacity-90">
                    {parseResult.data.ingredients.length} ingredients ·{' '}
                    {parseResult.data.instructions.length} steps
                  </p>
                </div>
              </div>
            )}

            {parseResult?.ok && parseResult.mode === 'multi' && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-olive/30 bg-olive/10 px-3.5 py-2.5 text-xs text-olive">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">
                    {parseResult.valid.length}{' '}
                    {parseResult.valid.length === 1 ? 'recipe' : 'recipes'}{' '}
                    ready to review
                    {parseResult.invalid.length > 0
                      ? ` · ${parseResult.invalid.length} need fixing`
                      : ''}
                  </p>
                  <p className="opacity-90">
                    Next you can edit details, add photos, bulk-assign groups,
                    and confirm before saving.
                  </p>
                </div>
              </div>
            )}

            {parseResult && !parseResult.ok && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-red-200 bg-red-50/90 p-3.5 text-xs text-red-900"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{parseResult.error}</p>
                    {parseResult.issues.length > 0 && (
                      <ul className="mt-1.5 space-y-1 font-mono text-[11px] text-red-800">
                        {parseResult.issues.map((issue, idx) => (
                          <li key={`${issue.path}-${idx}`}>
                            <strong>{issue.path}:</strong> {issue.message}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-border-warm bg-paper px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-border-warm bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-sand"
          >
            Cancel
          </button>
          <button
            id="ai-modal-import-btn"
            type="button"
            onClick={handleImportClick}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-ink/90"
          >
            <Sparkles className="h-4 w-4 text-terracotta" />
            <span>{ctaLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
