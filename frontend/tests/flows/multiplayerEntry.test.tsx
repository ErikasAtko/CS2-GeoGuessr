import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import type { MatchSummaryDto, RoundCompletedDto, StartMatchResultDto } from '../../src/multiplayer/types'
import { fakeBackend, json } from '../helpers'

// Getting from the home screen into multiplayer, through the real App. Only the backend and the
// SignalR hub are faked. The lobby screen itself is about to be redesigned, so these tests use
// as little of its markup as they can: if they break after the redesign, update the queries,
// not what the tests check.
const hub = vi.hoisted(() => ({ handlers: new Map<string, (dto: unknown) => void>(), stop: vi.fn() }))

vi.mock('../../src/multiplayer/connection', () => ({
  createConnection: () => ({
    on: (event: string, handler: (dto: unknown) => void) => hub.handlers.set(event, handler),
    stop: hub.stop,
  }),
  joinLobbyGroup: vi.fn().mockResolvedValue(undefined),
}))

const ace = { playerId: 1, nickname: 'ace', token: 'token-1' }
const lobby = {
  id: 7,
  joinCode: 'K7Q2XM',
  status: 'Waiting',
  mapCodes: [],
  roundCount: 5,
  maxPlayers: 8,
  members: [
    { playerId: 2, nickname: 'bob', isReady: true, isHost: true },
    { playerId: 1, nickname: 'ace', isReady: true, isHost: false },
  ],
}

