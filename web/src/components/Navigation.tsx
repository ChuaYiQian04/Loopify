import { LanguagePicker } from './LanguagePicker'
import { useT } from '../i18n'
import {
  ChevronRight,
  CircleHelp,
  CircleUserRound,
  Clock3,
  Compass,
  Heart,
  House,
  MessageCircle,
  Package,
  Plus,
  ReceiptText,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Category } from '../types/listing'
import type { Profile } from '../types/user'
import { Button } from './Button'
import { CategoryIcon } from './CategoryIcon'
import { Logo } from './Logo'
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
  const t = useT()
  return (
    <>
      {drawer && (
        <div className="brand-row">
          <Link className="brand" to="/" onClick={close}>
            <Logo />
          </Link>

          <Button variant="icon" className="mobile" aria-label={t("Close menu")} onClick={close}>
            <X />
          </Button>
        </div>
      )}
      <nav className={drawer ? 'drawer-links' : 'market-nav'} aria-label={t("Marketplace")}>
        {Object.entries(sections).map(([label, Icon]) => (
          <Button
            variant="plain"
            key={label}
            title={t(label)}
            aria-current={section === label ? 'page' : undefined}
            onClick={() => browse(destination(label))}
          >
            <Icon />
            <span>{t(label)}</span>
            {label === 'Favourites' && savedCount > 0 && <small>{savedCount}</small>}
          </Button>
        ))}
        {user && (
          <Button
            variant="plain"
            title={t("Messages")}
            aria-current={section === 'Messages' ? 'page' : undefined}
            onClick={() => browse({ section: 'Messages' })}
          >
            <MessageCircle />
            <span>{t("Messages")}</span>
            {unread > 0 && <small>{unread}</small>}
          </Button>
        )}
        {user && (
          <Button
            variant="plain"
            title={t("My orders")}
            aria-current={section === 'Orders' ? 'page' : undefined}
            onClick={() => browse({ section: 'Orders' })}
          >
            <ReceiptText />
            <span>{t("My orders")}</span>
          </Button>
        )}
        {!user && (
          <Button variant="plain" title={t("Sell")} onClick={() => browse({ section: 'Sell' })}>
            <Plus />
            <span>{t("Sell")}</span>
          </Button>
        )}
        {user && (
          <Button
            variant="plain"
            title={t("My listings")}
            aria-current={section === 'My listings' ? 'page' : undefined}
            onClick={() => browse({ section: 'My listings' })}
          >
            <Package />
            <span>{t("My listings")}</span>
          </Button>
        )}
        <Button
          variant="plain"
          title={t("Help Centre")}
          aria-current={section === 'Help' ? 'page' : undefined}
          onClick={() => browse({ section: 'Help' })}
        >
          <CircleHelp />
          <span>{t("Help")}</span>
        </Button>
        <LanguagePicker />
        {drawer && !!categories.length && <strong className="nav-label">{t("Categories")}</strong>}
        {drawer &&
          categories.map(({ name, slug }) => (
            <Button
              variant="plain"
              key={slug}
              title={t(name)}
              aria-current={category === slug ? 'page' : undefined}
              onClick={() => browse({ category: slug })}
            >
              <CategoryIcon slug={slug} />
              <span>{t(name)}</span>
            </Button>
          ))}
      </nav>
      {drawer && (
        <div className="bottom">
          <Link title={t("My account")} to={(user ? '/account' : '/login') + search} onClick={close}>
            <CircleUserRound />
            <span>{user?.displayName || t('My account')}</span>
            <ChevronRight />
          </Link>
        </div>
      )}
    </>
  )
}
export function MobileTabs({ unread, section, user, search, browse }: NavigationProps) {
  const t = useT()
  return (
    <nav className="tabs" aria-label={t("Mobile navigation")}>
      {Object.entries(sections).map(([label, Icon]) => (
        <Button
          variant="plain"
          key={label}
          aria-current={section === label ? 'page' : undefined}
          onClick={() => browse(destination(label))}
        >
          <Icon />
          {label === 'Recently viewed' ? t('Recent') : t(label)}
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
          {t("Inbox")}{unread > 0 && <b>{unread}</b>}
        </Button>
      )}
      <Link to={(user ? '/account' : '/login') + search}>
        <CircleUserRound />
        {t("Account")}
      </Link>
    </nav>
  )
}
