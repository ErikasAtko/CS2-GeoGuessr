import type { ReactNode } from 'react'

interface Props {
  onClick: () => void
  children: ReactNode
}

export default function HeaderBackButton({ onClick, children }: Props) {
  return (
    <button type="button" className="header-back" onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M15 6l-6 6 6 6" />
      </svg>
      {children}
    </button>
  )
}
