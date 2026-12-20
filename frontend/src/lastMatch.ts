import { isMapCodeList } from './mapPicks'
import type { GameSummaryDto, RoundSummaryDto } from './types'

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
 * counts as no last match, so the screens never have to cope with half a summary. The one exception is a
 * match saved before rounds had floors: every map had one floor then, so its rounds are on the upper floor.
 */
export function loadLastMatch(): FinishedMatch | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    const saved = JSON.parse(raw) as Partial<FinishedMatch> | null
    return isFinishedMatch(saved) ? withFloors(saved) : null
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
      (round) =>
        typeof round.mapCode === 'string' &&
        round.mapCode !== '' &&
        (round.actualFloor === undefined || typeof round.actualFloor === 'number'),
    ) &&
    isMapCodeList(saved?.mapCodes)
  )
}

const UPPER_FLOOR = 0

function withFloors(match: FinishedMatch): FinishedMatch {
  const rounds = match.summary.rounds.map((round: Partial<RoundSummaryDto> & RoundSummaryDto): RoundSummaryDto => ({
    ...round,
    actualFloor: round.actualFloor ?? UPPER_FLOOR,
    guessFloor: round.guessFloor ?? (round.guessX === null ? null : UPPER_FLOOR),
  }))
  return { ...match, summary: { ...match.summary, rounds } }
}
