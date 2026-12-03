import type { ReactNode } from 'react'
import logoPin from '../assets/design/brand/logo-pin.svg'

interface Props {
  children?: ReactNode
}

export default function AppHeader({ children }: Props) {
  return (
    <header className="app-header">
      <div className="app-header-brand">
        <img className="app-header-logo" src={logoPin} alt="" />
        <div className="app-header-wordmark">
          <span className="app-header-cs2">CS2</span>
          <span className="app-header-title">GeoGuessr</span>
        </div>
      </div>
      {children && <div className="app-header-slot">{children}</div>}
    </header>
  )
}
