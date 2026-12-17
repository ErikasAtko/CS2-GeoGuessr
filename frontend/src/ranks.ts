export function sharedRanks(scoresBestFirst: readonly number[]): number[] {
  const ranks: number[] = []
  scoresBestFirst.forEach((score, i) => {
    ranks.push(i > 0 && score === scoresBestFirst[i - 1] ? ranks[i - 1] : i + 1)
  })
  return ranks
}
