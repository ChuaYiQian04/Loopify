import { Button } from './components/Button'
import { useEffect, useState } from 'react'
import { BrowserRouter, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { X } from 'lucide-react'
import { EmptyListings } from './components/EmptyListings'
import { Pagination } from './components/Pagination'
import { ListingToolbar } from './components/ListingToolbar'
import axios from 'axios'
import { useCatalogue, type Listing } from './catalogue'
import { Account } from './pages/Account'
import { Details } from './components/ListingCard'
import { ListingGrid } from './components/ListingGrid'
import { Header } from './components/Header'
import { Sidebar, MobileTabs } from './components/Navigation'
import { Filters } from './components/Filters'
import { Home } from './pages/Home'
import { Modal } from './components/Modal'
import * as session from './session'
import './App.css'

type Params = Record<string, string>

function Marketplace() {
  const [params, setParams] = useSearchParams()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const [user, setUser] = useState<session.Profile | null>(null)
  const [restoring, setRestoring] = useState(session.hasSession)
  const [offline, setOffline] = useState(false)
  const [collapsed, collapse] = useState(false)
  const [menu, setMenu] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [detail, show] = useState<Listing>()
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
  const home = params.size === 0
  const section = home ? 'Home' : get('section') || 'Explore'
  const category = get('category')
  const categoryName = categories.find((c) => c.slug === category)?.name || category
  const query = get('q')
  const title = query.trim() ? 'Search results' : categoryName || section
  const city = get('city')
  const condition = get('condition')
  const min = get('min'),
    max = get('max')
  const filters = [condition, min || max].filter(Boolean).length
  const closeAccount = () => navigate('/' + search, { replace: true })

  useEffect(() => {
    document.title = title + ' | Loopify'
  }, [title])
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
          setUser(profile)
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

  function change(values: Params, reset = false, replace = false) {
    const next = new URLSearchParams(reset ? '' : params)
    next.delete('page')
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace })
    setMenu(false)
    window.scrollTo(0, 0)
  }
  async function toggle(item: Listing) {
    if (!user) {
      show(undefined)
      navigate('/login' + search)
      return
    }
    if (await favourite(item))
      show((current) => (current?.id === item.id ? { ...current, saved: !item.saved } : current))
  }
  function open(item: Listing) {
    show(item)
    void remember(item.id)
  }
  const browse = (values: Params) => change(values, true)
  const navigation = { section, category, user, search, browse }
  const actions = { toggle, open }
  const nav = (
    <Sidebar
      {...navigation}
      savedCount={savedCount}
      categories={categories}
      collapsed={collapsed}
      onCollapse={() => collapse(!collapsed)}
      close={() => setMenu(false)}
    />
  )
  const showAccount = ['/login', '/register', '/account'].includes(pathname)
  const clear = () => browse({ section })
  const status = loading ? (
    <p role="status">Loading listings...</p>
  ) : !data ? (
    <div className="empty" role="alert">
      <h2>Could not load listings</h2>
      <Button onClick={refresh}>Try again</Button>
    </div>
  ) : null
  function emptyListings() {
    const explore = () => browse({ section: 'Explore' })
    if (section === 'Favourites') {
      if (!user) return <EmptyListings state="login" browse={() => navigate('/login' + search)} />
      if (!savedCount) return <EmptyListings state="favourites" browse={explore} />
    }
    if (filters || query || city || category) return <EmptyListings state="results" browse={explore} />
    if (section === 'Recently viewed') return <EmptyListings state="recent" browse={explore} />
    return <EmptyListings state="market" browse={refresh} />
  }
  return (
    <div className={'shell' + (collapsed ? ' collapsed' : '')}>
      <aside>{nav}</aside>
      {menu && (
        <Modal title="Navigation" close={() => setMenu(false)} kind="drawer">
          {nav}
        </Modal>
      )}
      <main>
        <Header
          cities={cities}
          query={query}
          city={city}
          user={user}
          restoring={restoring}
          search={search}
          openMenu={() => setMenu(true)}
          onSearch={(q) => change({ q }, false, true)}
          onCity={(city) => change({ city })}
        />
        {offline && (
          <p role="alert" className="offline">
            Could not check your session.{' '}
            <Button variant="plain" onClick={() => setRestoring(true)}>
              Retry
            </Button>
          </p>
        )}
        {warning && (
          <p className="offline" role="alert">
            {warning}
          </p>
        )}
        <section className="content">
          {home ? (
            (status ??
            (items.length ? (
              <Home items={items} categories={categories} {...actions} browse={browse} />
            ) : (
              emptyListings()
            )))
          ) : (
            <>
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
        </section>
      </main>
      <MobileTabs {...navigation} />
      {detail && <Details item={detail} toggle={() => toggle(detail)} open={() => show(undefined)} />}
      {showAccount && !restoring && (
        <Account key={pathname} user={user} onChange={setUser} close={closeAccount} />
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
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Marketplace />
    </BrowserRouter>
  )
}
