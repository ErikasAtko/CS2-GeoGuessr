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
    fireEvent.change(await screen.findByPlaceholderText('Nickname'), { target: { value: 'ace' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByRole('heading', { name: 'Lobby K7Q2XM' })).toBeTruthy()
    const joins = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/join'))
    expect(joins).toHaveLength(1)
  })

  it('reopens multiplayer after a reload when this tab already has a guest identity', async () => {
    sessionStorage.setItem('cs2geo.guest', JSON.stringify(ace))
    fakeBackend({ 'GET /api/maps': [], 'GET /api/lobbies/current': { lobby, match: null } })

    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Lobby K7Q2XM' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Where was this taken?' })).toBeNull()
  })
})
