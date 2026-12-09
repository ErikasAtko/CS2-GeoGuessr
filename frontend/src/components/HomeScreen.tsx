import { useState } from 'react'
import singleplayerImage from '../assets/design/modes/singleplayer.jpg'
import multiplayerImage from '../assets/design/modes/multiplayer.jpg'
import dailyImage from '../assets/design/modes/daily.jpg'
import { ROUNDS_PER_GAME } from '../api'
import Button from './Button'
import Tag from './Tag'

interface Props {
  onPlaySingle: () => void
  onCreateLobby: () => void
  onJoinLobby: (joinCode: string) => void
}

interface GameMode {
  id: string
  title: string
  description: string
  image: string
  tag: string
  chips: string[]
  action: string
  available: boolean
}

const MODES: GameMode[] = [
  {
    id: 'single',
    title: 'Singleplayer',
    description: `${ROUNDS_PER_GAME} rounds on one map. Beat your own best score.`,
    image: singleplayerImage,
    tag: 'Solo',
    chips: [`${ROUNDS_PER_GAME} rounds`, 'Pick a map'],
    action: 'Play',
    available: true,
  },
  {
    id: 'multiplayer',
    title: 'Multiplayer',
    description: 'Make a lobby, share the code, and everyone guesses the same five spots.',
    image: multiplayerImage,
    tag: 'With friends',
    chips: ['2-8 players', 'Lobby code'],
    action: 'Create a lobby',
    available: true,
  },
  {
    id: 'daily',
    title: 'Daily',
    description: 'One set of five spots for everyone, once a day. One try.',
    image: dailyImage,
    tag: 'Soon',
    chips: ['5 spots', 'Once a day'],
    action: 'Coming soon',
    available: false,
  },
]

function wrap(index: number) {
  return (index + MODES.length) % MODES.length
}

export default function HomeScreen({ onPlaySingle, onCreateLobby, onJoinLobby }: Props) {
  const [centre, setCentre] = useState(1)
  const [joinCode, setJoinCode] = useState('')

  const positionOf = (index: number) => {
    if (index === centre) return 'centre'
    return index === wrap(centre - 1) ? 'left' : 'right'
  }

  const runAction = (mode: GameMode) => {
    if (mode.id === 'single') onPlaySingle()
    if (mode.id === 'multiplayer') onCreateLobby()
  }

  const normalizedCode = joinCode.replace(/[^a-z0-9]/gi, '').toUpperCase()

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
            return (
              <article
                key={mode.id}
                className={`mode-card mode-card-${position}`}
                onClick={isCentre ? undefined : () => setCentre(index)}
              >
                <div className="mode-card-image">
                  <img src={mode.image} alt="" />
                  <span className="mode-card-tag mode-card-extra">
                    <Tag variant={mode.available ? 'accent' : 'soon'}>{mode.tag}</Tag>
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
                  <Button
                    className="mode-card-button mode-card-extra"
                    disabled={!mode.available}
                    onClick={() => runAction(mode)}
                  >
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
    </div>
  )
}
