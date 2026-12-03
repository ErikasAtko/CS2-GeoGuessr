import { useEffect, useRef } from 'react'
import { useMultiplayer } from './useMultiplayer'
import LobbyScreen from './LobbyScreen'
import MultiplayerGameScreen from './MultiplayerGameScreen'
import MultiplayerSummaryScreen from './MultiplayerSummaryScreen'

interface Props {
  joinCode: string | null
}

export default function MultiplayerApp({ joinCode }: Props) {
  const mp = useMultiplayer()
  const joinAttempted = useRef(false)
  const { identity, lobby, joinLobbyAction } = mp

  useEffect(() => {
    if (!joinCode || !identity || lobby || joinAttempted.current) return
    joinAttempted.current = true
    joinLobbyAction(joinCode)
  }, [joinCode, identity, lobby, joinLobbyAction])

  return (
    <>
      {(mp.screen === 'nickname' || mp.screen === 'lobby') && (
        <LobbyScreen
          hasIdentity={!!mp.identity}
          lobby={mp.lobby}
          isHost={mp.isHost}
          startingMatch={mp.startingMatch}
          error={mp.error}
          onIdentify={mp.identify}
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
