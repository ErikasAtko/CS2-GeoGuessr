import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import SummaryScreen from '../../src/components/SummaryScreen'
import { catalogMapOf } from '../../src/mapCatalog'
import type { GameSummaryDto } from '../../src/types'
import { mirage, summaryOf, summaryRound } from '../helpers'

const names: Record<string, string> = { de_dust2: 'Dust II', de_mirage: 'Mirage' }
const mapNameOf = (code: string) => names[code] ?? code

function renderSummary(summary: GameSummaryDto, mapCodes = ['de_dust2']) {
  const props = { summary, mapCodes, mapNameOf, onPlayAgain: vi.fn(), onChangeMap: vi.fn() }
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

  it('shows a round with no guess and leaves it out of the closest guess', () => {
    const noGuess = summaryRound(2, { score: 0, tier: 'Miss', distanceUnits: null, guessX: null, guessY: null })
    renderSummary(summaryOf([summaryRound(1, { distanceUnits: 210 }), noGuess]))

    expect(statValue('Closest')).toBe('210 units')
    expect(screen.getByRole('button', { name: /Round 2/ }).textContent).toContain('No guess')
  })

  it('shows no closest guess when the time ran out in every round', () => {
    const noGuess = { score: 0, tier: 'Miss', distanceUnits: null, guessX: null, guessY: null }
    renderSummary(summaryOf([summaryRound(1, noGuess), summaryRound(2, noGuess)]))

    expect(statValue('Closest')).toBe('–')
  })

  it('says which map the game was on and how long it was', () => {
    renderSummary(summaryOf(rounds))

    expect(screen.getByText('Game over · Dust II · 3 rounds')).toBeTruthy()
  })

  it('names every picked map of a game on several maps', () => {
    renderSummary(summaryOf(rounds), ['de_dust2', 'de_mirage'])

    expect(screen.getByText('Game over · Dust II · Mirage · 3 rounds')).toBeTruthy()
  })

  it("shows a single map's key art behind the summary when it has no background of its own", () => {
    renderSummary(summaryOf(rounds), ['de_nuke'])

    const sources = screen.getAllByRole('presentation').map((image) => image.getAttribute('src'))
    expect(sources).toContain(catalogMapOf('de_nuke')!.keyArt)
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

  it("switches the radar to the hovered round's map in a game on several maps", () => {
    const mixed = [
      summaryRound(1),
      summaryRound(2, { mapCode: mirage.code, minimapUrl: mirage.minimapUrl }),
      summaryRound(3),
    ]
    renderSummary(summaryOf(mixed), ['de_dust2', 'de_mirage'])

    expect(screen.getByRole('heading', { level: 2, name: 'Dust II' })).toBeTruthy()
    expect(screen.getByText('Rounds 1, 3')).toBeTruthy()

    fireEvent.mouseEnter(screen.getByRole('button', { name: /Round 2/ }))

    expect(screen.getByRole('heading', { level: 2, name: 'Mirage' })).toBeTruthy()
    expect(screen.getByAltText('Mirage radar')).toBeTruthy()
  })

  it('shows a map with floors on the real floor of the hovered round, or of the best one', () => {
    const nuke = { mapCode: 'de_nuke', minimapUrl: '/images/maps/de_nuke.png' }
    renderSummary(
      summaryOf([
        summaryRound(1, { ...nuke, actualFloor: 1, guessFloor: 1 }),
        summaryRound(2, { ...nuke, actualFloor: 0, guessFloor: 1 }),
      ]),
      ['de_nuke'],
    )
    const selected = () => screen.getByRole('tab', { selected: true }).textContent

    expect(selected()).toContain('Lower')

    fireEvent.mouseEnter(screen.getByRole('button', { name: /Round 2/ }))

    expect(selected()).toContain('Upper')
    expect(screen.getByText('Your pin is on the Lower floor')).toBeTruthy()
  })

  // The multiplayer standings build fresh round objects on every render, which must not undo the chosen floor.
  it('keeps the floor tab the player picked when the same rounds come in again', () => {
    const nuke = { mapCode: 'de_nuke', minimapUrl: '/images/maps/de_nuke.png' }
    const roundsOnNuke = () => summaryOf([summaryRound(1, { ...nuke, actualFloor: 0, guessFloor: 0 })])
    const props = { mapCodes: ['de_nuke'], mapNameOf, onPlayAgain: vi.fn(), onChangeMap: vi.fn() }
    const { rerender } = render(<SummaryScreen summary={roundsOnNuke()} {...props} />)

    fireEvent.click(screen.getByRole('tab', { name: /Lower/ }))
    rerender(<SummaryScreen summary={roundsOnNuke()} {...props} />)

    expect(screen.getByRole('tab', { selected: true }).textContent).toContain('Lower')
  })

  it('plays again or goes back to the map choice', () => {
    const props = renderSummary(summaryOf(rounds))

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }))
    fireEvent.click(screen.getByRole('button', { name: 'Change map' }))

    expect(props.onPlayAgain).toHaveBeenCalledOnce()
    expect(props.onChangeMap).toHaveBeenCalledOnce()
  })
})
