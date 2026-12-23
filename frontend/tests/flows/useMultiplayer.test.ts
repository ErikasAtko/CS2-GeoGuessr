import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LobbyDto, RoundCompletedDto, StartMatchResultDto } from '../../src/multiplayer/types'
import { useMultiplayer } from '../../src/multiplayer/useMultiplayer'
import { fakeBackend, json } from '../helpers'

// The SignalR hub is replaced by a fake that remembers the handlers the hook registers, so a test
// can "broadcast" an event the way the server would. The REST calls go to the fake backend.
// These test the hook's logic, not the multiplayer screens, which are about to be redesigned.
const hub = vi.hoisted(() => ({
  handlers: new Map<string, (dto: unknown) => void>(),
  joinLobbyGroup: vi.fn(),
  stop: vi.fn(),
}))

vi.mock('../../src/multiplayer/connection', () => ({
  createConnection: () => ({
    on: (event: string, handler: (dto: unknown) => void) => hub.handlers.set(event, handler),
    stop: hub.stop,
  }),
  joinLobbyGroup: (...args: unknown[]) => hub.joinLobbyGroup(...args),
}))

function broadcast(event: string, dto: unknown) {
  act(() => hub.handlers.get(event)!(dto))
}

const ace = { playerId: 1, nickname: 'ace', token: 'token-1' }

const lobby: LobbyDto = {
  id: 7,
  joinCode: 'K7Q2XM',
  status: 'Waiting',
  mapCodes: [],
  roundCount: 2,
  maxPlayers: 8,
  members: [{ playerId: 1, nickname: 'ace', isReady: true, isHost: true }],
}

const round = (roundNumber: number) => ({
  roundNumber,
  locationId: 100 + roundNumber,
  mapCode: 'de_dust2',
  imageUrl: '/a.jpg',
  minimapUrl: '/m.png',
})
const match: StartMatchResultDto = {
  matchId: 3,
  lobbyId: 7,
  totalRounds: 2,
  round: round(1),
  standings: [],
  guessedPlayerIds: [],
  roundTimeLeftMs: null,
  roundDurationMs: 60_000,
}
const roundCompleted = (nextRound: ReturnType<typeof round> | null): RoundCompletedDto => ({
  roundNumber: 1,
  actualX: 0.5,
  actualY: 0.5,
  actualFloor: 0,
  results: [],
  nextRound,
  standings: [],
  maxScore: 5000,
  nextRoundTimeLeftMs: null,
})

function signedIn() {
  sessionStorage.setItem('cs2geo.guest', JSON.stringify(ace))
}

/** Signed in and back inside the lobby, as after a page reload, with the hub connected. */
async function inLobby(routes: Record<string, unknown> = {}, current: unknown = { lobby, match: null }) {
  signedIn()
  const fetchMock = fakeBackend({ 'GET /api/lobbies/current': current, ...routes })
  const hook = renderHook(() => useMultiplayer())
  await waitFor(() => expect(hook.result.current.lobby).not.toBeNull())
  return { ...hook, fetchMock }
}

beforeEach(() => {
  hub.handlers.clear()
  hub.joinLobbyGroup.mockReset().mockResolvedValue(undefined)
  hub.stop.mockReset()
})

