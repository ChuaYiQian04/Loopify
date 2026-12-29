import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import {
  ChevronRight,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { AdminNavigation } from './components/admin/AdminNavigation'
import { Avatar } from './components/Avatar'
import { AdminAccount } from './components/admin/AdminAccount'
import { Modal } from './components/Modal'
import { Button } from './components/Button'
import { Logo } from './components/Logo'
import { Administration } from './pages/Administration'
import { adminPath, sections, type Section } from './services/admin'
import * as session from './session'
import './AdminApp.css'

const railKey = 'loopify.admin.collapsed'

export default function AdminApp({
  user,
  onLogout,
}: {
  user: session.Profile
  onLogout: () => void
}) {
  const { pathname } = useLocation()
  const current = (Object.keys(sections) as Section[]).find(
    (key) => adminPath(key) === pathname.replace(/\/$/, ''),
  )
  const [collapsed, collapse] = useState(() => localStorage.getItem(railKey) === '1')
  const [menu, showMenu] = useState(false)
  const [account, showAccount] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!current) return
    document.title = sections[current] + ' | Loopify Admin'
    window.scrollTo(0, 0)
  }, [current])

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

  if (!current) return <Navigate to="/admin" replace />
  const toggle = collapsed ? 'Expand sidebar' : 'Collapse sidebar'
  const profileButton = (
    <Button
      className="admin-identity"
      variant="plain"
      aria-label="Open administrator profile"
      aria-haspopup="dialog"
      title="My account"
      onClick={() => {
        showMenu(false)
        showAccount(true)
      }}
    >
      <Avatar source={user.avatar} name={user.displayName} size={32} />
      <span className="admin-identity-name">
        <strong>{user.displayName}</strong>
        <small>Administrator</small>
      </span>
    </Button>
  )
  return (
    <div className="admin-shell" data-collapsed={collapsed}>
      <a className="skip" href="#admin-content">
        Skip to content
      </a>
      <aside className="admin-rail">
        <div className="admin-brand">
          <Logo />
        </div>
        <AdminNavigation current={current} />
        {profileButton}
      </aside>
      <div className="admin-workspace">
        <header className="admin-bar">
          <Button
            className="rail-toggle"
            variant="icon"
            title={toggle}
            aria-label={toggle}
            aria-expanded={!collapsed}
            onClick={() => {
              localStorage.setItem(railKey, collapsed ? '0' : '1')
              collapse(!collapsed)
            }}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
          <Button
            className="rail-open"
            variant="icon"
            aria-label="Open navigation"
            aria-expanded={menu}
            onClick={() => showMenu(true)}
          >
            <Menu />
          </Button>
          <div className="admin-crumb">
            <span>Administration</span>
            <ChevronRight />
            {sections[current]}
          </div>
          <Button onClick={logout} disabled={busy}>
            <LogOut />
            Log out
          </Button>
        </header>
        {menu && (
          <Modal
            kind="admin-drawer"
            title="Administration"
            heading={<Logo />}
            close={() => showMenu(false)}
          >
            <AdminNavigation current={current} close={() => showMenu(false)} />
            {profileButton}
          </Modal>
        )}
        {account && (
          <AdminAccount user={user} close={() => showAccount(false)} signedOut={onLogout} />
        )}
        <main className="admin-content" id="admin-content" tabIndex={-1}>
          {error && <p role="alert">{error}</p>}
          <Administration key={current} section={current} />
        </main>
      </div>
    </div>
  )
}
