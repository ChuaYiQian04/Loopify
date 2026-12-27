import { useEffect, useState } from 'react'
import { LoginMethods } from './components/LoginMethods'
import { Modal } from './components/Modal'
import { LogOut } from 'lucide-react'
import { Button } from './components/Button'
import { Logo } from './components/Logo'
import { Administration } from './pages/Administration'
import * as session from './session'
import './AdminApp.css'

export default function AdminApp({ user, onLogout }: {
  user: session.Profile
  onLogout: () => void
}) {
  const [security, showSecurity] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'Administration | Loopify'
  }, [])

  async function logout() {
    setBusy(true)
    setError('')
    try {
      await session.logout()
      onLogout()
    } catch {
      setError('Could not log out. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <header className="admin-bar">
        <Logo />
        <span>{user.displayName}</span>
        <Button onClick={() => showSecurity(true)}>Security</Button>
        <Button onClick={logout} disabled={busy}><LogOut size={16} />Log out</Button>
      </header>
      {security && (
        <Modal title="Security" kind="personal" close={() => showSecurity(false)}>
          <LoginMethods email={user.email} signedOut={onLogout} />
        </Modal>
      )}
      <main className="admin-content">
        {error && <p role="alert">{error}</p>}
        <Administration />
      </main>
    </>
  )
}
