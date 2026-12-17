import { useState, type FormEvent } from 'react'
import { errorText } from '../failure'
import { PLAYER_NAME_MAX_LENGTH } from '../format'
import Button from './Button'
import Modal from './Modal'
import TextField from './TextField'

interface Props {
  onPlayAsGuest: (nickname: string) => Promise<void>
  onLogIn: () => void
  onClose: () => void
}

export default function GuestDialog({ onPlayAsGuest, onLogIn, onClose }: Props) {
  const [nickname, setNickname] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  const trimmed = nickname.trim()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!trimmed || sending) return
    setError(null)
    setSending(true)
    try {
      await onPlayAsGuest(trimmed)
    } catch (failure) {
      setError(errorText('save your nickname', failure))
      setSending(false)
    }
  }

  return (
    <Modal className="form-dialog" labelledBy="guest-dialog-title" onClose={onClose}>
      <form className="form-dialog-content" noValidate onSubmit={submit}>
        <h2 id="guest-dialog-title">Play multiplayer</h2>
        <TextField
          label="Nickname"
          hint="The name other players see."
          autoComplete="nickname"
          maxLength={PLAYER_NAME_MAX_LENGTH}
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
        />
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        <div className="form-dialog-actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!trimmed || sending}>
            Play as guest
          </Button>
        </div>
        <p className="form-dialog-switch">
          Have an account?{' '}
          <button type="button" className="link-button" disabled={sending} onClick={onLogIn}>
            Log in
          </button>
        </p>
      </form>
    </Modal>
  )
}
