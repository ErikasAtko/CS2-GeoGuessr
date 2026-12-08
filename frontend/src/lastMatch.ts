import type { GameSummaryDto } from './types'

const STORAGE_KEY = 'cs2geo.lastMatch'

export function saveLastMatch(summary: GameSummaryDto) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(summary))
}

export function loadLastMatch(): GameSummaryDto | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    const saved = JSON.parse(raw) as GameSummaryDto | { summary: GameSummaryDto }
    return 'summary' in saved ? saved.summary : saved
  } catch {
    return null
  }
}
