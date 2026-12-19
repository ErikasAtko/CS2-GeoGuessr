import { describe, expect, it } from 'vitest'
import { formatClock, formatMatchTime, formatNumber, formatOrdinal } from '../../src/format'
import { placedStandings, yourRounds } from '../../src/multiplayer/matchSummary'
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

describe('formatMatchTime', () => {
  it('names today and yesterday, and shows the date for older matches', () => {
    const now = new Date(2026, 11, 19, 12, 0)

    expect(formatMatchTime(new Date(2026, 11, 19, 21, 40), now)).toBe('Today, 21:40')
    expect(formatMatchTime(new Date(2026, 11, 18, 9, 5), now)).toBe('Yesterday, 09:05')
    expect(formatMatchTime(new Date(2026, 11, 16, 18, 12), now)).toBe('16 Dec, 18:12')
    expect(formatMatchTime(new Date(2025, 0, 2, 23, 59), now)).toBe('2 Jan 2025, 23:59')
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

describe('formatOrdinal', () => {
  it('gives st, nd and rd to places ending in 1, 2 and 3, except the teens', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 111].map(formatOrdinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
      '23rd',
      '111th',
    ])
  })
})

describe('placedStandings', () => {
  it('sorts by total and lets tied players share a place', () => {
    const placed = placedStandings([
      { playerId: 1, nickname: 'ace', totalScore: 3000, roundsWon: 0 },
      { playerId: 2, nickname: 'bo', totalScore: 9000, roundsWon: 1 },
      { playerId: 3, nickname: 'cy', totalScore: 9000, roundsWon: 1 },
    ])

    expect(placed.map((s) => [s.playerId, s.place])).toEqual([
      [2, 1],
      [3, 1],
      [1, 3],
    ])
  })
})

describe('yourRounds', () => {
  const round = (roundNumber: number) => ({
    roundNumber,
    locationId: roundNumber,
    mapCode: 'de_dust2',
    imageUrl: `/${roundNumber}.jpg`,
    minimapUrl: '/m.png',
  })
  const result = (playerId: number, score: number) => ({
    playerId,
    nickname: 'p',
    x: 0.1,
    y: 0.2,
    floor: 1,
    distanceUnits: 50,
    score,
    tier: 'Good',
  })

  it("picks the player's own guess from every round, best first, and a missed round as a zero without a guess", () => {
    const rounds = yourRounds(
      {
        standings: [],
        maxPossibleScore: 15000,
        rounds: [
          { round: round(1), actualX: 0.5, actualY: 0.5, actualFloor: 0, results: [result(1, 2000), result(2, 4000)] },
          { round: round(2), actualX: 0.3, actualY: 0.3, actualFloor: 1, results: [result(2, 1000)] },
          { round: round(3), actualX: 0.7, actualY: 0.7, actualFloor: 0, results: [result(1, 4500)] },
        ],
      },
      1,
    )

    expect(rounds.map((r) => [r.roundNumber, r.score])).toEqual([
      [3, 4500],
      [1, 2000],
      [2, 0],
    ])
    expect(rounds[0]).toMatchObject({ guessFloor: 1, actualFloor: 0 })
    expect(rounds[2]).toMatchObject({
      tier: 'Miss',
      guessX: null,
      guessY: null,
      guessFloor: null,
      distanceUnits: null,
      actualX: 0.3,
      actualFloor: 1,
    })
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
