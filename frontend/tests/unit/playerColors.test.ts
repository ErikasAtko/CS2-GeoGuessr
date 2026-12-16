import { describe, expect, it } from 'vitest'
import { playerColor } from '../../src/playerColors'

describe('playerColor', () => {
  it('gives each of 8 players their own colour by join order', () => {
    const members = Array.from({ length: 8 }, (_, i) => ({ playerId: 100 + i }))

    const colors = members.map((m) => playerColor(m.playerId, members))

    expect(colors[0]).toBe('var(--player-1)')
    expect(colors[7]).toBe('var(--player-8)')
    expect(new Set(colors).size).toBe(8)
  })
})
