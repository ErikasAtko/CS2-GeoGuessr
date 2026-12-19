import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import MultiplayerRoundResult from '../../src/multiplayer/MultiplayerRoundResult'
import type { RoundCompletedDto } from '../../src/multiplayer/types'

const members = [
  { playerId: 1, nickname: 'ace', isReady: true, isHost: true },
  { playerId: 2, nickname: 'bo', isReady: true, isHost: false },
  { playerId: 3, nickname: 'cy', isReady: true, isHost: false },
]

const result: RoundCompletedDto = {
  roundNumber: 2,
  actualX: 0.5,
  actualY: 0.5,
  actualFloor: 0,
  results: [
    { playerId: 1, nickname: 'ace', x: 0.4, y: 0.4, floor: 0, distanceUnits: 161, score: 4210, tier: 'Great' },
    { playerId: 2, nickname: 'bo', x: 0.6, y: 0.6, floor: 0, distanceUnits: 900, score: 1000, tier: 'Poor' },
  ],
  nextRound: null,
  nextRoundTimeLeftMs: null,
  standings: [
    { playerId: 2, nickname: 'bo', totalScore: 6000 },
    { playerId: 1, nickname: 'ace', totalScore: 9000 },
    { playerId: 3, nickname: 'cy', totalScore: 5500 },
  ],
  maxScore: 5000,
}

function renderResult(overrides: Partial<Parameters<typeof MultiplayerRoundResult>[0]> = {}) {
  const props = {
    round: { roundNumber: 2, locationId: 1, mapCode: 'de_dust2', imageUrl: '/a.jpg', minimapUrl: '/m.png' },
    result,
    totalRounds: 2,
    playerId: 1,
    members,
    error: null,
    standingsReady: true,
    autoAdvanceSeconds: null,
    onShowStandings: vi.fn(),
    onQuit: vi.fn(),
    ...overrides,
  }
  render(<MultiplayerRoundResult {...props} />)
  return props
}

describe('MultiplayerRoundResult', () => {
  it("ranks everyone by their new total, with each round's gain counted up and the places they moved", () => {
    vi.useFakeTimers()
    renderResult()
    act(() => vi.advanceTimersByTime(1000))

    const rows = screen.getAllByRole('row').slice(1)
    expect(rows.map((row) => within(row).getAllByRole('cell')[1].textContent)).toEqual(['ace (you)▲2', 'bo', 'cy▼2'])
    expect(rows.map((row) => within(row).getAllByRole('cell')[2].textContent)).toEqual(['+4,210', '+1,000', '+0'])
    expect(screen.getByRole('heading', { name: '4,210' })).toBeTruthy()
    expect(screen.getByText('Great')).toBeTruthy()
  })

  it('shows a zero, missed round when the player has no guess in it', () => {
    renderResult({ playerId: 3 })

    expect(screen.getByRole('heading', { name: '0' })).toBeTruthy()
    expect(screen.getByText('Miss')).toBeTruthy()
  })

  it('waits for the standings after the last round, then opens them; Quit quits', () => {
    const props = renderResult({ standingsReady: false })
    expect(screen.getByRole('button', { name: 'Finishing match...' })).toHaveProperty('disabled', true)

    fireEvent.click(screen.getByRole('button', { name: 'Quit' }))
    expect(props.onQuit).toHaveBeenCalledOnce()
  })

  it('opens the standings once they are in', () => {
    const props = renderResult()

    fireEvent.click(screen.getByRole('button', { name: 'See standings' }))

    expect(props.onShowStandings).toHaveBeenCalledOnce()
  })
})
