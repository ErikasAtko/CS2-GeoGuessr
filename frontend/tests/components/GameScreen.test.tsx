import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import GameScreen from '../../src/components/GameScreen'
import { dust2, gameOn, radarBox } from '../helpers'

describe('GameScreen', () => {
  const round = gameOn(dust2, 1).rounds[0]

  function clickRadarAt(x: number, y: number) {
    const radar = screen.getByAltText('Minimap').parentElement!
    radarBox(radar)
    fireEvent.click(radar, { clientX: x, clientY: y })
  }

  const photo = () => within(screen.getByRole('button', { name: /Click to enlarge/ })).getByRole('img')

  it('keeps Guess disabled until a spot is picked on the radar', () => {
    render(<GameScreen round={round} onGuess={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Guess' })).toHaveProperty('disabled', true)

    clickRadarAt(30, 60)

    expect(screen.getByRole('button', { name: 'Guess' })).toHaveProperty('disabled', false)
  })

  it('guesses the picked spot as a fraction of the radar, so it does not depend on screen size', () => {
    const onGuess = vi.fn()
    render(<GameScreen round={round} onGuess={onGuess} />)

    clickRadarAt(30, 60)
    fireEvent.click(screen.getByRole('button', { name: 'Guess' }))

    expect(onGuess).toHaveBeenCalledWith({ x: 0.3, y: 0.6, floor: 0 })
  })

  it('guesses the last spot picked when the player changes their mind', () => {
    const onGuess = vi.fn()
    render(<GameScreen round={round} onGuess={onGuess} />)

    clickRadarAt(30, 60)
    clickRadarAt(80, 10)
    fireEvent.click(screen.getByRole('button', { name: 'Guess' }))

    expect(onGuess).toHaveBeenCalledExactlyOnceWith({ x: 0.8, y: 0.1, floor: 0 })
  })

  it.each([
    ['loaded', fireEvent.load],
    ['failed to load', fireEvent.error],
  ])('starts the 60 second clock only once the photo has %s', (_, settlePhoto) => {
    vi.useFakeTimers()
    render(<GameScreen round={round} onGuess={vi.fn()} />)
    const timer = screen.getByRole('timer', { name: 'Time left' })

    act(() => vi.advanceTimersByTime(5000))
    expect(timer.textContent).toBe('1:00')

    settlePhoto(photo())
    expect(timer.textContent).toBe('1:00')

    act(() => vi.advanceTimersByTime(5000))
    expect(timer.textContent).toBe('0:55')
  })

  it.each([
    ['the pin', { x: 0.3, y: 0.6, floor: 0 }],
    ['no guess', null],
  ])('submits %s when the time runs out', (_, pin) => {
    vi.useFakeTimers()
    const onGuess = vi.fn()
    render(<GameScreen round={round} onGuess={onGuess} />)
    fireEvent.load(photo())
    if (pin) clickRadarAt(pin.x * 100, pin.y * 100)

    act(() => vi.advanceTimersByTime(59_000))
    expect(onGuess).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(1_000))
    expect(onGuess).toHaveBeenCalledExactlyOnceWith(pin)
  })

  it('enlarges the screenshot on click and closes it on the next click', () => {
    render(<GameScreen round={round} onGuess={vi.fn()} />)
    const dialog = screen.getByLabelText('Enlarged screenshot') as HTMLDialogElement

    fireEvent.click(screen.getByRole('button', { name: /Click to enlarge/ }))
    expect(dialog.open).toBe(true)

    fireEvent.click(dialog)
    expect(dialog.open).toBe(false)
  })
})
