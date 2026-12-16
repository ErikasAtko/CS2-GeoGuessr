interface Props {
  joinCode: string
  error: string | null
  onJoinCodeChange: (joinCode: string) => void
  onCreateLobby: (mapCode: string | null, roundCount: number) => void
  onJoinLobby: (joinCode: string) => void
}

/** For a player who isn't in a lobby yet: make one, or join one by its code. */
export default function LobbyEntry({ joinCode, error, onJoinCodeChange, onCreateLobby, onJoinLobby }: Props) {
  return (
    <div className="screen lobby-screen">
      <h1>Multiplayer</h1>
      <button onClick={() => onCreateLobby(null, 5)}>Create lobby</button>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (joinCode.trim()) onJoinLobby(joinCode.trim().toUpperCase())
        }}
      >
        <input
          aria-label="Join code"
          value={joinCode}
          onChange={(e) => onJoinCodeChange(e.target.value)}
          placeholder="Join code"
          maxLength={6}
        />
        <button type="submit">Join lobby</button>
      </form>
      {error && <p className="error-text">{error}</p>}
    </div>
  )
}
