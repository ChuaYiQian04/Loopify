import { test, expect, type Page } from '@playwright/test'

const item = {
  id: 1,
  title: 'Test item',
  categorySlug: 'books',
  views: 12,
  city: 'Ipoh',
  condition: 'Good',
  price: 42.5,
  details: 'Test description',
  seller: 'Seller',
  sellerBio: 'Local books',
  sellerId: 41,
  createdAt: '2026-01-01T00:00:00Z',
  avatar: null,
  image: null,
  saved: false,
}
const categories = ['Books', 'Fashion', 'Furniture'].map((name) => ({
  name,
  slug: name.toLowerCase(),
  count: 1,
  cover: name + '.jpg',
}))
const catalogue = {
  items: [item],
  sellerProfile: {
    id: 41,
    name: 'Seller',
    bio: 'Local books',
    avatar: null,
    joined: '2024-02-01',
    active: 1,
    sold: 2,
  },
  total: 1,
  page: 1,
  pages: 1,
  savedCount: 0,
  categories,
  cities: ['Ipoh'],
  conditions: ['Good'],
}
test.beforeEach(async ({ page }) => {
  await page.route('**/api/categories', (route) =>
    route.fulfill({ json: categories.map((c, i) => ({ ...c, id: i + 1, parentId: null })) }),
  )
  await page.route('**/api/listings*', (route) => route.fulfill({ json: catalogue }))
})

test('switches languages without changing search, listing data or filter values', async ({ page }) => {
  await page.goto('/?section=Explore&condition=Good')
  await page.getByLabel('Language').selectOption('ms')
  await expect(page.getByLabel('Cari iklan', { exact: true })).toBeVisible()
  await expect(page.getByText('Test item', { exact: true }).first()).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Bahasa', { exact: true })).toHaveValue('ms')
  await page.getByLabel('Bahasa', { exact: true }).selectOption('zh')
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
  await page.getByRole('button', { name: /筛选/ }).click()
  await expect(page.getByLabel('成色', { exact: true })).toHaveValue('Good')
  await expect(page.getByLabel('成色', { exact: true }).locator('option:checked')).toHaveText('良好')
  await page.getByRole('button', { name: '关闭' }).click()
  await page.getByLabel('语言', { exact: true }).selectOption('en')
  await expect(page.getByLabel('Search listings')).toBeVisible()
})

test('browse, search, filter and require login to save', async ({ page }) => {
  await page.route('**/api/listings*', (route) => {
    const params = new URL(route.request().url()).searchParams
    return route.fulfill({
      json: {
        ...catalogue,
        items: [
          { ...item, title: params.get('q') || 'Test item', price: Number(params.get('max')) || 42.5 },
        ],
        pages: 2,
        page: Number(params.get('page')) || 1,
      },
    })
  })
  await page.goto('/?section=Explore')
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page.getByText('2 of 2')).toBeVisible()
  await page.getByTitle('Books').click()
  await page.getByLabel('Search listings').fill('manual')
  await page.getByLabel('View manual').click()
  await expect(page.getByRole('dialog')).toContainText('Ipoh')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Filters' }).click()
  await page.getByLabel('Max price').fill('33')
  await page.getByText('Apply filters').click()
  await expect(page.getByRole('article')).toContainText('RM 33')
  await page.getByLabel('Favourite manual').click()
  await expect(page.getByRole('dialog', { name: 'Log in' })).toBeVisible()
})

test('failed request can retry an empty database without showing examples', async ({ page }) => {
  let first = true
  await page.route('**/api/listings*', (route) => {
    if (first) {
      first = false
      return route.fulfill({ status: 503 })
    }
    return route.fulfill({
      json: { ...catalogue, items: [], total: 0, categories: [], cities: [], conditions: [] },
    })
  })
  await page.goto('/')
  await expect(page.getByRole('alert').getByText('Could not load listings')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Explore listings' })).toBeVisible()
  await page.getByText('Try again').click()
  await expect(page.getByText('No listings yet')).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0)
  await expect(page.getByText('Collections')).toHaveCount(0)
})

test('mobile navigation, fields and password visibility', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/')
  await page.getByLabel('Open menu').click()
  await page.getByRole('dialog').getByTitle('Fashion').click()
  await expect(page.getByRole('heading', { name: 'Fashion' })).toBeVisible()
  await page.getByText('Sign up').click()
  const form = page.getByRole('dialog')
  await form.getByRole('button', { name: 'Create account' }).click()
  await expect(form.getByText('Enter a valid email address.')).toBeVisible()
  await form.getByLabel('Show password', { exact: true }).click()
  await expect(form.locator('#password')).toHaveAttribute('type', 'text')
  await expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})

