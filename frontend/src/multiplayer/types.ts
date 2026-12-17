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
}

export interface SubmitGuessAckDto {
  score: number
}

export interface PlayerGuessedDto {
  roundNumber: number
  playerId: number
}

export interface PlayerRoundResultDto {
  playerId: number
  nickname: string
  x: number
  y: number
  distanceUnits: number
  score: number
  tier: string
}

export interface RoundCompletedDto {
  roundNumber: number
  actualX: number
  actualY: number
  results: PlayerRoundResultDto[]
  nextRound: MatchRoundDto | null
  standings: PlayerStandingDto[]
  maxScore: number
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
