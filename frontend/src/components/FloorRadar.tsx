import { useState, type ReactNode } from 'react'
import type { MapFloor } from '../mapCatalog'
import type { FloorPin } from '../types'
import FloorTabs from './FloorTabs'
import MinimapGuesser, { type ExtraGuess } from './MinimapGuesser'
import Panel from './Panel'
import PinElsewhereNote from './PinElsewhereNote'

export interface FloorGuess extends ExtraGuess {
  floor: number
}

interface Props {
  floors: MapFloor[]
  pin: FloorPin | null
  onPin?: (pin: FloorPin) => void
  crosshair?: boolean
  initialFloor?: number
  actual?: FloorPin
  otherGuesses?: FloorGuess[]
  className?: string
  children?: ReactNode
}

export default function FloorRadar({
  floors,
  pin,
  onPin,
  crosshair = false,
  initialFloor = 0,
  actual,
  otherGuesses,
  className,
  children,
}: Props) {
  const [activeFloor, setActiveFloor] = useState(() => Math.min(initialFloor, floors.length - 1))
  const hasTabs = floors.length > 1
  const pinElsewhere = pin !== null && pin.floor !== activeFloor && pin.floor < floors.length
  const onThisFloor = <T extends { floor: number }>(point: T | undefined) =>
    point && point.floor === activeFloor ? point : undefined

  return (
    <div className="floor-radar">
      {hasTabs && (
        <FloorTabs floors={floors} activeFloor={activeFloor} pinFloor={pin?.floor ?? null} onSelect={setActiveFloor} />
      )}
      <Panel className={['radar-panel', hasTabs && 'radar-panel-tabbed', className].filter(Boolean).join(' ')}>
        <MinimapGuesser
          minimapUrl={floors[activeFloor].minimapUrl}
          guess={pin ?? undefined}
          guessElsewhere={pinElsewhere}
          actual={onThisFloor(actual)}
          extraGuesses={otherGuesses?.filter((guess) => guess.floor === activeFloor)}
          crosshair={crosshair}
          onGuess={onPin && ((point) => onPin({ ...point, floor: activeFloor }))}
        />
        {children}
        {pinElsewhere && <PinElsewhereNote floorName={floors[pin.floor].name} />}
      </Panel>
    </div>
  )
}
