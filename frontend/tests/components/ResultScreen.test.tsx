import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ResultScreen from '../../src/components/ResultScreen'
import { dust2, gameOn, guessResult } from '../helpers'

describe('ResultScreen', () => {
  const round = gameOn(dust2, 1).rounds[0]

  function renderResult(overrides: Partial<Parameters<typeof ResultScreen>[0]> = {}) {
    const props = {
      round,
      guess: { x: 0.4, y: 0.4, floor: 0 },
      result: guessResult(3456, { distanceUnits: 210.7, tier: 'Good' }),
      roundNumber: 2,
      totalRounds: 5,
      totalScore: 7890,
      nextLabel: 'Next round',
      onNext: vi.fn(),
      onQuit: vi.fn(),
      ...overrides,
    }
    render(<ResultScreen {...props} />)
    return props
  }

  it("shows the round's score, tier and distance", () => {
    renderResult()

    expect(screen.getByRole('heading', { name: '3,456' })).toBeTruthy()
    expect(screen.getByText('Good')).toBeTruthy()
    expect(screen.getByText('211 units away')).toBeTruthy()
  })

  it("shows the running total out of the game's maximum, using the backend's max score", () => {
    renderResult({ result: guessResult(800, { maxScore: 1000 }), totalRounds: 3, totalScore: 1500 })

    expect(screen.getByText('/ 3,000')).toBeTruthy()
    expect(screen.getByText('1,500', { exact: false })).toBeTruthy()
    expect(screen.getByText('2 / 3')).toBeTruthy()
  })

  it('shows both the guess and the real spot on the radar', () => {
    renderResult()

    expect(screen.getByText('Real spot')).toBeTruthy()
    expect(screen.getByText('Your guess')).toBeTruthy()
  })

  it("opens a map with floors on the real spot's floor and points to a pin on the other one", () => {
    renderResult({
      round: { ...round, mapCode: 'de_nuke', minimapUrl: '/images/maps/de_nuke.png' },
      result: guessResult(1500, { actualFloor: 1, guessFloor: 0 }),
      guess: { x: 0.4, y: 0.4, floor: 0 },
    })

    expect(screen.getByRole('tab', { name: /Lower/ }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('Your pin is on the Upper floor')).toBeTruthy()
  })

  it('shows a round where the time ran out as a miss with only the real spot', () => {
    renderResult({ guess: null, result: guessResult(0, { distanceUnits: null, tier: 'Miss' }) })

    expect(screen.getByRole('heading', { name: '0' })).toBeTruthy()
    expect(screen.getByText('Miss')).toBeTruthy()
    expect(screen.getByText('Time ran out, no guess')).toBeTruthy()
    expect(screen.queryByText('Your guess')).toBeNull()
  })

  it('moves on with Next and leaves with Quit', () => {
    const props = renderResult({ nextLabel: 'See summary' })

    fireEvent.click(screen.getByRole('button', { name: 'See summary' }))
    fireEvent.click(screen.getByRole('button', { name: 'Quit' }))

    expect(props.onNext).toHaveBeenCalledOnce()
    expect(props.onQuit).toHaveBeenCalledOnce()
  })
})
