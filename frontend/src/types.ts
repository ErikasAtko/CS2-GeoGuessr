export interface MapDto {
  id: number
  code: string
  displayName: string
  minimapUrl: string
  locationCount: number
}

export interface RoundDto {
  locationId: number
  mapCode: string
  minimapUrl: string
  imageUrl: string
}

export interface GuessResultDto {
  actualX: number
  actualY: number
  actualFloor: number
  guessFloor: number | null
  distanceUnits: number | null
  score: number
  maxScore: number
  tier: string
}

export interface GameDto {
  mapCodes: string[]
  rounds: RoundDto[]
}

export interface RoundGuessDto {
  locationId: number
  x: number | null
  y: number | null
  floor: number
}

export interface RoundSummaryDto {
  roundNumber: number
  imageUrl: string
  distanceUnits: number | null
  score: number
  tier: string
  guessX: number | null
  guessY: number | null
  actualX: number
  actualY: number
  guessFloor: number | null
  actualFloor: number
  mapCode: string
  minimapUrl: string
}

export interface GameSummaryDto {
  totalScore: number
  maxPossibleScore: number
  averageScore: number
  rounds: RoundSummaryDto[]
}

export interface GuessPoint {
  x: number
  y: number
}

export interface FloorPin extends GuessPoint {
  floor: number
}

export interface AuthSessionDto {
  accountId: number
  playerId: number
  username: string
  email: string
  token: string
  expiresAt: string
}

export interface AccountDto {
  id: number
  playerId: number
  username: string
  email: string
  createdAt: string
}

export interface MapStatsDto {
  mapCode: string
  mapName: string
  roundsPlayed: number
  averageScore: number
  bestScore: number
  averageDistanceUnits: number
}

export interface RecentMatchDto {
  matchId: number
  finishedAt: string
  score: number
  placement: number
  playerCount: number
}

export interface PlayerStatsDto {
  playerId: number
  nickname: string
  isRegistered: boolean
  matchesPlayed: number
  matchesWon: number
  winRate: number
  totalScore: number
  averageMatchScore: number
  bestMatchScore: number
  roundsPlayed: number
  averageRoundScore: number
  bestRoundScore: number
  perfectRounds: number
  averageDistanceUnits: number
  maps: MapStatsDto[]
  recentMatches: RecentMatchDto[]
}
