import { useEffect, useState } from 'react'
import { ApiError, getMyStats, getPlayerStats } from '../api'
import { errorText } from '../failure'
import type { PlayerStatsDto } from '../types'

export type StatsOwner = { playerId: number } | { token: string }

export type PlayerStatsState =
  { status: 'loading' } | { status: 'ready'; stats: PlayerStatsDto } | { status: 'failed'; message: string }

const LOADING: PlayerStatsState = { status: 'loading' }

function failedMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 404) return 'This player could not be found.'
  return errorText('load the stats', error)
}

export function usePlayerStats(owner: StatsOwner): PlayerStatsState {
  const playerId = 'playerId' in owner ? owner.playerId : null
  const token = 'token' in owner ? owner.token : ''
  const key = playerId === null ? `token:${token}` : `player:${playerId}`
  const [loaded, setLoaded] = useState<{ key: string; state: PlayerStatsState } | null>(null)

  useEffect(() => {
    let wanted = true
    const request = playerId === null ? getMyStats(token) : getPlayerStats(playerId)
    request.then(
      (stats) => wanted && setLoaded({ key, state: { status: 'ready', stats } }),
      (error: unknown) => wanted && setLoaded({ key, state: { status: 'failed', message: failedMessage(error) } }),
    )
    return () => {
      wanted = false
    }
  }, [key, playerId, token])

  return loaded?.key === key ? loaded.state : LOADING
}
