import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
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
    fireEvent.click(await screen.findByRole('button', { name: 'Start game' }))

    expect(await screen.findByText('1 / 2')).toBeTruthy()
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
        { locationId: 100, x: 0.2, y: 0.4 },
        { locationId: 101, x: 0.7, y: 0.1 },
      ],
    })
    expect(loadLastMatch()).toEqual({ summary, mapChoice: { kind: 'map', code: 'de_dust2' } })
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
    localStorage.setItem('cs2geo.lastMatch', JSON.stringify({ summary, mapChoice: { kind: 'map', code: 'de_mirage' } }))
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Last match' }))
    expect(await screen.findByText('Game over · Mirage · 2 rounds')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }))

    expect(await screen.findByText('1 / 2')).toBeTruthy()
    const newGame = fetchMock.mock.calls.find(([url]) => String(url).includes('/api/games/new'))!
    expect(new URL(String(newGame[0])).searchParams.get('map')).toBe('de_mirage')
  })

  it('does not offer a last match saved in an older format', () => {
    backend()
    localStorage.setItem('cs2geo.lastMatch', JSON.stringify(summary))
    render(<App />)

    expect(screen.getByRole('button', { name: 'Last match' })).toHaveProperty('disabled', true)
  })

  it('plays an "Any map" game again without a map', async () => {
    const fetchMock = backend()
    localStorage.setItem('cs2geo.lastMatch', JSON.stringify({ summary, mapChoice: { kind: 'any' } }))
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Last match' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Play again' }))

    await screen.findByText('1 / 2')
    const newGame = fetchMock.mock.calls.find(([url]) => String(url).includes('/api/games/new'))!
    expect(new URL(String(newGame[0])).searchParams.has('map')).toBe(false)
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

  // Today a failed request is only logged to the console, so the player sees nothing happen.
  // Lecture 11's "did it work?" fix would show a message here: change this test to expect it.
  it('stays on the round when the guess cannot be sent', async () => {
    fakeBackend({
      'GET /api/maps': [dust2],
      'GET /api/games/new': gameOn(dust2, 2),
      'POST /api/rounds/100/guess': () => json(500, { title: 'Server Error' }),
    })
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Play' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Start game' }))
    await guessAt(20, 40)

    await screen.findByText('1 / 2')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.queryByRole('button', { name: 'Next round' })).toBeNull()
    expect(consoleError).toHaveBeenCalledOnce()
  })
})
