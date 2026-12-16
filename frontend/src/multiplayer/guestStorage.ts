import type { GuestSessionDto } from './types'

const STORAGE_KEY = 'cs2geo.guest'

// sessionStorage (not localStorage) is deliberate: it's per-tab, so two tabs in the same
// browser naturally become two different guest players instead of sharing one identity.
export function loadGuest(): GuestSessionDto | null {
  const raw = sessionStorage.getItem(STORAGE_KEY)
  return raw ? (JSON.parse(raw) as GuestSessionDto) : null
}

export function saveGuest(guest: GuestSessionDto) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(guest))
}

export function forgetGuest() {
  sessionStorage.removeItem(STORAGE_KEY)
}

// For the home screen's header: the nickname this tab plays multiplayer under, if it has one yet.
export function getStoredNickname(): string | null {
  return loadGuest()?.nickname ?? null
}
