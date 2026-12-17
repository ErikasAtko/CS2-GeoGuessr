import { useState } from 'react'
import { errorText } from '../failure'
import type { GuessPoint } from '../types'
import { submitMatchGuess } from './api'
import type { PlayerIdentity } from './useGuestIdentity'
import { useAutoAdvance } from './useAutoAdvance'
import type { PlayerStandingDto, RoundCompletedDto, StartMatchResultDto } from './types'

/** Where the player is once they are in a lobby: still waiting in it, or somewhere in its match. */
export type MatchPhase = 'lobby' | 'playing' | 'roundResult' | 'finished'

export function useMatch(identity: PlayerIdentity | null, setError: (message: string | null) => void) {
  const [phase, setPhase] = useState<MatchPhase>('lobby')
  const [match, setMatch] = useState<StartMatchResultDto | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [roundResult, setRoundResult] = useState<RoundCompletedDto | null>(null)
  const [standings, setStandings] = useState<PlayerStandingDto[] | null>(null)

  const enterMatch = (started: StartMatchResultDto) => {
    setMatch(started)
    setSubmitted(false)
    setRoundResult(null)
    setStandings(null)
    setError(null)
    setPhase('playing')
  }

  const roundCompleted = (dto: RoundCompletedDto) => {
    setMatch((m) => (m ? { ...m, standings: dto.standings } : m))
    setRoundResult(dto)
    setError(null)
    setPhase('roundResult')
  }

  // On the last round this arrives right after RoundCompleted. Stay on the round results so
  // players can see where the last location was; they move on with showStandings().
  const matchFinished = (dto: PlayerStandingDto[]) => {
    setStandings(dto)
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

  const showStandings = () => {
    if (standings) setPhase('finished')
  }

  return {
    phase,
    match,
    submitted,
    roundResult,
    standings,
    autoAdvanceSeconds,
    enterMatch,
    roundCompleted,
    matchFinished,
    submitGuess,
    showStandings,
  }
}
