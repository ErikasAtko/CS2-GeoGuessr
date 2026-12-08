import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import SummaryScreen from '../../src/components/SummaryScreen'
import type { MapChoice } from '../../src/mapChoice'
import type { GameSummaryDto } from '../../src/types'
import { mirage, summaryOf, summaryRound } from '../helpers'

const names: Record<string, string> = { de_dust2: 'Dust II', de_mirage: 'Mirage' }
const mapNameOf = (code: string) => names[code] ?? code

function renderSummary(summary: GameSummaryDto, mapChoice: MapChoice = { kind: 'map', code: 'de_dust2' }) {
  const props = { summary, mapChoice, mapNameOf, onPlayAgain: vi.fn(), onChangeMap: vi.fn() }
  render(<SummaryScreen {...props} />)
  return props
}

// A stat tile is a label with its value right after it.
const statValue = (label: string) => screen.getByText(label).nextElementSibling?.textContent

describe('SummaryScreen', () => {
  const rounds = [
    summaryRound(2, { score: 4000, distanceUnits: 55.2 }),
    summaryRound(1, { score: 2500, distanceUnits: 300 }),
    summaryRound(3, { score: 900, distanceUnits: 1200 }),
  ]

  it('shows the total out of the maximum, with the average, best round and closest guess', () => {
    renderSummary(summaryOf(rounds))

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('7,400 / 15,000')
    expect(statValue('Average')).toBe('2,467') // 7400 / 3
    expect(statValue('Best round')).toBe('4,000')
    expect(statValue('Closest')).toBe('55 units')
  })

  it('says which map the game was on and how long it was', () => {
    renderSummary(summaryOf(rounds))

    expect(screen.getByText('Game over · Dust II · 3 rounds')).toBeTruthy()
  })

  it('calls an "Any map" game by that name', () => {
    renderSummary(summaryOf(rounds), { kind: 'any' })

    expect(screen.getByText('Game over · Any map · 3 rounds')).toBeTruthy()
  })

  it('lists every round as a card', () => {
    renderSummary(summaryOf(rounds))

    expect(screen.getAllByRole('button', { name: /^\d?Round \d/ })).toHaveLength(3)
  })

  it('focuses the radar on the hovered round and shows all rounds again when the mouse leaves', () => {
    renderSummary(summaryOf(rounds))
    const card = screen.getByRole('button', { name: /Round 3/ })

    expect(screen.getByText('All rounds')).toBeTruthy()

    fireEvent.mouseEnter(card)
    expect(screen.getByText('Round 3', { selector: '.summary-map-rounds' })).toBeTruthy()

    fireEvent.mouseLeave(card)
    expect(screen.getByText('All rounds')).toBeTruthy()
  })

  it('switches the radar to the hovered round\'s map in an "Any map" game', () => {
    const mixed = [
      summaryRound(1),
      summaryRound(2, { mapCode: mirage.code, minimapUrl: mirage.minimapUrl }),
      summaryRound(3),
    ]
    renderSummary(summaryOf(mixed), { kind: 'any' })

    expect(screen.getByRole('heading', { level: 2, name: 'Dust II' })).toBeTruthy()
    expect(screen.getByText('Rounds 1, 3')).toBeTruthy()

    fireEvent.mouseEnter(screen.getByRole('button', { name: /Round 2/ }))

    expect(screen.getByRole('heading', { level: 2, name: 'Mirage' })).toBeTruthy()
    expect(screen.getByAltText('Mirage radar')).toBeTruthy()
  })

  it('leaves out the radar for a saved match from before the summary had map points', () => {
    const old = summaryOf([summaryRound(1, { mapCode: '' })])
    renderSummary(old, { kind: 'unknown' })

    expect(screen.queryByAltText(/radar/)).toBeNull()
    expect(screen.queryByText('Hover a round to show it on the map')).toBeNull()
  })

  it('plays again or goes back to the map choice', () => {
    const props = renderSummary(summaryOf(rounds))

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }))
    fireEvent.click(screen.getByRole('button', { name: 'Change map' }))

    expect(props.onPlayAgain).toHaveBeenCalledOnce()
    expect(props.onChangeMap).toHaveBeenCalledOnce()
  })
})
