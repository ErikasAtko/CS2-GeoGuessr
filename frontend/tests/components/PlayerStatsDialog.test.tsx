import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import MyStatsDialog from '../../src/components/MyStatsDialog'
import PlayerStatsDialog from '../../src/components/PlayerStatsDialog'
import { usePlayerStats } from '../../src/hooks/usePlayerStats'
import type { PlayerStatsDto } from '../../src/types'
import { fakeBackend, json } from '../helpers'

function statsWith(overrides: Partial<PlayerStatsDto> = {}): PlayerStatsDto {
  return {
    playerId: 7,
    nickname: 'ace',
    isRegistered: true,
    matchesPlayed: 24,
    matchesWon: 9,
    winRate: 0.4091,
    totalScore: 396700,
    averageMatchScore: 16529,
    bestMatchScore: 22310,
    roundsPlayed: 118,
    averageRoundScore: 3362,
    bestRoundScore: 5000,
    perfectRounds: 7,
    averageDistanceUnits: 420,
    maps: [
      {
        mapCode: 'de_dust2',
        mapName: 'Dust II',
        roundsPlayed: 52,
        averageScore: 3610,
        bestScore: 5000,
        averageDistanceUnits: 360,
      },
    ],
    recentMatches: [{ matchId: 3, finishedAt: '2026-12-16T18:12:00Z', score: 21840, placement: 1, playerCount: 4 }],
    ...overrides,
  }
}

describe('usePlayerStats', () => {
  it('loads the stats', async () => {
    fakeBackend({ 'GET /api/players/7/stats': statsWith() })

    const { result } = renderHook(() => usePlayerStats({ playerId: 7 }))

    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current).toEqual({ status: 'ready', stats: statsWith() }))
  })

  it('explains a player that does not exist in a plain sentence', async () => {
    fakeBackend({ 'GET /api/players/99/stats': () => json(404, { title: 'Not Found', status: 404 }) })

    const { result } = renderHook(() => usePlayerStats({ playerId: 99 }))

    await waitFor(() =>
      expect(result.current).toEqual({ status: 'failed', message: 'This player could not be found.' }),
    )
  })
})

describe('PlayerStatsDialog', () => {
  it('shows a guest no numbers: your own popup offers an account, someone else gets one line', async () => {
    const guest = statsWith({ isRegistered: false })
    const fetchMock = fakeBackend({ 'GET /api/players/me/stats': guest, 'GET /api/players/7/stats': guest })
    const onLogIn = vi.fn()
    const onCreateAccount = vi.fn()
    const { unmount } = render(
      <MyStatsDialog
        nickname="ace"
        token="guest-token"
        onLogIn={onLogIn}
        onCreateAccount={onCreateAccount}
        onClose={vi.fn()}
      />,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Log in' }))
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(onLogIn).toHaveBeenCalledOnce()
    expect(onCreateAccount).toHaveBeenCalledOnce()
    expect(screen.queryByText('Matches')).toBeNull()
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('Authorization')).toBe('Bearer guest-token')
    unmount()

    render(<PlayerStatsDialog nickname="ace" playerId={7} color="var(--player-2)" onClose={vi.fn()} />)

    expect(await screen.findByText("Stats aren't tracked for guests.")).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Log in' })).toBeNull()
    expect(screen.queryByText('Matches')).toBeNull()
    expect(new URL(String(fetchMock.mock.calls[1][0])).pathname).toBe('/api/players/7/stats')
    expect(new Headers(fetchMock.mock.calls[1][1]?.headers).has('Authorization')).toBe(false)
  })

  it('switches between the stats, maps and history tabs', async () => {
    fakeBackend({ 'GET /api/players/7/stats': statsWith() })
    render(<PlayerStatsDialog nickname="ace" playerId={7} color="var(--player-2)" onClose={vi.fn()} />)

    expect(await screen.findByText('Perfect rounds')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: 'Maps' }))
    expect(screen.getByRole('tab', { name: 'Maps' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('Dust II')).toBeTruthy()
    expect(screen.queryByText('Perfect rounds')).toBeNull()

    fireEvent.click(screen.getByRole('tab', { name: 'History' }))
    expect(screen.getByText('1st')).toBeTruthy()
    expect(screen.getByText('21,840')).toBeTruthy()
  })

  it('shows that there are no matches yet instead of empty numbers', async () => {
    fakeBackend({ 'GET /api/players/7/stats': statsWith({ matchesPlayed: 0, maps: [], recentMatches: [] }) })
    render(<PlayerStatsDialog nickname="ace" playerId={7} color="var(--player-2)" onClose={vi.fn()} />)

    expect(await screen.findByText('No matches yet')).toBeTruthy()
    expect(screen.queryByRole('tablist')).toBeNull()
  })
})
