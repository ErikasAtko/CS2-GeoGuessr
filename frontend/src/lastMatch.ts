import type { FinishedRound } from './hooks/useGame'
import type { GameSummaryDto } from './types'

const STORAGE_KEY = 'cs2geo.lastMatch'

export interface FinishedMatch {
  summary: GameSummaryDto
  finishedRounds: FinishedRound[]
  mapCode: string | null
  mapName: string | null
}

export function saveLastMatch(match: FinishedMatch) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(match))
}

export function loadLastMatch(): FinishedMatch | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    const saved = JSON.parse(raw) as FinishedMatch | GameSummaryDto
    if ('summary' in saved) return saved
    return { summary: saved, finishedRounds: [], mapCode: null, mapName: null }
  } catch {
    return null
  }
}
