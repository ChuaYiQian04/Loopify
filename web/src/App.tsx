import { Help, Footer } from './pages/Help'
import { ShareLink } from './components/ShareLink'
import { ReportButton } from './components/ReportButton'
import { ProfileBlock } from './components/BlockButton'
import { UserReviews } from './components/Reviews'
import { addToCart } from './services/purchase'
import { Cart } from './pages/Cart'
import { Orders } from './pages/Orders'
import { Messages } from './pages/Messages'
import { useInbox } from './services/chat'
import { Avatar } from './components/Avatar'
import { Button } from './components/Button'
import { lazy, Suspense, useEffect, useEffectEvent, useLayoutEffect, useState } from 'react'
import { BrowserRouter, Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { X } from 'lucide-react'
import { EmptyListings } from './components/EmptyListings'
import { Pagination } from './components/Pagination'
import { ListingToolbar } from './components/ListingToolbar'
import axios from 'axios'
import { useCatalogue, type Listing } from './catalogue'
import { Account } from './pages/Account'
import { Details } from './components/ListingCard'
import { ListingGrid } from './components/ListingGrid'
import { Notifications } from './components/Notifications'
import { Header } from './components/Header'
import { MarketplaceNav, MobileTabs } from './components/Navigation'
import { Filters } from './components/Filters'
import { Home } from './pages/Home'
import { Modal } from './components/Modal'
import * as session from './session'
import './App.css'
import './Storefront.css'
import './pages/Management.css'
import { MyListings } from './pages/MyListings'
import { ListingEditor } from './pages/ListingEditor'
import { useRecords } from './records'
import { type CategoryEntry } from './selling'

type Params = Record<string, string>

const AdminApp = lazy(() => import('./AdminApp'))

function Marketplace({ user, setUser, restoring, offline, retry }: {
  user: session.Profile | null
  setUser: (profile: session.Profile | null) => void
  restoring: boolean
  offline: boolean
  retry: () => void
}) {
  const [params, setParams] = useSearchParams()
  const { pathname, search, key: routeKey } = useLocation()
  const navigate = useNavigate()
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
    restoring,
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
  const management = [
    'Sell',
    'My listings',
    'Messages',
    'Cart',
    'Orders',
  ].includes(section)
  const { data: tree } = useRecords<CategoryEntry>('/categories', false)
  const roots = tree?.filter((c) => !c.parentId) ?? categories
  const selected = tree?.find((c) => c.slug === category)
  const parentSlug = tree?.find((c) => c.id === selected?.parentId)?.slug
  const children = selected ? tree?.filter((c) => c.parentId === (selected.parentId ?? selected.id)) : []
  const categoryName = selected?.name || categories.find((c) => c.slug === category)?.name || category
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
  const title = missing
    ? 'Page not found'
    : help
      ? 'Help Centre'
      : query.trim()
        ? 'Search results'
        : categoryName || (seller ? 'Seller listings' : section)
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
        ? 'Help with buying, selling, shipping and refunds on Loopify.'
        : home
          ? 'Buy and sell preloved items across Malaysia on Loopify.'
          : (profile?.name || title) + ' on Loopify, a secondhand marketplace in Malaysia.'
    document.querySelector('meta[name="description"]')?.setAttribute('content', description)
  }, [title, detail, profile?.name, help, home])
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
          : current,
      )
  }
  function open(item: Listing) {
    show(item)
    void remember(item.id)
  }
  const browse = (values: Params) => change(values, true)
  const sell = () => browse({ section: 'Sell' })
  function managementPage() {
    if (restoring) return <p>Checking account...</p>
    if (!user)
      return (
        <div className="empty">
          <h2>Log in to continue</h2>
          <Button variant="primary" onClick={() => navigate('/login' + search)}>
            Log in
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
    <div role="status" aria-label="Loading listings" className="listing-skeleton">
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} />
      ))}
    </div>
  ) : !data ? (
    <div className="empty" role="alert">
      <p>Could not load listings</p>
      <Button onClick={refresh}>Try again</Button>
    </div>
  ) : null
  function emptyListings() {
    const explore = () => browse({ section: 'Explore' })
    if (linked || (seller && !profile))
      return (
        <div className="empty">
          <h2>{linked ? 'Listing unavailable' : 'Seller unavailable'}</h2>
          <Button onClick={explore}>Explore listings</Button>
        </div>
      )
    if (seller && !query && !filters && !city && !category)
      return <div className="empty">No active listings right now.</div>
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
        Skip to content
      </a>
      {menu && (
        <Modal title="Navigation" close={() => setMenu(false)} kind="drawer">
          {nav(true)}
        </Modal>
      )}

      <Header
        navigation={nav()}
        notifications={
          user && <Notifications key={user.id} revision={inbox.notifications} browse={browse} />
        }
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
          Could not check your session.{' '}
          <Button variant="plain" onClick={retry}>
            Retry
          </Button>
        </p>
      )}
      {warning && (
        <p className="offline" role="alert">
          {warning}
        </p>
      )}
      <main className={home ? 'home' : 'content wrap'} id="content" tabIndex={-1}>
        {missing ? (
          <div className="empty">
            <h1>Page not found</h1>
            <Link to="/" className="button primary">
              Back to Loopify
            </Link>
          </div>
        ) : help ? (
          <Help key={routeKey} topic={get('topic')} />
        ) : management ? (
          managementPage()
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
                <Link to="/">Home</Link> / <Link to="/?section=Explore">Explore</Link> /{' '}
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
                      Member since{' '}
                      {new Date(profile.joined).toLocaleDateString('en-MY', {
                        month: 'short',
                        year: 'numeric',
                        timeZone: 'Asia/Kuala_Lumpur',
                      })}
                      <span className="seller-counts">{profile.active} active · {profile.sold} sold</span>
                    </p>
                  </div>
                  <div className="seller-feedback">
                    <UserReviews key={profile.id} userId={profile.id} />
                    {user && user.id !== profile.id && (
                      <div className="seller-safety">
                        <ReportButton target="user" id={profile.id} name={profile.name} />
                        <ProfileBlock key={user.id + '-' + profile.id} id={profile.id} name={profile.name}
                          revision={inbox.revision} refresh={inbox.refresh} />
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
                    title={name}
                    variant="plain"
                    aria-pressed={category === slug || parentSlug === slug}
                    onClick={() =>
                      change({ section: 'Explore', category: category === slug ? '' : slug })
                    }
                  >
                    {name}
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
                            ? (tree?.find((p) => p.id === c.parentId)?.slug ?? '')
                            : c.slug,
                      })
                    }
                  >
                    {c.name}
                  </Button>
                ))}
              </div>
            )}
            {status ?? (
              <>
                {!!(filters || city || query) && (
                  <div className="applied">
                    {total} {total === 1 ? 'listing' : 'listings'}{' '}
                    {query && (category || section !== 'Explore') && 'in ' + (categoryName || section)}
                    {condition && (
                      <Button variant="plain" onClick={() => change({ condition: '' })}>
                        {condition}
                        <X />
                      </Button>
                    )}
                    {(min || max) && (
                      <Button variant="plain" onClick={() => change({ min: '', max: '' })}>
                        RM {min || 0} – {max || 'Any'}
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
                      Clear all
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
            const id = await session.request<number>('/listings/' + detail.id + '/conversation', 'POST')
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
        <Modal title="Filters" close={() => setFilterOpen(false)}>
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
  const { pathname } = useLocation()
  const [user, setUser] = useState<session.Profile | null>(null)
  const [restoring, setRestoring] = useState(session.hasSession)
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    window.addEventListener('storage', session.listenForSessionChanges)
    return () => {
      window.removeEventListener('storage', session.listenForSessionChanges)
    }
  }, [])
  useEffect(() => {
    if (!session.hasSession()) return
    let live = true
    async function check() {
      try {
        const profile = await session.profile()
        if (live) {
          setUser((current) =>
            current?.id === profile.id && current.version > profile.version ? current : profile,
          )
          setOffline(false)
        }
      } catch (e) {
        if (!live) return
        if (axios.isAxiosError(e) && e.response?.status === 401) {
          session.forget()
          setUser(null)
          setOffline(false)
        } else setOffline(true)
      } finally {
        if (live) setRestoring(false)
      }
    }
    if (restoring || pathname === '/account') void check()
    const timer = window.setInterval(() => {
      if (!document.hidden) void check()
    }, 60000)
    const resume = () => {
      if (!document.hidden) void check()
    }
    document.addEventListener('visibilitychange', resume)
    return () => {
      live = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [restoring, pathname, user?.id])

  const dashboard = pathname === '/admin' || pathname.startsWith('/admin/')
  if (user?.roles.includes('ADMIN')) {
    if (!dashboard) return <Navigate to="/admin" replace />
    return (
      <Suspense fallback={<p role="status">Loading dashboard...</p>}>
        <AdminApp user={user} onLogout={() => setUser(null)} />
      </Suspense>
    )
  }
  if (dashboard) {
    if (restoring) return <p role="status">Checking account...</p>
    if (offline) return <Button onClick={() => setRestoring(true)}>Retry connection</Button>
    return <Navigate to={user ? '/' : '/login'} replace />
  }
  return (
    <Marketplace
      user={user}
      setUser={setUser}
      restoring={restoring}
      offline={offline}
      retry={() => setRestoring(true)}
    />
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <SessionRouter />
    </BrowserRouter>
  )
}
