import { useState } from 'react'
import { errorText } from '../failure'
import type { GuessPoint } from '../types'
import { submitMatchGuess } from './api'
import type { PlayerIdentity } from './useGuestIdentity'
import { useAutoAdvance } from './useAutoAdvance'
import type { MatchSummaryDto, PlayerGuessedDto, RoundCompletedDto, StartMatchResultDto } from './types'

/** Where the player is once they are in a lobby: still waiting in it, or somewhere in its match. */
export type MatchPhase = 'lobby' | 'playing' | 'roundResult' | 'finished'

export function useMatch(identity: PlayerIdentity | null, setError: (message: string | null) => void) {
  const [phase, setPhase] = useState<MatchPhase>('lobby')
  const [match, setMatch] = useState<StartMatchResultDto | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [guesses, setGuesses] = useState<PlayerGuessedDto[]>([])
  const [roundResult, setRoundResult] = useState<RoundCompletedDto | null>(null)
  const [summary, setSummary] = useState<MatchSummaryDto | null>(null)

  const enterMatch = (started: StartMatchResultDto) => {
    setMatch(started)
    setGuesses(started.guessedPlayerIds.map((playerId) => ({ roundNumber: started.round.roundNumber, playerId })))
    setSubmitted(!!identity && started.guessedPlayerIds.includes(identity.playerId))
    setRoundResult(null)
    setSummary(null)
    setError(null)
    setPhase('playing')
  }

  const playerGuessed = (dto: PlayerGuessedDto) => {
    setGuesses((current) =>
      current.some((g) => g.roundNumber === dto.roundNumber && g.playerId === dto.playerId)
        ? current
        : [...current, dto],
    )
  }

  const roundCompleted = (dto: RoundCompletedDto) => {
    setMatch((m) => (m ? { ...m, standings: dto.standings } : m))
    setRoundResult(dto)
    setError(null)
    setPhase('roundResult')
  }

  // On the last round this arrives right after RoundCompleted. Stay on the round results so
  // players can see where the last location was; they move on with showStandings().
  const matchFinished = (dto: MatchSummaryDto) => {
    setSummary(dto)
    setPhase((current) => (current === 'roundResult' ? current : 'finished'))
  }

  // Takes the point directly rather than reading it back from state, since the caller just
  // picked it in the same click and a separate "set pending, then submit" pair would read a
  // stale value until React re-renders.
  const submitGuess = (point: GuessPoint) => {
    if (!identity || !match || submitted) return
    setSubmitted(true)
    setError(null)
    submitMatchGuess(identity.token, match.matchId, match.round.roundNumber, point.x, point.y).catch((e) => {
      setError(errorText('send your guess', e))
      setSubmitted(false)
    })
  }

  const upcomingRound = phase === 'roundResult' ? (roundResult?.nextRound ?? null) : null
  const autoAdvanceSeconds = useAutoAdvance(upcomingRound, (nextRound) => {
    setMatch((m) => (m ? { ...m, round: nextRound } : m))
    setSubmitted(false)
    setRoundResult(null)
    setError(null)
    setPhase('playing')
  })

  const guessedThisRound = guesses.filter((g) => g.roundNumber === match?.round.roundNumber).map((g) => g.playerId)

  const showStandings = () => {
    if (summary) setPhase('finished')
  }

  const backToLobby = () => {
    if (phase === 'lobby') return
    setMatch(null)
    setGuesses([])
    setSubmitted(false)
    setRoundResult(null)
    setSummary(null)
    setError(null)
    setPhase('lobby')
  }

  return {
    phase,
    match,
    submitted,
    guessedThisRound,
    roundResult,
    summary,
    autoAdvanceSeconds,
    enterMatch,
    playerGuessed,
    roundCompleted,
    matchFinished,
    submitGuess,
    showStandings,
    backToLobby,
  }
}
