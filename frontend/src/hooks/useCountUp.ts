import { useEffect, useState } from 'react'
import { prefersReducedMotion } from '../motion'

const easeOut = (progress: number) => 1 - (1 - progress) ** 3

/**
 * Counts from 0 up to target over durationMs, slowing down at the end, after holding 0 for delayMs.
 * Shows target at once under reduced motion.
 */
export function useCountUp(target: number, durationMs: number, delayMs = 0): number {
  const reduced = prefersReducedMotion()
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (reduced) return
    let start: number | null = null
    let frame = 0
    const step = (now: number) => {
      start ??= now + delayMs
      const progress = Math.min(Math.max((now - start) / durationMs, 0), 1)
      setValue(Math.round(target * easeOut(progress)))
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, durationMs, delayMs, reduced])

  return reduced ? target : value
}
