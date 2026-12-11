import { useMemo, useState } from 'react'
import './App.css'
import AccountDialog from './components/AccountDialog'
import AppHeader from './components/AppHeader'
import HomeHeaderActions from './components/HomeHeaderActions'
import HomeScreen from './components/HomeScreen'
import SinglePlayerApp from './components/SinglePlayerApp'
import { useAccount } from './hooks/useAccount'
import MultiplayerApp from './multiplayer/MultiplayerApp'
import { forgetGuest, getStoredNickname } from './multiplayer/useMultiplayer'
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
  const [joinCode, setJoinCode] = useState<string | null>(null)
  const { account, logIn, register, logOut } = useAccount()
  const [showAccountDialog, setShowAccountDialog] = useState(false)
  const lastMatch = useMemo(() => (mode === 'home' || mode === 'lastMatch' ? loadLastMatch() : null), [mode])

  const openMultiplayer = (code: string | null) => {
    // From here on this tab plays as the account, not as the guest it may have been before logging in.
    if (account) forgetGuest()
    sessionStorage.setItem(MODE_KEY, 'multiplayer')
    setJoinCode(code)
    setMode('multiplayer')
  }

  const backToModes = () => {
    sessionStorage.removeItem(MODE_KEY)
    // Otherwise opening multiplayer again would join the code typed last time.
    setJoinCode(null)
    setMode('home')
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
          onPlaySingle={() => setMode('single')}
          onCreateLobby={() => openMultiplayer(null)}
          onJoinLobby={openMultiplayer}
        />
      )}
      {(mode === 'single' || mode === 'lastMatch') && (
        <SinglePlayerApp initialMatch={lastMatch} onBackToModes={backToModes} />
      )}
      {mode === 'multiplayer' && (
        <MultiplayerApp
          account={account}
          joinCode={joinCode}
          onLogIn={() => setShowAccountDialog(true)}
          onBackToModes={backToModes}
        />
      )}
      {showAccountDialog && (
        <AccountDialog onLogIn={logIn} onRegister={register} onClose={() => setShowAccountDialog(false)} />
      )}
    </>
  )
}

export default App
