import { useState } from 'react'
import './App.css'
import { useGame } from './hooks/useGame'
import AppHeader from './components/AppHeader'
import HeaderBackButton from './components/HeaderBackButton'
import HomeHeaderActions from './components/HomeHeaderActions'
import HomeScreen from './components/HomeScreen'
import StartScreen from './components/StartScreen'
import GameScreen from './components/GameScreen'
import ResultScreen from './components/ResultScreen'
import RoundStats from './components/RoundStats'
import SummaryScreen from './components/SummaryScreen'
import MultiplayerApp from './multiplayer/MultiplayerApp'
import { getStoredNickname, hasStoredMultiplayerIdentity } from './multiplayer/useMultiplayer'
import { loadLastMatch } from './lastMatch'
import type { GameSummaryDto } from './types'

type Mode = 'home' | 'lastMatch' | 'single' | 'multiplayer'

interface SinglePlayerAppProps {
  initialMatch: GameSummaryDto | null
  onBackToModes: () => void
}

function playedMapCode({ rounds }: GameSummaryDto): string | null | undefined {
  return rounds.every((round) => round.mapCode === rounds[0].mapCode) ? rounds[0].mapCode : null
}

function SinglePlayerApp({ initialMatch, onBackToModes }: SinglePlayerAppProps) {
  const game = useGame()
  const [lastMatch, setLastMatch] = useState(initialMatch)
  const { screen, round, guess, result } = game

  const shownMatch = screen === 'start' ? lastMatch : screen === 'summary' ? game.summary : null
  const shownMapCode = screen === 'start' && lastMatch ? playedMapCode(lastMatch) : game.mapCode

  const changeMap = () => {
    setLastMatch(null)
    game.backToStart()
  }

  const playAgain = () => {
    if (shownMapCode === undefined) changeMap()
    else game.start(shownMapCode ?? undefined)
  }

  return (
    <>
      {screen !== 'result' && (
        <AppHeader>
          {(screen === 'start' || screen === 'summary') && (
            <HeaderBackButton onClick={onBackToModes}>{shownMatch ? 'Main menu' : 'Back to modes'}</HeaderBackButton>
          )}
          {screen === 'playing' && (
            <RoundStats
              mapName={round ? game.mapNameOf(round.mapCode) : ''}
              roundNumber={game.roundIndex + 1}
              totalRounds={game.totalRounds}
              score={game.totalScore}
            />
          )}
        </AppHeader>
      )}
      {screen === 'start' && !shownMatch && <StartScreen maps={game.maps} onStart={game.start} />}
      {screen === 'playing' && round && <GameScreen key={round.locationId} round={round} onGuess={game.makeGuess} />}
      {screen === 'result' && round && guess && result && (
        <ResultScreen
          round={round}
          guess={guess}
          result={result}
          roundNumber={game.roundIndex + 1}
          totalRounds={game.totalRounds}
          totalScore={game.totalScore}
          nextLabel={game.isLastRound ? 'See summary' : 'Next round'}
          onNext={game.next}
          onQuit={onBackToModes}
        />
      )}
      {shownMatch && (
        <SummaryScreen
          summary={shownMatch}
          mapCode={shownMapCode}
          mapNameOf={game.mapNameOf}
          onPlayAgain={playAgain}
          onChangeMap={changeMap}
        />
      )}
    </>
  )
}

function App() {
  // A refresh must not drop a player out of a multiplayer match back onto the home screen:
  // if they have a guest identity stored, that's where they were, so that's where to reopen.
  const [mode, setMode] = useState<Mode>(() => (hasStoredMultiplayerIdentity() ? 'multiplayer' : 'home'))
  const [joinCode, setJoinCode] = useState<string | null>(null)
  const lastMatch = mode === 'home' || mode === 'lastMatch' ? loadLastMatch() : null

  return (
    <>
      {(mode === 'home' || mode === 'multiplayer') && (
        <AppHeader>
          {mode === 'home' && (
            <HomeHeaderActions
              hasLastMatch={lastMatch !== null}
              nickname={getStoredNickname()}
              onOpenLastMatch={() => setMode('lastMatch')}
            />
          )}
        </AppHeader>
      )}
      {mode === 'home' && (
        <HomeScreen
          onPlaySingle={() => setMode('single')}
          onCreateLobby={() => setMode('multiplayer')}
          onJoinLobby={(code) => {
            setJoinCode(code)
            setMode('multiplayer')
          }}
        />
      )}
      {(mode === 'single' || mode === 'lastMatch') && (
        <SinglePlayerApp initialMatch={lastMatch} onBackToModes={() => setMode('home')} />
      )}
      {mode === 'multiplayer' && <MultiplayerApp joinCode={joinCode} />}
    </>
  )
}

export default App