describe('useMultiplayer: who the player is', () => {
  it('leaves without a message when the tab has no player, as after a reload that lost it', () => {
    const fetchMock = fakeBackend({})
    const { result } = renderHook(() => useMultiplayer())

    expect(result.current.exit).toEqual({ message: null })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('useMultiplayer: the lobby', () => {
  it('rejoins the lobby and its live updates after a reload', async () => {
    const { result } = await inLobby()

    expect(result.current.screen).toBe('lobby')
    expect(result.current.isHost).toBe(true)
    expect(hub.joinLobbyGroup).toHaveBeenCalledWith(expect.anything(), 7, 'token-1', expect.any(Function))
  })

  it('drops straight back into a match that was running before the reload', async () => {
    const { result } = await inLobby({}, { lobby, match })

    expect(result.current.screen).toBe('playing')
    expect(result.current.match?.round.roundNumber).toBe(1)
  })

  it('creates a lobby straight away when the player is not in one yet', async () => {
    signedIn()
    const fetchMock = fakeBackend({
      'GET /api/lobbies/current': () => json(404, {}),
      'POST /api/lobbies': lobby,
    })
    const { result } = renderHook(() => useMultiplayer(null, { kind: 'create' }))

    await waitFor(() => expect(result.current.lobby?.joinCode).toBe('K7Q2XM'))
    const creates = fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')
    expect(creates).toHaveLength(1)
    expect(JSON.parse(String(creates[0][1]?.body))).toEqual({ mapCode: null, roundCount: 5 })
  })

  it("leaves with the server's reason as a plain sentence when a lobby cannot be joined", async () => {
    signedIn()
    fakeBackend({
      'GET /api/lobbies/current': () => json(404, {}),
      'POST /api/lobbies/K7Q2XM/join': () => json(409, { detail: 'The lobby is full.' }),
    })
    const { result } = renderHook(() => useMultiplayer(null, { kind: 'join', joinCode: 'K7Q2XM' }))

    await waitFor(() => expect(result.current.exit).toEqual({ message: 'The lobby is full.' }))
    expect(result.current.lobby).toBeNull()
  })

  const anotherLobby = [
    {
      wants: 'join the lobby whose code the player typed',
      intent: { kind: 'join', joinCode: 'ABCDEF' },
      route: 'POST /api/lobbies/ABCDEF/join',
    },
    { wants: 'create a new lobby', intent: { kind: 'create' }, route: 'POST /api/lobbies' },
  ] as const

  it.each(anotherLobby)('leaves the lobby it is waiting in to $wants', async ({ intent, route }) => {
    signedIn()
    const fetchMock = fakeBackend({
      'GET /api/lobbies/current': { lobby, match: null },
      'POST /api/lobbies/K7Q2XM/leave': () => new Response(null, { status: 204 }),
      [route]: { ...lobby, id: 8, joinCode: 'ABCDEF' },
    })
    const { result } = renderHook(() => useMultiplayer(null, intent))

    await waitFor(() => expect(result.current.lobby?.joinCode).toBe('ABCDEF'))
    const posts = fetchMock.mock.calls
      .filter(([, init]) => init?.method === 'POST')
      .map(([url]) => `POST ${new URL(String(url)).pathname}`)
    expect(posts).toEqual(['POST /api/lobbies/K7Q2XM/leave', route])
  })

  it.each(anotherLobby)('goes back home instead of trying to $wants while its match is running', async ({ intent }) => {
    signedIn()
    const fetchMock = fakeBackend({ 'GET /api/lobbies/current': { lobby, match } })
    const { result } = renderHook(() => useMultiplayer(null, intent))

    await waitFor(() =>
      expect(result.current.exit).toEqual({
        message: "You are still in a match, so you can't join another lobby until it ends.",
      }),
    )
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0)
    expect(result.current.lobby).toBeNull()
  })

  it('leaves without a message after a reload when the player is no longer in a lobby', async () => {
    signedIn()
    fakeBackend({ 'GET /api/lobbies/current': () => json(404, {}) })
    const { result } = renderHook(() => useMultiplayer())

    await waitFor(() => expect(result.current.exit).toEqual({ message: null }))
  })

  it('shows new members as the server announces them', async () => {
    const { result } = await inLobby()
    const bob = { playerId: 2, nickname: 'bob', isReady: false, isHost: false }

    broadcast('LobbyUpdated', { ...lobby, members: [...lobby.members, bob] })

    expect(result.current.lobby?.members.map((m) => m.nickname)).toEqual(['ace', 'bob'])
  })

  it('sends only one start request however many times the host clicks', async () => {
    const { result, fetchMock } = await inLobby({ 'POST /api/matches/start': match })

    // Two separate act()s, like two clicks: React re-renders in between, as it does in the browser.
    act(() => result.current.startMatchAction())
    act(() => result.current.startMatchAction())

    expect(result.current.startingMatch).toBe(true)
    const starts = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/api/matches/start'))
    expect(starts).toHaveLength(1)
  })

  it("shows the player as ready from the server's answer, without waiting for a broadcast", async () => {
    const notReady: LobbyDto = {
      ...lobby,
      members: [
        { playerId: 2, nickname: 'bob', isReady: true, isHost: true },
        { playerId: 1, nickname: 'ace', isReady: false, isHost: false },
      ],
    }
    const ready: LobbyDto = { ...notReady, members: notReady.members.map((m) => ({ ...m, isReady: true })) }
    const { result } = await inLobby({ 'POST /api/lobbies/K7Q2XM/ready': ready }, { lobby: notReady, match: null })

    act(() => result.current.setReadyAction(true))

    await waitFor(() => expect(result.current.lobby).toEqual(ready))
  })

  it('stays in the match when the answer to a ready click arrives after the match started', async () => {
    let answer: ((response: Response) => void) | undefined
    const { result } = await inLobby({
      'POST /api/lobbies/K7Q2XM/ready': () => new Promise<Response>((resolve) => (answer = resolve)),
    })

    act(() => result.current.setReadyAction(true))
    await waitFor(() => expect(answer).toBeDefined())
    broadcast('MatchStarted', match)
    await act(async () => answer!(json(200, lobby)))

    expect(result.current.screen).toBe('playing')
    expect(result.current.match?.matchId).toBe(3)
  })

  it("sends the player's ready choice and shows the server's reason when it is refused", async () => {
    const { result, fetchMock } = await inLobby({
      'POST /api/lobbies/K7Q2XM/ready': () => json(400, 'The match has already started'),
    })

    act(() => result.current.setReadyAction(true))

    await waitFor(() => expect(result.current.error).toBe('The match has already started'))
    expect(result.current.settingReady).toBe(false)
    const ready = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/ready'))!
    expect(JSON.parse(String(ready[1]?.body))).toEqual({ ready: true })
  })

  it("saves the host's map picks and shows the lobby the server sends back", async () => {
    const changed: LobbyDto = { ...lobby, mapCodes: ['de_dust2', 'de_mirage'] }
    const { result, fetchMock } = await inLobby({ 'PUT /api/lobbies/K7Q2XM/maps': changed })

    act(() => result.current.changeMapsAction(['de_dust2', 'de_mirage']))

    await waitFor(() => expect(result.current.lobby).toEqual(changed))
    const save = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/maps'))!
    expect(JSON.parse(String(save[1]?.body))).toEqual({ mapCodes: ['de_dust2', 'de_mirage'] })
  })

  it('leaves with a message when an update no longer lists the player', async () => {
    const { result } = await inLobby()

    broadcast('LobbyUpdated', { ...lobby, members: [{ playerId: 2, nickname: 'bo', isReady: true, isHost: true }] })

    expect(result.current.lobby).toBeNull()
    expect(result.current.exit).toEqual({
      message: 'You are no longer in the lobby. You may have left it in another tab.',
    })
    expect(hub.stop).toHaveBeenCalled()
  })

  // Two tabs logged in to one account are one player: leaving in the other tab closed the lobby for this one too.
  it('leaves when the lobby closed because its last player left', async () => {
    const { result } = await inLobby()

    broadcast('LobbyUpdated', { ...lobby, status: 'Finished', members: [] })

    expect(result.current.lobby).toBeNull()
    expect(result.current.exit).not.toBeNull()
  })

  it('finds out after a reconnect that it was away long enough to leave the lobby', async () => {
    let calls = 0
    const { result } = await inLobby({
      'GET /api/lobbies/current': () => (calls++ === 0 ? json(200, { lobby, match: null }) : json(404, 'No lobby')),
    })

    act(() => hub.joinLobbyGroup.mock.calls[0][3]())

    await waitFor(() => expect(result.current.lobby).toBeNull())
    expect(result.current.exit).toEqual({ message: 'You were disconnected, so you are no longer in the lobby.' })
  })

  it('stays in the lobby after a reconnect when the server still has the player in it', async () => {
    const { result, fetchMock } = await inLobby()

    act(() => hub.joinLobbyGroup.mock.calls[0][3]())

    await waitFor(() =>
      expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/current'))).toHaveLength(2),
    )
    expect(result.current.lobby).toEqual(lobby)
    expect(result.current.error).toBeNull()
  })

  // Otherwise this player sits in the lobby while everyone else waits for their guess.
  it('enters the match that started while the connection was gone', async () => {
    let calls = 0
    const { result } = await inLobby({
      'GET /api/lobbies/current': () => json(200, { lobby, match: calls++ === 0 ? null : match }),
    })
    expect(result.current.screen).toBe('lobby')

    act(() => hub.joinLobbyGroup.mock.calls[0][3]())

    await waitFor(() => expect(result.current.screen).toBe('playing'))
    expect(result.current.match?.round.roundNumber).toBe(1)
  })

  it('becomes the host after a reconnect when the old host left in the meantime', async () => {
    const withHost = (hostId: number): LobbyDto => ({
      ...lobby,
      members: [1, 2].map((id) => ({ playerId: id, nickname: `p${id}`, isReady: true, isHost: id === hostId })),
    })
    let calls = 0
    const { result } = await inLobby({
      'GET /api/lobbies/current': () => json(200, { lobby: withHost(calls++ === 0 ? 2 : 1), match: null }),
    })
    expect(result.current.isHost).toBe(false)

    act(() => hub.joinLobbyGroup.mock.calls[0][3]())

    await waitFor(() => expect(result.current.isHost).toBe(true))
  })

  it('leaves the lobby on the server and stops listening to it', async () => {
    const { result, fetchMock } = await inLobby({
      'POST /api/lobbies/K7Q2XM/leave': () => new Response(null, { status: 204 }),
    })

    await act(() => result.current.leaveLobbyAction())

    expect(hub.stop).toHaveBeenCalled()
    const leave = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/leave'))!
    expect(new Headers(leave[1]?.headers).get('Authorization')).toBe('Bearer token-1')
  })

  it('stops listening to the lobby when the player leaves multiplayer', async () => {
    const { unmount } = await inLobby()

    unmount()

    expect(hub.stop).toHaveBeenCalled()
  })
})

describe('useMultiplayer: the match', () => {
  async function playing() {
    const hook = await inLobby({ 'POST /api/matches/3/guess': { score: 4000 } })
    broadcast('MatchStarted', match)
    return hook
  }

  it('starts the match for everyone when the server says so', async () => {
    const { result } = await playing()

    expect(result.current.screen).toBe('playing')
    expect(result.current.match?.matchId).toBe(3)
  })

  it('sends a guess once and then waits for the others', async () => {
    const { result, fetchMock } = await playing()

    act(() => result.current.submitGuess({ x: 0.2, y: 0.3, floor: 1 }))
    act(() => result.current.submitGuess({ x: 0.9, y: 0.9, floor: 0 }))

    expect(result.current.submitted).toBe(true)
    const guesses = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/guess'))
    expect(guesses).toHaveLength(1)
    expect(JSON.parse(String(guesses[0][1]?.body))).toEqual({ roundNumber: 1, x: 0.2, y: 0.3, floor: 1 })
  })

  it('does not send a second guess after a reload when the player already guessed this round', async () => {
    const { result, fetchMock } = await inLobby({}, { lobby, match: { ...match, guessedPlayerIds: [1] } })

    act(() => result.current.submitGuess({ x: 0.2, y: 0.3, floor: 0 }))

    expect(result.current.submitted).toBe(true)
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/guess'))).toHaveLength(0)
  })

  it('lets the player guess again when sending the guess failed', async () => {
    const { result } = await inLobby({ 'POST /api/matches/3/guess': () => json(500, {}) })
    broadcast('MatchStarted', match)

    act(() => result.current.submitGuess({ x: 0.2, y: 0.3, floor: 0 }))

    await waitFor(() => expect(result.current.error).not.toBeNull())
    expect(result.current.submitted).toBe(false)
  })

  it('shows the round results, counts down, and moves on to the next round by itself', async () => {
    const { result } = await playing()
    vi.useFakeTimers()

    broadcast('RoundCompleted', roundCompleted(round(2)))
    expect(result.current.screen).toBe('roundResult')
    expect(result.current.autoAdvanceSeconds).toBe(5)

    act(() => vi.advanceTimersByTime(2000))
    expect(result.current.autoAdvanceSeconds).toBe(3)

    act(() => vi.advanceTimersByTime(3000))
    expect(result.current.screen).toBe('playing')
    expect(result.current.match?.round.roundNumber).toBe(2)
    expect(result.current.submitted).toBe(false)
  })

  it("keeps everyone's totals from a resumed match and takes each round's new totals into the next round", async () => {
    const before = [{ playerId: 1, nickname: 'ace', totalScore: 4000 }]
    const after = [{ playerId: 1, nickname: 'ace', totalScore: 8500 }]
    const { result } = await inLobby({}, { lobby, match: { ...match, standings: before } })
    expect(result.current.match?.standings).toEqual(before)
    vi.useFakeTimers()

    broadcast('RoundCompleted', { ...roundCompleted(round(2)), standings: after })
    act(() => vi.advanceTimersByTime(5000))

    expect(result.current.match?.round.roundNumber).toBe(2)
    expect(result.current.match?.standings).toEqual(after)
  })

  it('ticks off each player once as they guess, and keeps an early guess for the next round until it starts', async () => {
    const { result } = await inLobby({}, { lobby, match: { ...match, guessedPlayerIds: [2] } })
    vi.useFakeTimers()

    broadcast('PlayerGuessed', { roundNumber: 1, playerId: 1 })
    broadcast('PlayerGuessed', { roundNumber: 1, playerId: 1 })
    broadcast('RoundCompleted', roundCompleted(round(2)))
    broadcast('PlayerGuessed', { roundNumber: 2, playerId: 2 })
    expect(result.current.guessedThisRound).toEqual([2, 1])

    act(() => vi.advanceTimersByTime(5000))

    expect(result.current.guessedThisRound).toEqual([2])
  })

  it("counts down to the server's deadline, which the first guess shortens and the next round's results set", async () => {
    const { result } = await inLobby({})
    vi.useFakeTimers()
    const start = Date.now()

    broadcast('MatchStarted', { ...match, roundTimeLeftMs: 60_000 })
    expect(result.current.roundDeadline?.getTime()).toBe(start + 60_000)

    act(() => vi.advanceTimersByTime(10_000))
    broadcast('PlayerGuessed', { roundNumber: 1, playerId: 2, roundTimeLeftMs: 15_000 })
    expect(result.current.roundDeadline?.getTime()).toBe(start + 25_000)

    broadcast('RoundCompleted', { ...roundCompleted(round(2)), nextRoundTimeLeftMs: 65_000 })
    expect(result.current.roundDeadline).toBeNull()

    act(() => vi.advanceTimersByTime(5000))
    expect(result.current.match?.round.roundNumber).toBe(2)
    expect(result.current.roundDeadline?.getTime()).toBe(start + 75_000)
  })

  it('keeps the last round on screen until the player asks for the standings', async () => {
    const { result } = await playing()
    const summary = {
      standings: [{ playerId: 1, nickname: 'ace', totalScore: 9000, roundsWon: 1 }],
      rounds: [],
      maxPossibleScore: 5000,
    }

    broadcast('RoundCompleted', roundCompleted(null))
    broadcast('MatchFinished', summary)

    expect(result.current.screen).toBe('roundResult')
    act(() => result.current.showStandings())
    expect(result.current.screen).toBe('finished')
    expect(result.current.summary).toEqual(summary)
  })

  it('goes straight to the standings if they arrive while the player is not on a round result', async () => {
    const { result } = await playing()

    broadcast('MatchFinished', { standings: [], rounds: [], maxPossibleScore: 0 })

    expect(result.current.screen).toBe('finished')
  })
})

// Broadcasts sent while the connection was gone never arrive, so the tab has to ask what it missed.
describe('useMultiplayer: reconnecting during a match', () => {
  const finalSummary = {
    standings: [{ playerId: 1, nickname: 'ace', totalScore: 4000, roundsWon: 1 }],
    rounds: [],
    maxPossibleScore: 10_000,
  }
  const standings = [{ playerId: 1, nickname: 'ace', totalScore: 4000 }]

  /** Playing round 1 of a match; the server answers `after` once the connection is back. */
  async function playingThen(after: () => Response | Promise<Response>, routes: Record<string, unknown> = {}) {
    let calls = 0
    return inLobby({
      'GET /api/lobbies/current': () => (calls++ === 0 ? json(200, { lobby, match }) : after()),
      'GET /api/matches/3/summary': finalSummary,
      ...routes,
    })
  }
  const reconnect = () => act(async () => hub.joinLobbyGroup.mock.calls[0][3]())

  it('shows the standings when the match ended in the meantime', async () => {
    const { result } = await playingThen(() => json(404, {}))

    await reconnect()

    await waitFor(() => expect(result.current.screen).toBe('finished'))
    expect(result.current.summary).toEqual(finalSummary)
    expect(result.current.exit).toBeNull()
  })

  it("stays on the last round's results when only the standings were missed, and lets the player move on", async () => {
    const { result } = await playingThen(() => json(404, {}))
    broadcast('RoundCompleted', roundCompleted(null))

    await reconnect()

    await waitFor(() => expect(result.current.summary).toEqual(finalSummary))
    expect(result.current.screen).toBe('roundResult')
    act(() => result.current.showStandings())
    expect(result.current.screen).toBe('finished')
  })

  it("does not count down from an earlier round's results into a match that is over", async () => {
    const { result } = await playingThen(() => json(404, {}))
    broadcast('RoundCompleted', roundCompleted(round(2)))

    await reconnect()

    await waitFor(() => expect(result.current.screen).toBe('finished'))
    expect(result.current.autoAdvanceSeconds).toBeNull()
  })

  it('moves on to the round the others are playing', async () => {
    const { result } = await playingThen(() => json(200, { lobby, match: { ...match, round: round(2), standings } }))

    await reconnect()

    await waitFor(() => expect(result.current.match?.round.roundNumber).toBe(2))
    expect(result.current.screen).toBe('playing')
    expect(result.current.submitted).toBe(false)
    expect(result.current.match?.standings).toEqual(standings)
  })

  it('learns who guessed in the same round and how long is left', async () => {
    const { result } = await playingThen(() =>
      json(200, { lobby, match: { ...match, guessedPlayerIds: [2], roundTimeLeftMs: 9000 } }),
    )

    await reconnect()

    await waitFor(() => expect(result.current.guessedThisRound).toEqual([2]))
    expect(result.current.roundDeadline!.getTime() - Date.now()).toBeLessThanOrEqual(9000)
    expect(result.current.submitted).toBe(false)
  })

  it('keeps a guess locked that did reach the server', async () => {
    const { result } = await playingThen(() => json(200, { lobby, match: { ...match, guessedPlayerIds: [1] } }))

    await reconnect()

    await waitFor(() => expect(result.current.submitted).toBe(true))
  })

  it('ignores an answer that is older than a broadcast that came in first', async () => {
    let answer: ((response: Response) => void) | undefined
    const { result } = await playingThen(() => new Promise<Response>((resolve) => (answer = resolve)))
    await reconnect()
    await waitFor(() => expect(answer).toBeDefined())

    broadcast('RoundCompleted', roundCompleted(round(2)))
    await act(async () => answer!(json(200, { lobby, match })))

    expect(result.current.screen).toBe('roundResult')
  })

  it('goes to the lobby when the host already opened it again', async () => {
    const { result } = await playingThen(() => json(200, { lobby, match: null }))

    await reconnect()

    await waitFor(() => expect(result.current.screen).toBe('lobby'))
    expect(result.current.match).toBeNull()
  })

  it('leaves with a message when everyone was gone so long that the match was deleted', async () => {
    const { result } = await playingThen(() => json(404, {}), {
      'GET /api/matches/3/summary': () => json(404, 'Match not found'),
    })

    await reconnect()

    await waitFor(() =>
      expect(result.current.exit).toEqual({ message: 'Everyone left the match, so it ended without results.' }),
    )
  })

  it('says so when catching up fails', async () => {
    const { result } = await playingThen(() => Promise.reject(new TypeError('Failed to fetch')))

    await reconnect()

    await waitFor(() => expect(result.current.error).toContain('catch up with the match'))
  })
})

describe('useMultiplayer: after the match', () => {
  const bob = { playerId: 2, nickname: 'bob', isReady: true, isHost: false }
  const finishedLobby: LobbyDto = { ...lobby, status: 'Finished', members: [...lobby.members, bob] }

  async function onStandings(routes: Record<string, unknown> = {}) {
    const hook = await inLobby(routes, { lobby: finishedLobby, match })
    broadcast('MatchFinished', { standings: [], rounds: [], maxPossibleScore: 0 })
    return hook
  }

  it('takes everyone back to the lobby when the host opens it again', async () => {
    const { result } = await onStandings()

    broadcast('LobbyUpdated', { ...finishedLobby, status: 'Waiting' })

    expect(result.current.screen).toBe('lobby')
    expect(result.current.match).toBeNull()
    expect(result.current.summary).toBeNull()
  })

  it('sends only one rematch request however many times the host clicks, and opens the lobby it gets back', async () => {
    const reopened: LobbyDto = { ...finishedLobby, status: 'Waiting' }
    const { result, fetchMock } = await onStandings({ 'POST /api/lobbies/K7Q2XM/reopen': reopened })

    act(() => result.current.playAgainAction())
    act(() => result.current.playAgainAction())

    await waitFor(() => expect(result.current.screen).toBe('lobby'))
    expect(result.current.lobby).toEqual(reopened)
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/reopen'))).toHaveLength(1)
  })

  it("stays on the standings and shows the server's reason when the rematch is refused", async () => {
    const { result } = await onStandings({
      'POST /api/lobbies/K7Q2XM/reopen': () => json(403, 'Only the host can start a rematch'),
    })

    act(() => result.current.playAgainAction())

    await waitFor(() => expect(result.current.error).toBe('Only the host can start a rematch'))
    expect(result.current.screen).toBe('finished')
    expect(result.current.reopening).toBe(false)
  })

  it('goes back to the lobby after a reconnect when the host opened it again while the connection was gone', async () => {
    const reopened: LobbyDto = { ...finishedLobby, status: 'Waiting' }
    let calls = 0
    const { result } = await onStandings({
      'GET /api/lobbies/current': () =>
        json(200, calls++ === 0 ? { lobby: finishedLobby, match } : { lobby: reopened, match: null }),
    })

    act(() => hub.joinLobbyGroup.mock.calls[0][3]())

    await waitFor(() => expect(result.current.screen).toBe('lobby'))
    expect(result.current.lobby).toEqual(reopened)
  })

  it('stays on the standings after a reconnect when the lobby was not opened again', async () => {
    let calls = 0
    const { result, fetchMock } = await onStandings({
      'GET /api/lobbies/current': () =>
        calls++ === 0 ? json(200, { lobby: finishedLobby, match }) : json(404, 'No lobby'),
    })

    act(() => hub.joinLobbyGroup.mock.calls[0][3]())

    await waitFor(() =>
      expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/current'))).toHaveLength(2),
    )
    expect(result.current.screen).toBe('finished')
    expect(result.current.exit).toBeNull()
  })

  it('keeps the colours from the match on the standings when a player leaves the lobby', async () => {
    const { result } = await onStandings()

    broadcast('LobbyUpdated', { ...finishedLobby, members: [bob] })

    expect(result.current.matchMembers).toEqual(finishedLobby.members)
  })
})
