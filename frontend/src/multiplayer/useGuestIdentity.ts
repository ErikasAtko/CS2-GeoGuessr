import { useState } from 'react'
import type { AuthSessionDto } from '../types'
import { loadGuest } from './guestStorage'
import type { GuestSessionDto } from './types'

/** Who is playing in this tab: the same three things for a guest and for an account. */
export type PlayerIdentity = GuestSessionDto

export function useGuestIdentity(account: AuthSessionDto | null): PlayerIdentity | null {
  const [guest] = useState<GuestSessionDto | null>(loadGuest)
  // The guest first: a tab that is playing as one stays that player after a reload, even if someone has
  // logged in from another tab since. Opening multiplayer while logged in drops the guest (see App).
  return guest ?? (account && { playerId: account.playerId, nickname: account.username, token: account.token })
}
