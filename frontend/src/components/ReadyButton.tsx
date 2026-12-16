import Button from './Button'

interface Player {
  playerId: number
  nickname: string
  isReady: boolean
  isHost: boolean
}

interface Props {
  players: Player[]
  playerId: number | null
  busy: boolean
  onStart: () => void
  onSetReady: (ready: boolean) => void
}

const MIN_PLAYERS = 2

export default function ReadyButton({ players, playerId, busy, onStart, onSetReady }: Props) {
  const me = players.find((p) => p.playerId === playerId)
  const host = players.find((p) => p.isHost)

  if (me?.isHost) {
    if (players.length < MIN_PLAYERS) {
      return (
        <>
          <Button variant="secondary" className="lobby-action-button ready-button-waiting" disabled>
            Need 2+ players
          </Button>
          <p className="lobby-action-line">Invite someone to start</p>
        </>
      )
    }

    const notReady = players.filter((p) => !p.isReady)
    if (notReady.length > 0) {
      const readyCount = players.length - notReady.length
      return (
        <>
          <Button variant="secondary" className="lobby-action-button ready-button-waiting" disabled>
            <span className="ready-button-fill" style={{ width: `${(readyCount / players.length) * 100}%` }} />
            <span className="ready-button-label">
              {readyCount}/{players.length} ready
            </span>
          </Button>
          <p className="lobby-action-line">Waiting for {notReady.map((p) => p.nickname).join(', ')}</p>
        </>
      )
    }

    return (
      <>
        <Button className="lobby-action-button" onClick={onStart} disabled={busy}>
          {busy ? 'Starting...' : 'Start game'}
        </Button>
        <p className="lobby-action-line">Everyone is ready</p>
      </>
    )
  }

  if (me?.isReady) {
    return (
      <>
        <Button
          variant="secondary"
          className="lobby-action-button ready-button-ready"
          onClick={() => onSetReady(false)}
          disabled={busy}
        >
          <svg className="ready-button-tick" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
          Ready
        </Button>
        <p className="lobby-action-line">Waiting for {host?.nickname ?? 'the host'} to start</p>
      </>
    )
  }

  return (
    <>
      <Button className="lobby-action-button" onClick={() => onSetReady(true)} disabled={busy}>
        Ready up
      </Button>
      <p className="lobby-action-line">Press when you are ready</p>
    </>
  )
}
