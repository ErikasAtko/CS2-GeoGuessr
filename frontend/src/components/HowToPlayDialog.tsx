import { ROUNDS_PER_GAME } from '../api'
import Button from './Button'
import Modal from './Modal'

interface Props {
  onClose: () => void
}

const STEPS = [
  { title: 'Look', text: 'Study the screenshot - walls, signs, crates, anything that gives the spot away.' },
  { title: 'Click', text: 'Click the radar where you think the screenshot was taken.' },
  { title: 'Guess', text: 'Hit Guess to lock it in and see how close you were.' },
  // No number of points here: the maximum is the backend's scoring setting, and the result screen shows it.
  {
    title: 'Score',
    text: `${ROUNDS_PER_GAME} rounds per game. The closer your guess, the more points, and a spot-on guess scores the maximum.`,
  },
]

export default function HowToPlayDialog({ onClose }: Props) {
  return (
    <Modal className="how-to-play" labelledBy="how-to-play-title" onClose={onClose}>
      <div className="how-to-play-content">
        <h2 id="how-to-play-title">How to play</h2>
        <ol className="how-to-play-steps">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <span className="how-to-play-number">{index + 1}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <Button className="how-to-play-close" onClick={onClose}>
          Got it
        </Button>
      </div>
    </Modal>
  )
}
