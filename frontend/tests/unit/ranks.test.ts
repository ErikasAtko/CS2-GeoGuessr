import { describe, expect, it } from 'vitest'
import { placesMoved, rowsMoved } from '../../src/ranks'

describe('rowsMoved', () => {
  it('slides a player who overtook others up by the rows they passed, and those players down by one', () => {
    const players = [
      { playerId: 2, total: 9500, roundScore: 2000 },
      { playerId: 1, total: 9000, roundScore: 0 },
      { playerId: 3, total: 8000, roundScore: 0 },
    ]

    expect(rowsMoved(players)).toEqual(
      new Map([
        [2, 2],
        [1, -1],
        [3, -1],
      ]),
    )
  })

  it('keeps the row still for a player who only drew level, though they gained a place', () => {
    const players = [
      { playerId: 1, total: 100, roundScore: 0 },
      { playerId: 2, total: 100, roundScore: 10 },
    ]

    expect(placesMoved(players).get(2)).toBe(1)
    expect([...rowsMoved(players).values()]).toEqual([0, 0])
  })
})
