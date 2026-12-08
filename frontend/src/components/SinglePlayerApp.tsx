import { useState } from 'react'
import { useGame } from '../hooks/useGame'
import type { FinishedMatch } from '../lastMatch'
import type { MapChoice } from '../mapChoice'
import AppHeader from './AppHeader'
import ErrorBanner from './ErrorBanner'
import GameScreen from './GameScreen'
import HeaderBackButton from './HeaderBackButton'
import ResultScreen from './ResultScreen'
import RoundStats from './RoundStats'
import StartScreen from './StartScreen'
import SummaryScreen from './SummaryScreen'

interface Props {
  initialMatch: FinishedMatch | null
  onBackToModes: () => void
}

export default function SinglePlayerApp({ initialMatch, onBackToModes }: Props) {
  const game = useGame()
  const [lastMatch, setLastMatch] = useState(initialMatch)
  const { screen, round, guess, result } = game

  const shownMatch = screen === 'start' ? lastMatch : screen === 'summary' ? game.finishedMatch : null

  const changeMap = () => {
    setLastMatch(null)
    game.backToStart()
  }

  const playAgain = (choice: MapChoice) => game.start(choice.kind === 'map' ? choice.code : undefined)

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
      {game.failure && <ErrorBanner failure={game.failure} />}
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
          summary={shownMatch.summary}
          mapChoice={shownMatch.mapChoice}
          mapNameOf={game.mapNameOf}
          onPlayAgain={() => playAgain(shownMatch.mapChoice)}
          onChangeMap={changeMap}
        />
      )}
    </>
  )
}
