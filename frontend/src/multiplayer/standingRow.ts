import type { ScoreboardRow } from '../components/ScoreboardTable'
import { playerColor } from '../playerColors'
import type { LobbyMemberDto, PlayerStandingDto } from './types'

/** One player's line on the scoreboard, in their match colour. */
export function standingRow(standing: PlayerStandingDto, members: readonly LobbyMemberDto[]): ScoreboardRow {
  return {
    playerId: standing.playerId,
    name: standing.nickname,
    color: playerColor(standing.playerId, members),
    score: standing.totalScore,
  }
}
