import type { GameDto, GameSummaryDto, GuessResultDto, MapDto, RoundGuessDto } from './types'

export const BASE_URL = 'http://localhost:5080'

/** How many rounds a singleplayer game has. The screens that describe a game read it from here. */
export const ROUNDS_PER_GAME = 5

export function assetUrl(path: string) {
  return `${BASE_URL}${path}`
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return res.json() as Promise<T>
}

export function getMaps() {
  return request<MapDto[]>('/api/maps')
}

export function startGame(mapCode?: string, rounds = ROUNDS_PER_GAME) {
  const params = new URLSearchParams({ rounds: String(rounds) })
  if (mapCode) params.set('map', mapCode)
  return request<GameDto>(`/api/games/new?${params}`)
}

export function getSummary(guesses: RoundGuessDto[]) {
  return request<GameSummaryDto>('/api/games/summary', {
    method: 'POST',
    body: JSON.stringify({ guesses }),
  })
}

export function submitGuess(locationId: number, x: number, y: number) {
  return request<GuessResultDto>(`/api/rounds/${locationId}/guess`, {
    method: 'POST',
    body: JSON.stringify({ x, y }),
  })
}
