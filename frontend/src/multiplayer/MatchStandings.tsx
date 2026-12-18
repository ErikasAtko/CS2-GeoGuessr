import Button from '../components/Button'
import SummaryScreen from '../components/SummaryScreen'
import Tag from '../components/Tag'
import { formatOrdinal } from '../format'
import { catalogMapName } from '../mapCatalog'
import { SEPARATOR } from '../mapPickSummary'
import { playerColor } from '../playerColors'
import { placedStandings, yourRounds } from './matchSummary'
import StandingsList from './StandingsList'
import type { LobbyMemberDto, MatchSummaryDto } from './types'

interface Props {
  summary: MatchSummaryDto
  playerId: number | null
  members: LobbyMemberDto[]
  isHost: boolean
  hostName: string | null
  reopening: boolean
  error: string | null
  onPlayAgain: () => void
  onMainMenu: () => void
}

function placeTag(place: number) {
  return place === 1 ? (
    <Tag variant="accent">{`You won${SEPARATOR}${formatOrdinal(place)}`}</Tag>
  ) : (
    <Tag>{`${formatOrdinal(place)} place`}</Tag>
  )
}

export default function MatchStandings({
  summary,
  playerId,
  members,
  isHost,
  hostName,
  reopening,
  error,
  onPlayAgain,
  onMainMenu,
}: Props) {
  const colorOf = (id: number) => playerColor(id, members)
  const standings = placedStandings(summary.standings)
  const you = standings.find((s) => s.playerId === playerId)
  const rounds = yourRounds(summary, playerId)
  const totalScore = you?.totalScore ?? 0

  return (
    <SummaryScreen
      summary={{
        totalScore,
        maxPossibleScore: summary.maxPossibleScore,
        averageScore: rounds.length > 0 ? totalScore / rounds.length : 0,
        rounds,
      }}
      mapCodes={[...new Set(rounds.map((r) => r.mapCode))]}
      mapNameOf={catalogMapName}
      label={
        <>
          Match over
          {you && placeTag(you.place)}
        </>
      }
      thirdStat={{ label: 'Rounds won', value: `${you?.roundsWon ?? 0} / ${rounds.length}` }}
      leaderboard={<StandingsList standings={standings} playerId={playerId} colorOf={colorOf} />}
      guessColor={playerId === null ? undefined : colorOf(playerId)}
      actions={
        <>
          {isHost && (
            <Button onClick={onPlayAgain} disabled={reopening}>
              Play again
            </Button>
          )}
          <Button variant="secondary" onClick={onMainMenu}>
            Main menu
          </Button>
          {!isHost && <p className="lobby-action-line">Waiting for {hostName ?? 'the host'} to play again</p>}
          {error && <p className="error-text">{error}</p>}
        </>
      }
    />
  )
}
