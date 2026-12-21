import { CategoryIcon } from './CategoryIcon'
import { Logo } from './Logo'
import { Button } from './Button'
import { Link } from 'react-router-dom'
import {
  CircleHelp,
  ChevronRight,
  Package,
  ReceiptText,
  LayoutDashboard,
  Plus,
  CircleUserRound,
  Clock3,
  Compass,
  Heart,
  House,
  MessageCircle,
  X,
} from 'lucide-react'
import type { Category } from '../catalogue'
import type { Profile } from '../session'
const sections = { Home: House, Explore: Compass, Favourites: Heart, 'Recently viewed': Clock3 }
type NavigationProps = {
  unread: number
  section: string
  category: string
  user: Profile | null
  search: string
  browse: (values: Record<string, string>) => void
}
function destination(label: string): Record<string, string> {
  return label === 'Home' ? {} : { section: label }
}
export function MarketplaceNav({
  unread,
  section,
  category,
  user,
  search,
  browse,
  savedCount,
  drawer,
  close,
  categories,
}: NavigationProps & {
  savedCount: number
  drawer: boolean
  close: () => void
  categories: Pick<Category, 'name' | 'slug'>[]
}) {
  return (
    <>
      {drawer && (
        <div className="brand-row">
          <Link className="brand" to="/" onClick={close}>
            <Logo />
          </Link>

          <Button variant="icon" className="mobile" aria-label="Close menu" onClick={close}>
            <X />
          </Button>
        </div>
      )}
      <nav className={drawer ? 'drawer-links' : 'market-nav'} aria-label="Marketplace">
        {Object.entries(sections).map(([label, Icon]) => (
          <Button
            variant="plain"
            key={label}
            title={label}
            aria-current={section === label ? 'page' : undefined}
            onClick={() => browse(destination(label))}
          >
            <Icon />
            <span>{label}</span>
            {label === 'Favourites' && savedCount > 0 && <small>{savedCount}</small>}
          </Button>
        ))}
        {user && (
          <Button
            variant="plain"
            title="Messages"
            aria-current={section === 'Messages' ? 'page' : undefined}
            onClick={() => browse({ section: 'Messages' })}
          >
            <MessageCircle />
            <span>Messages</span>
            {unread > 0 && <small>{unread}</small>}
          </Button>
        )}
        {user && (
          <Button
            variant="plain"
            title="My orders"
            aria-current={section === 'Orders' ? 'page' : undefined}
            onClick={() => browse({ section: 'Orders' })}
          >
            <ReceiptText />
            <span>My orders</span>
          </Button>
        )}
        {!user && (
          <Button variant="plain" title="Sell" onClick={() => browse({ section: 'Sell' })}>
            <Plus />
            <span>Sell</span>
          </Button>
        )}
        {user && (
          <Button
            variant="plain"
            title="My listings"
            aria-current={section === 'My listings' ? 'page' : undefined}
            onClick={() => browse({ section: 'My listings' })}
          >
            <Package />
            <span>My listings</span>
          </Button>
        )}
        {user?.roles.includes('ADMIN') && (
          <Button
            variant="plain"
            title="Administration"
            aria-current={['Administration', 'Manage categories'].includes(section) ? 'page' : undefined}
            onClick={() => browse({ section: 'Administration' })}
          >
            <LayoutDashboard />
            <span>Administration</span>
          </Button>
        )}
        <Button
          variant="plain"
          title="Help Centre"
          aria-current={section === 'Help' ? 'page' : undefined}
          onClick={() => browse({ section: 'Help' })}
        >
          <CircleHelp />
          <span>Help</span>
        </Button>
        {drawer && !!categories.length && <strong className="nav-label">Categories</strong>}
        {drawer &&
          categories.map(({ name, slug }) => (
            <Button
              variant="plain"
              key={slug}
              title={name}
              aria-current={category === slug ? 'page' : undefined}
              onClick={() => browse({ category: slug })}
            >
              <CategoryIcon slug={slug} />
              <span>{name}</span>
            </Button>
          ))}
      </nav>
      {drawer && (
        <div className="bottom">
          <Link title="My account" to={(user ? '/account' : '/login') + search} onClick={close}>
            <CircleUserRound />
            <span>{user?.displayName || 'My account'}</span>
            <ChevronRight />
          </Link>
        </div>
      )}
    </>
  )
}
export function MobileTabs({ unread, section, user, search, browse }: NavigationProps) {
  return (
    <nav className="tabs" aria-label="Mobile navigation">
      {Object.entries(sections).map(([label, Icon]) => (
        <Button
          variant="plain"
          key={label}
          aria-current={section === label ? 'page' : undefined}
          onClick={() => browse(destination(label))}
        >
          <Icon />
          {label === 'Recently viewed' ? 'Recent' : label}
        </Button>
      ))}
      {user && (
        <Button
          className="mobile-chat"
          variant="plain"
          aria-current={section === 'Messages' ? 'page' : undefined}
          onClick={() => browse({ section: 'Messages' })}
        >
          <MessageCircle />
          Inbox{unread > 0 && <b>{unread}</b>}
        </Button>
      )}
      <Link to={(user ? '/account' : '/login') + search}>
        <CircleUserRound />
        Account
      </Link>
    </nav>
  )
}
