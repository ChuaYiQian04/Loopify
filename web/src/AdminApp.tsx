import { LanguagePicker } from './components/LanguagePicker'
import { useT } from './i18n'
import { useLogout } from './hooks/useLogout'
import { ChevronRight, LogOut, Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import './AdminApp.css'
import { AdminAccount } from './components/admin/AdminAccount'
import { AdminNavigation } from './components/admin/AdminNavigation'
import { Avatar } from './components/Avatar'
import { Button } from './components/Button'
import { Logo } from './components/Logo'
import { Modal } from './components/Modal'
import { Administration } from './pages/Administration'
import { adminPath, type Section, sections } from './services/admin'
import type { Profile } from './types/user'

const railKey = 'loopify.admin.collapsed'

export default function AdminApp({ user, onLogout }: { user: Profile; onLogout: () => void }) {
  const t = useT()
  const { pathname } = useLocation()
  const current = (Object.keys(sections) as Section[]).find(
    (key) => adminPath(key) === pathname.replace(/\/$/, '')
  )
  const [collapsed, collapse] = useState(() => localStorage.getItem(railKey) === '1')
  const [menu, showMenu] = useState(false)
  const [account, showAccount] = useState(false)
  const { busy, error, signOut: logout } = useLogout(onLogout)
  useEffect(() => {
    if (!current) return
    document.title = t(sections[current]) + ' | Loopify Admin'
    window.scrollTo(0, 0)
  }, [current, t])

  if (!current) return <Navigate to="/admin" replace />
  const toggle = collapsed ? 'Expand sidebar' : 'Collapse sidebar'
  const profileButton = (
    <Button
      className="admin-identity"
      variant="plain"
      aria-label={t("Open administrator profile")}
      aria-haspopup="dialog"
      title={t("My account")}
      onClick={() => {
        showMenu(false)
        showAccount(true)
      }}
    >
      <Avatar source={user.avatar} name={user.displayName} size={32} />
      <span className="admin-identity-name">
        <strong>{user.displayName}</strong>
        <small>{t("Administrator")}</small>
      </span>
    </Button>
  )
  return (
    <div className="admin-shell" data-collapsed={collapsed}>
      <a className="skip" href="#admin-content">
        {t("Skip to content")}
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
            title={t(toggle)}
            aria-label={t(toggle)}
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
            aria-label={t("Open navigation")}
            aria-expanded={menu}
            onClick={() => showMenu(true)}
          >
            <Menu />
          </Button>
          <div className="admin-crumb">
            <span>{t("Administration")}</span>
            <ChevronRight />
            {t(sections[current])}
          </div>
          <LanguagePicker />
          <Button onClick={logout} disabled={busy}>
            <LogOut />
            {t("Log out")}
          </Button>
        </header>
        {menu && (
          <Modal
            kind="admin-drawer"
            title={t("Administration")}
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
          {error && <p role="alert">{t(error)}</p>}
          <Administration key={current} section={current} />
        </main>
      </div>
    </div>
  )
}
