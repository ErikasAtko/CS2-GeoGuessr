import { useState } from 'react'

interface Props {
  error: string | null
  onIdentify: (nickname: string) => void
  onLogIn: () => void
}

export default function NicknameScreen({ error, onIdentify, onLogIn }: Props) {
  const [nickname, setNickname] = useState('')

  return (
    <div className="screen lobby-screen">
      <h1>Multiplayer</h1>
      <p>Pick a nickname to play with friends.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (nickname.trim()) onIdentify(nickname.trim())
        }}
      >
        <input
          aria-label="Nickname"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="Nickname"
          maxLength={32}
        />
        <button type="submit">Continue</button>
      </form>
      <p>
        Have an account?{' '}
        <button type="button" className="link-button" onClick={onLogIn}>
          Log in
        </button>
      </p>
      {error && <p className="error-text">{error}</p>}
    </div>
  )
}
