/** True when the player asked their system for less motion: animations then jump straight to their end. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/** A time such as "500ms" or "0.5s" from a CSS variable on the page, in milliseconds; 0 when it is missing or not a time. */
export function cssTimeMs(variable: string): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim()
  const match = /^(\d*\.?\d+)(ms|s)$/.exec(value)
  if (!match) return 0
  return Number(match[1]) * (match[2] === 's' ? 1000 : 1)
}
