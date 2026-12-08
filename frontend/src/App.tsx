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

type Mode = 'home' | 'lastMatch' | 'single' | 'multiplayer'

interface SinglePlayerAppProps {
  onBackToModes: () => void
}

function SinglePlayerApp({ onBackToModes }: SinglePlayerAppProps) {
  const game = useGame()
  const { screen, round, guess, result, summary } = game
  const mapName = game.maps.find((map) => map.code === round?.mapCode)?.displayName ?? round?.mapCode ?? ''

  return (
    <>
      {screen !== 'result' && (
        <AppHeader>
          {screen === 'start' && <HeaderBackButton onClick={onBackToModes}>Back to modes</HeaderBackButton>}
          {screen === 'playing' && (
            <RoundStats
              mapName={mapName}
              roundNumber={game.roundIndex + 1}
              totalRounds={game.totalRounds}
              score={game.totalScore}
            />
          )}
        </AppHeader>
      )}
      {screen === 'start' && <StartScreen maps={game.maps} onStart={game.start} />}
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
      {screen === 'summary' && summary && <SummaryScreen summary={summary} onPlayAgain={game.backToStart} />}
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
      {mode !== 'single' && (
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
      {mode === 'lastMatch' && lastMatch && <SummaryScreen summary={lastMatch} onPlayAgain={() => setMode('single')} />}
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
      {mode === 'single' && <SinglePlayerApp onBackToModes={() => setMode('home')} />}
      {mode === 'multiplayer' && <MultiplayerApp joinCode={joinCode} />}
    </>
  )
}

export default App
