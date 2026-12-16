import { useRef } from 'react'

interface Props {
  imageUrl: string
  onLoad?: () => void
  onError?: () => void
}

export default function ZoomableScreenshot({ imageUrl, onLoad, onError }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  return (
    <>
      <button type="button" className="zoomable-screenshot" onClick={() => dialogRef.current?.showModal()}>
        <img src={imageUrl} alt="Guess the location" onLoad={onLoad} onError={onError} />
        <span className="zoomable-screenshot-chip">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M14 4h6v6" />
            <path d="M20 4l-6.5 6.5" />
            <path d="M10 20H4v-6" />
            <path d="M4 20l6.5-6.5" />
          </svg>
          Click to enlarge
        </span>
      </button>
      <dialog
        ref={dialogRef}
        className="screenshot-dialog"
        aria-label="Enlarged screenshot"
        onClick={() => dialogRef.current?.close()}
      >
        <img src={imageUrl} alt="Guess the location" />
      </dialog>
    </>
  )
}
