import { useState } from 'react'
import { ROUNDS_PER_GAME } from '../api'
import { liveMapCodes } from '../mapCatalog'
import { loadMapPicks, saveMapPicks } from '../mapPicks'
import type { MapDto } from '../types'
import Button from './Button'
import MapPicker from './MapPicker'

interface Props {
  maps: MapDto[]
  onStart: (mapCodes: string[]) => void
}

export default function StartScreen({ maps, onStart }: Props) {
  const [saved] = useState(loadMapPicks)
  const [chosen, setChosen] = useState<string[] | null>(null)

  const liveCodes = liveMapCodes(maps)
  const savedLive = (saved ?? []).filter((code) => liveCodes.includes(code))
  const selected = chosen ?? (savedLive.length > 0 ? savedLive : liveCodes)

  const start = () => {
    saveMapPicks(selected)
    onStart(selected)
  }

  return (
    <main className="map-select">
      <h1>Pick your maps</h1>
      <MapPicker
        maps={maps}
        selected={selected}
        rounds={ROUNDS_PER_GAME}
        onChange={setChosen}
        action={
          <Button className="map-select-start" disabled={selected.length === 0} onClick={start}>
            Start game
          </Button>
        }
      />
    </main>
  )
}
