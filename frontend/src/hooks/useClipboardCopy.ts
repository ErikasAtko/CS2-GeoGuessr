import { useEffect, useState } from 'react'

export type CopyStatus = 'idle' | 'copied' | 'failed'

const SHOWN_MS: Record<Exclude<CopyStatus, 'idle'>, number> = { copied: 2000, failed: 5000 }

export function useClipboardCopy() {
  const [status, setStatus] = useState<CopyStatus>('idle')

  useEffect(() => {
    if (status === 'idle') return
    const timeout = setTimeout(() => setStatus('idle'), SHOWN_MS[status])
    return () => clearTimeout(timeout)
  }, [status])

  const copy = (text: string) => {
    if (!navigator.clipboard?.writeText) {
      setStatus('failed')
      return
    }
    navigator.clipboard
      .writeText(text)
      .then(() => setStatus('copied'))
      .catch(() => setStatus('failed'))
  }

  return { status, copy }
}