test('account flow with simulated API responses, reload and logout', async ({ page }) => {
  const profile = { displayName: 'Test user', email: 'example@example.org', id: 4, roles: ['USER'] }
  const actions: string[] = []
  await page.route(/^https?:\/\/[^/]+\/api\//, async (route) => {
    const request = route.request()
    if (request.url().includes('/api/listings') || request.url().includes('/api/categories'))
      return route.fallback()
    const action = request.url().split('/').pop()!
    actions.push(action)
    if (action === 'me') expect(request.headers()['authorization']).toBe('Bearer sample-access')
    await route.fulfill(
      action === 'logout'
        ? { status: 204 }
        : {
            json:
              action === 'me' || action === 'register'
                ? profile
                : { accessToken: 'sample-access', expiresIn: 900 },
          },
    )
  })
  await page.goto('/register')
  await page.locator('#displayName').fill(profile.displayName)
  await page.locator('#email').fill(profile.email)
  await page.locator('#password').fill('a test passphrase')
  await page.locator('#confirm').fill('a test passphrase')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('dialog', { name: 'Log in' })).toBeVisible()
  await expect(page.locator('#email')).toHaveValue(profile.email)
  await page.locator('#password').fill('a test passphrase')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page).toHaveURL('http://localhost:5173/')
  await expect(page.locator('header')).toContainText(profile.displayName)
  await page.reload()
  await page.locator('header').getByText(profile.displayName).click()
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page.locator('header')).toContainText('Log in')
  expect(actions).toContain('refresh')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL('http://localhost:5173/')
  expect(actions).toContain('logout')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('sample-access')
})

test('switching accounts clears private addresses before the next response', async ({ page }) => {
  let id = 1
  let release!: () => void
  const pending = new Promise<void>((resolve) => { release = resolve })
  await page.route(/^https?:\/\/[^/]+\/api\//, async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/web/login')
      return route.fulfill({ json: { accessToken: 'test-' + id, expiresIn: 900 } })
    if (path === '/api/auth/web/logout') return route.fulfill({ status: 204 })
    if (path === '/api/users/me')
      return route.fulfill({ json: { id, displayName: 'Member ' + id, email: id + '@example.org', roles: ['USER'] } })
    if (path === '/api/users/me/addresses') {
      if (id === 1) return route.fulfill({ json: [{ id: 1, label: 'Private address' }] })
      await pending
      return route.fulfill({ json: [] })
    }
    if (path === '/api/conversations') return route.fulfill({ json: [] })
    if (path === '/api/notifications/unread') return route.fulfill({ json: 0 })
    if (path === '/api/auth/web/providers') return route.fulfill({ json: { googleClientId: '' } })
    return route.fallback()
  })
  const dialog = page.getByRole('dialog')
  async function openAddresses() {
    await page.locator('#email').fill(id + '@example.org')
    await page.locator('#password').fill('test password')
    await dialog.getByRole('button', { name: 'Log in' }).click()
    await page.locator('header .profile-link').click()
    await dialog.getByRole('button', { name: 'Addresses' }).click()
  }
  await page.goto('/login')
  await openAddresses()
  await expect(dialog.getByText('Private address')).toBeVisible()
  await dialog.getByRole('button', { name: 'Profile', exact: true }).click()
  await dialog.getByRole('button', { name: 'Log out' }).click()
  id = 2
  await page.getByRole('link', { name: 'Log in' }).first().click()
  await openAddresses()
  try {
    await expect(dialog.getByText(/Loading addresses/)).toBeVisible()
    await expect(dialog.getByText('Private address')).toHaveCount(0)
  } finally {
    release()
  }
  await expect(dialog.getByText('No saved addresses')).toBeVisible()
})

async function buyerSession(page: Page) {
  await page.addInitScript(() => localStorage.setItem('loopify.session', 'test-session'))
  await page.route(/^https?:\/\/[^/]+\/api\//, route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/web/refresh')
      return route.fulfill({ json: { accessToken: 'test', expiresIn: 900 } })
    if (path === '/api/users/me')
      return route.fulfill({ json: { id: 1, displayName: 'Buyer', roles: ['USER'] } })
    if (path === '/api/users/me/addresses' || path === '/api/conversations')
      return route.fulfill({ json: [] })
    if (path === '/api/notifications/unread') return route.fulfill({ json: 0 })
    return route.fallback()
  })
}

