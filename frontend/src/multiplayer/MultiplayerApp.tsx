import { useEffect, useRef } from 'react'
import AppHeader from '../components/AppHeader'
import HeaderBackButton from '../components/HeaderBackButton'
import type { AuthSessionDto } from '../types'
import { useMultiplayer } from './useMultiplayer'
import LobbyScreen from './LobbyScreen'
import MultiplayerGameScreen from './MultiplayerGameScreen'
import MultiplayerRoundResult from './MultiplayerRoundResult'
import MultiplayerSummaryScreen from './MultiplayerSummaryScreen'
import NicknameScreen from './NicknameScreen'

interface Props {
  account: AuthSessionDto | null
  joinCode: string | null
  onLogIn: () => void
  onBackToModes: () => void
}

export default function MultiplayerApp({ account, joinCode, onLogIn, onBackToModes }: Props) {
  const mp = useMultiplayer(account)
  const joinAttempted = useRef(false)
  const { identity, lobby, joinLobbyAction } = mp

  useEffect(() => {
    if (!joinCode || !identity || lobby || joinAttempted.current) return
    joinAttempted.current = true
    joinLobbyAction(joinCode)
  }, [joinCode, identity, lobby, joinLobbyAction])

  // Not while a round is being played: leaving then would only be a misclick away. Reloading the
  // tab keeps the player in the lobby, so coming back resumes it (see useMultiplayer).
  const canLeave = mp.screen === 'nickname' || mp.screen === 'lobby' || mp.screen === 'finished'

  // Going back leaves the lobby, so "Create a lobby" afterwards makes a new one. Waits for the leave, or
  // a quick click on "Create a lobby" could still find the player in the old one.
  const backToModes = () => {
    if (!lobby) return onBackToModes()
    void mp.leaveLobbyAction().then(onBackToModes)
  }

  return (
    <>
      <AppHeader>{canLeave && <HeaderBackButton onClick={backToModes}>Back to modes</HeaderBackButton>}</AppHeader>
      {mp.screen === 'nickname' && <NicknameScreen error={mp.error} onIdentify={mp.identify} onLogIn={onLogIn} />}
      {mp.screen === 'lobby' && (
        <LobbyScreen
          lobby={mp.lobby}
          isHost={mp.isHost}
          startingMatch={mp.startingMatch}
          error={mp.error}
          onCreateLobby={mp.createLobbyAction}
          onJoinLobby={mp.joinLobbyAction}
          onStartMatch={mp.startMatchAction}
        />
      )}
      {mp.screen === 'playing' && mp.match && (
        <MultiplayerGameScreen
          key={mp.match.round.roundNumber}
          round={mp.match.round}
          totalRounds={mp.match.totalRounds}
          submitted={mp.submitted}
          error={mp.error}
          onSubmit={mp.submitGuess}
        />
      )}
      {mp.screen === 'roundResult' && mp.match && mp.roundResult && (
        <MultiplayerRoundResult
          minimapUrl={mp.match.round.minimapUrl}
          result={mp.roundResult}
          playerId={mp.identity?.playerId ?? null}
          members={mp.lobby?.members ?? []}
          error={mp.error}
          standingsReady={!!mp.standings}
          autoAdvanceSeconds={mp.autoAdvanceSeconds}
          onShowStandings={mp.showStandings}
        />
      )}
      {mp.screen === 'finished' && mp.standings && <MultiplayerSummaryScreen standings={mp.standings} />}
    </>
  )
}
