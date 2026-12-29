import { locale, useT } from './i18n'
import { QueryProvider } from './api/QueryProvider'
import { ProfileBlock } from './components/BlockButton'
import { ReportButton } from './components/ReportButton'
import { UserReviews } from './components/Reviews'
import { ShareLink } from './components/ShareLink'
import { useCatalogue } from './hooks/useCatalogue'
import { useInbox } from './hooks/useInbox'
import { useCategories, useListingActions } from './hooks/useMarketplace'
import { useSession } from './hooks/useSession'
import { Footer, Help } from './pages/Help'
import type { Profile } from './types/user'

import { X } from 'lucide-react'
import { lazy, Suspense, useEffect, useEffectEvent, useLayoutEffect, useState } from 'react'
import {
  BrowserRouter,
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import './App.css'
import { Avatar } from './components/Avatar'
import { Button } from './components/Button'
import { EmptyListings } from './components/EmptyListings'
import { Filters } from './components/Filters'
import { Header } from './components/Header'
import { Details } from './components/ListingCard'
import { ListingGrid } from './components/ListingGrid'
import { ListingToolbar } from './components/ListingToolbar'
import { Modal } from './components/Modal'
import { MarketplaceNav, MobileTabs } from './components/Navigation'
import { Notifications } from './components/Notifications'
import { Pagination } from './components/Pagination'
import { Account } from './pages/Account'
import { Home } from './pages/Home'
import './pages/Management.css'
import './Storefront.css'
import { type Listing } from './types/listing'

type Params = Record<string, string>

const Cart = lazy(() => import('./pages/Cart').then(({ Cart }) => ({ default: Cart })))
const Messages = lazy(() => import('./pages/Messages').then(({ Messages }) => ({ default: Messages })))
const Orders = lazy(() => import('./pages/Orders').then(({ Orders }) => ({ default: Orders })))
const ListingEditor = lazy(() => import('./pages/ListingEditor').then(({ ListingEditor }) => ({ default: ListingEditor })))
const MyListings = lazy(() => import('./pages/MyListings').then(({ MyListings }) => ({ default: MyListings })))
const AdminApp = lazy(() => import('./AdminApp'))

function Marketplace({
  user,
  setUser,
  restoring,
  offline,
  retry,
}: {
  user: Profile | null
  setUser: (profile: Profile | null) => void
  restoring: boolean
  offline: boolean
  retry: () => void
}) {
  const t = useT()
  const [params, setParams] = useSearchParams()
  const { pathname, search, key: routeKey } = useLocation()
  const navigate = useNavigate()
  const { addToCart, startChat } = useListingActions()
  const inbox = useInbox(user?.id)
  const [menu, setMenu] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [selection, setSelection] = useState<{ item: Listing; route: string }>()
  const selectedItem = selection?.route === routeKey ? selection.item : undefined
  function show(item?: Listing) {
    setSelection(item ? { item, route: routeKey } : undefined)
  }
  const [list, setList] = useState(false)
  const { data, loading, refresh, favourite, remember, warning } = useCatalogue(
    search,
    user?.id,
    restoring
  )
  const {
    items = [],
    categories = [],
    cities = [],
    conditions = [],
    savedCount = 0,
    total = 0,
    page = 1,
    pages = 0,
  } = data ?? {}
  const get = (key: string) => params.get(key) || ''
  const showAccount = [
    '/login',
    '/register',
    '/account',
    '/forgot-password',
    '/reset-password',
  ].includes(pathname)
  const missing =
    (!['/', '/index.html'].includes(pathname) && !showAccount) ||
    (params.has('listing') && !/^[1-9]\d*$/.test(get('listing')))
  const home = !missing && params.size === 0
  const section = home ? 'Home' : get('section') || 'Explore'
  const help = section === 'Help'
  const category = get('category')
  const management = ['Sell', 'My listings', 'Messages', 'Cart', 'Orders'].includes(section)
  const { data: tree } = useCategories()
  const roots = tree?.filter((c) => !c.parentId) ?? categories
  const selected = tree?.find((c) => c.slug === category)
  const parentSlug = tree?.find((c) => c.id === selected?.parentId)?.slug
  const children = selected
    ? tree?.filter((c) => c.parentId === (selected.parentId ?? selected.id))
    : []
  const categoryName =
    selected?.name || categories.find((c) => c.slug === category)?.name || category
  const seller = get('seller')
  const profile = seller && !loading ? data?.sellerProfile : undefined
  const linked = get('listing')
  const detail =
    showAccount || missing
      ? undefined
      : linked
      ? items.find((item) => String(item.id) === linked)
      : selectedItem
  const directId = linked ? detail?.id : undefined
  const recordVisit = useEffectEvent((id: number) => {
    void remember(id)
  })
  useEffect(() => {
    if (directId) recordVisit(directId)
  }, [directId])
  const query = get('q')
  const title = t(missing
    ? 'Page not found'
    : help
    ? 'Help Centre'
    : query.trim()
    ? 'Search results'
    : categoryName || (seller ? 'Seller listings' : section))
  const city = get('city')
  const condition = get('condition')
  const min = get('min'),
    max = get('max')
  const filters = [condition, min || max].filter(Boolean).length
  const closeAccount = () => navigate('/' + search, { replace: true })

  useEffect(() => {
    document.title = (detail?.title || profile?.name || title) + ' | Loopify'
    const description = detail
      ? detail.title + ' in ' + detail.city + ' · RM ' + detail.price
      : help
      ? t('Help with buying, selling, shipping and refunds on Loopify.')
      : home
      ? t('Buy and sell preloved items across Malaysia on Loopify.')
      : (profile?.name || title) + ' on Loopify, a secondhand marketplace in Malaysia.'
    document.querySelector('meta[name="description"]')?.setAttribute('content', description)
  }, [title, detail, profile?.name, help, home, t])
  // Reset before individual views focus a linked order or conversation.
  useLayoutEffect(() => {
    if (pathname === '/') window.scrollTo(0, 0)
  }, [search, pathname])
  function change(values: Params, reset = false, replace = false) {
    const next = new URLSearchParams(reset ? '' : params)
    next.delete('page')
    next.delete('listing')
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    if (missing || pathname === '/index.html') navigate('/?' + next, { replace })
    else setParams(next, { replace })
    setMenu(false)
  }
  async function toggle(item: Listing) {
    if (!user) {
      show(undefined)
      navigate('/login' + search)
      return
    }
    if (await favourite(item))
      setSelection((current) =>
        current?.item.id === item.id
          ? { ...current, item: { ...current.item, saved: !item.saved } }
          : current
      )
  }
  function open(item: Listing) {
    show(item)
    void remember(item.id)
  }
  const browse = (values: Params) => change(values, true)
  const sell = () => browse({ section: 'Sell' })
  function managementPage() {
    if (restoring) return <p>{t("Checking account...")}</p>
    if (!user)
      return (
        <div className="empty">
          <h2>{t("Log in to continue")}</h2>
          <Button variant="primary" onClick={() => navigate('/login' + search)}>
            {t("Log in")}
          </Button>
        </div>
      )
    if (section === 'Cart')
      return (
        <Cart
          key={user.id}
          user={user}
          browse={browse}
          refresh={() => {
            refresh()
            inbox.refresh()
          }}
        />
      )
    if (section === 'Orders') {
      const sales = get('view') === 'sales'
      return (
        <Orders
          key={user.id + (sales ? '-sales' : '-purchases') + (get('order') ? routeKey : '')}
          target={Number(get('order'))}
          sales={sales}
          browse={browse}
          refresh={refresh}
        />
      )
    }
    if (section === 'Messages')
      return (
        <Messages
          key={user.id}
          userId={user.id}
          inbox={inbox}
          active={Number(get('chat')) || 0}
          select={(id) => browse({ section: 'Messages', chat: id ? String(id) : '' })}
        />
      )
    if (section === 'Sell')
      return (
        <ListingEditor
          cancel={() => browse({ section: 'My listings' })}
          done={() => {
            refresh()
            browse({ section: 'My listings' })
          }}
        />
      )
    return <MyListings sell={sell} refresh={refresh} />
  }
  const navigation = { unread: inbox.unread, section, category, user, search, browse }
  const actions = { toggle, open }
  const nav = (drawer = false) => (
    <MarketplaceNav
      {...navigation}
      savedCount={savedCount}
      categories={roots}
      drawer={drawer}
      close={() => setMenu(false)}
    />
  )
  const clear = () => browse({ section, seller })
  const status = loading ? (
    <div role="status" aria-label={t("Loading listings")} className="listing-skeleton">
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} />
      ))}
    </div>
  ) : !data ? (
    <div className="empty" role="alert">
      <p>{t("Could not load listings")}</p>
      <Button onClick={refresh}>{t("Try again")}</Button>
    </div>
  ) : null
  function emptyListings() {
    const explore = () => browse({ section: 'Explore' })
    if (linked || (seller && !profile))
      return (
        <div className="empty">
          <h2>{linked ? t('Listing unavailable') : t('Seller unavailable')}</h2>
          <Button onClick={explore}>{t("Explore listings")}</Button>
        </div>
      )
    if (seller && !query && !filters && !city && !category)
      return <div className="empty">{t("No active listings right now.")}</div>
    if (section === 'Favourites') {
      if (!user) return <EmptyListings state="login" browse={() => navigate('/login' + search)} />
      if (!savedCount) return <EmptyListings state="favourites" browse={explore} />
    }
    if (filters || query || city || category || seller)
      return <EmptyListings state="results" browse={explore} />
    if (section === 'Recently viewed') return <EmptyListings state="recent" browse={explore} />
    return <EmptyListings state="market" browse={refresh} />
  }
  return (
    <>
      <a className="skip" href="#content">
        {t("Skip to content")}
      </a>
      {menu && (
        <Modal title={t("Navigation")} close={() => setMenu(false)} kind="drawer">
          {nav(true)}
        </Modal>
      )}

      <Header
        navigation={nav()}
        notifications={user && <Notifications key={user.id} browse={browse} />}
        menuOpen={menu}
        cart={() => browse({ section: 'Cart' })}
        sell={sell}
        suggestions={loading ? [] : items.map((item) => item.title)}
        cities={cities}
        query={query}
        city={city}
        user={user}
        restoring={restoring}
        search={search}
        openMenu={() => setMenu(true)}
        onSearch={(q) => change({ q }, management || help || missing, true)}
        onCity={(city) => change({ city }, management || help || missing)}
      />
      {offline && (
        <p role="alert" className="offline">
          {t("Could not check your session.")}{' '}
          <Button variant="plain" onClick={retry}>
            {t("Retry")}
          </Button>
        </p>
      )}
      {warning && (
        <p className="offline" role="alert">
          {t(warning)}
        </p>
      )}
      <main className={home ? 'home' : 'content wrap'} id="content" tabIndex={-1}>
        {missing ? (
          <div className="empty">
            <h1>{t("Page not found")}</h1>
            <Link to="/" className="button primary">
              {t("Back to Loopify")}
            </Link>
          </div>
        ) : help ? (
          <Help key={routeKey} topic={get('topic')} />
        ) : management ? (
          <Suspense fallback={<p role="status">{t("Loading")} {t(section)}...</p>}>
            {managementPage()}
          </Suspense>
        ) : home ? (
          <Home
            status={status}
            items={items}
            roots={roots}
            refresh={refresh}
            categories={categories}
            {...actions}
            browse={browse}
          />
        ) : (
          <>
            {(category || seller || query) && (
              <div className="crumbs">
                <Link to="/">{t("Home")}</Link> / <Link to="/?section=Explore">{t("Explore")}</Link> /{' '}
                {profile?.name || title}
              </div>
            )}
            {profile && (
              <section className="seller-profile">
                <Avatar source={profile.avatar} name={profile.name} size={72} />
                <div className="seller-info">
                  <div>
                    <h2>{profile.name}</h2>
                    {profile.bio && <p>{profile.bio}</p>}
                    <p>
                      {t("Member since")}{' '}
                      {new Date(profile.joined).toLocaleDateString(locale(), {
                        month: 'short',
                        year: 'numeric',
                        timeZone: 'Asia/Kuala_Lumpur',
                      })}
                      <span className="seller-counts">
                        {profile.active} {t("active ·")} {profile.sold} {t("sold")}
                      </span>
                    </p>
                  </div>
                  <div className="seller-feedback">
                    <UserReviews key={profile.id} userId={profile.id} />
                    {user && user.id !== profile.id && (
                      <div className="seller-safety">
                        <ReportButton target="user" id={profile.id} name={profile.name} />
                        <ProfileBlock
                          key={user.id + '-' + profile.id}
                          id={profile.id}
                          name={profile.name}
                        />
                      </div>
                    )}
                  </div>
                </div>
                <ShareLink key={profile.id} title={profile.name} path={'/?seller=' + profile.id} />
              </section>
            )}
            <ListingToolbar
              title={title}
              filters={filters}
              recent={section === 'Recently viewed'}
              sort={get('sort')}
              list={list}
              setList={setList}
              onFilter={() => setFilterOpen(true)}
              onSort={(sort) => change({ sort })}
            />
            {section === 'Explore' && !seller && roots.length > 0 && (
              <div className="category-links">
                {roots.map(({ slug, name }) => (
                  <Button
                    key={slug}
                    title={t(name)}
                    variant="plain"
                    aria-pressed={category === slug || parentSlug === slug}
                    onClick={() =>
                      change({ section: 'Explore', category: category === slug ? '' : slug })
                    }
                  >
                    {t(name)}
                  </Button>
                ))}
              </div>
            )}
            {!!children?.length && (
              <div className="category-choices">
                {children.map((c) => (
                  <Button
                    key={c.id}
                    aria-pressed={c.id === selected?.id}
                    onClick={() =>
                      change({
                        category:
                          c.id === selected?.id
                            ? tree?.find((p) => p.id === c.parentId)?.slug ?? ''
                            : c.slug,
                      })
                    }
                  >
                    {t(c.name)}
                  </Button>
                ))}
              </div>
            )}
            {status ?? (
              <>
                {!!(filters || city || query) && (
                  <div className="applied">
                    {total} {total === 1 ? t('listing') : t('listings')}{' '}
                    {query &&
                      (category || section !== 'Explore') &&
                      t('in ') + t(categoryName || section)}
                    {condition && (
                      <Button variant="plain" onClick={() => change({ condition: '' })}>
                        {t(condition)}
                        <X />
                      </Button>
                    )}
                    {(min || max) && (
                      <Button variant="plain" onClick={() => change({ min: '', max: '' })}>
                        RM {min || 0} – {max || t('Any')}
                        <X />
                      </Button>
                    )}
                    {city && (
                      <Button variant="plain" onClick={() => change({ city: '' })}>
                        {city}
                        <X />
                      </Button>
                    )}
                    <Button variant="plain" onClick={clear}>
                      {t("Clear all")}
                    </Button>
                  </div>
                )}
                {total ? <ListingGrid {...actions} list={list} items={items} /> : emptyListings()}
                <Pagination
                  page={page}
                  pages={pages}
                  onPage={(page) => change({ page: String(page) })}
                />
              </>
            )}
          </>
        )}
      </main>
      <Footer />
      <MobileTabs {...navigation} />
      {detail && (
        <Details
          key={detail.id}
          similar={() => {
            show(undefined)
            browse({ category: detail.categorySlug })
          }}
          cart={async () => {
            if (!user) {
              show(undefined)
              navigate('/login' + search)
              return
            }
            await addToCart(detail.id)
            show(undefined)
            browse({ section: 'Cart' })
          }}
          signedIn={!!user}
          owner={detail.sellerId === user?.id}
          chat={async () => {
            if (!user) {
              show(undefined)
              navigate('/login' + search)
              return
            }
            const id = await startChat(detail.id)
            show(undefined)
            inbox.refresh()
            browse({ section: 'Messages', chat: String(id) })
          }}
          visit={() => {
            show(undefined)
            browse({ seller: String(detail.sellerId) })
          }}
          item={detail}
          toggle={() => toggle(detail)}
          open={() => (linked ? browse({ section: 'Explore' }) : show(undefined))}
        />
      )}
      {showAccount && !restoring && (
        <Account
          key={pathname}
          user={user}
          onChange={(profile) => {
            setUser(profile)
            if (profile?.id === user?.id) refresh()
          }}
          close={closeAccount}
        />
      )}
      {filterOpen && (
        <Modal title={t("Filters")} close={() => setFilterOpen(false)}>
          <Filters
            cities={cities}
            conditions={conditions}
            city={city}
            condition={condition}
            min={min}
            max={max}
            apply={(data) => {
              change(data)
              setFilterOpen(false)
            }}
          />
        </Modal>
      )}
    </>
  )
}

function SessionRouter() {
  const t = useT()
  const { pathname } = useLocation()
  const { user, setUser, restoring, setRestoring, offline } = useSession(pathname)
  const dashboard = pathname === '/admin' || pathname.startsWith('/admin/')
  if (user?.roles.includes('ADMIN')) {
    if (!dashboard) return <Navigate to="/admin" replace />
    return (
      <Suspense fallback={<p role="status">{t("Loading dashboard...")}</p>}>
        <QueryProvider key={user.id}>
          <AdminApp user={user} onLogout={() => setUser(null)} />
        </QueryProvider>
      </Suspense>
    )
  }
  if (dashboard) {
    if (restoring) return <p role="status">{t("Checking account...")}</p>
    if (offline) return <Button onClick={() => setRestoring(true)}>{t("Retry connection")}</Button>
    return <Navigate to={user ? '/' : '/login'} replace />
  }
  return (
    <QueryProvider key={user?.id ?? 'guest'}>
      <Marketplace
        user={user}
        setUser={setUser}
        restoring={restoring}
        offline={offline}
        retry={() => setRestoring(true)}
      />
    </QueryProvider>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <SessionRouter />
    </BrowserRouter>
  )
}
