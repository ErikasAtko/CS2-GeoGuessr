import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { joinSession } from '../../src/sessionTabs'
import { fakeBackend, json } from '../helpers'

// Logging in and out through the real App. Only the backend and the SignalR hub are faked.
vi.mock('../../src/multiplayer/connection', () => ({
  createConnection: () => ({ on: vi.fn(), stop: vi.fn() }),
  joinLobbyGroup: vi.fn().mockResolvedValue(undefined),
}))

const session = {
  accountId: 5,
  playerId: 9,
  username: 'Ieva',
  email: 'ieva@example.com',
  token: 'account-token',
  expiresAt: '2027-01-10T00:00:00Z',
}
const guest = { playerId: 1, nickname: 'ace', token: 'guest-token' }
const noLobby = () => json(404, {})

function storeAccount() {
  localStorage.setItem('cs2geo.account', JSON.stringify(session))
}

function logInThroughDialog() {
  const dialog = within(screen.getByRole('dialog', { name: 'Log in' }))
  fireEvent.change(dialog.getByLabelText('Email'), { target: { value: session.email } })
  fireEvent.change(dialog.getByLabelText('Password'), { target: { value: 'hunter2-hunter2' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Log in' }))
}

/** The session token each request to a path carried. */
function tokensSentTo(fetchMock: ReturnType<typeof fakeBackend>, path: string) {
  return fetchMock.mock.calls
    .filter(([url]) => String(url).endsWith(path))
    .map(([, init]) => new Headers(init?.headers).get('Authorization'))
}

describe('accounts', () => {
  it('logs in from the home screen and stays logged in after a reload', async () => {
    fakeBackend({ 'POST /api/accounts/login': session, 'GET /api/accounts/me': {} })
    const first = render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Log in' }))
    logInThroughDialog()

    expect(await screen.findByText('Ieva')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    first.unmount()
    render(<App />)
    expect(screen.getByText('Ieva')).toBeTruthy()
  })

  it('creates an account and logs it in', async () => {
    fakeBackend({ 'POST /api/accounts/register': () => json(201, session) })
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Log in' }))
    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }))
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: session.email } })
    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'Ieva' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'hunter2-hunter2' } })
    fireEvent.change(screen.getByLabelText('Repeat password'), { target: { value: 'hunter2-hunter2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('button', { name: 'Log out' })).toBeTruthy()
  })

  it('logs out here and on the backend', async () => {
    storeAccount()
    const fetchMock = fakeBackend({
      'GET /api/accounts/me': {},
      'POST /api/accounts/logout': () => new Response(null, { status: 204 }),
    })
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Log out' }))

    expect(screen.getByRole('button', { name: 'Log in' })).toBeTruthy()
    expect(localStorage.getItem('cs2geo.account')).toBeNull()
    await waitFor(() => expect(tokensSentTo(fetchMock, '/logout')).toEqual(['Bearer account-token']))
  })

  it('logs out a player whose session has ended since the last visit', async () => {
    storeAccount()
    fakeBackend({ 'GET /api/accounts/me': () => json(401, {}) })

    render(<App />)

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeTruthy()
    expect(localStorage.getItem('cs2geo.account')).toBeNull()
  })

  it('keeps the player logged in when the server cannot be reached', async () => {
    storeAccount()
    const fetchMock = fakeBackend({ 'GET /api/accounts/me': () => Promise.reject(new TypeError('Failed to fetch')) })

    render(<App />)

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(screen.getByText('Ieva')).toBeTruthy()
  })

  it.each(['not json', 'null', '{"username":"Ieva"}'])('ignores a broken stored account: %s', (stored) => {
    localStorage.setItem('cs2geo.account', stored)

    render(<App />)

    expect(screen.getByRole('button', { name: 'Log in' })).toBeTruthy()
  })
})

