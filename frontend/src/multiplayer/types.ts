export interface GuestSessionDto {
  playerId: number
  nickname: string
  token: string
}

export interface LobbyMemberDto {
  playerId: number
  nickname: string
  isReady: boolean
  isHost: boolean
}

export interface LobbyDto {
  id: number
  joinCode: string
  status: string
  mapCodes: string[]
  roundCount: number
  maxPlayers: number
  members: LobbyMemberDto[]
}

export interface MatchRoundDto {
  roundNumber: number
  locationId: number
  mapCode: string
  imageUrl: string
  minimapUrl: string
}

export interface StartMatchResultDto {
  matchId: number
  lobbyId: number
  totalRounds: number
  round: MatchRoundDto
  standings: PlayerStandingDto[]
  guessedPlayerIds: number[]
  /** How long the round had left when this was sent; null for a round from before rounds had a time limit. */
  roundTimeLeftMs: number | null
  /** The full length of a round, which the timer's line is measured against. */
  roundDurationMs: number
}

export interface SubmitGuessAckDto {
  score: number
}

export interface PlayerGuessedDto {
  roundNumber: number
  playerId: number
  /** The first guess of a round shortens it, so every guess says how long is left. */
  roundTimeLeftMs: number | null
}

export interface PlayerRoundResultDto {
  playerId: number
  nickname: string
  x: number
  y: number
  floor: number
  distanceUnits: number
  score: number
  tier: string
}

export interface RoundCompletedDto {
  roundNumber: number
  actualX: number
  actualY: number
  actualFloor: number
  results: PlayerRoundResultDto[]
  nextRound: MatchRoundDto | null
  standings: PlayerStandingDto[]
  maxScore: number
  /** Includes the few seconds these results are shown before the next round starts. */
  nextRoundTimeLeftMs: number | null
}

export interface PlayerStandingDto {
  playerId: number
  nickname: string
  totalScore: number
}

export interface FinalStandingDto extends PlayerStandingDto {
  roundsWon: number
}

export interface MatchRoundSummaryDto {
  round: MatchRoundDto
  actualX: number
  actualY: number
  actualFloor: number
  results: PlayerRoundResultDto[]
}

export interface MatchSummaryDto {
  standings: FinalStandingDto[]
  rounds: MatchRoundSummaryDto[]
  maxPossibleScore: number
}

export interface CurrentSessionDto {
  lobby: LobbyDto
  match: StartMatchResultDto | null
}
