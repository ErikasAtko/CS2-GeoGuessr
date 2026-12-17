import { useMemo, useState } from 'react'
import './App.css'
import AccountDialog from './components/AccountDialog'
import AppHeader from './components/AppHeader'
import GuestDialog from './components/GuestDialog'
import HomeHeaderActions from './components/HomeHeaderActions'
import HomeScreen from './components/HomeScreen'
import SinglePlayerApp from './components/SinglePlayerApp'
import { useAccount } from './hooks/useAccount'
import { useMultiplayerEntry } from './hooks/useMultiplayerEntry'
import MultiplayerApp from './multiplayer/MultiplayerApp'
import { forgetGuest, getStoredNickname } from './multiplayer/guestStorage'
import type { MultiplayerIntent } from './multiplayer/useMultiplayer'
import { loadLastMatch } from './lastMatch'

type Mode = 'home' | 'lastMatch' | 'single' | 'multiplayer'

// A refresh must not drop a player out of a multiplayer lobby or match back onto the home screen,
// so the tab remembers that it is in multiplayer. Per tab (sessionStorage), like the guest identity.
// Only multiplayer is remembered: a singleplayer game lives in memory and can't be resumed anyway.
const MODE_KEY = 'cs2geo.mode'

function App() {
  const [mode, setMode] = useState<Mode>(() =>
    sessionStorage.getItem(MODE_KEY) === 'multiplayer' ? 'multiplayer' : 'home',
  )
  const [intent, setIntent] = useState<MultiplayerIntent>(null)
  const [multiplayerVisit, setMultiplayerVisit] = useState(0)
  const [homeError, setHomeError] = useState<string | null>(null)
  const { account, logIn, register, logOut } = useAccount()
  const [showAccountDialog, setShowAccountDialog] = useState(false)
  const lastMatch = useMemo(() => (mode === 'home' || mode === 'lastMatch' ? loadLastMatch() : null), [mode])

  const openMultiplayer = (next: MultiplayerIntent) => {
    // From here on this tab plays as the account, not as the guest it may have been before logging in.
    if (account) forgetGuest()
    sessionStorage.setItem(MODE_KEY, 'multiplayer')
    setHomeError(null)
    setIntent(next)
    setMultiplayerVisit((visit) => visit + 1)
    setMode('multiplayer')
  }

  const entry = useMultiplayerEntry({ account, logIn, register, openMultiplayer })

  const enterMultiplayer = (next: MultiplayerIntent) => {
    setHomeError(null)
    entry.enterMultiplayer(next)
  }

  const backToModes = () => {
    sessionStorage.removeItem(MODE_KEY)
    // Otherwise a reload would resume multiplayer, and opening it again would repeat the last create or join.
    setIntent(null)
    setMode('home')
  }

  const leaveMultiplayer = (message: string | null) => {
    backToModes()
    setHomeError(message)
  }

  return (
    <>
      {mode === 'home' && (
        <AppHeader>
          <HomeHeaderActions
            hasLastMatch={lastMatch !== null}
            nickname={account?.username ?? getStoredNickname()}
            loggedIn={account !== null}
            onOpenLastMatch={() => setMode('lastMatch')}
            onLogIn={() => setShowAccountDialog(true)}
            onLogOut={logOut}
          />
        </AppHeader>
      )}
      {mode === 'home' && (
        <HomeScreen
          error={homeError}
          onPlaySingle={() => {
            setHomeError(null)
            setMode('single')
          }}
          onCreateLobby={() => enterMultiplayer({ kind: 'create' })}
          onJoinLobby={(joinCode) => enterMultiplayer({ kind: 'join', joinCode })}
        />
      )}
      {(mode === 'single' || mode === 'lastMatch') && (
        <SinglePlayerApp initialMatch={lastMatch} onBackToModes={backToModes} />
      )}
      {mode === 'multiplayer' && (
        <MultiplayerApp key={multiplayerVisit} account={account} intent={intent} onBackToModes={leaveMultiplayer} />
      )}
      {entry.waitingIntent && !showAccountDialog && (
        <GuestDialog
          onPlayAsGuest={entry.playAsGuest}
          onLogIn={() => setShowAccountDialog(true)}
          onClose={entry.cancel}
        />
      )}
      {showAccountDialog && (
        <AccountDialog
          onLogIn={entry.logInAndContinue}
          onRegister={entry.registerAndContinue}
          onClose={() => {
            setShowAccountDialog(false)
            entry.cancel()
          }}
        />
      )}
    </>
  )
}

export default App
