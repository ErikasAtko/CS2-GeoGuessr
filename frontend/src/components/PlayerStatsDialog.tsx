import { useState } from 'react'
import { formatMatchTime, formatNumber, formatOrdinal } from '../format'
import { usePlayerStats } from '../hooks/usePlayerStats'
import { catalogMapOf } from '../mapCatalog'
import type { PlayerStatsDto } from '../types'
import Button from './Button'
import Modal from './Modal'
import PlayerAvatar from './PlayerAvatar'
import StatTile from './StatTile'
import Tag from './Tag'

type Props = { nickname: string; onClose: () => void } & (
  | { playerId?: undefined; token: string; onLogIn: () => void; onCreateAccount: () => void }
  | { playerId: number; color: string }
)

const TABS = [
  { id: 'stats', label: 'Stats' },
  { id: 'maps', label: 'Maps' },
  { id: 'history', label: 'History' },
] as const

type TabId = (typeof TABS)[number]['id']

export default function PlayerStatsDialog(props: Props) {
  const { nickname, onClose } = props
  const state = usePlayerStats(props.playerId === undefined ? { token: props.token } : { playerId: props.playerId })
  const stats = state.status === 'ready' ? state.stats : null
  const color = props.playerId === undefined ? undefined : props.color

  return (
    <Modal className="player-stats" labelledBy="player-stats-title" onClose={onClose}>
      <div className="player-stats-content">
        <div className="player-stats-head">
          <PlayerAvatar name={nickname} color={color ?? 'var(--accent)'} />
          <div className="player-stats-identity">
            <h2 id="player-stats-title" style={{ color }}>
              {nickname}
            </h2>
            {stats?.isRegistered && <Tag variant="accent">Account</Tag>}
          </div>
          <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        {state.status === 'loading' && <p className="player-stats-loading">Loading stats…</p>}
        {state.status === 'failed' && (
          <p className="error-text" role="alert">
            {state.message}
          </p>
        )}
        {stats &&
          !stats.isRegistered &&
          (props.playerId === undefined ? (
            <div className="player-stats-empty">
              <h3>Stats are kept for accounts</h3>
              <p>Log in or create an account, and your finished multiplayer matches start counting.</p>
              <div className="player-stats-actions">
                <Button onClick={props.onLogIn}>Log in</Button>
                <Button variant="secondary" onClick={props.onCreateAccount}>
                  Create account
                </Button>
              </div>
            </div>
          ) : (
            <p className="player-stats-empty">Stats aren't tracked for guests.</p>
          ))}
        {stats?.isRegistered && (stats.matchesPlayed > 0 ? <StatsRecord stats={stats} /> : <NoMatches />)}
      </div>
    </Modal>
  )
}

function NoMatches() {
  return (
    <div className="player-stats-empty">
      <h3>No matches yet</h3>
      <p>The record starts with the first finished multiplayer match.</p>
    </div>
  )
}

function StatsRecord({ stats }: { stats: PlayerStatsDto }) {
  const [tab, setTab] = useState<TabId>('stats')

  return (
    <>
      <div className="player-stats-record">
        <StatTile label="Matches" value={formatNumber(stats.matchesPlayed)} />
        <StatTile label="Wins" value={formatNumber(stats.matchesWon)} accent />
        <StatTile label="Win rate" value={`${Math.round(stats.winRate * 100)}%`} accent />
      </div>
      <div className="player-stats-tabs" role="tablist" aria-label="Stats">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`player-stats-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="player-stats-panel"
            className="player-stats-tab"
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div
        className="player-stats-panel"
        id="player-stats-panel"
        role="tabpanel"
        aria-labelledby={`player-stats-tab-${tab}`}
      >
        {tab === 'stats' && <StatsTab stats={stats} />}
        {tab === 'maps' && <MapsTab stats={stats} />}
        {tab === 'history' && <HistoryTab stats={stats} />}
      </div>
    </>
  )
}

function StatsTab({ stats }: { stats: PlayerStatsDto }) {
  return (
    <div className="player-stats-tiles">
      <StatTile label="Average match" value={formatNumber(stats.averageMatchScore)} />
      <StatTile label="Best match" value={formatNumber(stats.bestMatchScore)} />
      <StatTile label="Average round" value={formatNumber(stats.averageRoundScore)} />
      <StatTile label="Perfect rounds" value={formatNumber(stats.perfectRounds)} />
    </div>
  )
}

function MapsTab({ stats }: { stats: PlayerStatsDto }) {
  return (
    <ul className="player-stats-list">
      {stats.maps.map((m) => {
        const map = catalogMapOf(m.mapCode)
        return (
          <li key={m.mapCode} className="player-stats-map">
            <span
              className="player-stats-map-art"
              style={{ backgroundImage: map && `url(${map.keyArt})` }}
              aria-hidden="true"
            />
            <span className="player-stats-map-name">{map?.displayName ?? m.mapName}</span>
            <span className="player-stats-map-score">{formatNumber(m.averageScore)}</span>
            <span className="player-stats-map-unit">avg / round</span>
          </li>
        )
      })}
    </ul>
  )
}

function HistoryTab({ stats }: { stats: PlayerStatsDto }) {
  return (
    <>
      <p className="player-stats-list-label">
        {stats.recentMatches.length === 1 ? 'Last match' : `Last ${stats.recentMatches.length} matches, newest first`}
      </p>
      <ul className="player-stats-list">
        {stats.recentMatches.map((m) => (
          <li key={m.matchId} className="player-stats-match">
            <span className={m.placement === 1 ? 'player-stats-place player-stats-place-first' : 'player-stats-place'}>
              {formatOrdinal(m.placement)}
            </span>
            <span className="player-stats-when">{formatMatchTime(new Date(m.finishedAt))}</span>
            <span className="player-stats-score">{formatNumber(m.score)}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
