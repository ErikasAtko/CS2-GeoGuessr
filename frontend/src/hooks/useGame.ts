import { useEffect, useState } from 'react'
import { getMaps, getSummary, startGame, submitGuess } from '../api'
import { saveLastMatch, type FinishedMatch } from '../lastMatch'
import type { GameDto, GuessPoint, GuessResultDto, MapDto, RoundGuessDto } from '../types'

export type Screen = 'start' | 'playing' | 'result' | 'summary'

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

  useEffect(() => {
    getMaps().then(setMaps).catch(console.error)
  }, [])

  const round = game?.rounds[roundIndex] ?? null
  const totalRounds = game?.rounds.length ?? 0
  const isLastRound = roundIndex === totalRounds - 1

  const mapNameOf = (code: string) => {
    if (maps.length === 0) return ''
    return maps.find((map) => map.code === code)?.displayName ?? code
  }

  const start = (code?: string) => {
    startGame(code)
      .then((nextGame) => {
        setGame(nextGame)
        setRoundIndex(0)
        setGuesses([])
        setTotalScore(0)
        setGuess(null)
        setResult(null)
        setFinishedMatch(null)
        setScreen('playing')
      })
      .catch(console.error)
  }

  const makeGuess = (point: GuessPoint) => {
    if (!round) return
    setGuess(point)
    submitGuess(round.locationId, point.x, point.y)
      .then((nextResult) => {
        setResult(nextResult)
        setTotalScore((total) => total + nextResult.score)
        setGuesses((previous) => [...previous, { locationId: round.locationId, x: point.x, y: point.y }])
        setScreen('result')
      })
      .catch(console.error)
  }

  const next = () => {
    if (!isLastRound) {
      setRoundIndex((index) => index + 1)
      setGuess(null)
      setResult(null)
      setScreen('playing')
      return
    }
    getSummary(guesses)
      .then((summary) => {
        const match: FinishedMatch = {
          summary,
          mapChoice: game?.mapCode ? { kind: 'map', code: game.mapCode } : { kind: 'any' },
        }
        setFinishedMatch(match)
        saveLastMatch(match)
        setScreen('summary')
      })
      .catch(console.error)
  }

  const backToStart = () => setScreen('start')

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
    start,
    makeGuess,
    next,
    backToStart,
  }
}
