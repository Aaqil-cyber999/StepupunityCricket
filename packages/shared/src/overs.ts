// ---------------------------------------------------------------------------
// Overs arithmetic. Legal balls are the single source of truth; the O.B
// display string ("3.4") is always derived (Section 7).
// ---------------------------------------------------------------------------

/** 22 balls at 6/over -> "3.4"; 30 balls -> "5.0". */
export function formatOvers(balls: number, ballsPerOver = 6): string {
  if (!Number.isFinite(balls) || balls < 0) return "-";
  const over = Math.floor(balls / ballsPerOver);
  const rem = balls % ballsPerOver;
  return `${over}.${rem}`;
}

/** Decimal overs for economy calculations: 22 balls -> 3.6667. */
export function decimalOvers(balls: number, ballsPerOver = 6): number {
  if (!Number.isFinite(balls) || balls < 0 || ballsPerOver <= 0) return 0;
  return balls / ballsPerOver;
}

/**
 * "3.4" + 6/over -> 22 legal balls. Fractional digit must be < ballsPerOver.
 * Returns NaN for malformed input so callers can report validation errors.
 */
export function parseOvers(input: string | number, ballsPerOver = 6): number {
  if (typeof input === "number") {
    if (!Number.isFinite(input) || input < 0) return NaN;
    return Math.round(input * ballsPerOver);
  }
  const trimmed = input.trim();
  if (trimmed === "") return NaN;
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return NaN;
  const [whole, frac = ""] = trimmed.split(".");
  if (frac.length > 1) return NaN;
  const fracValue = frac === "" ? 0 : Number(frac);
  if (fracValue >= ballsPerOver) return NaN;
  return Number(whole) * ballsPerOver + fracValue;
}

/** Round to one decimal place (display convention for rates/averages). */
export function round1(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

/** "-" when the metric cannot be computed (zero divisor), else one decimal. */
export function formatMetric(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  return round1(value).toFixed(1);
}
