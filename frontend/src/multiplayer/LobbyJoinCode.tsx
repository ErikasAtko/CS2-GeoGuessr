import { formatJoinCode } from '../format'
import type { CopyStatus } from '../hooks/useClipboardCopy'

interface Props {
  code: string
  copyStatus: CopyStatus
  onCopy: () => void
}

const LABELS: Record<CopyStatus, (code: string) => string> = {
  idle: () => 'Copy code',
  copied: () => 'Copied',
  failed: (code) => `Couldn't copy, share ${code}`,
}

export default function LobbyJoinCode({ code, copyStatus, onCopy }: Props) {
  const shownCode = formatJoinCode(code)

  return (
    <div className="lobby-join-code">
      <span className="lobby-join-code-value">{shownCode}</span>
      <button type="button" className="lobby-copy-button" onClick={onCopy} aria-live="polite">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="8" y="8" width="12" height="12" rx="2" />
          <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
        </svg>
        {LABELS[copyStatus](shownCode)}
      </button>
    </div>
  )
}
