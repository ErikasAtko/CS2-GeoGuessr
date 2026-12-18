import type { ReactNode } from 'react'
import { assetUrl } from '../api'
import { floorsOf } from '../mapCatalog'
import type { FloorPin } from '../types'
import Button from './Button'
import FloorRadar from './FloorRadar'
import ZoomableScreenshot from './ZoomableScreenshot'

interface RoundPlace {
  mapCode: string
  imageUrl: string
  minimapUrl: string
}

interface Props {
  round: RoundPlace
  pin: FloorPin | null
  onPin: (pin: FloorPin) => void
  locked?: boolean
  onGuess: () => void
  guessLabel?: string
  onPhotoSettled?: () => void
  photoOverlay?: ReactNode
  belowPhoto?: ReactNode
}

export default function RoundLayout({
  round,
  pin,
  onPin,
  locked = false,
  onGuess,
  guessLabel = 'Guess',
  onPhotoSettled,
  photoOverlay,
  belowPhoto,
}: Props) {
  const floors = floorsOf(round.mapCode, round.minimapUrl).map((floor) => ({
    ...floor,
    minimapUrl: assetUrl(floor.minimapUrl),
  }))

  return (
    <main className="round-screen">
      <div className="round-main">
        <div className="round-photo">
          <ZoomableScreenshot imageUrl={assetUrl(round.imageUrl)} onLoad={onPhotoSettled} onError={onPhotoSettled} />
          {photoOverlay}
        </div>
        {belowPhoto}
      </div>
      <div className="round-guess">
        <FloorRadar floors={floors} pin={pin} onPin={locked ? undefined : onPin} crosshair={!locked} />
        <Button
          className={locked ? 'guess-button guess-button-locked' : 'guess-button'}
          disabled={locked || !pin}
          onClick={onGuess}
        >
          {guessLabel}
        </Button>
      </div>
    </main>
  )
}
