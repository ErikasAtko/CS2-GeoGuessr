import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { fakeBackend, json } from '../helpers'

// Getting from the home screen into multiplayer, through the real App. Only the backend and the
// SignalR hub are faked. The lobby screen itself is about to be redesigned, so these tests use
// as little of its markup as they can: if they break after the redesign, update the queries,
// not what the tests check.
vi.mock('../../src/multiplayer/connection', () => ({
  createConnection: () => ({ on: vi.fn(), stop: vi.fn() }),
  joinLobbyGroup: vi.fn().mockResolvedValue(undefined),
}))

const ace = { playerId: 1, nickname: 'ace', token: 'token-1' }
const lobby = {
  id: 7,
  joinCode: 'K7Q2XM',
  status: 'Waiting',
  mapCode: null,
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
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByRole('heading', { name: 'Lobby K7Q2XM' })).toBeTruthy()
    const joins = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/join'))
    expect(joins).toHaveLength(1)
  })

  it('reopens multiplayer after a reload of a tab that was in multiplayer', async () => {
    sessionStorage.setItem('cs2geo.guest', JSON.stringify(ace))
    fakeBackend({ 'GET /api/maps': [], 'GET /api/lobbies/current': { lobby, match: null } })
    const first = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))
    await screen.findByRole('heading', { name: 'Lobby K7Q2XM' })
    first.unmount()

    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Lobby K7Q2XM' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Where was this taken?' })).toBeNull()
  })

  it('goes back to the home screen from multiplayer, and stays there after a reload', async () => {
    fakeBackend({ 'GET /api/maps': [] })
    const first = render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Back to modes' }))
    expect(screen.getByRole('heading', { name: 'Where was this taken?' })).toBeTruthy()

    first.unmount()
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Where was this taken?' })).toBeTruthy()
  })

  it('shows the guest nickname on the home screen once the tab has played multiplayer', async () => {
    fakeBackend({
      'GET /api/maps': [],
      'POST /api/guest-sessions': ace,
      'GET /api/lobbies/current': () => json(404, {}),
    })
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))
    fireEvent.change(await screen.findByLabelText('Nickname'), { target: { value: 'ace' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Create lobby' }))
    fireEvent.click(screen.getByRole('button', { name: 'Back to modes' }))

    expect(screen.getByText('AC')).toBeTruthy()
  })

  it('leaves the lobby when the player goes back to the home screen', async () => {
    sessionStorage.setItem('cs2geo.guest', JSON.stringify(ace))
    const fetchMock = fakeBackend({
      'GET /api/maps': [],
      'GET /api/lobbies/current': { lobby, match: null },
      'POST /api/lobbies/K7Q2XM/leave': () => new Response(null, { status: 204 }),
    })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))
    await screen.findByRole('heading', { name: 'Lobby K7Q2XM' })

    fireEvent.click(screen.getByRole('button', { name: 'Back to modes' }))

    expect(await screen.findByRole('heading', { name: 'Where was this taken?' })).toBeTruthy()
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/leave'))).toHaveLength(1)
  })

  it('goes back to the home screen even when leaving the lobby fails', async () => {
    sessionStorage.setItem('cs2geo.guest', JSON.stringify(ace))
    fakeBackend({
      'GET /api/maps': [],
      'GET /api/lobbies/current': { lobby, match: null },
      'POST /api/lobbies/K7Q2XM/leave': () => Promise.reject(new TypeError('Failed to fetch')),
    })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))
    await screen.findByRole('heading', { name: 'Lobby K7Q2XM' })

    fireEvent.click(screen.getByRole('button', { name: 'Back to modes' }))

    expect(await screen.findByRole('heading', { name: 'Where was this taken?' })).toBeTruthy()
  })

  it('does not join the old code again when multiplayer is opened a second time', async () => {
    const fetchMock = fakeBackend({
      'GET /api/maps': [],
      'POST /api/guest-sessions': ace,
      'GET /api/lobbies/current': () => json(404, {}),
      'POST /api/lobbies/K7Q2XM/join': () => json(404, { detail: 'No lobby with that code.' }),
    })
    render(<App />)
    fireEvent.change(screen.getByLabelText('Got a lobby code?'), { target: { value: 'K7Q2XM' } })
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))
    fireEvent.change(await screen.findByLabelText('Nickname'), { target: { value: 'ace' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByText(/No lobby with that code/)

    fireEvent.click(screen.getByRole('button', { name: 'Back to modes' }))
    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))
    await screen.findByRole('button', { name: 'Create lobby' })

    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/join'))).toHaveLength(1)
  })

  it('offers no way out in the middle of a match', async () => {
    sessionStorage.setItem('cs2geo.guest', JSON.stringify(ace))
    sessionStorage.setItem('cs2geo.mode', 'multiplayer')
    const match = {
      matchId: 3,
      lobbyId: 7,
      totalRounds: 2,
      round: { roundNumber: 1, locationId: 101, imageUrl: '/a.jpg', minimapUrl: '/m.png' },
    }
    fakeBackend({ 'GET /api/maps': [], 'GET /api/lobbies/current': { lobby, match } })

    render(<App />)

    await screen.findByAltText('Minimap')
    expect(screen.queryByRole('button', { name: 'Back to modes' })).toBeNull()
  })
})
