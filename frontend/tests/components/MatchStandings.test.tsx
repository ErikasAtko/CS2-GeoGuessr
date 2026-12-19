import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import MatchStandings from '../../src/multiplayer/MatchStandings'
import type { FinalStandingDto, MatchSummaryDto } from '../../src/multiplayer/types'

const members = [
  { playerId: 1, nickname: 'ace', isReady: true, isHost: true },
  { playerId: 2, nickname: 'bo', isReady: true, isHost: false },
  { playerId: 3, nickname: 'cy', isReady: true, isHost: false },
]

const round = (roundNumber: number, mapCode: string) => ({
  roundNumber,
  locationId: roundNumber,
  mapCode,
  imageUrl: `/${roundNumber}.jpg`,
  minimapUrl: `/${mapCode}.png`,
})

function summaryWith(standings: FinalStandingDto[]): MatchSummaryDto {
  return {
    standings,
    maxPossibleScore: 10000,
    rounds: [
      {
        round: round(1, 'de_dust2'),
        actualX: 0.5,
        actualY: 0.5,
        actualFloor: 0,
        results: [
          { playerId: 1, nickname: 'ace', x: 0.4, y: 0.4, floor: 0, distanceUnits: 100, score: 3000, tier: 'Good' },
        ],
      },
      {
        round: round(2, 'de_inferno'),
        actualX: 0.5,
        actualY: 0.5,
        actualFloor: 0,
        results: [
          { playerId: 1, nickname: 'ace', x: 0.4, y: 0.4, floor: 0, distanceUnits: 50, score: 4500, tier: 'Great' },
        ],
      },
    ],
  }
}

const standings: FinalStandingDto[] = [
  { playerId: 2, nickname: 'bo', totalScore: 9000, roundsWon: 2 },
  { playerId: 1, nickname: 'ace', totalScore: 7500, roundsWon: 0 },
  { playerId: 3, nickname: 'cy', totalScore: 1000, roundsWon: 0 },
]

describe('MatchStandings', () => {
  it('puts the winner on top and everyone else in their place', () => {
    render(
      <MatchStandings
        summary={summaryWith(standings)}
        playerId={1}
        members={members}
        isHost={false}
        hostName="bo"
        reopening={false}
        error={null}
        onPlayAgain={vi.fn()}
        onMainMenu={vi.fn()}
      />,
    )

    expect(screen.getByText('2nd place')).toBeTruthy()
    expect(screen.getByText('Winner').parentElement!.textContent).toBe('Winnerbo')
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual(['2ndace (you)7,500', '3rdcy1,000'])
    expect(screen.getByText('0 / 2')).toBeTruthy()
  })

  it('names every player tied for first as the winner', () => {
    const tied = [{ ...standings[0] }, { ...standings[1], totalScore: 9000 }, standings[2]]
    render(
      <MatchStandings
        summary={summaryWith(tied)}
        playerId={1}
        members={members}
        isHost={false}
        hostName="bo"
        reopening={false}
        error={null}
        onPlayAgain={vi.fn()}
        onMainMenu={vi.fn()}
      />,
    )

    expect(screen.getByText('You won · 1st')).toBeTruthy()
    expect(screen.getByText('Winner').parentElement!.textContent).toBe('Winnerboace (you)')
  })

  it('shows the best round on the map first and switches to the round the player hovers', () => {
    render(
      <MatchStandings
        summary={summaryWith(standings)}
        playerId={1}
        members={members}
        isHost={false}
        hostName="bo"
        reopening={false}
        error={null}
        onPlayAgain={vi.fn()}
        onMainMenu={vi.fn()}
      />,
    )
    expect(screen.getByRole('heading', { name: 'Inferno' })).toBeTruthy()

    fireEvent.mouseEnter(screen.getByRole('button', { name: /Round 1/ }))
    expect(screen.getByRole('heading', { name: 'Dust II' })).toBeTruthy()

    fireEvent.mouseLeave(screen.getByRole('button', { name: /Round 1/ }))
    expect(screen.getByRole('heading', { name: 'Inferno' })).toBeTruthy()
  })

  it('goes back to the main menu', () => {
    const onMainMenu = vi.fn()
    render(
      <MatchStandings
        summary={summaryWith(standings)}
        playerId={1}
        members={members}
        isHost={false}
        hostName="bo"
        reopening={false}
        error={null}
        onPlayAgain={vi.fn()}
        onMainMenu={onMainMenu}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Main menu' }))

    expect(onMainMenu).toHaveBeenCalledOnce()
  })

  it('offers a rematch only to the host', () => {
    const onPlayAgain = vi.fn()
    const props = {
      summary: summaryWith(standings),
      playerId: 1,
      members,
      hostName: 'ace',
      reopening: false,
      error: null,
      onMainMenu: vi.fn(),
    }
    const { rerender } = render(<MatchStandings {...props} isHost={false} onPlayAgain={onPlayAgain} />)
    expect(screen.queryByRole('button', { name: 'Play again' })).toBeNull()

    rerender(<MatchStandings {...props} isHost onPlayAgain={onPlayAgain} />)
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }))

    expect(onPlayAgain).toHaveBeenCalledOnce()
  })
})
