import type { ReactNode } from 'react'
import { liveMapCodes, MAP_CATALOG } from '../mapCatalog'
import { mapPickSummary } from '../mapPickSummary'
import type { MapDto } from '../types'
import Checkbox, { type CheckboxState } from './Checkbox'
import MapCard from './MapCard'
import Panel from './Panel'

interface Props {
  maps: MapDto[]
  selected: string[]
  rounds: number
  onChange: (codes: string[]) => void
  action?: ReactNode
}

export default function MapPicker({ maps, selected, rounds, onChange, action }: Props) {
  const liveCodes = new Set(liveMapCodes(maps))
  const selectedCodes = new Set(selected)
  const liveMaps = MAP_CATALOG.filter((map) => liveCodes.has(map.code))
  const picked = liveMaps.filter((map) => selectedCodes.has(map.code))
  const allLivePicked = liveMaps.length > 0 && picked.length === liveMaps.length
  const pickState: CheckboxState = allLivePicked ? 'checked' : picked.length > 0 ? 'partial' : 'empty'
  const summary = mapPickSummary(
    picked.map((map) => map.displayName),
    allLivePicked,
    rounds,
  )

  const toggle = (code: string) => {
    const next = new Set(selectedCodes)
    if (next.has(code)) next.delete(code)
    else next.add(code)
    onChange(liveMaps.filter((map) => next.has(map.code)).map((map) => map.code))
  }

  const toggleAll = () => onChange(allLivePicked ? [] : liveMaps.map((map) => map.code))

  return (
    <div className="map-picker">
      <ul className="map-picker-grid" aria-label="Maps">
        {MAP_CATALOG.map((map) => (
          <li key={map.code}>
            <MapCard
              map={map}
              live={liveCodes.has(map.code)}
              selected={selectedCodes.has(map.code)}
              onToggle={() => toggle(map.code)}
            />
          </li>
        ))}
      </ul>

      <Panel className="map-picker-bar">
        <button
          type="button"
          className={`map-picker-select map-picker-select-${pickState}`}
          disabled={liveMaps.length === 0}
          onClick={toggleAll}
        >
          <Checkbox state={pickState} />
          {allLivePicked ? 'Clear all' : 'Select all'}
        </button>
        <div className="map-picker-summary" role="status">
          <p className="map-picker-summary-title">{summary.title}</p>
          <p className="map-picker-summary-detail">{summary.detail}</p>
        </div>
        {action}
      </Panel>
    </div>
  )
}
