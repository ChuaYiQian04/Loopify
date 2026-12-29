import { useT } from '../i18n'
import { MapPin, Menu, Plus, ShoppingCart } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Profile } from '../types/user'
import { Avatar } from './Avatar'
import { Button } from './Button'
import { Logo } from './Logo'
import { OptionPicker } from './OptionPicker'
import { SearchBox } from './SearchBox'
type Props = {
  notifications: React.ReactNode
  navigation: React.ReactNode
  menuOpen: boolean
  cart: () => void
  sell: () => void
  suggestions: string[]
  cities: string[]
  query: string
  city: string
  search: string
  restoring: boolean
  user: Profile | null
  openMenu: () => void
  onSearch: (query: string) => void
  onCity: (city: string) => void
}
export function Header({
  notifications,
  navigation,
  menuOpen,
  sell,
  cart,
  suggestions,
  cities,
  query,
  city,
  search,
  restoring,
  user,
  openMenu,
  onSearch,
  onCity,
}: Props) {
  const t = useT()
  return (
    <header className="nav">
      <div className="header-inner wrap">
        <Button
          variant="icon"
          className="mobile"
          aria-label={t("Open menu")}
          aria-expanded={menuOpen}
          onClick={openMenu}
        >
          <Menu />
        </Button>
        <Link className="brand" to="/" aria-label={t("Loopify home")}>
          <Logo />
        </Link>
        <SearchBox
          key={user?.id ?? 'guest'}
          account={user?.id}
          suggestions={suggestions}
          query={query}
          onSearch={onSearch}
        />
        <OptionPicker
          label={t("Location")}
          variant="location"
          icon={MapPin}
          value={city}
          onChange={onCity}
          choices={['All locations', ...cities]}
        />
        <div className="auth-links">
          {restoring ? (
            t('Checking session…')
          ) : user ? (
            <>
              {notifications}
              <Button
                variant="icon"
                aria-label={t("Shopping cart")}
                title={t("Shopping cart")}
                onClick={cart}
              >
                <ShoppingCart />
              </Button>
              <Button className="sell-action" variant="primary" onClick={sell}>
                <Plus />
                {t("Sell")}
              </Button>
              <Link
                aria-label={t("My account")}
                className="button profile-link"
                to={'/account' + search}
              >
                <Avatar name={user.displayName} source={user.avatar} size={24} />
                <span>{user.displayName}</span>
              </Link>
            </>
          ) : (
            <>
              <Link to={'/login' + search}>{t("Log in")}</Link>
              <Link className="button primary" to={'/register' + search}>
                {t("Sign up")}
              </Link>
            </>
          )}
        </div>
      </div>
      {navigation}
    </header>
  )
}
