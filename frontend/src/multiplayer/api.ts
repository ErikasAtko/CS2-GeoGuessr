import { ApiError, request } from '../api'
import type { FloorPin } from '../types'
import type {
  CurrentSessionDto,
  GuestSessionDto,
  LobbyDto,
  MatchSummaryDto,
  StartMatchResultDto,
  SubmitGuessAckDto,
} from './types'

export function createGuestSession(nickname: string) {
  return request<GuestSessionDto>('/api/guest-sessions', {
    method: 'POST',
    body: JSON.stringify({ nickname }),
  })
}

// Not just `request`: a reloaded page with no active lobby is the normal case, not an error, so a
// 404 here resolves to null instead of throwing.
export async function getCurrentSession(token: string): Promise<CurrentSessionDto | null> {
  try {
    return await request<CurrentSessionDto>('/api/lobbies/current', undefined, token)
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null
    throw e
  }
}

export function createLobby(token: string, mapCode: string | null, roundCount: number) {
  return request<LobbyDto>('/api/lobbies', { method: 'POST', body: JSON.stringify({ mapCode, roundCount }) }, token)
}

export function joinLobby(token: string, joinCode: string) {
  return request<LobbyDto>(`/api/lobbies/${joinCode}/join`, { method: 'POST' }, token)
}

export function leaveLobby(token: string, joinCode: string) {
  return request<void>(`/api/lobbies/${joinCode}/leave`, { method: 'POST' }, token)
}

export function setReady(token: string, joinCode: string, ready: boolean) {
  return request<LobbyDto>(`/api/lobbies/${joinCode}/ready`, { method: 'POST', body: JSON.stringify({ ready }) }, token)
}

export function reopenLobby(token: string, joinCode: string) {
  return request<LobbyDto>(`/api/lobbies/${joinCode}/reopen`, { method: 'POST' }, token)
}

export function changeLobbyMaps(token: string, joinCode: string, mapCodes: string[]) {
  return request<LobbyDto>(
    `/api/lobbies/${joinCode}/maps`,
    { method: 'PUT', body: JSON.stringify({ mapCodes }) },
    token,
  )
}

export function startMatch(token: string, joinCode: string) {
  return request<StartMatchResultDto>(
    '/api/matches/start',
    { method: 'POST', body: JSON.stringify({ joinCode }) },
    token,
  )
}

export function getMatchSummary(token: string, matchId: number) {
  return request<MatchSummaryDto>(`/api/matches/${matchId}/summary`, undefined, token)
}

export function submitMatchGuess(token: string, matchId: number, roundNumber: number, pin: FloorPin) {
  return request<SubmitGuessAckDto>(
    `/api/matches/${matchId}/guess`,
    { method: 'POST', body: JSON.stringify({ roundNumber, x: pin.x, y: pin.y, floor: pin.floor }) },
    token,
  )
}
