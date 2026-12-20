import { useState } from 'react'
import singleplayerImage from '../assets/design/modes/singleplayer.jpg'
import multiplayerImage from '../assets/design/modes/multiplayer.jpg'
import dailyImage from '../assets/design/modes/daily.jpg'
import { ROUNDS_PER_GAME } from '../api'
import { normalizeJoinCode } from '../format'
import Button from './Button'
import Tag from './Tag'

interface Props {
  error?: string | null
  onPlaySingle: () => void
  onCreateLobby: () => void
  onJoinLobby: (joinCode: string) => void
}

type ModeId = 'single' | 'multiplayer' | 'daily'

interface GameMode {
  id: ModeId
  title: string
  description: string
  image: string
  tag: string
  chips: string[]
  action: string
}

const MODES: GameMode[] = [
  {
    id: 'single',
    title: 'Singleplayer',
    description: `${ROUNDS_PER_GAME} rounds on the maps you pick. Beat your own best score.`,
    image: singleplayerImage,
    tag: 'Solo',
    chips: [`${ROUNDS_PER_GAME} rounds`, 'Pick your maps'],
    action: 'Play',
  },
  {
    id: 'multiplayer',
    title: 'Multiplayer',
    description: 'Make a lobby, share the code, and everyone guesses the same five spots.',
    image: multiplayerImage,
    tag: 'With friends',
    chips: ['2-8 players', 'Lobby code'],
    action: 'Create a lobby',
  },
  {
    id: 'daily',
    title: 'Daily',
    description: 'One set of five spots for everyone, once a day. One try.',
    image: dailyImage,
    tag: 'Soon',
    chips: ['5 spots', 'Once a day'],
    action: 'Coming soon',
  },
]

function wrap(index: number) {
  return (index + MODES.length) % MODES.length
}

export default function HomeScreen({ error = null, onPlaySingle, onCreateLobby, onJoinLobby }: Props) {
  const [centre, setCentre] = useState(1)
  const [joinCode, setJoinCode] = useState('')

  const positionOf = (index: number) => {
    if (index === centre) return 'centre'
    return index === wrap(centre - 1) ? 'left' : 'right'
  }

  // What each mode's button does; a mode without an action isn't ready yet. A new mode doesn't compile until
  // it is listed here.
  const actions: Record<ModeId, (() => void) | null> = {
    single: onPlaySingle,
    multiplayer: onCreateLobby,
    daily: null,
  }

  const normalizedCode = normalizeJoinCode(joinCode)

  return (
    <div className="home-screen">
      <p className="home-eyebrow">Choose game mode</p>
      <h1 className="home-title">Where was this taken?</h1>

      <div className="mode-carousel">
        <button className="carousel-arrow" aria-label="Previous mode" onClick={() => setCentre(wrap(centre - 1))}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </button>

        <div className="mode-cards">
          {MODES.map((mode, index) => {
            const position = positionOf(index)
            const isCentre = position === 'centre'
            const action = actions[mode.id]
            return (
              <article
                key={mode.id}
                className={`mode-card mode-card-${position}`}
                onClick={isCentre ? undefined : () => setCentre(index)}
              >
                <div className="mode-card-image">
                  <img src={mode.image} alt="" />
                  <span className="mode-card-tag mode-card-extra">
                    <Tag variant={action ? 'accent' : 'soon'}>{mode.tag}</Tag>
                  </span>
                </div>
                <div className="mode-card-body">
                  <h2>{mode.title}</h2>
                  <p>{mode.description}</p>
                  <div className="mode-card-chips mode-card-extra">
                    {mode.chips.map((chip) => (
                      <span key={chip} className="info-chip">
                        {chip}
                      </span>
                    ))}
                  </div>
                  <Button className="mode-card-button mode-card-extra" disabled={!action} onClick={() => action?.()}>
                    {mode.action}
                  </Button>
                </div>
              </article>
            )
          })}
        </div>

        <button className="carousel-arrow" aria-label="Next mode" onClick={() => setCentre(wrap(centre + 1))}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 6l6 6-6 6" />
          </svg>
        </button>
      </div>

      <form
        className="lobby-code-bar"
        onSubmit={(e) => {
          e.preventDefault()
          if (normalizedCode) onJoinLobby(normalizedCode)
        }}
      >
        <label htmlFor="lobby-code">Got a lobby code?</label>
        <input
          id="lobby-code"
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value)}
          placeholder="K7Q-2XM"
          maxLength={8}
          autoComplete="off"
        />
        <Button type="submit" variant="outline" disabled={!normalizedCode}>
          Join
        </Button>
      </form>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
