import { useState } from 'react'
import { assetUrl, ROUNDS_PER_GAME } from '../api'
import type { MapDto } from '../types'
import Button from './Button'
import MapTile from './MapTile'
import Panel from './Panel'
import Tag from './Tag'

interface Props {
  maps: MapDto[]
  onStart: (mapCode?: string) => void
}

const ANY_MAP = 'any'

const UPCOMING_MAPS = [
  { code: 'de_inferno', name: 'Inferno', multiFloor: false },
  { code: 'de_ancient', name: 'Ancient', multiFloor: false },
  { code: 'de_anubis', name: 'Anubis', multiFloor: false },
  { code: 'de_cache', name: 'Cache', multiFloor: false },
  { code: 'de_nuke', name: 'Nuke', multiFloor: true },
]

export default function StartScreen({ maps, onStart }: Props) {
  const [pickedCode, setPickedCode] = useState<string | null>(null)

  const selectedCode = pickedCode ?? maps[0]?.code
  const selectedName = selectedCode === ANY_MAP ? 'Any map' : maps.find((map) => map.code === selectedCode)?.displayName
  const upcomingMaps = UPCOMING_MAPS.filter((upcoming) => !maps.some((map) => map.code === upcoming.code))

  return (
    <main className="map-select">
      <div className="map-select-heading">
        <div>
          <p className="map-select-eyebrow">Singleplayer</p>
          <h1>Pick a map</h1>
        </div>
        <p className="map-select-note">
          {maps.length} {maps.length === 1 ? 'map' : 'maps'} live · more coming soon
        </p>
      </div>

      <div className="map-grid">
        {maps.map((map) => (
          <MapTile
            key={map.code}
            name={map.displayName}
            selected={selectedCode === map.code}
            onSelect={() => setPickedCode(map.code)}
          >
            <img src={assetUrl(map.minimapUrl)} alt="" />
          </MapTile>
        ))}
        {upcomingMaps.map((map) => (
          <MapTile
            key={map.code}
            name={map.name}
            tag={<Tag variant="soon">{map.multiFloor ? 'Multi-floor · Soon' : 'Soon'}</Tag>}
            disabled
          >
            {map.multiFloor ? (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 2.5l10 5.5-10 5.5L2 8z" />
                <path d="M3 12.5l9 5 9-5" />
                <path d="M3 16.5l9 5 9-5" />
              </svg>
            ) : (
              <img src={assetUrl(`/images/maps/${map.code}.png`)} alt="" />
            )}
          </MapTile>
        ))}
        <MapTile
          name="Any map"
          tag={<Tag variant="accent">Random</Tag>}
          selected={selectedCode === ANY_MAP}
          onSelect={() => setPickedCode(ANY_MAP)}
        >
          <svg className="map-tile-shuffle" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M16 3h5v5" />
            <path d="M4 20L21 3" />
            <path d="M21 16v5h-5" />
            <path d="M15 15l6 6" />
            <path d="M4 4l5 5" />
          </svg>
        </MapTile>
      </div>

      <Panel className="map-select-bar">
        <div>
          <p className="map-select-label">Selected</p>
          <p className="map-select-choice">
            {selectedName ? `${selectedName} · ${ROUNDS_PER_GAME} rounds` : 'No map selected'}
          </p>
        </div>
        <Button
          className="map-select-start"
          disabled={!selectedName}
          onClick={() => onStart(selectedCode === ANY_MAP ? undefined : selectedCode)}
        >
          Start game
        </Button>
      </Panel>
    </main>
  )
}
