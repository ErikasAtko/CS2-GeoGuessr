import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import MultiplayerGameScreen from '../../src/multiplayer/MultiplayerGameScreen'
import type { MatchRoundDto } from '../../src/multiplayer/types'
import { radarBox } from '../helpers'

const round: MatchRoundDto = {
  roundNumber: 1,
  locationId: 101,
  mapCode: 'de_dust2',
  imageUrl: '/a.jpg',
  minimapUrl: '/m.png',
}

const players = [
  { playerId: 1, nickname: 'ace', isReady: true, isHost: true },
  { playerId: 2, nickname: 'bo', isReady: true, isHost: false },
]

const screenWith = ({
  submitted = false,
  guessedPlayerIds = [] as number[],
  deadline = null as Date | null,
  roundDurationMs = 60_000,
  onSubmit = vi.fn(),
}) => (
  <MultiplayerGameScreen
    round={round}
    standings={players.map((p) => ({ playerId: p.playerId, nickname: p.nickname, totalScore: 0 }))}
    members={players}
    playerId={1}
    guessedPlayerIds={guessedPlayerIds}
    deadline={deadline}
    roundDurationMs={roundDurationMs}
    submitted={submitted}
    error={null}
    onSubmit={onSubmit}
  />
)

const radar = () => screen.getByAltText('Minimap').parentElement!

function clickRadarAt(x: number, y: number) {
  radarBox(radar())
  fireEvent.click(radar(), { clientX: x, clientY: y })
}

describe('MultiplayerGameScreen', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("counts down to the server's deadline and sends the placed pin when time runs out", () => {
    vi.useFakeTimers()
    const onSubmit = vi.fn()
    render(screenWith({ deadline: new Date(Date.now() + 15_000), onSubmit }))
    const timer = screen.getByRole('timer', { name: 'Time left' })
    expect(timer.textContent).toBe('0:15')

    clickRadarAt(30, 60)
    act(() => vi.advanceTimersByTime(5_000))
    expect(timer.textContent).toBe('0:10')
    expect(onSubmit).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(10_000))
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ x: 0.3, y: 0.6, floor: 0 })
  })

  it('locks the round with no pin to send when time runs out', () => {
    vi.useFakeTimers()
    const onSubmit = vi.fn()
    render(screenWith({ deadline: new Date(Date.now() + 1_000), onSubmit }))

    act(() => vi.advanceTimersByTime(1_000))
    clickRadarAt(30, 60)

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: "Time's up" })).toHaveProperty('disabled', true)
    expect(radar().className).not.toContain('minimap-clickable')
  })

  it('does not send the guess again when time runs out after it was sent', () => {
    vi.useFakeTimers()
    const onSubmit = vi.fn()
    render(screenWith({ submitted: true, deadline: new Date(Date.now() + 1_000), onSubmit }))

    act(() => vi.advanceTimersByTime(1_000))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Guess locked' })).toBeTruthy()
  })

  it("measures the timer against the server's round length", () => {
    render(screenWith({ deadline: new Date(Date.now() + 90_000), roundDurationMs: 120_000 }))

    expect(screen.getByRole('timer', { name: 'Time left' }).textContent).toBe('1:30')
  })

  it('shows no timer for a round without a deadline', () => {
    render(screenWith({}))

    expect(screen.queryByRole('timer')).toBeNull()
  })

  it('sends the picked spot, then locks the guess so it can neither move nor be sent again', () => {
    const onSubmit = vi.fn()
    const { rerender } = render(screenWith({ onSubmit }))

    clickRadarAt(30, 60)
    fireEvent.click(screen.getByRole('button', { name: 'Guess' }))
    rerender(screenWith({ submitted: true, onSubmit }))
    clickRadarAt(80, 10)

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ x: 0.3, y: 0.6, floor: 0 })
    expect(screen.getByRole('button', { name: 'Guess locked' })).toHaveProperty('disabled', true)
    expect(radar().className).not.toContain('minimap-clickable')
  })

  it.each([
    ['another player', [2, 1], 'bo guessed first'],
    ['you', [1], 'You guessed first'],
  ])('names who guessed first when it was %s, and ticks off only those who guessed', (_, guessed, pill) => {
    render(screenWith({ guessedPlayerIds: guessed }))

    expect(within(screen.getByRole('status')).getByText(pill)).toBeTruthy()
    expect(screen.getAllByText('Guessed')).toHaveLength(guessed.length)
  })

  it('shows no pill before anyone has guessed', () => {
    render(screenWith({}))

    expect(screen.queryByRole('status')).toBeNull()
  })
})
