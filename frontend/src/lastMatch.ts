import type { MapChoice } from './mapChoice'
import type { GameSummaryDto } from './types'

const STORAGE_KEY = 'cs2geo.lastMatch'

export interface FinishedMatch {
  summary: GameSummaryDto
  mapChoice: MapChoice
}

export function saveLastMatch(match: FinishedMatch) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(match))
}

export function loadLastMatch(): FinishedMatch | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    const saved = JSON.parse(raw) as GameSummaryDto | { summary: GameSummaryDto; mapChoice?: MapChoice }
    if (!('summary' in saved)) return { summary: saved, mapChoice: { kind: 'unknown' } }
    return { summary: saved.summary, mapChoice: saved.mapChoice ?? { kind: 'unknown' } }
  } catch {
    return null
  }
}
