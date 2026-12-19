import { describe, expect, it } from 'vitest'
import { apiBaseUrl, assetUrl, getSummary, startGame, submitGuess } from '../../src/api'
import { bodyOf, fakeBackend, gameOn, guessResult, dust2, json } from '../helpers'

describe('singleplayer API client', () => {
  it('asks for a new game on the picked maps', async () => {
    const fetchMock = fakeBackend({ 'GET /api/games/new': gameOn(dust2, 5) })

    await startGame(['de_dust2', 'de_mirage'])

    const url = new URL(String(fetchMock.mock.calls[0][0]))
    expect(url.searchParams.get('maps')).toBe('de_dust2,de_mirage')
    expect(url.searchParams.get('rounds')).toBe('5')
  })

  it('leaves the maps out when none are given', async () => {
    const fetchMock = fakeBackend({ 'GET /api/games/new': gameOn(dust2, 5) })

    await startGame([], 3)

    const url = new URL(String(fetchMock.mock.calls[0][0]))
    expect(url.searchParams.has('maps')).toBe(false)
    expect(url.searchParams.get('rounds')).toBe('3')
  })

  it('posts the guess to its location', async () => {
    const fetchMock = fakeBackend({ 'POST /api/rounds/42/guess': guessResult(4200) })

    const result = await submitGuess(42, { x: 0.25, y: 0.75, floor: 1 })

    expect(result.score).toBe(4200)
    expect(bodyOf(fetchMock, 0)).toEqual({ x: 0.25, y: 0.75, floor: 1 })
  })

  it('posts a round where the time ran out without coordinates', async () => {
    const fetchMock = fakeBackend({ 'POST /api/rounds/42/guess': guessResult(0) })

    await submitGuess(42, null)

    expect(bodyOf(fetchMock, 0)).toEqual({ x: null, y: null })
  })

  it('posts every guess for the summary', async () => {
    const fetchMock = fakeBackend({ 'POST /api/games/summary': {} })

    await getSummary([{ locationId: 1, x: 0.1, y: 0.2, floor: 1 }])

    expect(bodyOf(fetchMock, 0)).toEqual({ guesses: [{ locationId: 1, x: 0.1, y: 0.2, floor: 1 }] })
  })

  it('turns an error status into a rejected promise', async () => {
    fakeBackend({ 'POST /api/rounds/42/guess': () => json(404, { title: 'Not Found' }) })

    await expect(submitGuess(42, { x: 0.5, y: 0.5, floor: 0 })).rejects.toThrow('404')
  })

  it('points asset paths at the backend', () => {
    expect(assetUrl('/images/maps/de_dust2.png')).toBe('http://localhost:5080/images/maps/de_dust2.png')
  })

  it('refuses to start without a backend address in the configuration', () => {
    expect(() => apiBaseUrl({})).toThrow('VITE_API_URL is not set')
  })
})