test('an open payment dialog stops accepting payment at the reservation deadline', async ({ page }) => {
  await buyerSession(page)
  const now = new Date('2026-12-01T02:00:00Z')
  await page.clock.install({ time: now })
  const order = {
    id: 24, seller: 'Bookshop', status: 'PENDING_PAYMENT', method: 'SELF_PICKUP',
    total: 15, subtotal: 15, shipping: 0, items: [{ title: 'Book', price: 15 }],
    placedAt: now.toISOString(), due: new Date(now.getTime() + 60000).toISOString(),
  }
  await page.route('**/api/orders', route => route.fulfill({ json: [order] }))
  await page.route('**/api/orders/24/payments', route => route.fulfill({ json: [] }))
  await page.goto('/?section=Orders')
  await page.getByRole('button', { name: 'Pay now' }).click()
  const pay = page.getByRole('button', { name: 'Simulate payment' })
  await expect(pay).toBeEnabled()
  await page.clock.fastForward(61000)
  await expect(page.getByText(/Reservation expired/)).toBeVisible()
  await expect(pay).toHaveCount(0)
})

test('checkout allows 50 selected listings and explains the limit at 51', async ({ page }) => {
  await buyerSession(page)
  const cart = Array.from({ length: 51 }, (_, i) => ({
    ...item, listingId: i + 1, title: 'Book ' + (i + 1), available: true, pickup: true,
    courier: false, courierFee: 0, itemCondition: 'Good', version: 0, offerId: null,
  }))
  await page.route('**/api/cart', route => route.fulfill({ json: cart }))
  await page.goto('/?section=Cart')
  const checkout = page.getByRole('button', { name: 'Checkout' })
  await expect(page.getByText('Select up to 50 items per checkout.')).toBeVisible()
  await expect(checkout).toBeDisabled()
  await page.getByRole('checkbox', { name: 'Select Book 51' }).uncheck()
  await expect(checkout).toBeEnabled()
  await expect(page.getByText('Select up to 50 items per checkout.')).toHaveCount(0)
})

test('Home collections link to relevant listings and View all opens Explore', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Collections' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Previous collections' })).toBeDisabled()
  await page.getByRole('button', { name: 'Next collections' }).click()
  await expect(page.getByRole('button', { name: 'Next collections' })).toBeDisabled()
  await expect(page.locator('.collection').last()).toContainText('Furniture')
  await page.getByRole('button', { name: 'Previous collections' }).click()
  await page.locator('.collection').first().click()
  await expect(page.getByRole('heading', { name: 'Books' })).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(1)
  await expect(page.getByText('Test item', { exact: true })).toBeVisible()
  await page.getByTitle('Home', { exact: true }).click()
  await page.getByText('View all').click()
  await expect(page.getByRole('heading', { name: 'Explore' })).toBeVisible()
  await page.setViewportSize({ width: 360, height: 800 })
  await page.getByRole('navigation', { name: 'Mobile navigation' }).getByText('Home').click()
  await expect(page.locator('.collection').first()).toBeVisible()
  await expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})

test('header and controls stay aligned when moving between long and empty tabs', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: 800 })
    const positions = () =>
      page.evaluate(() =>
        ['header', '.search', '.auth-links', 'h1', '.filter', '.sort', '.switch'].map((selector) => {
          const rect = document.querySelector(selector)!.getBoundingClientRect()
          return [rect.x, rect.y, rect.height]
        }),
      )
    let baseline
    for (const section of ['Explore', 'Favourites', 'Recently viewed']) {
      if (width > 760) await page.getByTitle(section, { exact: true }).click()
      else
        await page
          .getByRole('navigation', { name: 'Mobile navigation' })
          .getByText(section === 'Recently viewed' ? 'Recent' : section, { exact: true })
          .click()
      await expect(page.getByRole('heading', { name: section, exact: true })).toBeVisible()
      await page.evaluate(() =>
        Promise.all(document.getAnimations().map((animation) => animation.finished)),
      )
      baseline ??= await positions()
      expect(await positions()).toEqual(baseline)
    }
  }
})

