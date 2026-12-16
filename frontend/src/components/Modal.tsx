import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  className?: string
  labelledBy: string
  onClose: () => void
  children: ReactNode
}

export default function Modal({ className, labelledBy, onClose, children }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className={className ? `modal ${className}` : 'modal'}
      aria-labelledby={labelledBy}
      onClose={onClose}
      // Not onClick: selecting text in a field and letting go outside the dialog counts as a click on it.
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-content">{children}</div>
    </dialog>
  )
}
