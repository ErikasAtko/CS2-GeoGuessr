import { useState } from 'react'
import Button from '../components/Button'
import PlayerStatsDialog from '../components/PlayerStatsDialog'
import ReadyButton from '../components/ReadyButton'
import { formatJoinCode } from '../format'
import { useClipboardCopy } from '../hooks/useClipboardCopy'
import { liveMapCodes } from '../mapCatalog'
import { playerColor } from '../playerColors'
import type { MapDto } from '../types'
import LobbyJoinCode from './LobbyJoinCode'
import LobbyMapsDialog from './LobbyMapsDialog'
import LobbyMapStrip from './LobbyMapStrip'
import PlayerDock from './PlayerDock'
import type { LobbyDto, LobbyMemberDto } from './types'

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
  onChangeMaps: (mapCodes: string[]) => void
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
  onChangeMaps,
}: Props) {
  const [pickingMaps, setPickingMaps] = useState(false)
  const [statsOf, setStatsOf] = useState<LobbyMemberDto | null>(null)
  const { status: copyStatus, copy } = useClipboardCopy()
  const copyCode = () => copy(formatJoinCode(lobby.joinCode))
  const host = lobby.members.find((m) => m.isHost)
  const mapCodes = lobby.mapCodes.length > 0 ? lobby.mapCodes : liveMapCodes(maps)

  const saveMaps = (picked: string[]) => {
    setPickingMaps(false)
    onChangeMaps(picked)
  }

  return (
    <main className="lobby-room">
      <div className="lobby-title-row">
        <h1>{host ? `${host.nickname}'s lobby` : 'Lobby'}</h1>
        <span className="lobby-title-meta">
          {mapCodes.length > 0 && `${plural(mapCodes.length, 'map')} · `}
          {plural(lobby.roundCount, 'round')}
        </span>
        {isHost ? (
          <Button variant="outline" className="lobby-change-maps" onClick={() => setPickingMaps(true)}>
            Change maps
          </Button>
        ) : (
          <span className="lobby-title-note">Host picks the maps</span>
        )}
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
        onShowStats={setStatsOf}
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

      {pickingMaps && (
        <LobbyMapsDialog
          maps={maps}
          mapCodes={mapCodes}
          rounds={lobby.roundCount}
          onSave={saveMaps}
          onClose={() => setPickingMaps(false)}
        />
      )}

      {statsOf && (
        <PlayerStatsDialog
          nickname={statsOf.nickname}
          playerId={statsOf.playerId}
          color={playerColor(statsOf.playerId, lobby.members)}
          onClose={() => setStatsOf(null)}
        />
      )}
    </main>
  )
}
