// Pure interaction logic — no DOM, so it's unit-testable (see logic.test.mjs).
// main.js imports these; the tests import the same functions, so "the toggle
// works" and "the scrub math is right" are verified, not asserted.

// `<= 0` (not `< 0`) also normalizes -0 → 0, which scrub math produces at rest.
export const clamp01 = (x) => (x <= 0 ? 0 : x > 1 ? 1 : x);

// Smooth ease for the scroll-driven particle assembly.
export const easeInOutCubic = (t) => {
  t = clamp01(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

// How far a pinned section has been scrubbed: 0 when its top hits the top of
// the viewport, 1 when its bottom does. Drives the hero assembly + reveals.
export function scrollProgress(rectTop, sectionHeight, viewportHeight) {
  const scrubbable = sectionHeight - viewportHeight;
  if (scrubbable <= 0) return rectTop <= 0 ? 1 : 0;
  return clamp01(-rectTop / scrubbable);
}

// Pricing. Annual billing is 20% cheaper per month (2.4 months free/yr) — the
// toggle recomputes the displayed monthly figure from this single source.
export const ANNUAL_DISCOUNT = 0.8;
export function priceFor(monthly, annual) {
  if (monthly === null) return null; // Enterprise = "Custom"
  return annual ? Math.round(monthly * ANNUAL_DISCOUNT) : monthly;
}

// Metric counter formatting for the three stats.
export function formatMetric(value, kind) {
  if (kind === "percent") return `${Math.round(value)}%`;
  if (kind === "money") return `$${Math.round(value)}M`;
  return Math.round(value).toLocaleString("en-US");
}

// Count-up value at eased progress t∈[0,1] from 0→target.
export function counterValue(target, t) {
  return target * easeInOutCubic(t);
}
