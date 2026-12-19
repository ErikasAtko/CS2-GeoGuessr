import { vi } from 'vitest'
import type { GameDto, GameSummaryDto, GuessResultDto, MapDto, RoundSummaryDto } from '../src/types'

/** A fetch Response with a JSON body, like the backend sends. */
export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    headers: { 'Content-Type': 'application/json' },
  })
}

type Reply = unknown | ((request: { url: URL; init?: RequestInit }) => Response | Promise<Response>)

/**
 * Replaces fetch with a fake backend: each key is "METHOD /path" (no query string), each value
 * is the JSON to answer with, or a function for anything else (an error status, a dropped
 * connection). A request with no route fails the test loudly instead of hanging.
 */
export function fakeBackend(routes: Record<string, Reply>) {
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input))
    const key = `${init?.method ?? 'GET'} ${url.pathname}`
    if (!(key in routes)) throw new Error(`No fake route for ${key}`)
    const reply = routes[key]
    return typeof reply === 'function' ? reply({ url, init }) : json(200, reply)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** The parsed JSON body of the nth call to the fake backend. */
export function bodyOf(fetchMock: ReturnType<typeof fakeBackend>, call: number) {
  return JSON.parse(String(fetchMock.mock.calls[call][1]?.body))
}

/** Clicking a radar at a fraction of its size: jsdom has no layout, so the radar is given a 100x100 box. */
export function radarBox(element: Element) {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100))
}

export const dust2: MapDto = {
  id: 1,
  code: 'de_dust2',
  displayName: 'Dust II',
  minimapUrl: '/images/maps/de_dust2.png',
  locationCount: 10,
}
export const mirage: MapDto = {
  id: 2,
  code: 'de_mirage',
  displayName: 'Mirage',
  minimapUrl: '/images/maps/de_mirage.png',
  locationCount: 10,
}

export function gameOn(map: MapDto, rounds: number): GameDto {
  return {
    mapCodes: [map.code],
    rounds: Array.from({ length: rounds }, (_, i) => ({
      locationId: 100 + i,
      mapCode: map.code,
      minimapUrl: map.minimapUrl,
      imageUrl: `/images/${map.code}/000${i + 1}.jpg`,
    })),
  }
}

export function guessResult(score: number, overrides: Partial<GuessResultDto> = {}): GuessResultDto {
  return {
    actualX: 0.5,
    actualY: 0.5,
    actualFloor: 0,
    guessFloor: 0,
    distanceUnits: 120.4,
    score,
    maxScore: 5000,
    tier: 'Great',
    ...overrides,
  }
}

export function summaryRound(roundNumber: number, overrides: Partial<RoundSummaryDto> = {}): RoundSummaryDto {
  return {
    roundNumber,
    imageUrl: `/images/de_dust2/000${roundNumber}.jpg`,
    distanceUnits: 100 * roundNumber,
    score: 5000 - 1000 * roundNumber,
    tier: 'Good',
    guessX: 0.1 * roundNumber,
    guessY: 0.1 * roundNumber,
    actualX: 0.5,
    actualY: 0.5,
    guessFloor: 0,
    actualFloor: 0,
    mapCode: dust2.code,
    minimapUrl: dust2.minimapUrl,
    ...overrides,
  }
}

export function summaryOf(rounds: RoundSummaryDto[]): GameSummaryDto {
  const totalScore = rounds.reduce((sum, round) => sum + round.score, 0)
  return { totalScore, maxPossibleScore: rounds.length * 5000, averageScore: totalScore / rounds.length, rounds }
}
