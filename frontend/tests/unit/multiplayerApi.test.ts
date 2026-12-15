import { describe, expect, it } from 'vitest'
import { createGuestSession, getCurrentSession, joinLobby } from '../../src/multiplayer/api'
import { fakeBackend, json } from '../helpers'

describe('multiplayer API client', () => {
  it('sends the session token with every lobby request', async () => {
    const fetchMock = fakeBackend({ 'POST /api/lobbies/K7Q2XM/join': { id: 1 } })

    await joinLobby('secret-token', 'K7Q2XM')

    const headers = fetchMock.mock.calls[0][1]?.headers as Record<string, string>
    expect(headers.Authorization).toBe('Bearer secret-token')
  })

  it("shows the server's own explanation when it sends one", async () => {
    fakeBackend({
      'POST /api/lobbies/K7Q2XM/join': () => json(409, { title: 'Conflict', detail: 'The lobby is full.' }),
    })

    await expect(joinLobby('token', 'K7Q2XM')).rejects.toThrow('The lobby is full.')
  })

  it('shows an explanation sent as a plain JSON string without its quotes', async () => {
    fakeBackend({ 'POST /api/lobbies/K7Q2XM/join': () => json(404, 'Lobby not found') })

    await expect(joinLobby('token', 'K7Q2XM')).rejects.toThrow(/^Lobby not found$/)
  })

  it('falls back to the status when the error has no explanation', async () => {
    fakeBackend({ 'POST /api/guest-sessions': () => new Response('', { status: 500, statusText: 'Server Error' }) })

    await expect(createGuestSession('ace')).rejects.toThrow('500 Server Error')
  })

  it('treats "no current lobby" as nothing to resume, not as an error', async () => {
    fakeBackend({ 'GET /api/lobbies/current': () => json(404, { title: 'Not Found' }) })

    await expect(getCurrentSession('token')).resolves.toBeNull()
  })
})