describe('playing multiplayer with an account', () => {
  it('skips the nickname and plays as the account, even in a tab that was a guest before', async () => {
    storeAccount()
    sessionStorage.setItem('cs2geo.guest', JSON.stringify(guest))
    const lobby = {
      id: 7,
      joinCode: 'K7Q2XM',
      status: 'Waiting',
      mapCodes: [],
      roundCount: 5,
      maxPlayers: 8,
      members: [{ playerId: 9, nickname: 'Ieva', isReady: true, isHost: true }],
    }
    const fetchMock = fakeBackend({
      'GET /api/accounts/me': {},
      'GET /api/maps': [],
      'GET /api/lobbies/current': noLobby,
      'POST /api/lobbies': lobby,
    })
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))

    expect(await screen.findByRole('heading', { name: "Ieva's lobby" })).toBeTruthy()
    expect(tokensSentTo(fetchMock, '/current')).toEqual(['Bearer account-token'])
  })

  it('keeps a guest in their match after a reload, even if someone logged in from another tab', async () => {
    storeAccount()
    sessionStorage.setItem('cs2geo.guest', JSON.stringify(guest))
    sessionStorage.setItem('cs2geo.mode', 'multiplayer')
    const fetchMock = fakeBackend({ 'GET /api/accounts/me': {}, 'GET /api/lobbies/current': noLobby })

    render(<App />)

    await waitFor(() => expect(tokensSentTo(fetchMock, '/current')).toEqual(['Bearer guest-token']))
  })

  it('offers to log in when the nickname is refused, then goes straight into the lobby as the account', async () => {
    const lobby = {
      id: 7,
      joinCode: 'K7Q2XM',
      status: 'Waiting',
      mapCodes: [],
      roundCount: 5,
      maxPlayers: 8,
      members: [{ playerId: 9, nickname: 'Ieva', isReady: true, isHost: true }],
    }
    const fetchMock = fakeBackend({
      'POST /api/guest-sessions': () => json(409, 'Nickname belongs to a registered player'),
      'POST /api/accounts/login': session,
      'GET /api/maps': [],
      'GET /api/lobbies/current': noLobby,
      'POST /api/lobbies': lobby,
    })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))
    fireEvent.change(await screen.findByLabelText('Nickname'), { target: { value: 'Ieva' } })
    fireEvent.click(screen.getByRole('button', { name: 'Play as guest' }))
    const guestDialog = within(screen.getByRole('dialog', { name: 'Play multiplayer' }))
    expect((await guestDialog.findByRole('alert')).textContent).toBe('Nickname belongs to a registered player')

    fireEvent.click(guestDialog.getByRole('button', { name: 'Log in' }))
    logInThroughDialog()

    expect(await screen.findByRole('heading', { name: "Ieva's lobby" })).toBeTruthy()
    expect(tokensSentTo(fetchMock, '/current')).toEqual(['Bearer account-token'])
  })
})

// Solo testing depends on this: two tabs of one browser as two different accounts.
describe('several tabs', () => {
  const jonas = { ...session, accountId: 6, playerId: 10, username: 'Jonas', token: 'jonas-token' }

  // jsdom has no Web Locks. Enough of them for sessionTabs: any number of tabs share a lock, and
  // asking with ifAvailable says whether someone still holds it.
  beforeEach(() => {
    const holders = new Map<string, number>()
    const request = async (
      name: string,
      options: { ifAvailable?: boolean },
      callback: (lock: object | null) => unknown,
    ) => {
      if (options.ifAvailable) return callback(holders.get(name) ? null : {})
      holders.set(name, (holders.get(name) ?? 0) + 1)
      await callback({})
      holders.set(name, holders.get(name)! - 1)
    }
    Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true })
  })

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'locks')
  })

  it('logs out only this tab while another one still uses the session', async () => {
    storeAccount()
    const otherTab = joinSession(session.token)
    const fetchMock = fakeBackend({
      'GET /api/accounts/me': {},
      'POST /api/accounts/logout': () => new Response(null, { status: 204 }),
    })
    const first = render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
    expect(screen.getByRole('button', { name: 'Log in' })).toBeTruthy()
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(tokensSentTo(fetchMock, '/logout')).toEqual([])
    first.unmount()

    otherTab.leave()
    storeAccount()
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
    await waitFor(() => expect(tokensSentTo(fetchMock, '/logout')).toEqual(['Bearer account-token']))
  })

  it('stays the same account after a reload when another tab has logged in to a different one', () => {
    storeAccount()
    fakeBackend({ 'GET /api/accounts/me': {} })
    const first = render(<App />)
    localStorage.setItem('cs2geo.account', JSON.stringify(jonas))
    first.unmount()

    render(<App />)

    expect(screen.getByText('Ieva')).toBeTruthy()
  })

  it("logging out keeps another tab's account remembered for the next visit", () => {
    sessionStorage.setItem('cs2geo.account', JSON.stringify(session))
    localStorage.setItem('cs2geo.account', JSON.stringify(jonas))
    fakeBackend({ 'GET /api/accounts/me': {}, 'POST /api/accounts/logout': () => new Response(null, { status: 204 }) })
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Log out' }))

    expect(sessionStorage.getItem('cs2geo.account')).toBeNull()
    expect(localStorage.getItem('cs2geo.account')).toContain('jonas-token')
  })
})
