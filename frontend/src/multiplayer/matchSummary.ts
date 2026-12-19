import { sharedRanks } from '../ranks'
import type { RoundSummaryDto } from '../types'
import type { FinalStandingDto, MatchSummaryDto } from './types'

export const NO_GUESS_TIER = 'Miss'

export interface PlacedStanding extends FinalStandingDto {
  place: number
}

export function placedStandings(standings: readonly FinalStandingDto[]): PlacedStanding[] {
  const sorted = [...standings].sort((a, b) => b.totalScore - a.totalScore)
  const places = sharedRanks(sorted.map((s) => s.totalScore))
  return sorted.map((s, i) => ({ ...s, place: places[i] }))
}

export function yourRounds(summary: MatchSummaryDto, playerId: number | null): RoundSummaryDto[] {
  return summary.rounds
    .map(({ round, actualX, actualY, actualFloor, results }) => {
      const yours = results.find((r) => r.playerId === playerId)
      return {
        roundNumber: round.roundNumber,
        imageUrl: round.imageUrl,
        distanceUnits: yours?.distanceUnits ?? null,
        score: yours?.score ?? 0,
        tier: yours?.tier ?? NO_GUESS_TIER,
        guessX: yours?.x ?? null,
        guessY: yours?.y ?? null,
        actualX,
        actualY,
        guessFloor: yours?.floor ?? null,
        actualFloor,
        mapCode: round.mapCode,
        minimapUrl: round.minimapUrl,
      }
    })
    .sort((a, b) => b.score - a.score || a.roundNumber - b.roundNumber)
}
