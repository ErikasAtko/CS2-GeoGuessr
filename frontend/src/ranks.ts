export function sharedRanks(scoresBestFirst: readonly number[]): number[] {
  const ranks: number[] = []
  scoresBestFirst.forEach((score, i) => {
    ranks.push(i > 0 && score === scoresBestFirst[i - 1] ? ranks[i - 1] : i + 1)
  })
  return ranks
}

export interface TotalAfterRound {
  playerId: number
  total: number
  roundScore: number
}

/** Places each player moved up (positive) or down (negative) this round, from their totals before and after it. */
export function placesMoved(players: readonly TotalAfterRound[]): Map<number, number> {
  const rankBy = (totalOf: (p: TotalAfterRound) => number) => {
    const sorted = [...players].sort((a, b) => totalOf(b) - totalOf(a))
    const ranks = sharedRanks(sorted.map(totalOf))
    return new Map(sorted.map((p, i) => [p.playerId, ranks[i]]))
  }
  const before = rankBy((p) => p.total - p.roundScore)
  const after = rankBy((p) => p.total)
  return new Map(players.map((p) => [p.playerId, before.get(p.playerId)! - after.get(p.playerId)!]))
}
