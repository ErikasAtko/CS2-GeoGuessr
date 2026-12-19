import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../../src/App'
import { loadLastMatch } from '../../src/lastMatch'
import { dust2, fakeBackend, gameOn, guessResult, json, mirage, radarBox, summaryOf, summaryRound } from '../helpers'

// The whole singleplayer flow through the real App, with only the backend faked: every screen,
// the hook that drives them, and the API client together. The component tests check each screen
// alone; these check that the screens hand over to each other the way a player moves through them.

const summary = summaryOf([summaryRound(1, { score: 4000 }), summaryRound(2, { score: 3000 })])

function backend() {
  return fakeBackend({
    'GET /api/maps': [dust2, mirage],
    'GET /api/games/new': gameOn(dust2, 2),
    'POST /api/rounds/100/guess': guessResult(4000),
    'POST /api/rounds/101/guess': guessResult(3000),
    'POST /api/games/summary': summary,
  })
}

async function guessAt(x: number, y: number) {
  const radar = (await screen.findByAltText('Minimap')).parentElement!
  radarBox(radar)
  fireEvent.click(radar, { clientX: x, clientY: y })
  fireEvent.click(screen.getByRole('button', { name: 'Guess' }))
}

describe('singleplayer, from the home screen to the summary', () => {
  it('plays a whole game and saves it as the last match', async () => {
    const fetchMock = backend()
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Play' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Mirage' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))

    expect(await screen.findByText('1 / 2')).toBeTruthy()
    const newGame = fetchMock.mock.calls.find(([url]) => String(url).includes('/api/games/new'))!
    expect(new URL(String(newGame[0])).searchParams.get('maps')).toBe('de_dust2')
    await guessAt(20, 40)
    expect(await screen.findByRole('heading', { name: '4,000' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Next round' }))
    expect(await screen.findByText('2 / 2')).toBeTruthy()
    await guessAt(70, 10)

    fireEvent.click(await screen.findByRole('button', { name: 'See summary' }))

    expect(await screen.findByText('Game over · Dust II · 2 rounds')).toBeTruthy()
    const summaryCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/api/games/summary'))!
    expect(JSON.parse(String(summaryCall[1]?.body))).toEqual({
      guesses: [
        { locationId: 100, x: 0.2, y: 0.4, floor: 0 },
        { locationId: 101, x: 0.7, y: 0.1, floor: 0 },
      ],
    })
    expect(loadLastMatch()).toEqual({ summary, mapCodes: ['de_dust2'] })
  })

  it('shows the running total in the header while playing', async () => {
    backend()
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Play' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Start game' }))
    await guessAt(20, 40)
    fireEvent.click(await screen.findByRole('button', { name: 'Next round' }))

    const header = await screen.findByRole('banner')
    expect(within(header).getByText('Dust II')).toBeTruthy()
    expect(within(header).getByText('4,000')).toBeTruthy()
  })

  it('opens the last match from the home screen and plays the same map again', async () => {
    const fetchMock = backend()
    localStorage.setItem('cs2geo.lastMatch', JSON.stringify({ summary, mapCodes: ['de_mirage'] }))
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Last match' }))
    expect(await screen.findByText('Game over · Mirage · 2 rounds')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }))

    expect(await screen.findByText('1 / 2')).toBeTruthy()
    const newGame = fetchMock.mock.calls.find(([url]) => String(url).includes('/api/games/new'))!
    expect(new URL(String(newGame[0])).searchParams.get('maps')).toBe('de_mirage')
  })

  it('does not offer a last match saved in an older format', () => {
    backend()
    localStorage.setItem('cs2geo.lastMatch', JSON.stringify(summary))
    render(<App />)

    expect(screen.getByRole('button', { name: 'Last match' })).toHaveProperty('disabled', true)
  })

  it('plays a game on several maps again on the same maps', async () => {
    const fetchMock = backend()
    localStorage.setItem('cs2geo.lastMatch', JSON.stringify({ summary, mapCodes: ['de_dust2', 'de_mirage'] }))
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Last match' }))
    expect(await screen.findByText('Game over · Dust II · Mirage · 2 rounds')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }))

    await screen.findByText('1 / 2')
    const newGame = fetchMock.mock.calls.find(([url]) => String(url).includes('/api/games/new'))!
    expect(new URL(String(newGame[0])).searchParams.get('maps')).toBe('de_dust2,de_mirage')
  })

  it('goes back to the modes from the map choice and from the middle of a game', async () => {
    backend()
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Play' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Back to modes' }))
    expect(screen.getByRole('heading', { name: 'Where was this taken?' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Play' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Start game' }))
    await guessAt(20, 40)
    fireEvent.click(await screen.findByRole('button', { name: 'Quit' }))
    expect(screen.getByRole('heading', { name: 'Where was this taken?' })).toBeTruthy()
  })
})

// Lecture 11, "did it work?": a request that fails must say so and offer a way on, instead of the
// screen silently not changing.
describe('singleplayer when the backend fails', () => {
  async function onFirstRound(guessReply: Parameters<typeof fakeBackend>[0][string]) {
    const fetchMock = fakeBackend({
      'GET /api/maps': [dust2],
      'GET /api/games/new': gameOn(dust2, 2),
      'POST /api/rounds/100/guess': guessReply,
    })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Play' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Start game' }))
    await screen.findByText('1 / 2')
    return fetchMock
  }

  it('says the guess was not sent, keeps the pin, and sends it again on "Try again"', async () => {
    let calls = 0
    const fetchMock = await onFirstRound(() => (++calls === 1 ? json(500, {}) : json(200, guessResult(4000))))

    await guessAt(20, 40)

    expect((await screen.findByRole('alert')).textContent).toContain('could not send your guess')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { name: '4,000' })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
    const guesses = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/guess'))
    expect(guesses.map(([, init]) => JSON.parse(String(init?.body)))).toEqual([
      { x: 0.2, y: 0.4, floor: 0 },
      { x: 0.2, y: 0.4, floor: 0 },
    ])
  })

  it('tells a lost connection apart from a server error', async () => {
    await onFirstRound(() => Promise.reject(new TypeError('Failed to fetch')))

    await guessAt(20, 40)

    expect((await screen.findByRole('alert')).textContent).toContain('Could not reach the server')
  })

  it('sends one guess however fast Guess is clicked', async () => {
    const fetchMock = await onFirstRound(guessResult(4000))

    await guessAt(20, 40)
    fireEvent.click(screen.getByRole('button', { name: 'Guess' }))
    await screen.findByRole('heading', { name: '4,000' })

    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/guess'))).toHaveLength(1)
  })

  it('says the maps could not be loaded and loads them on "Try again"', async () => {
    let calls = 0
    fakeBackend({ 'GET /api/maps': () => (++calls === 1 ? json(503, {}) : json(200, [dust2])) })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Play' }))

    expect((await screen.findByRole('alert')).textContent).toContain('could not load the maps')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('All 5 rounds on Dust II')).toBeTruthy()
  })
})
