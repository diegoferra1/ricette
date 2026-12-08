import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  ArrowLeft,
  ArrowRight,
  BellRing,
  Check,
  ChefHat,
  Clock,
  Eye,
  EyeOff,
  ListChecks,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Users,
  X,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { useWakeLock } from '../hooks/useWakeLock';
import {
  QUICK_SCALE_MULTIPLIERS,
  computeScaleFactor,
  formatScaledQuantity,
  formatServingsValue,
  stepServings,
} from '../lib/servingsScale';
import {
  DEFAULT_MANUAL_TIMER_SECONDS,
  clampTimerSeconds,
  formatDurationSummary,
  formatTimerClock,
  parseStepDurations,
  playTimerChime,
  primeTimerAudio,
  type DetectedStepDuration,
} from '../lib/stepTimers';
import type { RecipeWithRelations, SharedRecipe } from '../types/recipe';
import PhotoLightbox from './PhotoLightbox';

interface CookModeViewProps {
  recipe: RecipeWithRelations | SharedRecipe;
  photoUrl?: string;
  initialServings: number | null;
  initialMultiplier: number;
  onExit: () => void;
}

type TimerStatus = 'ready' | 'running' | 'paused' | 'done';

interface CookTimer {
  id: string;
  label: string;
  stepIndex: number | null;
  sourceKey: string | null;
  presetSeconds: number;
  remainingSeconds: number;
  endTimeMs: number | null;
  status: TimerStatus;
  autoStaged: boolean;
  rangeHint: string | null;
}

