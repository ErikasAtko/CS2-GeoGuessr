import type { ReactNode } from 'react'
import { catalogMapOf } from '../mapCatalog'

interface Props {
  mapCodes: string[]
  children?: ReactNode
}

export default function LobbyMapStrip({ mapCodes, children }: Props) {
  return (
    <div className="lobby-map-strip">
      {mapCodes.map((code) => {
        const map = catalogMapOf(code)
        return (
          <div key={code} className="lobby-map-slice">
            {map && <img className="lobby-map-art" src={map.keyArt} alt="" draggable={false} />}
            <div className="lobby-map-label">
              {map && <img className="lobby-map-emblem" src={map.emblem} alt="" draggable={false} />}
              <span>{map?.displayName ?? code}</span>
            </div>
          </div>
        )
      })}
      {children && <div className="lobby-map-overlay">{children}</div>}
    </div>
  )
}