test('account switch preserves email, clears passwords and returns to the current tab', async ({
  page,
}) => {
  await page.goto('/?section=Favourites')
  await page.getByRole('link', { name: 'Log in' }).first().click()
  const dialog = page.getByRole('dialog')
  const email = dialog.locator('#email')
  const password = dialog.locator('#password')
  await expect(email).toBeFocused()
  await email.fill('alex@example.org')
  await password.fill('sample passphrase')
  await dialog.getByRole('link', { name: 'Sign up' }).click()
  await expect(dialog.locator('#displayName')).toBeFocused()
  await expect(email).toHaveValue('alex@example.org')
  await expect(password).toHaveValue('')
  await dialog.getByRole('link', { name: 'Log in' }).click()
  await expect(password).toBeFocused()
  await expect(email).toHaveValue('alex@example.org')
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(page.getByRole('heading', { name: 'Favourites', exact: true })).toBeVisible()
})

test('signed-in favourites survive refresh and can be removed', async ({ page }) => {
  let saved = false
  await page.route(/^https?:\/\/[^/]+\/api\//, async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.pathname.endsWith('/categories')) return route.fallback()
    if (url.pathname.endsWith('/login') || url.pathname.endsWith('/refresh'))
      return route.fulfill({ json: { accessToken: 'test-access', expiresIn: 900 } })
    if (url.pathname.endsWith('/me'))
      return route.fulfill({
        json: { id: 9, displayName: 'Buyer', email: 'buyer@example.org', roles: ['USER'] },
      })
    if (url.pathname.endsWith('/1/favourite')) {
      expect(req.headers().authorization).toBe('Bearer test-access')
      expect(req.method()).toBe(saved ? 'DELETE' : 'PUT')
      saved = !saved
      return route.fulfill({ status: 204 })
    }
    const items = !saved && url.searchParams.get('section') === 'Favourites' ? [] : [{ ...item, saved }]
    return route.fulfill({
      json: { ...catalogue, items, total: items.length, savedCount: Number(saved) },
    })
  })
  await page.goto('/login')
  await page.locator('#email').fill('buyer@example.org')
  await page.locator('#password').fill('a test passphrase')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.locator('header')).toContainText('Buyer')
  const heart = page.getByLabel('Favourite Test item')
  await heart.click()
  await expect(heart).toHaveAttribute('aria-pressed', 'true')
  await page.getByTitle('Favourites').click()
  await page.reload()
  await expect(heart).toHaveAttribute('aria-pressed', 'true')
  await heart.click()
  await expect(page.getByText('No favourites yet')).toBeVisible()
  for (const width of [1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 800 })
    await expect(page.getByRole('button', { name: 'Shopping cart' })).toBeInViewport()
    await expect(page.locator('.profile-link')).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
})

test('seller profile opens from a listing and scopes the results', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('View Test item').click()
  await page.getByText('View seller profile').click()
  await expect(page).toHaveURL(/seller=41/)
  await expect(page.getByText('Local books')).toBeVisible()
})

test('mobile account editor and address book preserve private contact fields', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  let profile = {
    displayName: 'Lee',
    email: 'lee@example.org',
    phone: '0123456789',
    id: 3,
    roles: ['USER'],
    version: 0,
  }
  let rows: Record<string, unknown>[] = []
  await page.route('**/api/auth/web/login', (route) =>
    route.fulfill({ json: { accessToken: 'test', expiresIn: 900 } }),
  )
  await page.route('**/api/users/me', (route) => {
    if (route.request().method() === 'PUT') {
      expect(route.request().postDataBuffer()!.toString()).toContain('"displayName":"Lee Tan"')
      profile = { ...profile, displayName: 'Lee Tan', version: 1 }
    }
    return route.fulfill({ json: profile })
  })
  await page.route('**/api/users/me/addresses', (route) => {
    if (route.request().method() === 'POST') {
      const input = route.request().postDataJSON()
      expect(input.postalCode).toBe('01000')
      rows = [{ ...input, id: 21, updatedAt: '2026-01-02T00:00:00' }]
      return route.fulfill({ status: 201, json: rows[0] })
    }
    return route.fulfill({ json: rows })
  })
  await page.goto('/login')
  await page.locator('#email').fill(profile.email)
  await page.locator('#password').fill('test password')
  await page.getByRole('button', { name: 'Log in' }).click()
  await page.locator('header .profile-link').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByText('Edit profile').click()
  await dialog.getByLabel('Display name').fill('Lee Tan')
  await dialog.getByText('Save changes').click()
  await expect(dialog.getByText('Lee Tan')).toBeVisible()
  await dialog.getByText('Addresses', { exact: true }).click()
  await dialog.getByText('Add address').click()
  await expect(dialog.getByLabel('Recipient name')).toHaveValue('Lee Tan')
  await expect(dialog.getByLabel('Phone number')).toHaveValue(profile.phone)
  await dialog.getByLabel('Label', { exact: true }).fill('Office')
  await dialog.getByLabel('Street address').fill('1 Jalan Test')
  await dialog.getByLabel('City').fill('Kangar')
  await dialog.getByLabel('State or region').fill('Perlis')
  await dialog.getByLabel('Postcode').fill('01000')
  await dialog.getByText('Save address').click()
  await expect(dialog.getByText(/01000/)).toBeVisible()
  await dialog.getByLabel('Delete Office').click()
  await dialog.getByText('Cancel').click()
  await expect(dialog.getByText(/01000/)).toBeVisible()
})

