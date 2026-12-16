import ReadyButton from '../components/ReadyButton'
import { formatJoinCode } from '../format'
import { useClipboardCopy } from '../hooks/useClipboardCopy'
import { liveMapCodes } from '../mapCatalog'
import type { MapDto } from '../types'
import LobbyJoinCode from './LobbyJoinCode'
import LobbyMapStrip from './LobbyMapStrip'
import PlayerDock from './PlayerDock'
import type { LobbyDto } from './types'

interface Props {
  lobby: LobbyDto
  playerId: number | null
  maps: MapDto[]
  isHost: boolean
  startingMatch: boolean
  settingReady: boolean
  error: string | null
  onStartMatch: () => void
  onSetReady: (ready: boolean) => void
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

/** The lobby the player is in, until the host starts the match. */
export default function LobbyRoom({
  lobby,
  playerId,
  maps,
  isHost,
  startingMatch,
  settingReady,
  error,
  onStartMatch,
  onSetReady,
}: Props) {
  const { status: copyStatus, copy } = useClipboardCopy()
  const copyCode = () => copy(formatJoinCode(lobby.joinCode))
  const host = lobby.members.find((m) => m.isHost)
  const mapCodes = lobby.mapCode ? [lobby.mapCode] : liveMapCodes(maps)

  return (
    <main className="lobby-room">
      <div className="lobby-title-row">
        <h1>{host ? `${host.nickname}'s lobby` : 'Lobby'}</h1>
        <span className="lobby-title-meta">
          {mapCodes.length > 0 && `${plural(mapCodes.length, 'map')} · `}
          {plural(lobby.roundCount, 'round')}
        </span>
        {!isHost && <span className="lobby-title-note">Host picks the maps</span>}
      </div>

      <LobbyMapStrip mapCodes={mapCodes}>
        <LobbyJoinCode code={lobby.joinCode} copyStatus={copyStatus} onCopy={copyCode} />
      </LobbyMapStrip>

      <PlayerDock
        members={lobby.members}
        playerId={playerId}
        maxPlayers={lobby.maxPlayers}
        inviteCopied={copyStatus === 'copied'}
        onInvite={copyCode}
      />

      <div className="lobby-action">
        <ReadyButton
          players={lobby.members}
          playerId={playerId}
          busy={startingMatch || settingReady}
          onStart={onStartMatch}
          onSetReady={onSetReady}
        />
        {error && <p className="error-text">{error}</p>}
      </div>
    </main>
  )
}
