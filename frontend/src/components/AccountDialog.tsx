import { useState, type FormEvent } from 'react'
import { ApiError } from '../api'
import { PLAYER_NAME_MAX_LENGTH } from '../format'
import Button from './Button'
import Modal from './Modal'
import TextField from './TextField'

// Where a player can reach the team; nothing in the game sends email.
const CONTACT_URL = 'https://github.com/ErikasAtko/CS2-GeoGuessr/issues'

interface Props {
  startRegistering?: boolean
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

export default function AccountDialog({ startRegistering = false, onLogIn, onRegister, onClose }: Props) {
  const [registering, setRegistering] = useState(startRegistering)
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [repeatedPassword, setRepeatedPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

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
    <Modal className="form-dialog" labelledBy="account-dialog-title" onClose={onClose}>
      {/* The backend checks the values, so the browser's own validation popups stay off. */}
      <form className="form-dialog-content" noValidate onSubmit={submit}>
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
            maxLength={PLAYER_NAME_MAX_LENGTH}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        )}
        <TextField
          label="Password"
          hint={
            registering ? (
              'At least 8 characters.'
            ) : (
              <>
                Forgot it?{' '}
                <a href={CONTACT_URL} target="_blank" rel="noreferrer">
                  Contact us on GitHub
                </a>{' '}
                and we will reset it for you.
              </>
            )
          }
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
        <div className="form-dialog-actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!complete || sending}>
            {registering ? 'Create account' : 'Log in'}
          </Button>
        </div>
        <p className="form-dialog-switch">
          {registering ? 'Already have an account?' : 'New here?'}{' '}
          <button type="button" className="link-button" onClick={switchForm}>
            {registering ? 'Log in instead' : 'Create an account'}
          </button>
        </p>
      </form>
    </Modal>
  )
}
