import type { Locale } from './i18n';

export const MIN_TIMER_SECONDS = 1;
export const MAX_TIMER_SECONDS = 86399; // 23:59:59
export const DEFAULT_MANUAL_TIMER_SECONDS = 300; // 5:00

export interface DetectedStepDuration {
  id: string;
  rawText: string;
  seconds: number;
  minSeconds: number;
  maxSeconds: number;
  isRange: boolean;
}

type TimeUnitKind = 'hours' | 'minutes' | 'seconds';

interface RawDurationMatch {
  start: number;
  end: number;
  rawText: string;
  minSeconds: number;
  maxSeconds: number;
  isRange: boolean;
}

const HOUR_UNIT_PATTERN = '(?:hours?|hrs?|ore|ora|h)';
const MINUTE_UNIT_PATTERN = '(?:minutes?|mins?|minut[oi]|m)';
const SECOND_UNIT_PATTERN = '(?:seconds?|secs?|second[oi]|s)';
const ANY_UNIT_PATTERN = `(?:${HOUR_UNIT_PATTERN}|${MINUTE_UNIT_PATTERN}|${SECOND_UNIT_PATTERN})`;
const NUMBER_PATTERN =
  '(?:\\d+\\s+\\d+\\/\\d+|\\d+\\s*½|\\d+(?:[.,]\\d+)?|\\d+\\/\\d+|½)';

export function clampTimerSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) {
    return MIN_TIMER_SECONDS;
  }
  const rounded = Math.round(seconds);
  if (rounded < MIN_TIMER_SECONDS) return MIN_TIMER_SECONDS;
  if (rounded > MAX_TIMER_SECONDS) return MAX_TIMER_SECONDS;
  return rounded;
}

function parseNumericToken(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;

  if (cleaned === '½') {
    return 0.5;
  }

  const unicodeMixed = cleaned.match(/^(\d+)\s*½$/);
  if (unicodeMixed) {
    const whole = Number(unicodeMixed[1]);
    return Number.isFinite(whole) ? whole + 0.5 : null;
  }

  const mixedFraction = cleaned.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedFraction) {
    const whole = Number(mixedFraction[1]);
    const num = Number(mixedFraction[2]);
    const den = Number(mixedFraction[3]);
    if (den > 0 && Number.isFinite(whole) && Number.isFinite(num)) {
      return whole + num / den;
    }
    return null;
  }

  const simpleFraction = cleaned.match(/^(\d+)\/(\d+)$/);
  if (simpleFraction) {
    const num = Number(simpleFraction[1]);
    const den = Number(simpleFraction[2]);
    if (den > 0 && Number.isFinite(num)) {
      return num / den;
    }
    return null;
  }

  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function classifyUnit(rawUnit: string): TimeUnitKind | null {
  const unit = rawUnit.trim().toLowerCase().replace(/\.$/, '');
  if (/^(?:hours?|hrs?|ore|ora|h)$/.test(unit)) {
    return 'hours';
  }
  if (/^(?:minutes?|mins?|min|minut[oi]|m)$/.test(unit)) {
    return 'minutes';
  }
  if (/^(?:seconds?|secs?|sec|second[oi]|s)$/.test(unit)) {
    return 'seconds';
  }
  return null;
}

function unitMultiplier(kind: TimeUnitKind): number {
  switch (kind) {
    case 'hours':
      return 3600;
    case 'minutes':
      return 60;
    case 'seconds':
      return 1;
  }
}

function overlapsExisting(
  matches: RawDurationMatch[],
  start: number,
  end: number,
): boolean {
  return matches.some((m) => start < m.end && end > m.start);
}

function addMatchIfValid(
  matches: RawDurationMatch[],
  start: number,
  end: number,
  rawText: string,
  minSeconds: number,
  maxSeconds: number,
  isRange: boolean,
): void {
  if (minSeconds <= 0 || maxSeconds <= 0) return;
  if (overlapsExisting(matches, start, end)) return;

  const clampedMin = clampTimerSeconds(minSeconds);
  const clampedMax = clampTimerSeconds(Math.max(minSeconds, maxSeconds));
  matches.push({
    start,
    end,
    rawText: rawText.trim(),
    minSeconds: clampedMin,
    maxSeconds: clampedMax,
    isRange,
  });
}

