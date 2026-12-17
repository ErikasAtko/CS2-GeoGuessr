import { useState } from 'react'
import { errorText } from '../failure'
import type { AuthSessionDto } from '../types'
import { createGuestSession } from './api'
import { loadGuest, saveGuest } from './guestStorage'
import type { GuestSessionDto } from './types'

/** Who is playing in this tab: the same three things for a guest and for an account. */
export type PlayerIdentity = GuestSessionDto

export function useGuestIdentity(account: AuthSessionDto | null, onError: (message: string) => void) {
  const [guest, setGuest] = useState<GuestSessionDto | null>(loadGuest)
  // The guest first: a tab that is playing as one stays that player after a reload, even if someone has
  // logged in from another tab since. Opening multiplayer while logged in drops the guest (see App).
  const identity: PlayerIdentity | null =
    guest ?? (account && { playerId: account.playerId, nickname: account.username, token: account.token })

  const identify = (nickname: string) => {
    createGuestSession(nickname)
      .then((session) => {
        saveGuest(session)
        setGuest(session)
      })
      .catch((e) => onError(errorText('save your nickname', e)))
  }

  return { identity, identify }
}
