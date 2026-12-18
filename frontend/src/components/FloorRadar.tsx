import { useState } from 'react'
import type { MapFloor } from '../mapCatalog'
import type { FloorPin } from '../types'
import FloorTabs from './FloorTabs'
import MinimapGuesser from './MinimapGuesser'
import Panel from './Panel'
import PinElsewhereNote from './PinElsewhereNote'

interface Props {
  floors: MapFloor[]
  pin: FloorPin | null
  onPin?: (pin: FloorPin) => void
  crosshair?: boolean
}

export default function FloorRadar({ floors, pin, onPin, crosshair = false }: Props) {
  const [activeFloor, setActiveFloor] = useState(0)
  const hasTabs = floors.length > 1
  const pinElsewhere = pin !== null && pin.floor !== activeFloor

  return (
    <div className="floor-radar">
      {hasTabs && (
        <FloorTabs floors={floors} activeFloor={activeFloor} pinFloor={pin?.floor ?? null} onSelect={setActiveFloor} />
      )}
      <Panel className={hasTabs ? 'radar-panel radar-panel-tabbed' : 'radar-panel'}>
        <MinimapGuesser
          minimapUrl={floors[activeFloor].minimapUrl}
          guess={pin ?? undefined}
          guessElsewhere={pinElsewhere}
          crosshair={crosshair}
          onGuess={onPin && ((point) => onPin({ ...point, floor: activeFloor }))}
        />
        {pinElsewhere && <PinElsewhereNote floorName={floors[pin.floor].name} />}
      </Panel>
    </div>
  )
}
