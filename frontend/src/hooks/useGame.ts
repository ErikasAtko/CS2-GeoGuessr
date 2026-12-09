import { useEffect, useRef, useState } from 'react'
import { getMaps, getSummary, startGame, submitGuess } from '../api'
import { saveLastMatch, type FinishedMatch } from '../lastMatch'
import type { GameDto, GuessPoint, GuessResultDto, MapDto, RoundGuessDto } from '../types'

export type Screen = 'start' | 'playing' | 'result' | 'summary'

/** A request that failed: what to tell the player, and how to try the same thing again. */
export interface Failure {
  message: string
  retry: () => void
}

// fetch rejects with a TypeError when it gets no answer at all, and api.ts throws a plain Error for an
// error status, so the two causes get different advice.
function failureMessage(action: string, error: unknown) {
  if (error instanceof TypeError) return `Could not reach the server to ${action}. Check your connection and try again.`
  return `The server could not ${action}. Try again in a moment.`
}

// Owns the game's state and its backend calls, so App only decides which screen to render.
export function useGame() {
  const [screen, setScreen] = useState<Screen>('start')
  const [maps, setMaps] = useState<MapDto[]>([])
  const [game, setGame] = useState<GameDto | null>(null)
  const [roundIndex, setRoundIndex] = useState(0)
  const [guesses, setGuesses] = useState<RoundGuessDto[]>([])
  const [totalScore, setTotalScore] = useState(0)
  const [guess, setGuess] = useState<GuessPoint | null>(null)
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

  const loadMaps = () => request('load the maps', getMaps, setMaps, loadMaps)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(loadMaps, [])

  const round = game?.rounds[roundIndex] ?? null
  const totalRounds = game?.rounds.length ?? 0
  const isLastRound = roundIndex === totalRounds - 1

  const mapNameOf = (code: string) => {
    if (maps.length === 0) return ''
    return maps.find((map) => map.code === code)?.displayName ?? code
  }

  const start = (code?: string) => {
    request(
      'start the game',
      () => startGame(code),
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
      () => start(code),
    )
  }

  const makeGuess = (point: GuessPoint) => {
    if (!round) return
    request(
      'send your guess',
      () => submitGuess(round.locationId, point.x, point.y),
      (nextResult) => {
        setGuess(point)
        setResult(nextResult)
        setTotalScore((total) => total + nextResult.score)
        setGuesses((previous) => [...previous, { locationId: round.locationId, x: point.x, y: point.y }])
        setScreen('result')
      },
      () => makeGuess(point),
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
        const match: FinishedMatch = {
          summary,
          mapChoice: game?.mapCode ? { kind: 'map', code: game.mapCode } : { kind: 'any' },
        }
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
    failure,
    start,
    makeGuess,
    next,
    backToStart,
  }
}