function makeTimerId(): string {
  return `timer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getTimerDisplayRemaining(timer: CookTimer, nowMs: number): number {
  if (timer.status === 'running' && timer.endTimeMs !== null) {
    return Math.max(0, Math.ceil((timer.endTimeMs - nowMs) / 1000));
  }
  return timer.remainingSeconds;
}

interface TimerCardProps {
  timer: CookTimer;
  highlighted: boolean;
  cardRef?: (el: HTMLDivElement | null) => void;
  onAdjustPreset: (timerId: string, deltaSeconds: number) => void;
  onSetPreset: (timerId: string, nextSeconds: number) => void;
  onStart: (timerId: string) => void;
  onPause: (timerId: string) => void;
  onResume: (timerId: string) => void;
  onReset: (timerId: string) => void;
  onDismiss: (timerId: string) => void;
}

function TimerCard({
  timer,
  highlighted,
  cardRef,
  onAdjustPreset,
  onSetPreset,
  onStart,
  onPause,
  onResume,
  onReset,
  onDismiss,
}: TimerCardProps) {
  const { t } = useI18n();
  const [draftMinutes, setDraftMinutes] = useState<string | null>(null);
  const [draftSeconds, setDraftSeconds] = useState<string | null>(null);

  const presetMinutes = Math.floor(timer.presetSeconds / 60);
  const presetSecondsPart = timer.presetSeconds % 60;

  const progressRatio =
    timer.presetSeconds > 0
      ? Math.min(
          1,
          Math.max(0, 1 - timer.remainingSeconds / timer.presetSeconds),
        )
      : 0;

  const isDone = timer.status === 'done';
  const isReady = timer.status === 'ready';
  const isRunning = timer.status === 'running';

  function handleMinutesChange(raw: string) {
    const cleaned = raw.replace(/\D/g, '').slice(0, 4);
    setDraftMinutes(cleaned);
    if (cleaned === '') {
      if (presetSecondsPart > 0) {
        onSetPreset(timer.id, presetSecondsPart);
      }
      return;
    }
    const mins = Math.min(1439, Number(cleaned));
    onSetPreset(timer.id, clampTimerSeconds(mins * 60 + presetSecondsPart));
  }

  function handleSecondsChange(raw: string) {
    const cleaned = raw.replace(/\D/g, '').slice(0, 2);
    setDraftSeconds(cleaned);
    if (cleaned === '') {
      if (presetMinutes > 0) {
        onSetPreset(timer.id, presetMinutes * 60);
      }
      return;
    }
    const secs = Math.min(59, Number(cleaned));
    onSetPreset(timer.id, clampTimerSeconds(presetMinutes * 60 + secs));
  }

  function commitMinutesBlur() {
    const mins =
      draftMinutes !== null && draftMinutes !== ''
        ? Math.min(1439, Number(draftMinutes))
        : presetMinutes;
    setDraftMinutes(null);
    onSetPreset(timer.id, clampTimerSeconds(mins * 60 + presetSecondsPart));
  }

  function commitSecondsBlur() {
    const secs =
      draftSeconds !== null && draftSeconds !== ''
        ? Math.min(59, Number(draftSeconds))
        : presetSecondsPart;
    setDraftSeconds(null);
    onSetPreset(timer.id, clampTimerSeconds(presetMinutes * 60 + secs));
  }

  return (
    <div
      ref={cardRef}
      data-timer-status={timer.status}
      className={`flex min-w-[270px] flex-1 flex-col gap-2 rounded-2xl border p-3 transition sm:max-w-sm ${
        isDone
          ? 'border-terracotta bg-terracotta/12 shadow-md ring-2 ring-terracotta/45'
          : highlighted
            ? 'border-terracotta/70 bg-paper ring-2 ring-terracotta/30'
            : isRunning
              ? 'border-olive/50 bg-paper'
              : 'border-border-warm bg-paper'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {isDone ? (
              <BellRing className="h-3.5 w-3.5 shrink-0 animate-bounce text-terracotta-accent" />
            ) : (
              <Timer className="h-3.5 w-3.5 shrink-0 text-terracotta-accent" />
            )}
            <span className="truncate text-xs font-semibold text-ink">
              {timer.label}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                isDone
                  ? 'bg-terracotta text-white'
                  : isRunning
                    ? 'bg-olive/15 text-olive-accent'
                    : timer.status === 'paused'
                      ? 'bg-warning-bg text-warning-text'
                      : 'bg-sand text-muted'
              }`}
            >
              {isDone
                ? t.cook.timerDone
                : isRunning
                  ? t.cook.timerRunning
                  : timer.status === 'paused'
                    ? t.cook.timerPaused
                    : t.cook.timerReady}
            </span>
          </div>
          {timer.rangeHint && (
            <p className="mt-0.5 text-[11px] text-muted">{timer.rangeHint}</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onDismiss(timer.id)}
          aria-label={t.cook.timerDismiss}
          title={t.cook.timerDismiss}
          className="cursor-pointer rounded-lg p-1 text-muted transition hover:bg-sand hover:text-ink"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Countdown Readout + Primary Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`font-mono text-2xl font-bold tracking-tight ${
            isDone ? 'text-terracotta-accent' : 'text-ink'
          }`}
        >
          {formatTimerClock(timer.remainingSeconds)}
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          {isReady && (
            <button
              type="button"
              onClick={() => onStart(timer.id)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-olive px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-olive/90"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{t.cook.timerStart}</span>
            </button>
          )}

          {isRunning && (
            <button
              type="button"
              onClick={() => onPause(timer.id)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-terracotta px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-terracotta-dark"
            >
              <Pause className="h-3.5 w-3.5" />
              <span>{t.cook.timerPause}</span>
            </button>
          )}

          {timer.status === 'paused' && (
            <button
              type="button"
              onClick={() => onResume(timer.id)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-olive px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-olive/90"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{t.cook.timerResume}</span>
            </button>
          )}

          {!isReady && (
            <button
              type="button"
              onClick={() => {
                setDraftMinutes(null);
                setDraftSeconds(null);
                onReset(timer.id);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-border-warm bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-sand"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.cook.timerReset}</span>
            </button>
          )}
        </div>
      </div>

      {/* Editable Preset Controls (only while ready — before start or after reset) */}
      {isReady && (
        <div className="space-y-2 border-t border-border-warm/80 pt-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="inline-flex items-center gap-1 rounded-lg border border-border-warm bg-surface px-2 py-1 text-xs">
              <input
                type="text"
                inputMode="numeric"
                aria-label={t.cook.timerMinutesAria}
                value={draftMinutes ?? String(presetMinutes)}
                onFocus={() => setDraftMinutes(String(presetMinutes))}
                onChange={(e) => handleMinutesChange(e.target.value)}
                onBlur={commitMinutesBlur}
                className="w-10 bg-transparent text-center font-mono font-semibold text-ink focus:outline-none"
              />
              <span className="text-[11px] text-muted">
                {t.cook.timerMinutesShort}
              </span>
            </label>

            <span className="font-mono text-xs text-muted">:</span>

            <label className="inline-flex items-center gap-1 rounded-lg border border-border-warm bg-surface px-2 py-1 text-xs">
              <input
                type="text"
                inputMode="numeric"
                aria-label={t.cook.timerSecondsAria}
                value={
                  draftSeconds ?? String(presetSecondsPart).padStart(2, '0')
                }
                onFocus={() =>
                  setDraftSeconds(String(presetSecondsPart).padStart(2, '0'))
                }
                onChange={(e) => handleSecondsChange(e.target.value)}
                onBlur={commitSecondsBlur}
                className="w-8 bg-transparent text-center font-mono font-semibold text-ink focus:outline-none"
              />
              <span className="text-[11px] text-muted">
                {t.cook.timerSecondsShort}
              </span>
            </label>
          </div>

          <div className="flex flex-wrap gap-1">
            {[
              { label: '-1m', delta: -60 },
              { label: '-30s', delta: -30 },
              { label: '+30s', delta: 30 },
              { label: '+1m', delta: 60 },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={() => {
                  setDraftMinutes(null);
                  setDraftSeconds(null);
                  onAdjustPreset(timer.id, btn.delta);
                }}
                className="cursor-pointer rounded-lg border border-border-warm bg-surface px-2 py-1 font-mono text-[11px] font-semibold text-ink transition hover:bg-sand"
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Progress Bar for active/paused/done timers */}
      {!isReady && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-sand">
          <div
            className={`h-full transition-all duration-200 ${
              isDone ? 'bg-terracotta' : 'bg-olive'
            }`}
            style={{ width: `${Math.round(progressRatio * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}

interface StepDurationChipProps {
  duration: DetectedStepDuration;
  existingTimer: CookTimer | undefined;
  compact?: boolean;
  onStage: () => void;
}

function StepDurationChip({
  duration,
  existingTimer,
  compact = false,
  onStage,
}: StepDurationChipProps) {
  const { t } = useI18n();
  const status = existingTimer?.status;

  const toneClass =
    status === 'done'
      ? 'border-terracotta bg-terracotta text-white'
      : status === 'running'
        ? 'border-olive bg-olive/12 text-olive-accent'
        : status === 'paused'
          ? 'border-warning-border bg-warning-bg text-warning-text'
          : status === 'ready'
            ? 'border-terracotta bg-terracotta/12 text-terracotta-accent'
            : 'border-border-warm bg-surface text-ink hover:border-terracotta/50 hover:bg-sand';

  const iconClass = compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0';
  const paddingClass = compact ? 'px-2.5 py-1' : 'px-3 py-1';

  let statusText: string | null = null;
  if (existingTimer) {
    if (existingTimer.status === 'done') {
      statusText = t.cook.timerDone;
    } else if (
      existingTimer.status === 'running' ||
      existingTimer.status === 'paused'
    ) {
      statusText = formatTimerClock(existingTimer.remainingSeconds);
    } else {
      statusText = t.cook.timerReady;
    }
  }

  return (
    <button
      type="button"
      onClick={onStage}
      title={t.cook.presetChipHint}
      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border font-mono text-xs font-semibold transition ${paddingClass} ${toneClass}`}
    >
      {status === 'done' ? (
        <BellRing className={iconClass} />
      ) : (
        <Timer className={iconClass} />
      )}
      <span>
        {statusText ? `${duration.rawText} · ${statusText}` : duration.rawText}
      </span>
    </button>
  );
}

export default function CookModeView({
  recipe,
  photoUrl,
  initialServings,
  initialMultiplier,
  onExit,
}: CookModeViewProps) {
  const { locale, t } = useI18n();
  const [targetServings, setTargetServings] = useState<number | null>(
    initialServings ?? recipe.servings,
  );
  const [fallbackMultiplier, setFallbackMultiplier] = useState<number>(
    initialMultiplier > 0 ? initialMultiplier : 1,
  );
  const [checkedIngredientIds, setCheckedIngredientIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [checkedSteps, setCheckedSteps] = useState<Set<number>>(
    () => new Set(),
  );
  const [stepViewMode, setStepViewMode] = useState<'focused' | 'all'>(
    'focused',
  );
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [mobileTab, setMobileTab] = useState<'steps' | 'ingredients'>('steps');
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const [timers, setTimers] = useState<CookTimer[]>([]);
  const [highlightState, setHighlightState] = useState<{
    id: string;
    seq: number;
  } | null>(null);
  const timerCardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const highlightSeqRef = useRef(0);
  const dismissedAutoKeysRef = useRef<Set<string>>(new Set());
  const manualCounterRef = useRef(0);

  const triggerTimerHighlight = useCallback((timerId: string) => {
    highlightSeqRef.current += 1;
    setHighlightState({ id: timerId, seq: highlightSeqRef.current });
  }, []);

  const wakeLock = useWakeLock({ autoEnable: true });

  const scaleFactor = computeScaleFactor(
    recipe.servings,
    targetServings,
    fallbackMultiplier,
  );
  const totalSteps = recipe.instructions.length;
  const clampedStepIndex =
    totalSteps > 0 ? Math.min(activeStepIndex, totalSteps - 1) : 0;

  const stepDurations = useMemo(
    () => recipe.instructions.map((step) => parseStepDurations(step)),
    [recipe.instructions],
  );

  // Auto-stage first detected duration of focused step in a READY (manual-start) state
  useEffect(() => {
    if (stepViewMode !== 'focused' || totalSteps === 0) {
      return;
    }

    const durations = stepDurations[clampedStepIndex] ?? [];
    const primary = durations[0];
    const primarySourceKey = primary
      ? `step-${clampedStepIndex}-${primary.id}`
      : null;

    setTimers((prev) => {
      const kept = prev.filter((tm) => !(tm.autoStaged && tm.status === 'ready'));
      if (!primary || !primarySourceKey) {
        return kept.length === prev.length ? prev : kept;
      }
      if (
        kept.some((tm) => tm.sourceKey === primarySourceKey) ||
        dismissedAutoKeysRef.current.has(primarySourceKey)
      ) {
        return kept.length === prev.length ? prev : kept;
      }

      const rangeHint = primary.isRange
        ? t.cook.timerRangeHint(
            formatDurationSummary(primary.minSeconds, locale),
            formatDurationSummary(primary.maxSeconds, locale),
          )
        : null;

      return [
        ...kept,
        {
          id: makeTimerId(),
          label: `${t.cook.stepTimerLabel(clampedStepIndex + 1)} · ${primary.rawText}`,
          stepIndex: clampedStepIndex,
          sourceKey: primarySourceKey,
          presetSeconds: primary.seconds,
          remainingSeconds: primary.seconds,
          endTimeMs: null,
          status: 'ready',
          autoStaged: true,
          rangeHint,
        },
      ];
    });
  }, [stepViewMode, totalSteps, clampedStepIndex, stepDurations, locale, t]);

  // Scroll target timer into view & clear temporary highlight flash
  useEffect(() => {
    if (!highlightState) return;
    const cardEl = timerCardRefs.current.get(highlightState.id);
    if (cardEl && typeof cardEl.scrollIntoView === 'function') {
      cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    const handle = window.setTimeout(() => setHighlightState(null), 1100);
    return () => window.clearTimeout(handle);
  }, [highlightState]);

  const hasRunningTimers = useMemo(
    () => timers.some((tm) => tm.status === 'running'),
    [timers],
  );

  // Wall-clock tick loop while any timer is running
  useEffect(() => {
    if (!hasRunningTimers) return;

    const intervalId = window.setInterval(() => {
      const nowMs = Date.now();
      let finishedNow = false;

      setTimers((prev) => {
        let changed = false;
        const next = prev.map((tm) => {
          if (tm.status !== 'running' || tm.endTimeMs === null) {
            return tm;
          }
          const nextRemaining = Math.max(
            0,
            Math.ceil((tm.endTimeMs - nowMs) / 1000),
          );
          if (nextRemaining === 0) {
            changed = true;
            finishedNow = true;
            return {
              ...tm,
              remainingSeconds: 0,
              endTimeMs: null,
              status: 'done' as const,
            };
          }
          if (nextRemaining !== tm.remainingSeconds) {
            changed = true;
            return {
              ...tm,
              remainingSeconds: nextRemaining,
            };
          }
          return tm;
        });

        return changed ? next : prev;
      });

      if (finishedNow) {
        playTimerChime();
      }
    }, 250);

    return () => window.clearInterval(intervalId);
  }, [hasRunningTimers]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (lightboxOpen) return;

      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        if (event.key === 'Escape') {
          target.blur();
        }
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        onExit();
        return;
      }

      if (stepViewMode === 'focused' && totalSteps > 1) {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          setActiveStepIndex((prev) => Math.min(totalSteps - 1, prev + 1));
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          setActiveStepIndex((prev) => Math.max(0, prev - 1));
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen, onExit, stepViewMode, totalSteps]);

  const stageStepDuration = useCallback(
    (stepIndex: number, duration: DetectedStepDuration) => {
      const sourceKey = `step-${stepIndex}-${duration.id}`;
      dismissedAutoKeysRef.current.delete(sourceKey);

      const existing = timers.find((tm) => tm.sourceKey === sourceKey);
      if (existing) {
        triggerTimerHighlight(existing.id);
        if (existing.autoStaged) {
          setTimers((prev) =>
            prev.map((tm) =>
              tm.id === existing.id ? { ...tm, autoStaged: false } : tm,
            ),
          );
        }
        return;
      }

      const newId = makeTimerId();
      const rangeHint = duration.isRange
        ? t.cook.timerRangeHint(
            formatDurationSummary(duration.minSeconds, locale),
            formatDurationSummary(duration.maxSeconds, locale),
          )
        : null;

      setTimers((prev) =>
        prev.some((tm) => tm.sourceKey === sourceKey)
          ? prev
          : [
              ...prev,
              {
                id: newId,
                label: `${t.cook.stepTimerLabel(stepIndex + 1)} · ${duration.rawText}`,
                stepIndex,
                sourceKey,
                presetSeconds: duration.seconds,
                remainingSeconds: duration.seconds,
                endTimeMs: null,
                status: 'ready',
                autoStaged: false,
                rangeHint,
              },
            ],
      );
      triggerTimerHighlight(newId);
    },
    [locale, t.cook, timers, triggerTimerHighlight],
  );

  function addManualTimer() {
    manualCounterRef.current += 1;
    const newId = makeTimerId();
    setTimers((prev) => [
      ...prev,
      {
        id: newId,
        label: t.cook.manualTimerLabel(manualCounterRef.current),
        stepIndex: null,
        sourceKey: null,
        presetSeconds: DEFAULT_MANUAL_TIMER_SECONDS,
        remainingSeconds: DEFAULT_MANUAL_TIMER_SECONDS,
        endTimeMs: null,
        status: 'ready',
        autoStaged: false,
        rangeHint: null,
      },
    ]);
    triggerTimerHighlight(newId);
  }

  function handleAdjustPreset(timerId: string, deltaSeconds: number) {
    setTimers((prev) =>
      prev.map((tm) => {
        if (tm.id !== timerId || tm.status !== 'ready') return tm;
        const nextSeconds = clampTimerSeconds(tm.presetSeconds + deltaSeconds);
        return {
          ...tm,
          presetSeconds: nextSeconds,
          remainingSeconds: nextSeconds,
          autoStaged: false,
        };
      }),
    );
  }

  function handleSetPreset(timerId: string, nextSeconds: number) {
    const clamped = clampTimerSeconds(nextSeconds);
    setTimers((prev) =>
      prev.map((tm) => {
        if (tm.id !== timerId || tm.status !== 'ready') return tm;
        return {
          ...tm,
          presetSeconds: clamped,
          remainingSeconds: clamped,
          autoStaged: false,
        };
      }),
    );
  }

  function handleStartTimer(timerId: string) {
    primeTimerAudio();
    const nowMs = Date.now();
    setTimers((prev) =>
      prev.map((tm) => {
        if (tm.id !== timerId || tm.status !== 'ready') return tm;
        const secs = clampTimerSeconds(tm.presetSeconds);
        return {
          ...tm,
          presetSeconds: secs,
          remainingSeconds: secs,
          endTimeMs: nowMs + secs * 1000,
          status: 'running',
          autoStaged: false,
        };
      }),
    );
  }

  function handlePauseTimer(timerId: string) {
    const nowMs = Date.now();
    setTimers((prev) =>
      prev.map((tm) => {
        if (tm.id !== timerId || tm.status !== 'running') return tm;
        const remaining = getTimerDisplayRemaining(tm, nowMs);
        return {
          ...tm,
          remainingSeconds: remaining,
          endTimeMs: null,
          status: remaining === 0 ? 'done' : 'paused',
        };
      }),
    );
  }

  function handleResumeTimer(timerId: string) {
    primeTimerAudio();
    const nowMs = Date.now();
    setTimers((prev) =>
      prev.map((tm) => {
        if (tm.id !== timerId || tm.status !== 'paused') return tm;
        const secs = Math.max(1, tm.remainingSeconds);
        return {
          ...tm,
          remainingSeconds: secs,
          endTimeMs: nowMs + secs * 1000,
          status: 'running',
        };
      }),
    );
  }

  function handleResetTimer(timerId: string) {
    setTimers((prev) =>
      prev.map((tm) => {
        if (tm.id !== timerId) return tm;
        return {
          ...tm,
          remainingSeconds: tm.presetSeconds,
          endTimeMs: null,
          status: 'ready',
          autoStaged: false,
        };
      }),
    );
  }

  function handleDismissTimer(timerId: string) {
    setTimers((prev) => {
      const target = prev.find((tm) => tm.id === timerId);
      if (target?.autoStaged && target.sourceKey) {
        dismissedAutoKeysRef.current.add(target.sourceKey);
      }
      return prev.filter((tm) => tm.id !== timerId);
    });
  }

  function toggleIngredient(ingredientId: string) {
    setCheckedIngredientIds((prev) => {
      const next = new Set(prev);
      if (next.has(ingredientId)) {
        next.delete(ingredientId);
      } else {
        next.add(ingredientId);
      }
      return next;
    });
  }

  function toggleStep(stepIndex: number) {
    setCheckedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(stepIndex)) {
        next.delete(stepIndex);
      } else {
        next.add(stepIndex);
      }
      return next;
    });
  }

  function completeCurrentStepAndAdvance() {
    setCheckedSteps((prev) => {
      const next = new Set(prev);
      next.add(clampedStepIndex);
      return next;
    });
    if (clampedStepIndex < totalSteps - 1) {
      setActiveStepIndex(clampedStepIndex + 1);
    }
  }

  function resetAllProgress() {
    setCheckedIngredientIds(new Set());
    setCheckedSteps(new Set());
    setActiveStepIndex(0);
  }

  function resetScale() {
    setTargetServings(recipe.servings);
    setFallbackMultiplier(1);
  }

  const hasAnyProgress =
    checkedIngredientIds.size > 0 || checkedSteps.size > 0;
  const isScaled = Math.abs(scaleFactor - 1) > 0.001;
  const currentStepText = recipe.instructions[clampedStepIndex] ?? '';
  const currentStepDurations = stepDurations[clampedStepIndex] ?? [];
  const isCurrentStepChecked = checkedSteps.has(clampedStepIndex);
  const totalMinutes =
    (recipe.prep_time_minutes ?? 0) + (recipe.cook_time_minutes ?? 0);

  return (
    <div
      id="cook-mode-view"
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-paper text-ink"
    >
      {/* Top Sticky Kitchen Header */}
      <header className="z-20 shrink-0 border-b border-border-warm bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:flex-wrap sm:gap-3 sm:px-6 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial sm:gap-3">
            <button
              id="cook-exit-btn"
              type="button"
              onClick={onExit}
              aria-label={t.cook.exitCookMode}
              title={t.cook.exitCookMode}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border-warm bg-paper text-xs font-semibold text-ink transition hover:bg-sand sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3 sm:py-2 sm:text-sm"
            >
              <X className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{t.cook.exitCookMode}</span>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <ChefHat className="hidden h-4 w-4 shrink-0 text-terracotta-accent sm:block" />
                <h2 className="truncate font-serif text-base font-semibold text-ink sm:text-xl">
                  {recipe.title}
                </h2>
              </div>
              <div className="hidden flex-wrap items-center gap-3 text-xs text-muted lg:flex">
                <span>
                  {t.cook.ingredientsProgress(
                    checkedIngredientIds.size,
                    recipe.ingredients.length,
                  )}
                </span>
                {totalSteps > 0 && (
                  <span>{t.cook.stepsDone(checkedSteps.size, totalSteps)}</span>
                )}
                {totalMinutes > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3 text-terracotta-accent" />
                    {t.cook.totalTime(totalMinutes)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Servings Scaler + Wake Lock Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:flex-wrap sm:gap-2">
            {recipe.servings !== null ? (
              <div
                aria-label={t.cook.servingsScalerAria}
                className="inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-border-warm bg-paper px-1.5 py-1 text-xs font-semibold text-ink sm:gap-1 sm:px-2"
              >
                <Users className="mr-0.5 h-3.5 w-3.5 shrink-0 text-terracotta-accent" />
                <button
                  id="cook-servings-dec"
                  type="button"
                  onClick={() =>
                    setTargetServings((prev) =>
                      stepServings(prev ?? recipe.servings ?? 1, -1),
                    )
                  }
                  aria-label={t.cook.decreaseServings}
                  className="cursor-pointer rounded-lg p-1 text-muted hover:bg-sand hover:text-ink"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-5 text-center font-mono sm:hidden">
                  {formatServingsValue(targetServings ?? recipe.servings)}
                </span>
                <span className="hidden min-w-20 text-center font-mono sm:inline">
                  {t.cook.servingsLabel(
                    formatServingsValue(targetServings ?? recipe.servings),
                  )}
                </span>
                <button
                  id="cook-servings-inc"
                  type="button"
                  onClick={() =>
                    setTargetServings((prev) =>
                      stepServings(prev ?? recipe.servings ?? 1, 1),
                    )
                  }
                  aria-label={t.cook.increaseServings}
                  className="cursor-pointer rounded-lg p-1 text-muted hover:bg-sand hover:text-ink"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                {isScaled && (
                  <button
                    type="button"
                    onClick={resetScale}
                    title={t.cook.resetServings}
                    className="ml-0.5 cursor-pointer rounded-lg bg-sand px-1.5 py-0.5 text-[11px] text-ink hover:bg-border-warm sm:ml-1 sm:px-2"
                  >
                    1×
                  </button>
                )}
              </div>
            ) : (
              <div className="inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-border-warm bg-paper p-0.5 sm:gap-1 sm:p-1">
                {QUICK_SCALE_MULTIPLIERS.map((mult) => {
                  const active = Math.abs(scaleFactor - mult) < 0.01;
                  return (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => setFallbackMultiplier(mult)}
                      className={`cursor-pointer rounded-lg px-1.5 py-1 font-mono text-xs font-semibold transition sm:px-2 ${
                        active
                          ? 'bg-terracotta text-white'
                          : 'text-muted hover:bg-sand hover:text-ink'
                      }`}
                    >
                      {mult === 0.5 ? '½×' : `${mult}×`}
                    </button>
                  );
                })}
              </div>
            )}

            {wakeLock.supported ? (
              <button
                id="cook-wakelock-toggle"
                type="button"
                onClick={() => {
                  void wakeLock.toggle();
                }}
                aria-label={
                  wakeLock.active
                    ? t.cook.screenAwakeOn
                    : t.cook.screenAwakeOff
                }
                title={
                  wakeLock.active
                    ? t.cook.wakeLockActiveTitle
                    : t.cook.wakeLockInactiveTitle
                }
                className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border text-xs font-semibold transition sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3 sm:py-2 ${
                  wakeLock.active
                    ? 'border-olive/35 bg-olive/12 text-olive-accent'
                    : 'border-border-warm bg-paper text-muted hover:bg-sand hover:text-ink'
                }`}
              >
                {wakeLock.active ? (
                  <Eye className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="hidden sm:inline">
                  {wakeLock.active
                    ? t.cook.screenAwakeOn
                    : t.cook.screenAwakeOff}
                </span>
              </button>
            ) : (
              <span
                title={t.cook.wakeLockUnavailableTitle}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-border-warm bg-paper text-xs text-muted sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3 sm:py-2"
              >
                <EyeOff className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  {t.cook.wakeLockUnavailable}
                </span>
              </span>
            )}

            {hasAnyProgress && (
              <button
                id="cook-reset-progress-btn"
                type="button"
                onClick={resetAllProgress}
                aria-label={t.cook.resetChecks}
                title={t.cook.resetChecks}
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border-warm bg-paper text-xs font-medium text-muted hover:bg-sand hover:text-ink sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3 sm:py-2"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">{t.cook.resetChecks}</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="mx-auto flex max-w-6xl gap-2 border-t border-border-warm/60 px-3 py-1.5 sm:px-6 sm:py-2 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab('steps')}
            className={`flex-1 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              mobileTab === 'steps'
                ? 'bg-ink text-paper'
                : 'bg-paper text-muted hover:bg-sand'
            }`}
          >
            {t.cook.stepsTab(checkedSteps.size, totalSteps)}
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('ingredients')}
            className={`flex-1 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              mobileTab === 'ingredients'
                ? 'bg-ink text-paper'
                : 'bg-paper text-muted hover:bg-sand'
            }`}
          >
            {t.cook.ingredientsTab(
              checkedIngredientIds.size,
              recipe.ingredients.length,
            )}
          </button>
        </div>
      </header>

      {/* Scrollable Main Kitchen Workspace */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <main className="mx-auto w-full max-w-6xl px-3 py-3 sm:px-6 sm:py-6 lg:py-8">
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
          {/* Ingredients Checklist Column */}
          <section
            className={`lg:col-span-5 ${
              mobileTab === 'ingredients' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="rounded-2xl border border-border-warm bg-surface p-4 shadow-xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ListChecks className="h-5 w-5 text-olive-accent" />
                  <h3 className="font-serif text-xl font-semibold text-ink">
                    {t.cook.ingredientsHeading}
                  </h3>
                </div>
                {isScaled && (
                  <span className="rounded-full bg-terracotta/12 px-2.5 py-0.5 font-mono text-xs font-semibold text-terracotta-accent">
                    {t.cook.scaledBadge(formatServingsValue(scaleFactor))}
                  </span>
                )}
              </div>

              {recipe.ingredients.length === 0 ? (
                <p className="mt-4 text-sm text-muted">
                  {t.cook.noIngredients}
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-border-warm">
                  {recipe.ingredients.map((ing) => {
                    const checked = checkedIngredientIds.has(ing.id);
                    return (
                      <li key={ing.id}>
                        <button
                          type="button"
                          onClick={() => toggleIngredient(ing.id)}
                          className="flex min-h-12 w-full cursor-pointer items-start gap-3 py-3 text-left transition hover:bg-paper/60"
                        >
                          <span
                            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
                              checked
                                ? 'border-olive bg-olive text-white'
                                : 'border-border-warm bg-paper text-transparent'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </span>
                          <div
                            className={`min-w-0 flex-1 transition ${
                              checked ? 'opacity-55 line-through' : ''
                            }`}
                          >
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="font-mono text-sm font-semibold text-terracotta-accent">
                                {formatScaledQuantity(
                                  ing.quantity,
                                  ing.unit,
                                  scaleFactor,
                                )}
                              </span>
                              <span className="text-base font-medium text-ink">
                                {ing.base_name}
                              </span>
                            </div>
                            {ing.detail && (
                              <p className="mt-0.5 text-xs text-muted">
                                {ing.detail}
                              </p>
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {photoUrl && (
                <button
                  id="cook-photo-btn"
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label={t.detail.viewFullPhoto}
                  title={t.detail.viewFullPhoto}
                  className="group relative mt-5 block w-full cursor-zoom-in overflow-hidden rounded-xl border border-border-warm bg-sand text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
                >
                  <img
                    src={photoUrl}
                    alt={recipe.title}
                    className="max-h-48 w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center justify-center rounded-full bg-black/65 p-1.5 text-white shadow-xs backdrop-blur-xs transition group-hover:bg-black/80">
                    <Maximize2 className="h-3.5 w-3.5" />
                  </span>
                </button>
              )}
            </div>
          </section>

          {/* Preparation Steps Column */}
          <section
            className={`space-y-5 lg:col-span-7 ${
              mobileTab === 'steps' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="rounded-2xl border border-border-warm bg-surface p-4 shadow-xs sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-warm pb-3 sm:gap-3 sm:pb-4">
                <h3 className="font-serif text-lg font-semibold text-ink sm:text-2xl">
                  {t.cook.preparationHeading}
                </h3>

                <div className="flex items-center gap-2 sm:ml-auto">
                  <button
                    id="cook-add-timer-btn"
                    type="button"
                    onClick={addManualTimer}
                    title={t.cook.addTimerTitle}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-sand sm:px-3"
                  >
                    <AlarmClock className="h-3.5 w-3.5 text-terracotta-accent" />
                    <span>{t.cook.addTimer}</span>
                  </button>
                </div>

                {totalSteps > 1 && (
                  <div className="grid w-full grid-cols-2 rounded-xl border border-border-warm bg-paper p-1 text-xs font-semibold sm:inline-flex sm:w-auto">
                    <button
                      id="cook-mode-focused-tab"
                      type="button"
                      onClick={() => setStepViewMode('focused')}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-center transition ${
                        stepViewMode === 'focused'
                          ? 'bg-terracotta text-white'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {t.cook.focusStep}
                    </button>
                    <button
                      id="cook-mode-all-tab"
                      type="button"
                      onClick={() => setStepViewMode('all')}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-center transition ${
                        stepViewMode === 'all'
                          ? 'bg-terracotta text-white'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {t.cook.allSteps}
                    </button>
                  </div>
                )}
              </div>

              {totalSteps === 0 ? (
                <p className="mt-5 text-base text-muted">{t.cook.noSteps}</p>
              ) : stepViewMode === 'focused' ? (
                <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-6">
                  {/* Step progress dots */}
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    {recipe.instructions.map((_, idx) => {
                      const isActive = idx === clampedStepIndex;
                      const isDone = checkedSteps.has(idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActiveStepIndex(idx)}
                          className={`inline-flex h-7 min-w-7 cursor-pointer items-center justify-center rounded-full px-2 font-mono text-xs font-semibold transition sm:h-8 sm:min-w-8 ${
                            isActive
                              ? 'bg-terracotta text-white shadow-xs'
                              : isDone
                                ? 'bg-olive/15 text-olive-accent ring-1 ring-olive/30'
                                : 'bg-paper text-muted hover:bg-sand hover:text-ink'
                          }`}
                        >
                          {isDone && !isActive ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            idx + 1
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Focused step content card */}
                  <div
                    className={`rounded-2xl border p-4 sm:p-7 ${
                      isCurrentStepChecked
                        ? 'border-olive/35 bg-olive/5'
                        : 'border-border-warm bg-paper/65'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold tracking-wider text-terracotta-accent uppercase">
                        {t.cook.stepOf(clampedStepIndex + 1, totalSteps)}
                      </span>
                      {isCurrentStepChecked && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-olive/15 px-2.5 py-0.5 text-xs font-semibold text-olive-accent">
                          <Check className="h-3.5 w-3.5" />
                          {t.cook.doneBadge}
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-4 text-lg leading-relaxed sm:text-2xl sm:leading-relaxed ${
                        isCurrentStepChecked
                          ? 'text-muted line-through'
                          : 'text-ink'
                      }`}
                    >
                      {currentStepText}
                    </p>

                    {currentStepDurations.length > 0 && (
                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border-warm/70 pt-3">
                        <span className="text-[11px] font-medium text-muted">
                          {t.cook.detectedTimersLabel}
                        </span>
                        {currentStepDurations.map((duration) => {
                          const sourceKey = `step-${clampedStepIndex}-${duration.id}`;
                          const existingTimer = timers.find(
                            (tm) => tm.sourceKey === sourceKey,
                          );
                          return (
                            <StepDurationChip
                              key={duration.id}
                              duration={duration}
                              existingTimer={existingTimer}
                              onStage={() =>
                                stageStepDuration(clampedStepIndex, duration)
                              }
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Step navigation buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      id="cook-prev-step-btn"
                      type="button"
                      disabled={clampedStepIndex === 0}
                      onClick={() =>
                        setActiveStepIndex((prev) => Math.max(0, prev - 1))
                      }
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-sand disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>{t.cook.previous}</span>
                    </button>

                    <button
                      id="cook-complete-step-btn"
                      type="button"
                      onClick={completeCurrentStepAndAdvance}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-olive px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-olive/90"
                    >
                      <Check className="h-4 w-4" />
                      <span>
                        {clampedStepIndex < totalSteps - 1
                          ? t.cook.doneAndNext
                          : t.cook.markStepDone}
                      </span>
                    </button>

                    <button
                      id="cook-next-step-btn"
                      type="button"
                      disabled={clampedStepIndex >= totalSteps - 1}
                      onClick={() =>
                        setActiveStepIndex((prev) =>
                          Math.min(totalSteps - 1, prev + 1),
                        )
                      }
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-paper px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-sand disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <span>{t.cook.next}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <ol className="mt-5 space-y-3">
                  {recipe.instructions.map((step, index) => {
                    const checked = checkedSteps.has(index);
                    const durations = stepDurations[index] ?? [];
                    return (
                      <li
                        key={index}
                        className={`rounded-2xl border transition ${
                          checked
                            ? 'border-olive/30 bg-olive/5 opacity-75'
                            : 'border-border-warm bg-paper/55'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleStep(index)}
                          className="flex w-full cursor-pointer items-start gap-4 rounded-2xl p-4 text-left transition hover:bg-sand/40"
                        >
                          <span
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${
                              checked
                                ? 'bg-olive text-white'
                                : 'bg-sand text-ink'
                            }`}
                          >
                            {checked ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              index + 1
                            )}
                          </span>
                          <p
                            className={`text-base leading-relaxed sm:text-lg ${
                              checked ? 'text-muted line-through' : 'text-ink'
                            }`}
                          >
                            {step}
                          </p>
                        </button>

                        {durations.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 border-t border-border-warm/60 px-4 py-2.5 pl-16">
                            {durations.map((duration) => {
                              const sourceKey = `step-${index}-${duration.id}`;
                              const existingTimer = timers.find(
                                (tm) => tm.sourceKey === sourceKey,
                              );
                              return (
                                <StepDurationChip
                                  key={duration.id}
                                  duration={duration}
                                  existingTimer={existingTimer}
                                  compact
                                  onStage={() =>
                                    stageStepDuration(index, duration)
                                  }
                                />
                              );
                            })}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            {recipe.notes && (
              <div className="rounded-2xl border border-border-warm bg-sand/70 p-5">
                <h4 className="text-xs font-semibold tracking-wider text-muted uppercase">
                  {t.cook.kitchenNotes}
                </h4>
                <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-ink sm:text-base">
                  {recipe.notes}
                </p>
              </div>
            )}
          </section>
        </div>
      </main>
      </div>

      {/* Sticky Concurrent Timer Dock */}
      {timers.length > 0 && (
        <section
          id="cook-timers-dock"
          aria-label={t.cook.timersTitle}
          className="z-20 max-h-[45vh] shrink-0 overflow-y-auto border-t border-border-warm bg-surface/95 px-4 py-3 shadow-lg backdrop-blur-md sm:px-6"
        >
          <div className="mx-auto max-w-6xl space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlarmClock className="h-4 w-4 text-terracotta-accent" />
                <h3 className="text-xs font-semibold tracking-wider text-ink uppercase">
                  {t.cook.timersTitle}
                </h3>
                <span className="rounded-full bg-sand px-2 py-0.5 font-mono text-[11px] font-medium text-muted">
                  {t.cook.activeTimersCount(timers.length)}
                </span>
              </div>

              <button
                type="button"
                onClick={addManualTimer}
                title={t.cook.addTimerTitle}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border-warm bg-paper px-2.5 py-1 text-xs font-semibold text-ink transition hover:bg-sand"
              >
                <Plus className="h-3.5 w-3.5 text-terracotta-accent" />
                <span>{t.cook.addTimer}</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-3">
              {timers.map((timer) => (
                <TimerCard
                  key={timer.id}
                  timer={timer}
                  highlighted={timer.id === highlightState?.id}
                  cardRef={(el) => {
                    if (el) {
                      timerCardRefs.current.set(timer.id, el);
                    } else {
                      timerCardRefs.current.delete(timer.id);
                    }
                  }}
                  onAdjustPreset={handleAdjustPreset}
                  onSetPreset={handleSetPreset}
                  onStart={handleStartTimer}
                  onPause={handlePauseTimer}
                  onResume={handleResumeTimer}
                  onReset={handleResetTimer}
                  onDismiss={handleDismissTimer}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {lightboxOpen && photoUrl && (
        <PhotoLightbox
          src={photoUrl}
          alt={recipe.title}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </div>
  );
}
