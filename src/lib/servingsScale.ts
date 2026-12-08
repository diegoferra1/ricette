export const QUICK_SCALE_MULTIPLIERS = [0.5, 1, 1.5, 2, 3] as const;

export function computeScaleFactor(
  baseServings: number | null,
  targetServings: number | null,
  fallbackMultiplier = 1,
): number {
  if (
    baseServings !== null &&
    baseServings > 0 &&
    targetServings !== null &&
    targetServings > 0 &&
    Number.isFinite(baseServings) &&
    Number.isFinite(targetServings)
  ) {
    return targetServings / baseServings;
  }
  return Number.isFinite(fallbackMultiplier) && fallbackMultiplier > 0
    ? fallbackMultiplier
    : 1;
}

export function formatScaledNumber(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return '0';
  }
  if (value < 0.01) {
    return '0.01';
  }
  if (value >= 100) {
    return String(Math.round(value));
  }
  if (value >= 10) {
    return value.toFixed(1).replace(/\.0$/, '');
  }
  return value.toFixed(2).replace(/\.?0+$/, '');
}

export function formatScaledQuantity(
  quantity: number | null,
  unit: string | null,
  scale = 1,
): string {
  if (quantity === null && unit === null) {
    return '—';
  }
  if (quantity === null) {
    return unit ?? '—';
  }
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const formatted = formatScaledNumber(quantity * safeScale);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function formatServingsValue(servings: number): string {
  if (!Number.isFinite(servings) || servings <= 0) {
    return '1';
  }
  return servings.toFixed(2).replace(/\.?0+$/, '');
}

export function stepServings(current: number, delta: 1 | -1): number {
  const safe = Number.isFinite(current) && current > 0 ? current : 1;
  if (delta === 1) {
    if (safe < 1) {
      return 1;
    }
    return Math.floor(safe) + 1;
  }
  if (safe <= 1) {
    return 0.5;
  }
  if (safe <= 2 && Number.isInteger(safe)) {
    return 1;
  }
  if (!Number.isInteger(safe)) {
    return Math.max(0.5, Math.floor(safe));
  }
  return Math.max(1, safe - 1);
}
