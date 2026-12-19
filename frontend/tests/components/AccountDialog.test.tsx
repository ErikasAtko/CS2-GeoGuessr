import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../src/api'
import AccountDialog from '../../src/components/AccountDialog'

function open(startRegistering = false) {
  const props = {
    startRegistering,
    onLogIn: vi.fn().mockResolvedValue(undefined),
    onRegister: vi.fn().mockResolvedValue(undefined),
    onClose: vi.fn(),
  }
  render(<AccountDialog {...props} />)
  return props
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function fillLogIn() {
  fill('Email', ' ace@example.com ')
  fill('Password', 'hunter2-hunter2')
}

function openRegisterForm(repeatedPassword = 'hunter2-hunter2') {
  fireEvent.click(screen.getByRole('button', { name: 'Create an account' }))
  fillLogIn()
  fill('Username', 'ace')
  fill('Repeat password', repeatedPassword)
}

describe('AccountDialog', () => {
  it('logs in and closes', async () => {
    const { onLogIn, onClose } = open()
    expect(screen.getByRole('button', { name: 'Log in' })).toHaveProperty('disabled', true)

    fillLogIn()
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }))

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(onLogIn).toHaveBeenCalledWith('ace@example.com', 'hunter2-hunter2')
  })

  it('registers and closes', async () => {
    const { onRegister, onClose } = open()

    openRegisterForm()
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(onRegister).toHaveBeenCalledWith('ace@example.com', 'ace', 'hunter2-hunter2')
  })

  it('opens straight on the register form when asked to', () => {
    open(true)

    expect(screen.getByRole('heading', { name: 'Create account' })).toBeTruthy()
    expect(screen.getByLabelText('Username')).toBeTruthy()
  })

  it('does not register when the two passwords differ', () => {
    const { onRegister } = open()

    openRegisterForm('hunter3-hunter3')
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByRole('alert').textContent).toBe('The passwords do not match')
    expect(onRegister).not.toHaveBeenCalled()
  })

  it.each([
    ["the backend's own reason", new ApiError(401, 'Invalid email or password'), 'Invalid email or password'],
    ['the rate limit', new ApiError(429, '429 Too Many Requests'), 'Too many attempts. Wait a minute and try again.'],
    ['a server error', new ApiError(500, 'oops'), 'Something went wrong on the server. Try again in a moment.'],
    [
      'no connection',
      new TypeError('Failed to fetch'),
      'Could not reach the server. Check your connection and try again.',
    ],
  ])('shows %s and lets the player try again', async (_, error, message) => {
    const { onLogIn, onClose } = open()
    onLogIn.mockRejectedValue(error)

    fillLogIn()
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect((await screen.findByRole('alert')).textContent).toBe(message)
    expect(screen.getByRole('button', { name: 'Log in' })).toHaveProperty('disabled', false)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('sends one request however many times the form is submitted', () => {
    const { onLogIn } = open()
    onLogIn.mockReturnValue(new Promise(() => {}))

    fillLogIn()
    fireEvent.submit(screen.getByLabelText('Email').closest('form')!)
    fireEvent.submit(screen.getByLabelText('Email').closest('form')!)

    expect(onLogIn).toHaveBeenCalledOnce()
  })

  it('closes when the player presses the mouse outside it, but not inside', () => {
    const { onClose } = open()

    fireEvent.mouseDown(screen.getByLabelText('Email'))
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.mouseDown(screen.getByRole('dialog'))
    expect(onClose).toHaveBeenCalledOnce()
  })
})
