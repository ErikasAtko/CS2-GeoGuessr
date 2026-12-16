import { useCallback, useEffect, useState } from 'react'
import { getMaps } from '../api'
import { failureMessage, type Failure } from '../failure'
import type { MapDto } from '../types'

export function useMaps() {
  const [maps, setMaps] = useState<MapDto[]>([])
  const [failure, setFailure] = useState<Failure | null>(null)

  const load = useCallback(function loadMaps() {
    const retry = () => {
      setFailure(null)
      loadMaps()
    }
    getMaps()
      .then(setMaps)
      .catch((error: unknown) => setFailure({ message: failureMessage('load the maps', error), retry }))
  }, [])

  useEffect(load, [load])

  return { maps, failure }
}
