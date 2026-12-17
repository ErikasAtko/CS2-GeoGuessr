import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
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

const screenWith = ({ submitted = false, guessedPlayerIds = [] as number[], onSubmit = vi.fn() }) => (
  <MultiplayerGameScreen
    round={round}
    standings={players.map((p) => ({ playerId: p.playerId, nickname: p.nickname, totalScore: 0 }))}
    members={players}
    playerId={1}
    guessedPlayerIds={guessedPlayerIds}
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
