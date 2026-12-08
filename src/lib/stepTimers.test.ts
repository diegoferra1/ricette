import { describe, expect, it } from 'vitest';
import {
  MAX_TIMER_SECONDS,
  MIN_TIMER_SECONDS,
  clampTimerSeconds,
  formatDurationSummary,
  formatTimerClock,
  parseStepDurations,
} from './stepTimers';

describe('stepTimers', () => {
  it('parses single English and Italian time expressions', () => {
    expect(parseStepDurations('Simmer for 15 min until thickened.')).toEqual([
      {
        id: 'dur-0-11',
        rawText: '15 min',
        seconds: 900,
        minSeconds: 900,
        maxSeconds: 900,
        isRange: false,
      },
    ]);

    expect(parseStepDurations('Lascia riposare per 1 ora prima di servire.')).toEqual([
      {
        id: 'dur-0-20',
        rawText: '1 ora',
        seconds: 3600,
        minSeconds: 3600,
        maxSeconds: 3600,
        isRange: false,
      },
    ]);

    expect(parseStepDurations('Bake for 2 ore in a slow oven.')).toEqual([
      {
        id: 'dur-0-9',
        rawText: '2 ore',
        seconds: 7200,
        minSeconds: 7200,
        maxSeconds: 7200,
        isRange: false,
      },
    ]);

    expect(parseStepDurations('Whisk vigorously for 45 sec.')).toMatchObject([
      { rawText: '45 sec', seconds: 45, isRange: false },
    ]);

    expect(parseStepDurations('Frulla per 45 secondi fino a ottenere una crema.')).toMatchObject([
      { rawText: '45 secondi', seconds: 45, isRange: false },
    ]);

    expect(parseStepDurations('Slow-braise for 1,5 ore, then rest 1.5 hours.')).toMatchObject([
      { rawText: '1,5 ore', seconds: 5400, isRange: false },
      { rawText: '1.5 hours', seconds: 5400, isRange: false },
    ]);

    expect(parseStepDurations('Chill for 1½ hours before slicing.')).toMatchObject([
      { rawText: '1½ hours', seconds: 5400, isRange: false },
    ]);
  });

  it('parses ranges and presets the lower bound seconds', () => {
    expect(parseStepDurations('Cuocere per 10–12 minuti a fuoco dolce.')).toEqual([
      {
        id: 'dur-0-12',
        rawText: '10–12 minuti',
        seconds: 600,
        minSeconds: 600,
        maxSeconds: 720,
        isRange: true,
      },
    ]);

    expect(parseStepDurations('Boil 8-10 min, then sear 30-45 secondi.')).toMatchObject([
      { rawText: '8-10 min', seconds: 480, minSeconds: 480, maxSeconds: 600, isRange: true },
      { rawText: '30-45 secondi', seconds: 30, minSeconds: 30, maxSeconds: 45, isRange: true },
    ]);

    expect(parseStepDurations('Roast 1 to 2 hours or da 15 a 20 min.')).toMatchObject([
      { rawText: '1 to 2 hours', seconds: 3600, minSeconds: 3600, maxSeconds: 7200, isRange: true },
      { rawText: '15 a 20 min', seconds: 900, minSeconds: 900, maxSeconds: 1200, isRange: true },
    ]);
  });

  it('parses compound and idiomatic IT/EN expressions without duplicate sub-matches', () => {
    expect(parseStepDurations('Bake for 1h 30m at 180°C.')).toEqual([
      {
        id: 'dur-0-9',
        rawText: '1h 30m',
        seconds: 5400,
        minSeconds: 5400,
        maxSeconds: 5400,
        isRange: false,
      },
    ]);

    expect(parseStepDurations('Marinate 1h30m in the fridge.')).toMatchObject([
      { rawText: '1h30m', seconds: 5400, isRange: false },
    ]);

    expect(parseStepDurations('Lasciar lievitare 1 ora e 30 minuti.')).toMatchObject([
      { rawText: '1 ora e 30 minuti', seconds: 5400, isRange: false },
    ]);

    expect(parseStepDurations('Pulse for 2 min 30 sec, then let rest mezz’ora.')).toMatchObject([
      { rawText: '2 min 30 sec', seconds: 150, isRange: false },
      { rawText: 'mezz’ora', seconds: 1800, isRange: false },
    ]);

    expect(parseStepDurations('Mescola per 1 minuto.')).toMatchObject([
      { rawText: '1 minuto', seconds: 60, isRange: false },
    ]);

    expect(parseStepDurations('Frulla per 1 minuto e 30 secondi.')).toMatchObject([
      { rawText: '1 minuto e 30 secondi', seconds: 90, isRange: false },
    ]);

    expect(parseStepDurations('Cuoci 1 ora e 1 minuto.')).toMatchObject([
      { rawText: '1 ora e 1 minuto', seconds: 3660, isRange: false },
    ]);

    expect(parseStepDurations('Simmer un quarto d’ora or 1 ora e mezza.')).toMatchObject([
      { rawText: "un quarto d’ora", seconds: 900, isRange: false },
      { rawText: '1 ora e mezza', seconds: 5400, isRange: false },
    ]);
  });

  it('ignores non-time measurements like weights, volumes, lengths, temperatures, and zero durations', () => {
    const step =
      'Preheat oven to 200°C (400°F), mix 400 g flour with 250 ml milk, roll 5 mm thick, add 10 mg saffron and 2 cloves garlic, cook 0 min.';
    expect(parseStepDurations(step)).toEqual([]);
  });

  it('formats clocks, summaries, and clamps timer bounds safely', () => {
    expect(formatTimerClock(0)).toBe('00:00');
    expect(formatTimerClock(45)).toBe('00:45');
    expect(formatTimerClock(90)).toBe('01:30');
    expect(formatTimerClock(3600)).toBe('1:00:00');
    expect(formatTimerClock(5405)).toBe('1:30:05');

    expect(formatDurationSummary(900, 'en')).toBe('15 min');
    expect(formatDurationSummary(5400, 'en')).toBe('1h 30 min');
    expect(formatDurationSummary(3600, 'it')).toBe('1 ora');
    expect(formatDurationSummary(7200, 'it')).toBe('2 ore');

    expect(clampTimerSeconds(-5)).toBe(MIN_TIMER_SECONDS);
    expect(clampTimerSeconds(0)).toBe(MIN_TIMER_SECONDS);
    expect(clampTimerSeconds(999999)).toBe(MAX_TIMER_SECONDS);
    expect(clampTimerSeconds(Number.NaN)).toBe(MIN_TIMER_SECONDS);
  });
});