export function parseStepDurations(stepText: string): DetectedStepDuration[] {
  if (!stepText || !stepText.trim()) {
    return [];
  }

  const matches: RawDurationMatch[] = [];

  // 1a. Compound "<hours> e mezza/mezzo" & "<hours> and a half"
  const halfHourCompoundRegex = new RegExp(
    `(?<![a-zA-Z0-9])(${NUMBER_PATTERN}|un['’]?|una|an)\\s*${HOUR_UNIT_PATTERN}\\s*(?:e\\s+mezz[ao]|and\\s+a\\s+half)(?![a-zA-Z0-9])`,
    'gi',
  );
  for (const m of stepText.matchAll(halfHourCompoundRegex)) {
    const start = m.index ?? 0;
    const rawNum = m[1].trim().toLowerCase();
    const hours = /^(?:un['’]?|una|an)$/.test(rawNum)
      ? 1
      : parseNumericToken(rawNum);
    if (hours !== null && hours > 0) {
      const secs = Math.round((hours + 0.5) * 3600);
      addMatchIfValid(
        matches,
        start,
        start + m[0].length,
        m[0],
        secs,
        secs,
        false,
      );
    }
  }

  // 1b. Compound Hours + Minutes (+ optional Seconds): e.g. "1h 30m", "1 ora e 30 minuti"
  const compoundHoursRegex = new RegExp(
    `(?<![a-zA-Z0-9])(${NUMBER_PATTERN})\\s*${HOUR_UNIT_PATTERN}(?:\\s*(?:e|and|,)\\s*|\\s*)(${NUMBER_PATTERN})\\s*${MINUTE_UNIT_PATTERN}(?:(?:\\s*(?:e|and|,)\\s*|\\s*)(${NUMBER_PATTERN})\\s*${SECOND_UNIT_PATTERN})?(?![a-zA-Z0-9])`,
    'gi',
  );
  for (const m of stepText.matchAll(compoundHoursRegex)) {
    const start = m.index ?? 0;
    const hours = parseNumericToken(m[1]);
    const mins = parseNumericToken(m[2]);
    const secs = m[3] ? parseNumericToken(m[3]) : 0;
    if (hours !== null && mins !== null && secs !== null) {
      const total = Math.round(hours * 3600 + mins * 60 + secs);
      addMatchIfValid(
        matches,
        start,
        start + m[0].length,
        m[0],
        total,
        total,
        false,
      );
    }
  }

  // 2. Compound Minutes + Seconds: e.g. "2m 30s", "1 minuto e 30 secondi"
  const compoundMinutesRegex = new RegExp(
    `(?<![a-zA-Z0-9])(${NUMBER_PATTERN})\\s*${MINUTE_UNIT_PATTERN}(?:\\s*(?:e|and|,)\\s*|\\s*)(${NUMBER_PATTERN})\\s*${SECOND_UNIT_PATTERN}(?![a-zA-Z0-9])`,
    'gi',
  );
  for (const m of stepText.matchAll(compoundMinutesRegex)) {
    const start = m.index ?? 0;
    const mins = parseNumericToken(m[1]);
    const secs = parseNumericToken(m[2]);
    if (mins !== null && secs !== null) {
      const total = Math.round(mins * 60 + secs);
      addMatchIfValid(
        matches,
        start,
        start + m[0].length,
        m[0],
        total,
        total,
        false,
      );
    }
  }

  // 3. Idiomatic bilingual word durations (without digits)
  const idiomaticPatterns: Array<{ regex: RegExp; seconds: number }> = [
    {
      regex: /(?<![a-zA-Z0-9])(?:tre\s+quarti\s+d['’]ora|three\s+quarters?\s+of\s+an\s+hour)(?![a-zA-Z0-9])/gi,
      seconds: 45 * 60,
    },
    {
      regex: /(?<![a-zA-Z0-9])(?:un\s+quarto\s+d['’]ora|(?:a\s+)?quarter\s+(?:of\s+an\s+)?hour)(?![a-zA-Z0-9])/gi,
      seconds: 15 * 60,
    },
    {
      regex: /(?<![a-zA-Z0-9])(?:mezz['’]?ora|mezza\s+ora|half\s+(?:an\s+)?hour)(?![a-zA-Z0-9])/gi,
      seconds: 30 * 60,
    },
    {
      regex: /(?<![a-zA-Z0-9])(?:un['’]ora|una\s+ora|an\s+hour)(?![a-zA-Z0-9])/gi,
      seconds: 60 * 60,
    },
    {
      regex: /(?<![a-zA-Z0-9])(?:un\s+minuto)(?![a-zA-Z0-9])/gi,
      seconds: 60,
    },
    {
      regex: /(?<![a-zA-Z0-9])(?:un\s+secondo)(?![a-zA-Z0-9])/gi,
      seconds: 1,
    },
  ];
  for (const { regex, seconds } of idiomaticPatterns) {
    for (const m of stepText.matchAll(regex)) {
      const start = m.index ?? 0;
      addMatchIfValid(
        matches,
        start,
        start + m[0].length,
        m[0],
        seconds,
        seconds,
        false,
      );
    }
  }

  // 4. Ranges: e.g. "10–12 minuti", "10-12 min", "10 to 12 minutes", "10 a 12 minuti", "30-45 sec"
  const rangeRegex = new RegExp(
    `(?<![a-zA-Z0-9])(${NUMBER_PATTERN})(?:\\s*(${ANY_UNIT_PATTERN}))?\\s*(?:[-–—]|\\b(?:to|or|a|o)\\b)\\s*(${NUMBER_PATTERN})\\s*(${ANY_UNIT_PATTERN})(?![a-zA-Z0-9])`,
    'gi',
  );
  for (const m of stepText.matchAll(rangeRegex)) {
    const start = m.index ?? 0;
    const leftVal = parseNumericToken(m[1]);
    const leftUnitKind = m[2] ? classifyUnit(m[2]) : null;
    const rightVal = parseNumericToken(m[3]);
    const rightUnitKind = classifyUnit(m[4]);

    if (leftVal !== null && rightVal !== null && rightUnitKind) {
      const effectiveLeftKind = leftUnitKind ?? rightUnitKind;
      const leftSeconds = Math.round(leftVal * unitMultiplier(effectiveLeftKind));
      const rightSeconds = Math.round(rightVal * unitMultiplier(rightUnitKind));
      const minSeconds = Math.min(leftSeconds, rightSeconds);
      const maxSeconds = Math.max(leftSeconds, rightSeconds);
      addMatchIfValid(
        matches,
        start,
        start + m[0].length,
        m[0],
        minSeconds,
        maxSeconds,
        minSeconds !== maxSeconds,
      );
    }
  }

  // 5. Single numeric durations: e.g. "15 min", "1 ora", "2 ore", "45 sec", "45 secondi", "1.5 hours"
  const singleRegex = new RegExp(
    `(?<![a-zA-Z0-9])(${NUMBER_PATTERN})\\s*(${ANY_UNIT_PATTERN})(?![a-zA-Z0-9])`,
    'gi',
  );
  for (const m of stepText.matchAll(singleRegex)) {
    const start = m.index ?? 0;
    const value = parseNumericToken(m[1]);
    const unitKind = classifyUnit(m[2]);
    if (value !== null && unitKind) {
      const secs = Math.round(value * unitMultiplier(unitKind));
      addMatchIfValid(
        matches,
        start,
        start + m[0].length,
        m[0],
        secs,
        secs,
        false,
      );
    }
  }

  matches.sort((a, b) => a.start - b.start);

  return matches.map((m, index) => ({
    id: `dur-${index}-${m.start}`,
    rawText: m.rawText,
    seconds: m.minSeconds,
    minSeconds: m.minSeconds,
    maxSeconds: m.maxSeconds,
    isRange: m.isRange,
  }));
}

export function formatTimerClock(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds)
    ? Math.max(0, Math.floor(totalSeconds))
    : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatDurationSummary(
  totalSeconds: number,
  locale: Locale = 'en',
): string {
  const safe = clampTimerSeconds(totalSeconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  const parts: string[] = [];
  if (hours > 0) {
    parts.push(locale === 'it' ? `${hours} ${hours === 1 ? 'ora' : 'ore'}` : `${hours}h`);
  }
  if (minutes > 0) {
    parts.push(`${minutes} min`);
  }
  if (seconds > 0 || parts.length === 0) {
    parts.push(`${seconds} sec`);
  }
  return parts.join(' ');
}

interface AudioWindow {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

let sharedAudioContext: AudioContext | null = null;

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const audioWindow = window as unknown as AudioWindow;
  const Ctor = audioWindow.AudioContext ?? audioWindow.webkitAudioContext;
  if (typeof Ctor !== 'function') return null;

  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new Ctor();
  }
  return sharedAudioContext;
}

export function primeTimerAudio(): void {
  try {
    const ctx = getOrCreateAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
  } catch {
    // Ignore audio context restrictions
  }
}

export function playTimerChime(): void {
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const startPlayback = () => {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99]; // Gentle C5 - E5 - G5 warm chime
      notes.forEach((frequency, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(frequency, now + idx * 0.16);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.16 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.55);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.16);
        osc.stop(now + idx * 0.16 + 0.6);
      });
    };

    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(startPlayback)
        .catch(() => undefined);
    } else {
      startPlayback();
    }
  } catch {
    // Ignore environments without Web Audio support
  }
}
