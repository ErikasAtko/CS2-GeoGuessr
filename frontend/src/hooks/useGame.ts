import { useRef, useState } from 'react'
import { getSummary, startGame, submitGuess } from '../api'
import { failureMessage, type Failure } from '../failure'
import { saveLastMatch, type FinishedMatch } from '../lastMatch'
import type { FloorPin, GameDto, GuessResultDto, RoundGuessDto } from '../types'
import { useMaps } from './useMaps'

export type Screen = 'start' | 'playing' | 'result' | 'summary'

// Owns the game's state and its backend calls, so App only decides which screen to render.
export function useGame() {
  const [screen, setScreen] = useState<Screen>('start')
  const { maps, failure: mapsFailure } = useMaps()
  const [game, setGame] = useState<GameDto | null>(null)
  const [roundIndex, setRoundIndex] = useState(0)
  const [guesses, setGuesses] = useState<RoundGuessDto[]>([])
  const [totalScore, setTotalScore] = useState(0)
  const [guess, setGuess] = useState<FloorPin | null>(null)
  const [result, setResult] = useState<GuessResultDto | null>(null)
  const [finishedMatch, setFinishedMatch] = useState<FinishedMatch | null>(null)
  const [failure, setFailure] = useState<Failure | null>(null)
  // A ref, not state: a second click in the same moment must see it before React re-renders.
  const busy = useRef(false)

  // Every backend call goes through here: one request at a time (a double-clicked Guess would
  // otherwise send the same round twice), and a failure is shown with a way to retry instead of
  // only being logged to the console.
  function request<T>(action: string, call: () => Promise<T>, onDone: (value: T) => void, retry: () => void) {
    if (busy.current) return
    busy.current = true
    setFailure(null)
    call()
      .then((value) => {
        busy.current = false
        onDone(value)
      })
      .catch((error: unknown) => {
        busy.current = false
        setFailure({ message: failureMessage(action, error), retry })
      })
  }

  const round = game?.rounds[roundIndex] ?? null
  const totalRounds = game?.rounds.length ?? 0
  const isLastRound = roundIndex === totalRounds - 1

  const mapNameOf = (code: string) => {
    if (maps.length === 0) return ''
    return maps.find((map) => map.code === code)?.displayName ?? code
  }

  const start = (mapCodes: string[]) => {
    request(
      'start the game',
      () => startGame(mapCodes),
      (nextGame) => {
        setGame(nextGame)
        setRoundIndex(0)
        setGuesses([])
        setTotalScore(0)
        setGuess(null)
        setResult(null)
        setFinishedMatch(null)
        setScreen('playing')
      },
      () => start(mapCodes),
    )
  }

  const makeGuess = (pin: FloorPin | null) => {
    if (!round) return
    request(
      'send your guess',
      () => submitGuess(round.locationId, pin),
      (nextResult) => {
        setGuess(pin)
        setResult(nextResult)
        setTotalScore((total) => total + nextResult.score)
        setGuesses((previous) => [
          ...previous,
          { locationId: round.locationId, x: pin?.x ?? null, y: pin?.y ?? null, floor: pin?.floor ?? 0 },
        ])
        setScreen('result')
      },
      () => makeGuess(pin),
    )
  }

  const next = () => {
    if (!isLastRound) {
      setFailure(null)
      setRoundIndex((index) => index + 1)
      setGuess(null)
      setResult(null)
      setScreen('playing')
      return
    }
    request(
      'get the summary',
      () => getSummary(guesses),
      (summary) => {
        const match: FinishedMatch = { summary, mapCodes: game?.mapCodes ?? [] }
        setFinishedMatch(match)
        saveLastMatch(match)
        setScreen('summary')
      },
      next,
    )
  }

  const backToStart = () => {
    setFailure(null)
    setScreen('start')
  }

  return {
    screen,
    maps,
    mapNameOf,
    round,
    roundIndex,
    totalRounds,
    isLastRound,
    totalScore,
    guess,
    result,
    finishedMatch,
    failure: failure ?? mapsFailure,
    start,
    makeGuess,
    next,
    backToStart,
  }
}
