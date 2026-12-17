import { fireEvent, render, screen } from '@testing-library/react'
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

const screenWith = (submitted: boolean, onSubmit: () => void) => (
  <MultiplayerGameScreen
    round={round}
    standings={[{ playerId: 1, nickname: 'ace', totalScore: 4000 }]}
    members={[{ playerId: 1, nickname: 'ace', isReady: true, isHost: true }]}
    playerId={1}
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
    const { rerender } = render(screenWith(false, onSubmit))

    clickRadarAt(30, 60)
    fireEvent.click(screen.getByRole('button', { name: 'Guess' }))
    rerender(screenWith(true, onSubmit))
    clickRadarAt(80, 10)

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ x: 0.3, y: 0.6, floor: 0 })
    expect(screen.getByRole('button', { name: 'Guess locked' })).toHaveProperty('disabled', true)
    expect(radar().className).not.toContain('minimap-clickable')
  })
})
