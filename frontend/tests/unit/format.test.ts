import { describe, expect, it } from 'vitest'
import { formatClock, formatNumber } from '../../src/format'
import { sharedRanks } from '../../src/ranks'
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