describe('entering multiplayer from the home screen', () => {
  it('joins the lobby from the home screen code as soon as the player has a nickname', async () => {
    const fetchMock = fakeBackend({
      'GET /api/maps': [],
      'POST /api/guest-sessions': ace,
      'GET /api/lobbies/current': () => json(404, {}),
      'POST /api/lobbies/K7Q2XM/join': lobby,
    })
    render(<App />)

    fireEvent.change(screen.getByLabelText('Got a lobby code?'), { target: { value: 'k7q-2xm' } })
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))
    fireEvent.change(await screen.findByLabelText('Nickname'), { target: { value: 'ace' } })
    fireEvent.click(screen.getByRole('button', { name: 'Play as guest' }))

    expect(await screen.findByRole('heading', { name: "bob's lobby" })).toBeTruthy()
    const joins = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/join'))
    expect(joins).toHaveLength(1)
  })

  it('creates the lobby straight after the nickname when the player clicks Create a lobby', async () => {
    const fetchMock = fakeBackend({
      'GET /api/maps': [],
      'POST /api/guest-sessions': ace,
      'GET /api/lobbies/current': () => json(404, {}),
      'POST /api/lobbies': lobby,
    })
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))
    fireEvent.change(await screen.findByLabelText('Nickname'), { target: { value: 'ace' } })
    fireEvent.click(screen.getByRole('button', { name: 'Play as guest' }))

    expect(await screen.findByRole('heading', { name: "bob's lobby" })).toBeTruthy()
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/api/lobbies'))).toHaveLength(1)
  })

  it('reopens multiplayer after a reload of a tab that was in multiplayer', async () => {
    sessionStorage.setItem('cs2geo.guest', JSON.stringify(ace))
    let inLobby = false
    fakeBackend({
      'GET /api/maps': [],
      'GET /api/lobbies/current': () => (inLobby ? json(200, { lobby, match: null }) : json(404, {})),
      'POST /api/lobbies': () => {
        inLobby = true
        return json(200, lobby)
      },
    })
    const first = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))
    await screen.findByRole('heading', { name: "bob's lobby" })
    first.unmount()

    render(<App />)

    expect(await screen.findByRole('heading', { name: "bob's lobby" })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Where was this taken?' })).toBeNull()
  })

  it('stays on the home screen when the player cancels the nickname dialog', async () => {
    const fetchMock = fakeBackend({})
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Play multiplayer' }))
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Where was this taken?' })).toBeTruthy()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not enter multiplayer when the nickname is accepted after the player cancelled', async () => {
    let answerGuest = () => {}
    const fetchMock = fakeBackend({
      'POST /api/guest-sessions': () =>
        new Promise<Response>((resolve) => {
          answerGuest = () => resolve(json(200, ace))
        }),
    })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))
    fireEvent.change(await screen.findByLabelText('Nickname'), { target: { value: 'ace' } })
    fireEvent.click(screen.getByRole('button', { name: 'Play as guest' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    await act(async () => answerGuest())

    expect(screen.getByRole('heading', { name: 'Where was this taken?' })).toBeTruthy()
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/api/lobbies'))).toHaveLength(0)
  })

  it('shows the guest nickname on the home screen once the tab has played multiplayer', async () => {
    fakeBackend({
      'GET /api/maps': [],
      'POST /api/guest-sessions': ace,
      'GET /api/lobbies/current': () => json(404, {}),
      'POST /api/lobbies': lobby,
      'POST /api/lobbies/K7Q2XM/leave': () => new Response(null, { status: 204 }),
    })
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))
    fireEvent.change(await screen.findByLabelText('Nickname'), { target: { value: 'ace' } })
    fireEvent.click(screen.getByRole('button', { name: 'Play as guest' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Leave lobby' }))

    expect(await screen.findByText('AC')).toBeTruthy()
  })

  it('leaves the lobby when the player goes back to the home screen, and stays there after a reload', async () => {
    sessionStorage.setItem('cs2geo.guest', JSON.stringify(ace))
    const fetchMock = fakeBackend({
      'GET /api/maps': [],
      'GET /api/lobbies/current': { lobby, match: null },
      'POST /api/lobbies/K7Q2XM/leave': () => new Response(null, { status: 204 }),
    })
    sessionStorage.setItem('cs2geo.mode', 'multiplayer')
    const first = render(<App />)
    await screen.findByRole('heading', { name: "bob's lobby" })

    fireEvent.click(screen.getByRole('button', { name: 'Leave lobby' }))

    expect(await screen.findByRole('heading', { name: 'Where was this taken?' })).toBeTruthy()
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/leave'))).toHaveLength(1)

    first.unmount()
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Where was this taken?' })).toBeTruthy()
  })

  it('goes back to the home screen even when leaving the lobby fails', async () => {
    sessionStorage.setItem('cs2geo.guest', JSON.stringify(ace))
    fakeBackend({
      'GET /api/maps': [],
      'GET /api/lobbies/current': { lobby, match: null },
      'POST /api/lobbies/K7Q2XM/leave': () => Promise.reject(new TypeError('Failed to fetch')),
    })
    sessionStorage.setItem('cs2geo.mode', 'multiplayer')
    render(<App />)
    await screen.findByRole('heading', { name: "bob's lobby" })

    fireEvent.click(screen.getByRole('button', { name: 'Leave lobby' }))

    expect(await screen.findByRole('heading', { name: 'Where was this taken?' })).toBeTruthy()
  })

  it('shows why a join failed on the home screen, and does not join that code again on Create a lobby', async () => {
    const fetchMock = fakeBackend({
      'GET /api/maps': [],
      'POST /api/guest-sessions': ace,
      'GET /api/lobbies/current': () => json(404, {}),
      'POST /api/lobbies/K7Q2XM/join': () => json(404, { detail: 'No lobby with that code.' }),
      'POST /api/lobbies': lobby,
    })
    render(<App />)
    fireEvent.change(screen.getByLabelText('Got a lobby code?'), { target: { value: 'K7Q2XM' } })
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))
    fireEvent.change(await screen.findByLabelText('Nickname'), { target: { value: 'ace' } })
    fireEvent.click(screen.getByRole('button', { name: 'Play as guest' }))

    expect((await screen.findByRole('alert')).textContent).toBe('No lobby with that code.')
    expect(screen.getByRole('heading', { name: 'Where was this taken?' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))
    await screen.findByRole('heading', { name: "bob's lobby" })

    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/join'))).toHaveLength(1)
  })

  it('offers no way back until the lobby the player asked for exists', async () => {
    sessionStorage.setItem('cs2geo.guest', JSON.stringify(ace))
    let answerCreate = () => {}
    fakeBackend({
      'GET /api/maps': [],
      'GET /api/lobbies/current': () => json(404, {}),
      'POST /api/lobbies': () =>
        new Promise<Response>((resolve) => {
          answerCreate = () => resolve(json(200, lobby))
        }),
    })
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Where was this taken?' })).toBeNull())
    expect(screen.queryByRole('button', { name: 'Back to modes' })).toBeNull()

    answerCreate()

    expect(await screen.findByRole('button', { name: 'Leave lobby' })).toBeTruthy()
  })

  const match: StartMatchResultDto = {
    matchId: 3,
    lobbyId: 7,
    totalRounds: 2,
    round: { roundNumber: 1, locationId: 101, mapCode: 'de_dust2', imageUrl: '/a.jpg', minimapUrl: '/m.png' },
    standings: [],
    guessedPlayerIds: [],
    roundTimeLeftMs: null,
    roundDurationMs: 60_000,
  }

  it('offers no way out in the middle of a match', async () => {
    sessionStorage.setItem('cs2geo.guest', JSON.stringify(ace))
    sessionStorage.setItem('cs2geo.mode', 'multiplayer')
    fakeBackend({ 'GET /api/maps': [], 'GET /api/lobbies/current': { lobby, match } })

    render(<App />)

    await screen.findByAltText('Minimap')
    expect(screen.queryByRole('button', { name: 'Back to modes' })).toBeNull()
  })

  it('quits a round result to the home screen without leaving the match', async () => {
    sessionStorage.setItem('cs2geo.guest', JSON.stringify(ace))
    sessionStorage.setItem('cs2geo.mode', 'multiplayer')
    const fetchMock = fakeBackend({ 'GET /api/maps': [], 'GET /api/lobbies/current': { lobby, match } })
    render(<App />)
    await screen.findByAltText('Minimap')
    const completed: RoundCompletedDto = {
      roundNumber: 1,
      actualX: 0.5,
      actualY: 0.5,
      actualFloor: 0,
      results: [],
      nextRound: null,
      nextRoundTimeLeftMs: null,
      standings: [],
      maxScore: 5000,
    }
    act(() => hub.handlers.get('RoundCompleted')!(completed))

    fireEvent.click(await screen.findByRole('button', { name: 'Quit' }))

    expect(await screen.findByRole('heading', { name: 'Where was this taken?' })).toBeTruthy()
    expect(hub.stop).toHaveBeenCalled()
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/leave'))).toHaveLength(0)
  })

  it('goes back to the lobby from the final standings when the host starts a rematch', async () => {
    sessionStorage.setItem('cs2geo.guest', JSON.stringify(ace))
    sessionStorage.setItem('cs2geo.mode', 'multiplayer')
    fakeBackend({
      'GET /api/maps': [],
      'GET /api/lobbies/current': { lobby, match },
    })
    render(<App />)
    await screen.findByAltText('Minimap')
    const summary: MatchSummaryDto = {
      standings: [{ playerId: 1, nickname: 'ace', totalScore: 4000, roundsWon: 1 }],
      rounds: [{ round: match.round, actualX: 0.5, actualY: 0.5, actualFloor: 0, results: [] }],
      maxPossibleScore: 5000,
    }
    act(() => hub.handlers.get('MatchFinished')!(summary))
    expect(await screen.findByRole('button', { name: 'Main menu' })).toBeTruthy()

    act(() => hub.handlers.get('LobbyUpdated')!(lobby))

    expect(await screen.findByRole('heading', { name: "bob's lobby" })).toBeTruthy()
  })
})
