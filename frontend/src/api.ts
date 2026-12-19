import type {
  AccountDto,
  AuthSessionDto,
  GameDto,
  FloorPin,
  GameSummaryDto,
  GuessResultDto,
  MapDto,
  PlayerStatsDto,
  RoundGuessDto,
} from './types'

/** The backend's address from the build's configuration; a build without one would send every request nowhere. */
export function apiBaseUrl(env: { VITE_API_URL?: string } = import.meta.env) {
  if (!env.VITE_API_URL)
    throw new Error('VITE_API_URL is not set. Put the backend address in frontend/.env.development.')
  return env.VITE_API_URL
}

export const BASE_URL = apiBaseUrl()

/** How many rounds a singleplayer game has. The screens that describe a game read it from here. */
export const ROUNDS_PER_GAME = 5

export function assetUrl(path: string) {
  return `${BASE_URL}${path}`
}

/** The backend answered with an error status. No answer at all is fetch's own TypeError instead. */
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** The token is a guest's or an account's: the backend accepts both the same way. */
export async function request<T>(path: string, init?: RequestInit, token?: string): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch(`${BASE_URL}${path}`, { headers, ...init })
  if (!res.ok) throw new ApiError(res.status, await errorMessage(res))
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

// The backend explains an error either as a problem's "detail" or as a plain JSON string.
async function errorMessage(res: Response): Promise<string> {
  const text = await res.text().catch(() => '')
  const body = parseJson(text)
  const explanation = typeof body === 'string' ? body : (body as { detail?: unknown } | null)?.detail
  if (typeof explanation === 'string' && explanation) return explanation
  return (body === null && text) || `${res.status} ${res.statusText}`
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export function getMaps() {
  return request<MapDto[]>('/api/maps')
}

export function startGame(mapCodes: string[], rounds = ROUNDS_PER_GAME) {
  const params = new URLSearchParams({ rounds: String(rounds) })
  if (mapCodes.length > 0) params.set('maps', mapCodes.join(','))
  return request<GameDto>(`/api/games/new?${params}`)
}

export function getSummary(guesses: RoundGuessDto[]) {
  return request<GameSummaryDto>('/api/games/summary', {
    method: 'POST',
    body: JSON.stringify({ guesses }),
  })
}

export function submitGuess(locationId: number, pin: FloorPin | null) {
  return request<GuessResultDto>(`/api/rounds/${locationId}/guess`, {
    method: 'POST',
    body: JSON.stringify({ x: pin?.x ?? null, y: pin?.y ?? null, floor: pin?.floor }),
  })
}

export function register(email: string, username: string, password: string) {
  return request<AuthSessionDto>('/api/accounts/register', {
    method: 'POST',
    body: JSON.stringify({ email, username, password }),
  })
}

export function logIn(email: string, password: string) {
  return request<AuthSessionDto>('/api/accounts/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function logOut(token: string) {
  return request<void>('/api/accounts/logout', { method: 'POST' }, token)
}

export function getAccount(token: string) {
  return request<AccountDto>('/api/accounts/me', undefined, token)
}

export function getMyStats(token: string) {
  return request<PlayerStatsDto>('/api/players/me/stats', undefined, token)
}

export function getPlayerStats(playerId: number) {
  return request<PlayerStatsDto>(`/api/players/${playerId}/stats`)
}
