import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../api'
import Button from './Button'
import TextField from './TextField'

interface Props {
  onLogIn: (email: string, password: string) => Promise<void>
  onRegister: (email: string, username: string, password: string) => Promise<void>
  onClose: () => void
}

function failureMessage(error: unknown) {
  if (!(error instanceof ApiError)) return 'Could not reach the server. Check your connection and try again.'
  if (error.status === 429) return 'Too many attempts. Wait a minute and try again.'
  if (error.status >= 500) return 'Something went wrong on the server. Try again in a moment.'
  return error.message
}

export default function AccountDialog({ onLogIn, onRegister, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [registering, setRegistering] = useState(false)
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [repeatedPassword, setRepeatedPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  const complete = email.trim() && password && (!registering || (username.trim() && repeatedPassword))

  const switchForm = () => {
    setRegistering(!registering)
    setRepeatedPassword('')
    setError(null)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!complete || sending) return
    // Players can't reset a password themselves, so a typo here would lock them out of the new account.
    if (registering && password !== repeatedPassword) {
      setError('The passwords do not match')
      return
    }
    setError(null)
    setSending(true)
    try {
      await (registering ? onRegister(email.trim(), username.trim(), password) : onLogIn(email.trim(), password))
      onClose()
    } catch (failure) {
      setError(failureMessage(failure))
      setSending(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="account-dialog"
      aria-labelledby="account-dialog-title"
      onClose={onClose}
      // Not onClick: selecting text in a field and letting go outside the dialog counts as a click on it.
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {/* The backend checks the values, so the browser's own validation popups stay off. */}
      <form className="account-dialog-content" noValidate onSubmit={submit}>
        <h2 id="account-dialog-title">{registering ? 'Create account' : 'Log in'}</h2>
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {registering && (
          <TextField
            label="Username"
            hint="The name other players see."
            autoComplete="username"
            maxLength={32}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        )}
        <TextField
          label="Password"
          hint={registering ? 'At least 8 characters.' : 'Forgot it? Contact us and we will reset it for you.'}
          type="password"
          autoComplete={registering ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {registering && (
          <TextField
            label="Repeat password"
            type="password"
            autoComplete="new-password"
            value={repeatedPassword}
            onChange={(e) => setRepeatedPassword(e.target.value)}
          />
        )}
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        <div className="account-dialog-actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!complete || sending}>
            {registering ? 'Create account' : 'Log in'}
          </Button>
        </div>
        <p className="account-dialog-switch">
          {registering ? 'Already have an account?' : 'New here?'}{' '}
          <button type="button" className="link-button" onClick={switchForm}>
            {registering ? 'Log in instead' : 'Create an account'}
          </button>
        </p>
      </form>
    </dialog>
  )
}
