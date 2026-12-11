import { useEffect, useRef } from 'react'
import AppHeader from '../components/AppHeader'
import HeaderBackButton from '../components/HeaderBackButton'
import type { AuthSessionDto } from '../types'
import { useMultiplayer } from './useMultiplayer'
import LobbyScreen from './LobbyScreen'
import MultiplayerGameScreen from './MultiplayerGameScreen'
import MultiplayerSummaryScreen from './MultiplayerSummaryScreen'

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

  // Not while a round is being played: leaving then would only be a misclick away. The lobby stays
  // joined on the server, so coming back to multiplayer resumes it (see useMultiplayer).
  const canLeave = mp.screen === 'nickname' || mp.screen === 'lobby' || mp.screen === 'finished'

  return (
    <>
      <AppHeader>{canLeave && <HeaderBackButton onClick={onBackToModes}>Back to modes</HeaderBackButton>}</AppHeader>
      {(mp.screen === 'nickname' || mp.screen === 'lobby') && (
        <LobbyScreen
          hasIdentity={!!mp.identity}
          lobby={mp.lobby}
          isHost={mp.isHost}
          startingMatch={mp.startingMatch}
          error={mp.error}
          onIdentify={mp.identify}
          onLogIn={onLogIn}
          onCreateLobby={mp.createLobbyAction}
          onJoinLobby={mp.joinLobbyAction}
          onStartMatch={mp.startMatchAction}
        />
      )}
      {(mp.screen === 'playing' || mp.screen === 'roundResult') && mp.match && (
        <MultiplayerGameScreen
          key={mp.match.round.roundNumber}
          round={mp.match.round}
          totalRounds={mp.match.totalRounds}
          submitted={mp.submitted}
          roundResult={mp.screen === 'roundResult' ? mp.roundResult : null}
          playerId={mp.identity?.playerId ?? null}
          members={mp.lobby?.members ?? []}
          error={mp.error}
          standingsReady={!!mp.standings}
          autoAdvanceSeconds={mp.autoAdvanceSeconds}
          onSubmit={mp.submitGuess}
          onShowStandings={mp.showStandings}
        />
      )}
      {mp.screen === 'finished' && mp.standings && <MultiplayerSummaryScreen standings={mp.standings} />}
    </>
  )
}
