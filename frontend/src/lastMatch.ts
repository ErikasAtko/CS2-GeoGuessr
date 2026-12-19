import { isMapCodeList } from './mapPicks'
import type { GameSummaryDto } from './types'

const STORAGE_KEY = 'cs2geo.lastMatch'

export interface FinishedMatch {
  summary: GameSummaryDto
  mapCodes: string[]
}

export function saveLastMatch(match: FinishedMatch) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(match))
}

/**
 * The match saved by the last finished game in this browser, or null. Anything that isn't a whole
 * match as saveLastMatch writes it (an older format, a half-written entry, someone editing storage)
 * counts as no last match, so the screens never have to cope with half a summary.
 */
export function loadLastMatch(): FinishedMatch | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    const saved = JSON.parse(raw) as Partial<FinishedMatch> | null
    return isFinishedMatch(saved) ? saved : null
  } catch {
    return null
  }
}

function isFinishedMatch(saved: Partial<FinishedMatch> | null): saved is FinishedMatch {
  const rounds = saved?.summary?.rounds
  return (
    Array.isArray(rounds) &&
    rounds.length > 0 &&
    rounds.every(
      (round) => typeof round.mapCode === 'string' && round.mapCode !== '' && typeof round.actualFloor === 'number',
    ) &&
    isMapCodeList(saved?.mapCodes)
  )
}
