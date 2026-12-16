import { useEffect, useState } from 'react'
import type { MatchRoundDto } from './types'

const AUTO_ADVANCE_SECONDS = 5

/**
 * Counts down to the next round and then calls `onAdvance` with it. Returns the seconds left, or null while
 * there is no round to move on to.
 */
export function useAutoAdvance(nextRound: MatchRoundDto | null, onAdvance: (round: MatchRoundDto) => void) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)

  useEffect(() => {
    if (!nextRound) return
    let remaining = AUTO_ADVANCE_SECONDS
    setSecondsLeft(remaining)
    const interval = setInterval(() => {
      remaining -= 1
      if (remaining > 0) {
        setSecondsLeft(remaining)
        return
      }
      clearInterval(interval)
      onAdvance(nextRound)
    }, 1000)
    return () => {
      clearInterval(interval)
      setSecondsLeft(null)
    }
    // Only a new round restarts the countdown, not a re-render that passes a new callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextRound])

  return secondsLeft
}
