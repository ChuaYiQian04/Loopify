import { Avatar } from './Avatar'
import { Logo } from './Logo'
import { OptionPicker } from './OptionPicker'
import { Button } from './Button'
import { useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ShoppingCart, Plus, Search, Menu, MapPin, X } from 'lucide-react'
import type { Profile } from '../session'
type Props = {
  notifications: React.ReactNode
  navigation: React.ReactNode
  menuOpen: boolean
  cart: () => void
  sell: () => void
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
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !document.querySelector('dialog[open]') &&
        !document.activeElement?.matches('input,textarea,select,[contenteditable]')
      ) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  return (
    <header className="nav">
      <div className="header-inner wrap">
        <Button
          variant="icon"
          className="mobile"
          aria-label="Open menu"
          aria-expanded={menuOpen}
          onClick={openMenu}
        >
          <Menu />
        </Button>
        <Link className="brand" to="/" aria-label="Loopify home">
          <Logo />
        </Link>
        <div className="search">
          <label htmlFor="listing-search">
            <Search /> Search
          </label>
          <input
            id="listing-search"
            ref={input}
            aria-label="Search listings"
            placeholder="What are you looking for?"
            value={query}
            onChange={(e) => onSearch(e.target.value)}
          />
          {query ? (
            <Button variant="icon" aria-label="Clear search" onClick={() => onSearch('')}>
              <X />
            </Button>
          ) : (
            <kbd>/</kbd>
          )}
        </div>
        <OptionPicker
          label="Location"
          variant="location"
          icon={MapPin}
          value={city}
          onChange={onCity}
          choices={['All locations', ...cities]}
        />
        <div className="auth-links">
          {restoring ? (
            'Checking session…'
          ) : user ? (
            <>
              {notifications}
              <Button variant="icon" aria-label="Shopping cart" title="Shopping cart" onClick={cart}>
                <ShoppingCart />
              </Button>
              <Button className="sell-action" variant="primary" onClick={sell}>
                <Plus />
                Sell
              </Button>
              <Link aria-label="My account" className="button profile-link" to={'/account' + search}>
                <Avatar name={user.displayName} source={user.avatar} size={24} />
                <span>{user.displayName}</span>
              </Link>
            </>
          ) : (
            <>
              <Link to={'/login' + search}>Log in</Link>
              <Link className="button primary" to={'/register' + search}>
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
      {navigation}
    </header>
  )
}