test('Home keeps category links and live listings accessible across viewport sizes', async ({
  page,
}) => {
  await page.goto('/index.html')
  const intro = page.locator('.market-intro')
  await expect(intro).toBeVisible()
  await intro.locator('img').evaluate((image: HTMLImageElement) => image.decode())
  await page.evaluate(() => document.fonts.ready)
  for (const width of [1440, 1024, 820, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await expect(page.getByRole('article')).toHaveCount(1)
    await expect(page.getByRole('article')).toContainText('Test item')
  }
  await page.getByRole('region', { name: 'Shop by category' }).getByText('Books').click()
  await expect(page.getByRole('heading', { name: 'Books' })).toBeVisible()
  await page.goBack()
  await intro.getByRole('button', { name: 'Explore listings' }).click()
  await expect(page.getByRole('heading', { name: 'Explore' })).toBeVisible()
})

test('search can be completed by keyboard and recent searches can be cleared', async ({ page }) => {
  await page.goto('/')
  const input = page.getByLabel('Search listings')
  await input.fill('Test')
  await expect(page.getByRole('option', { name: 'Test item' })).toBeVisible()
  await input.press('ArrowDown')
  await input.press('Enter')
  await expect(input).toHaveValue('Test item')
  await page.getByLabel('Clear search').click()
  await expect(page.getByText('Recent searches', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Clear history' }).click()
  await expect(input).toHaveAttribute('aria-expanded', 'false')
})
test('shared listing opens directly and leads to its category or seller', async ({ page }) => {
  await page.route('**/api/reviews/*', (route) => route.fulfill({ json: { count: 0 } }))
  await page.goto('/?listing=1')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('12 views')
  await page.context().grantPermissions(['clipboard-write', 'clipboard-read'])
  await dialog.getByText('Copy link').click()
  await expect(dialog).toContainText('Link copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url())
  await dialog.getByText('Browse similar items').click()
  await expect(page).toHaveURL(/category=books/)
  await page.goBack()
  await dialog.getByText('View seller profile').click()
  await expect(page.getByText(/Member since/)).toContainText('2 sold')
  await page.goto('/?listing=abc')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
})
test('help topics, search and footer work on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 })
  await page.goto('/')
  await page.getByRole('link', { name: 'Help Centre' }).click()
  await page.getByLabel('Search help').fill('highest courier fee')
  await expect(page.getByText(/For multiple items/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.getByRole('contentinfo').getByText('Buying guide').click()
  await page.getByText('Does an accepted offer reserve the item?').click()
  await expect(page.getByText(/No. You have 24 hours/)).toBeVisible()
  await page.getByLabel('Search listings').fill('Book')
  await expect(page.getByRole('heading', { name: 'Search results' })).toBeVisible()
})

test('related items exclude the current listing and a stale link cannot show it', async ({ page }) => {
  await page.route('**/api/listings?*', (route) => {
    const params = new URL(route.request().url()).searchParams
    const items = params.has('category')
      ? [item, { ...item, id: 2, title: 'Other book' }]
      : params.get('listing') === '2'
        ? []
        : [item]
    return route.fulfill({ json: { ...catalogue, items, total: items.length } })
  })
  await page.goto('/?listing=1')
  await page.getByRole('link', { name: /Other book/ }).click()
  await expect(page.getByRole('heading', { name: 'Listing unavailable' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
