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

const totalBefore = (p: TotalAfterRound) => p.total - p.roundScore
const totalAfter = (p: TotalAfterRound) => p.total

function bestFirst(players: readonly TotalAfterRound[], totalOf: (p: TotalAfterRound) => number) {
  return [...players].sort((a, b) => totalOf(b) - totalOf(a))
}

function difference(
  players: readonly TotalAfterRound[],
  positionBy: (totalOf: (p: TotalAfterRound) => number) => Map<number, number>,
) {
  const before = positionBy(totalBefore)
  const after = positionBy(totalAfter)
  return new Map(players.map((p) => [p.playerId, before.get(p.playerId)! - after.get(p.playerId)!]))
}

/** Places each player moved up (positive) or down (negative) this round, from their totals before and after it. */
export function placesMoved(players: readonly TotalAfterRound[]): Map<number, number> {
  return difference(players, (totalOf) => {
    const sorted = bestFirst(players, totalOf)
    const ranks = sharedRanks(sorted.map(totalOf))
    return new Map(sorted.map((p, i) => [p.playerId, ranks[i]]))
  })
}

/**
 * Rows each player's line moved up (positive) or down (negative) in a list ordered by total, given in that
 * order. Unlike places, tied players still sit on separate rows, so this is what a row slides by.
 */
export function rowsMoved(playersBestFirst: readonly TotalAfterRound[]): Map<number, number> {
  return difference(
    playersBestFirst,
    (totalOf) => new Map(bestFirst(playersBestFirst, totalOf).map((p, i) => [p.playerId, i])),
  )
}
