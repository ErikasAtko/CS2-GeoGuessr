import { useEffect, useRef } from 'react'
import Button from './Button'

interface Props {
  onClose: () => void
}

const STEPS = [
  { title: 'Look', text: 'Study the screenshot - walls, signs, crates, anything that gives the spot away.' },
  { title: 'Click', text: 'Click the radar where you think the screenshot was taken.' },
  { title: 'Guess', text: 'Hit Guess to lock it in and see how close you were.' },
  { title: 'Score', text: 'Up to 5,000 points per round, 5 rounds per game. The closer, the more points.' },
]

export default function HowToPlayDialog({ onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="how-to-play"
      aria-labelledby="how-to-play-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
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
    </dialog>
  )
}
