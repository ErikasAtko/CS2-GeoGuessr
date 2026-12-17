import { describe, expect, it } from 'vitest'
import { formatClock, formatNumber } from '../../src/format'
import { placesMoved, sharedRanks } from '../../src/ranks'
import { tierVariant } from '../../src/tier'

describe('formatNumber', () => {
  it('groups thousands with commas', () => {
    expect(formatNumber(23450)).toBe('23,450')
  })

  it('rounds to a whole number', () => {
    expect(formatNumber(120.6)).toBe('121')
    expect(formatNumber(0.4)).toBe('0')
  })
})

describe('formatClock', () => {
  it('shows minutes and two-digit seconds', () => {
    expect(formatClock(60)).toBe('1:00')
    expect(formatClock(9)).toBe('0:09')
  })
})

describe('tierVariant', () => {
  it.each([
    ['Perfect', 'perfect'],
    ['Great', 'great'],
    ['Good', 'good'],
    ['Poor', 'poor'],
    ['Miss', 'miss'],
  ])('gives the %s tier its own colour', (tier, variant) => {
    expect(tierVariant(tier)).toBe(variant)
  })

  it('falls back to the default colour for a tier the frontend does not know yet', () => {
    expect(tierVariant('Legendary')).toBe('default')
  })
})

describe('sharedRanks', () => {
  it('gives equal scores the same rank and skips the places they share', () => {
    expect(sharedRanks([9000, 7000, 7000, 5000, 5000, 5000, 100])).toEqual([1, 2, 2, 4, 4, 4, 7])
  })

  it('ranks nobody when there are no scores', () => {
    expect(sharedRanks([])).toEqual([])
  })
})

describe('placesMoved', () => {
  it('moves a player up past the ones they overtook and the overtaken ones down', () => {
    const moved = placesMoved([
      { playerId: 1, total: 9000, roundScore: 5000 },
      { playerId: 2, total: 8000, roundScore: 1000 },
      { playerId: 3, total: 6000, roundScore: 0 },
    ])

    expect(moved).toEqual(
      new Map([
        [1, 2],
        [2, -1],
        [3, -1],
      ]),
    )
  })

  it('counts players tied on total as sharing a place', () => {
    const moved = placesMoved([
      { playerId: 1, total: 4000, roundScore: 2000 },
      { playerId: 2, total: 4000, roundScore: 0 },
      { playerId: 3, total: 1000, roundScore: 0 },
    ])

    expect(moved).toEqual(
      new Map([
        [1, 1],
        [2, 0],
        [3, 0],
      ]),
    )
  })
})
