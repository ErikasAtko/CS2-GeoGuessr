const PLAYER_COLOR_COUNT = 8

export function playerColor(playerId: number, members: readonly { playerId: number }[]): string {
  const index = members.findIndex((m) => m.playerId === playerId)
  if (index === -1) return 'var(--text-muted)'
  return `var(--player-${(index % PLAYER_COLOR_COUNT) + 1})`
}
