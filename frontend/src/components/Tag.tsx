import type { ReactNode } from 'react'

export type TagVariant = 'default' | 'accent' | 'perfect' | 'great' | 'good' | 'poor' | 'miss' | 'soon'

interface Props {
  variant?: TagVariant
  children: ReactNode
}

export default function Tag({ variant = 'default', children }: Props) {
  return <span className={`tag tag-${variant}`}>{children}</span>
}
