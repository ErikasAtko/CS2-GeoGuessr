import { useEffect, useState } from 'react'
import { ApiError, getAccount, logIn, logOut, register } from '../api'
import type { AuthSessionDto } from '../types'

const STORAGE_KEY = 'cs2geo.account'

// localStorage, unlike the guest identity in sessionStorage: an account belongs to the person, so it
// stays logged in across tabs and browser restarts.
function loadStoredAccount(): AuthSessionDto | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    const saved = JSON.parse(raw) as Partial<AuthSessionDto> | null
    return typeof saved?.token === 'string' && typeof saved.username === 'string' ? (saved as AuthSessionDto) : null
  } catch {
    return null
  }
}

// Owns who is logged in: the session from the backend, remembered in this browser.
export function useAccount() {
  const [account, setAccount] = useState(loadStoredAccount)

  const remember = (session: AuthSessionDto) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    setAccount(session)
  }

  // Only that session: by the time the backend rejects an old one, the player may have logged in again.
  const forget = (token: string) => {
    if (loadStoredAccount()?.token === token) localStorage.removeItem(STORAGE_KEY)
    setAccount((current) => (current?.token === token ? null : current))
  }

  // The stored session may have expired or been ended since the last visit. Only a 401 says so: with
  // the server down the player stays logged in.
  useEffect(() => {
    if (!account) return
    getAccount(account.token).catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 401) forget(account.token)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return {
    account,
    logIn: async (email: string, password: string) => remember(await logIn(email, password)),
    register: async (email: string, username: string, password: string) =>
      remember(await register(email, username, password)),
    logOut: () => {
      if (!account) return
      forget(account.token)
      // Logged out here whatever the backend says; an unreachable one lets the session expire by itself.
      logOut(account.token).catch(() => {})
    },
  }
}
