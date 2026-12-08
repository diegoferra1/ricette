import { describe, expect, it } from 'vitest';
import {
  computeScaleFactor,
  formatScaledNumber,
  formatScaledQuantity,
  formatServingsValue,
  stepServings,
} from './servingsScale';

describe('servingsScale', () => {
  it('computes scale ratio from base and target servings or falls back', () => {
    expect(computeScaleFactor(4, 8)).toBe(2);
    expect(computeScaleFactor(4, 2)).toBe(0.5);
    expect(computeScaleFactor(null, null, 1.5)).toBe(1.5);
    expect(computeScaleFactor(4, null, 2)).toBe(2);
    expect(computeScaleFactor(0, 4, 3)).toBe(3);
  });

  it('formats scaled numbers across small, medium, and large magnitudes', () => {
    expect(formatScaledNumber(0.5)).toBe('0.5');
    expect(formatScaledNumber(1.25)).toBe('1.25');
    expect(formatScaledNumber(1.500001)).toBe('1.5');
    expect(formatScaledNumber(12.34)).toBe('12.3');
    expect(formatScaledNumber(240.4)).toBe('240');
    expect(formatScaledNumber(0.001)).toBe('0.01');
  });

  it('scales numeric quantities while keeping nullable q.b. and unitless values untouched', () => {
    expect(formatScaledQuantity(200, 'g', 1.5)).toBe('300 g');
    expect(formatScaledQuantity(4, null, 0.5)).toBe('2');
    expect(formatScaledQuantity(null, 'q.b.', 3)).toBe('q.b.');
    expect(formatScaledQuantity(null, null, 2)).toBe('—');
  });

  it('steps servings cleanly down to 0.5 and up by whole servings', () => {
    expect(stepServings(1, -1)).toBe(0.5);
    expect(stepServings(0.5, -1)).toBe(0.5);
    expect(stepServings(0.5, 1)).toBe(1);
    expect(stepServings(2, 1)).toBe(3);
    expect(stepServings(3, -1)).toBe(2);
    expect(formatServingsValue(4)).toBe('4');
    expect(formatServingsValue(1.5)).toBe('1.5');
  });
});
