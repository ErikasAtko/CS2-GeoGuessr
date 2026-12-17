import { useEffect } from 'react'
import AppHeader from '../components/AppHeader'
import ErrorBanner from '../components/ErrorBanner'
import HeaderBackButton from '../components/HeaderBackButton'
import RoundStats from '../components/RoundStats'
import { useMaps } from '../hooks/useMaps'
import { catalogMapName } from '../mapCatalog'
import type { AuthSessionDto } from '../types'
import { useMultiplayer, type MultiplayerIntent } from './useMultiplayer'
import LobbyRoom from './LobbyRoom'
import MatchStandings from './MatchStandings'
import MultiplayerGameScreen from './MultiplayerGameScreen'
import MultiplayerRoundResult from './MultiplayerRoundResult'
import NicknameScreen from './NicknameScreen'

interface Props {
  account: AuthSessionDto | null
  intent: MultiplayerIntent
  onLogIn: () => void
  onBackToModes: (message: string | null) => void
}

export default function MultiplayerApp({ account, intent, onLogIn, onBackToModes }: Props) {
  const mp = useMultiplayer(account, intent)
  const { lobby, exit } = mp
  const { maps, failure: mapsFailure } = useMaps()

  useEffect(() => {
    if (exit) onBackToModes(exit.message)
    // Only a new exit sends the player home, not a re-render that passes a new callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exit])

  // Not while a round is being played: leaving then would only be a misclick away. Reloading the
  // tab keeps the player in the lobby, so coming back resumes it (see useMultiplayer). Not while the
  // player is still getting into a lobby either: the request would still put them in it.
  const canLeave = !mp.enteringLobby && (mp.screen === 'nickname' || mp.screen === 'lobby' || mp.screen === 'finished')
  const playerId = mp.identity?.playerId ?? null
  const yourTotal = mp.match?.standings.find((s) => s.playerId === playerId)?.totalScore ?? 0

  // Going back leaves the lobby, so "Create a lobby" afterwards makes a new one. Waits for the leave, or
  // a quick click on "Create a lobby" could still find the player in the old one.
  const backToModes = () => {
    if (!lobby) return onBackToModes(null)
    void mp.leaveLobbyAction().then(() => onBackToModes(null))
  }

  // A running match can't be left, so the player stays in it: going home only closes this tab's connection
  // (this screen unmounts), the server sees them offline, and opening multiplayer again resumes the match.
  const quitMatch = () => onBackToModes(null)

  return (
    <>
      <AppHeader>
        {canLeave && (
          <HeaderBackButton onClick={backToModes}>
            {mp.screen === 'lobby' && lobby ? 'Leave lobby' : 'Back to modes'}
          </HeaderBackButton>
        )}
        {mp.screen === 'playing' && mp.match && (
          <RoundStats
            mapName={catalogMapName(mp.match.round.mapCode)}
            roundNumber={mp.match.round.roundNumber}
            totalRounds={mp.match.totalRounds}
            score={yourTotal}
          />
        )}
      </AppHeader>
      {mp.screen === 'lobby' && lobby && mapsFailure && <ErrorBanner failure={mapsFailure} />}
      {mp.screen === 'nickname' && <NicknameScreen error={mp.error} onIdentify={mp.identify} onLogIn={onLogIn} />}
      {mp.screen === 'lobby' && lobby && (
        <LobbyRoom
          lobby={lobby}
          playerId={playerId}
          maps={maps}
          isHost={mp.isHost}
          startingMatch={mp.startingMatch}
          settingReady={mp.settingReady}
          error={mp.error}
          onStartMatch={mp.startMatchAction}
          onSetReady={mp.setReadyAction}
          onChangeMaps={mp.changeMapsAction}
        />
      )}
      {mp.screen === 'playing' && mp.match && (
        <MultiplayerGameScreen
          key={mp.match.round.roundNumber}
          round={mp.match.round}
          standings={mp.match.standings}
          members={mp.matchMembers}
          playerId={playerId}
          guessedPlayerIds={mp.guessedThisRound}
          submitted={mp.submitted}
          error={mp.error}
          onSubmit={mp.submitGuess}
        />
      )}
      {mp.screen === 'roundResult' && mp.match && mp.roundResult && (
        <MultiplayerRoundResult
          round={mp.match.round}
          result={mp.roundResult}
          totalRounds={mp.match.totalRounds}
          playerId={playerId}
          members={mp.matchMembers}
          error={mp.error}
          standingsReady={!!mp.summary}
          autoAdvanceSeconds={mp.autoAdvanceSeconds}
          onShowStandings={mp.showStandings}
          onQuit={quitMatch}
        />
      )}
      {mp.screen === 'finished' && mp.summary && (
        <MatchStandings
          summary={mp.summary}
          playerId={playerId}
          members={mp.matchMembers}
          isHost={mp.isHost}
          hostName={lobby?.members.find((m) => m.isHost)?.nickname ?? null}
          reopening={mp.reopening}
          error={mp.error}
          onPlayAgain={mp.playAgainAction}
          onMainMenu={backToModes}
        />
      )}
    </>
  )
}
