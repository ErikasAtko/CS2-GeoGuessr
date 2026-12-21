import { useEffect, useRef, useState } from 'react'
import { errorText } from '../failure'
import type { FloorPin } from '../types'
import { submitMatchGuess } from './api'
import type { PlayerIdentity } from './useGuestIdentity'
import { useAutoAdvance } from './useAutoAdvance'
import type { MatchSummaryDto, PlayerGuessedDto, RoundCompletedDto, StartMatchResultDto } from './types'

/** Where the player is once they are in a lobby: still waiting in it, or somewhere in its match. */
export type MatchPhase = 'lobby' | 'playing' | 'roundResult' | 'finished'

/** When a round runs out, on this browser's clock. */
interface RoundDeadline {
  roundNumber: number
  at: Date
}

// The server sends how long is left rather than a clock time, so a browser whose clock is off still ends the round
// at the same moment as everyone else.
const deadlineOf = (roundNumber: number, timeLeftMs: number | null): RoundDeadline | null =>
  typeof timeLeftMs !== 'number' ? null : { roundNumber, at: new Date(Date.now() + timeLeftMs) }

export function useMatch(identity: PlayerIdentity | null, setError: (message: string | null) => void) {
  const [phase, setPhase] = useState<MatchPhase>('lobby')
  const [match, setMatch] = useState<StartMatchResultDto | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [guesses, setGuesses] = useState<Pick<PlayerGuessedDto, 'roundNumber' | 'playerId'>[]>([])
  const [roundResult, setRoundResult] = useState<RoundCompletedDto | null>(null)
  const [summary, setSummary] = useState<MatchSummaryDto | null>(null)
  // Can be for the round after the one shown: the next round's time is known as soon as its results are.
  const [deadline, setDeadline] = useState<RoundDeadline | null>(null)

  // What is on screen right now, for answers that arrive long after the render that asked for them.
  const latest = useRef({ match, roundResult, summary })
  useEffect(() => {
    latest.current = { match, roundResult, summary }
  })

  const enterMatch = (started: StartMatchResultDto) => {
    setMatch(started)
    setGuesses(started.guessedPlayerIds.map((playerId) => ({ roundNumber: started.round.roundNumber, playerId })))
    setSubmitted(!!identity && started.guessedPlayerIds.includes(identity.playerId))
    setDeadline(deadlineOf(started.round.roundNumber, started.roundTimeLeftMs))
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
    const shortened = deadlineOf(dto.roundNumber, dto.roundTimeLeftMs)
    if (shortened) setDeadline(shortened)
  }

  /**
   * Catches up with the running match after a reconnect. Live updates are already coming in again by the time the
   * server's answer arrives, so it can be older than what is on screen; then it changes nothing.
   */
  const resumeMatch = (current: StartMatchResultDto) => {
    const shown = latest.current
    if (shown.match?.matchId !== current.matchId) return enterMatch(current)
    if (shown.summary) return

    const { roundNumber } = current.round
    const shownRound = shown.roundResult
      ? (shown.roundResult.nextRound?.roundNumber ?? Infinity)
      : shown.match.round.roundNumber
    if (roundNumber < shownRound) return
    if (roundNumber > shownRound) return enterMatch(current)

    // The same round, or the results right before it: only the guesses made in the meantime are new. An error about
    // a guess that didn't get through stays, since the player has to send it again.
    current.guessedPlayerIds.forEach((playerId) =>
      playerGuessed({ roundNumber, playerId, roundTimeLeftMs: current.roundTimeLeftMs }),
    )
    if (!shown.roundResult && identity && current.guessedPlayerIds.includes(identity.playerId)) setSubmitted(true)
  }

  /** The standings of a match that ended while the connection was gone, unless the player has moved on since. */
  const matchEnded = (matchId: number, dto: MatchSummaryDto) => {
    const shown = latest.current
    if (shown.match?.matchId !== matchId || shown.summary) return
    setSummary(dto)
    // The last round's results stay until the player moves on, as in matchFinished. Anything else on screen is out
    // of date, and an earlier round's results would count down to a round that is already over.
    if (shown.roundResult && !shown.roundResult.nextRound) return
    setRoundResult(null)
    setError(null)
    setPhase('finished')
  }

  const roundCompleted = (dto: RoundCompletedDto) => {
    setMatch((m) => (m ? { ...m, standings: dto.standings } : m))
    if (dto.nextRound) setDeadline(deadlineOf(dto.nextRound.roundNumber, dto.nextRoundTimeLeftMs))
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
  const submitGuess = (pin: FloorPin) => {
    if (!identity || !match || submitted) return
    setSubmitted(true)
    setError(null)
    submitMatchGuess(identity.token, match.matchId, match.round.roundNumber, pin).catch((e) => {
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

  const roundDeadline = deadline && deadline.roundNumber === match?.round.roundNumber ? deadline.at : null
  const guessedThisRound = guesses.filter((g) => g.roundNumber === match?.round.roundNumber).map((g) => g.playerId)

  const showStandings = () => {
    if (summary) setPhase('finished')
  }

  const backToLobby = () => {
    if (phase === 'lobby') return
    setMatch(null)
    setGuesses([])
    setSubmitted(false)
    setDeadline(null)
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
    roundDeadline,
    roundResult,
    summary,
    autoAdvanceSeconds,
    enterMatch,
    resumeMatch,
    matchEnded,
    playerGuessed,
    roundCompleted,
    matchFinished,
    submitGuess,
    showStandings,
    backToLobby,
  }
}
