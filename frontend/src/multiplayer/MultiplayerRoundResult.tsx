import { assetUrl } from '../api'
import MinimapGuesser from '../components/MinimapGuesser'
import type { LobbyMemberDto, RoundCompletedDto } from './types'

const OWN_COLOR = '#E8B04B'
const OTHER_COLORS = ['#7FB3FF', '#7BD389', '#F28C8C']

function playerColor(playerId: number, ownPlayerId: number | null, members: LobbyMemberDto[]): string {
  if (playerId === ownPlayerId) return OWN_COLOR
  const others = members.filter((m) => m.playerId !== ownPlayerId)
  const index = others.findIndex((m) => m.playerId === playerId)
  return OTHER_COLORS[(index === -1 ? others.length : index) % OTHER_COLORS.length]
}

interface Props {
  minimapUrl: string
  result: RoundCompletedDto
  playerId: number | null
  members: LobbyMemberDto[]
  error: string | null
  /** True once the final standings have arrived, which unlocks leaving the last round's results. */
  standingsReady: boolean
  autoAdvanceSeconds: number | null
  onShowStandings: () => void
}

export default function MultiplayerRoundResult({
  minimapUrl,
  result,
  playerId,
  members,
  error,
  standingsReady,
  autoAdvanceSeconds,
  onShowStandings,
}: Props) {
  const colorOf = (id: number) => playerColor(id, playerId, members)

  return (
    <div className="screen result-screen">
      <h2>Round {result.roundNumber} results</h2>
      <MinimapGuesser
        minimapUrl={assetUrl(minimapUrl)}
        actual={{ x: result.actualX, y: result.actualY }}
        extraGuesses={result.results.map((r) => ({
          x: r.x,
          y: r.y,
          color: colorOf(r.playerId),
          label: r.nickname,
        }))}
      />
      <table className="summary-table">
        <thead>
          <tr>
            <th>Player</th>
            <th>Distance</th>
            <th>Score</th>
          </tr>
        </thead>
        <tbody>
          {result.results
            .slice()
            .sort((a, b) => b.score - a.score)
            .map((r) => (
              <tr key={r.playerId}>
                <td>
                  <span
                    style={{
                      display: 'inline-block',
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      marginRight: 6,
                      background: colorOf(r.playerId),
                    }}
                  />
                  {r.nickname}
                </td>
                <td>{Math.round(r.distanceUnits)} units</td>
                <td>{r.score}</td>
              </tr>
            ))}
        </tbody>
      </table>
      {result.nextRound ? (
        autoAdvanceSeconds !== null && <p>Next round in {autoAdvanceSeconds}</p>
      ) : (
        <button onClick={onShowStandings} disabled={!standingsReady}>
          {standingsReady ? 'Final standings' : 'Finishing match...'}
        </button>
      )}
      {error && <p className="error-text">{error}</p>}
    </div>
  )
}
