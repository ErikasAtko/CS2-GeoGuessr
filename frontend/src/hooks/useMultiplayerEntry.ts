import { useRef, useState } from 'react'
import { createGuestSession } from '../multiplayer/api'
import { loadGuest, saveGuest } from '../multiplayer/guestStorage'
import type { MultiplayerIntent } from '../multiplayer/useMultiplayer'
import type { AuthSessionDto } from '../types'

interface Options {
  account: AuthSessionDto | null
  logIn: (email: string, password: string) => Promise<void>
  register: (email: string, username: string, password: string) => Promise<void>
  openMultiplayer: (intent: MultiplayerIntent) => void
}

/** Getting from the home screen into multiplayer: straight in, or first as a guest or an account. */
export function useMultiplayerEntry({ account, logIn, register, openMultiplayer }: Options) {
  // What the player chose on the home screen while the tab doesn't know who plays yet. The ref is for a
  // request that ends after the player cancelled: it must not take them into multiplayer anyway.
  const [waitingIntent, setWaitingIntent] = useState<MultiplayerIntent>(null)
  const waitingIntentRef = useRef<MultiplayerIntent>(null)

  const askWhoPlays = (next: MultiplayerIntent) => {
    waitingIntentRef.current = next
    setWaitingIntent(next)
  }

  const enterMultiplayer = (next: MultiplayerIntent) => {
    if (account || loadGuest()) return openMultiplayer(next)
    askWhoPlays(next)
  }

  const continueIntoMultiplayer = () => {
    const next = waitingIntentRef.current
    askWhoPlays(null)
    if (next) openMultiplayer(next)
  }

  const playAsGuest = async (nickname: string) => {
    const guest = await createGuestSession(nickname)
    if (!waitingIntentRef.current) return
    saveGuest(guest)
    continueIntoMultiplayer()
  }

  const logInAndContinue = async (email: string, password: string) => {
    await logIn(email, password)
    continueIntoMultiplayer()
  }

  const registerAndContinue = async (email: string, username: string, password: string) => {
    await register(email, username, password)
    continueIntoMultiplayer()
  }

  return {
    waitingIntent,
    enterMultiplayer,
    playAsGuest,
    logInAndContinue,
    registerAndContinue,
    cancel: () => askWhoPlays(null),
  }
}
