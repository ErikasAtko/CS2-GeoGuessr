import { useState } from 'react'
import Button from '../components/Button'
import MapPicker from '../components/MapPicker'
import Modal from '../components/Modal'
import type { MapDto } from '../types'

interface Props {
  maps: MapDto[]
  mapCodes: string[]
  rounds: number
  onSave: (mapCodes: string[]) => void
  onClose: () => void
}

export default function LobbyMapsDialog({ maps, mapCodes, rounds, onSave, onClose }: Props) {
  const [picked, setPicked] = useState(mapCodes)

  return (
    <Modal className="lobby-maps-dialog" labelledBy="lobby-maps-title" onClose={onClose}>
      <div className="lobby-maps-dialog-header">
        <h2 id="lobby-maps-title">Pick maps</h2>
        <button type="button" className="lobby-maps-dialog-close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </div>
      <MapPicker
        maps={maps}
        selected={picked}
        rounds={rounds}
        onChange={setPicked}
        action={
          <div className="lobby-maps-dialog-actions">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button disabled={picked.length === 0} onClick={() => onSave(picked)}>
              Save maps
            </Button>
          </div>
        }
      />
    </Modal>
  )
}
