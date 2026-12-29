import { test, expect } from '@playwright/test'

const created = '2026-12-27T05:10:00Z'
const users = ['Zara Lim', 'Amir Hakim', 'Mei Chen', 'Arjun Nair', 'Sara Tan']
const orders = users.map((buyer, i) => ({
  id: 510 - i,
  placed: created,
  buyer,
  seller: users[(i + 2) % users.length],
  total: [125, 299, 45.5, 170, 65][i],
  status: ['COMPLETED', 'PAID', 'FULFILLING', 'REFUNDED', 'CANCELLED'][i],
}))

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('loopify.session', 'test-session'))
  await page.route(/^https?:\/\/[^/]+\/api\//, (route) => {
    const url = new URL(route.request().url())
    const key = url.pathname.split('/').at(-1)!
    const days = Number(url.searchParams.get('days')) || 7
    const records: Record<string, unknown> = {
      refresh: { accessToken: 'test-access', expiresIn: 900 },
      me: { id: 6, displayName: 'Hana Idris', email: 'hana@example.org', roles: ['ADMIN'] },
      'login-methods': { hasPassword: true, googleLinked: false },
      overview: {
        activeUsers: 1294,
        suspendedUsers: 8,
        activeListings: 638,
        hiddenListings: 12,
        pendingReports: 3,
        pendingRefunds: 2,
        days: Array.from({ length: days }, (_, i) => ({
          date: '2026-12-' + String(i + 1).padStart(2, '0'),
          orders: [12, 18, 16, 29, 22, 26, 32][i % 7],
          paid: [542, 850, 1150, 900, 1275, 980, 1492][i % 7],
        })),
      },
      orders: { items: orders, more: true },
      users: {
        items: users.map((name, id) => ({
          id,
          name,
          admin: false,
          joined: created,
          status: id === 3 ? 'SUSPENDED' : 'ACTIVE',
        })),
        more: true,
      },
      activity: {
        items: ['REPORT_DISMISS', 'LISTING_HIDE', 'USER_SUSPEND', 'CATEGORY_UPDATE'].map(
          (action, id) => ({
            id,
            action,
            actor: 'Hana Idris',
            created,
            resource: action.split('_')[0],
            resourceId: 81 + id,
          }),
        ),
        more: false,
      },
      payments: {
        items: [
          {
            id: 8,
            orderId: 510,
            reference: 'SIM-5c346482-69e2-4bfd-8723-998155194609',
            method: 'SIMULATED_CARD',
            status: 'SUCCEEDED',
            amount: 125,
            refund: 'NONE',
            created,
          },
        ],
        more: false,
      },
      listings: {
        items: [
          {
            id: 18,
            title: 'Vintage oak writing desk',
            seller: users[1],
            price: 260,
            visibility: 'VISIBLE',
            status: 'ACTIVE',
            image: null,
          },
        ],
        more: false,
      },
      categories: [
        { id: 1, name: 'Home & living', active: true, available: true },
        { id: 2, name: 'Furniture', parentId: 1, active: true, available: true },
      ],
      reports: [
        {
          id: 5,
          target: 'Writing desk',
          listing: true,
          status: 'OPEN',
          reason: 'OTHER',
          createdAt: created,
          details: 'The photos show a different product.',
          admin: { targetId: 17, context: 'Used oak desk' },
        },
      ],
    }
    return records[key] ? route.fulfill({ json: records[key] }) : route.abort()
  })
})

test('expired admin sessions clear the browser session and return to login', async ({ page }) => {
  await page.route('**/api/auth/web/refresh', route => route.fulfill({ status: 401 }))
  await page.goto('/admin/orders')
  await expect(page).toHaveURL('/login')
  await expect(page.getByRole('dialog', { name: 'Log in' })).toBeVisible()
  await expect(page.locator('.admin-shell')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('loopify.session'))).toBeNull()
})

test('a connection error allows an admin to retry without losing the session', async ({ page }) => {
  await page.route('**/api/auth/web/refresh', route => route.abort('failed'), { times: 1 })
  await page.goto('/admin')
  await expect(page.locator('.admin-shell')).toHaveCount(0)
  await page.getByRole('button', { name: 'Retry connection' }).click()
  await expect(page.getByRole('heading', { name: 'Marketplace overview' })).toBeVisible()
  await expect(page).toHaveURL('/admin')
})

test('admin account opens on profile and keeps security inside the dialog', async ({ page }) => {
  await page.goto('/admin')
  await expect(page.getByRole('button', { name: 'Security' })).toHaveCount(0)
  await expect(page.locator('header').getByRole('button', { name: 'My account' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Open administrator profile' }).click()
  const dialog = page.getByRole('dialog', { name: 'My account' })
  await expect(dialog).toContainText('Hana Idris')
  await expect(dialog).toContainText('Administrator')
  await expect(dialog).toContainText('hana@example.org')
  await dialog.getByRole('button', { name: 'Security' }).click()
  await dialog.getByRole('button', { name: 'Change password' }).click()
  for (const label of ['Current password', 'New password', 'Confirm password']) {
    const input = dialog.getByLabel(label, { exact: true })
    const show = dialog.getByRole('button', { name: 'Show ' + label.toLowerCase() })
    const hide = dialog.getByRole('button', { name: 'Hide ' + label.toLowerCase() })
    await expect(input).toHaveAttribute('type', 'password')
    await expect(show.locator('.lucide-eye-off')).toBeVisible()
    await show.click()
    await expect(input).toHaveAttribute('type', 'text')
    await expect(hide.locator('.lucide-eye')).toBeVisible()
    await hide.click()
    await expect(input).toHaveAttribute('type', 'password')
  }
  await dialog.getByRole('button', { name: 'Profile' }).click()
  await expect(dialog).toContainText('hana@example.org')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await page.getByRole('button', { name: 'Collapse sidebar' }).click()
  await page.getByRole('button', { name: 'Open administrator profile' }).click()
  await expect(dialog).toContainText('hana@example.org')
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(page).toHaveURL('/admin')
})

test('admin navigation, chart controls and record filters survive navigation', async ({ page }) => {
  await page.goto('/admin')
  await page.getByLabel('Order date range').selectOption('30')
  await expect(page.getByRole('slider')).toHaveAttribute('max', '29')
  await page.getByRole('button', { name: 'Paid (RM)' }).click()
  await page.getByRole('slider').press('Home')
  await expect(page.locator('.admin-volume output')).toContainText('1 Dec')
  await page.getByRole('button', { name: 'Collapse sidebar' }).click()
  await page.getByRole('button', { name: 'Users', exact: true }).click()
  await page.getByLabel('Sort this page').selectOption('asc')
  await expect(page.locator('tbody tr').first()).toContainText('Amir')
  await page.getByLabel('Search users').fill('Zara')
  await page.getByLabel('Search users').press('Enter')
  await expect(page).toHaveURL(/q=Zara/)
  await page.getByLabel('Filter records').selectOption('ACTIVE')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.reload()
  await expect(page.getByText('Page 2')).toBeVisible()
  await expect(page.getByLabel('Search users')).toHaveValue('Zara')
  await expect(page.getByLabel('Filter records')).toHaveValue('ACTIVE')
  await page.getByRole('button', { name: 'Expand sidebar' }).click()
  await page.getByRole('button', { name: 'Overview', exact: true }).click()
  await page.getByRole('link', { name: /Pending refunds/ }).click()
  await expect(page).toHaveURL(/\/admin\/orders\?status=REFUND_PENDING$/)
  await expect(page.getByLabel('Filter records')).toHaveValue('REFUND_PENDING')
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Marketplace overview' })).toBeVisible()
})

test('report status text fits the filter and changing it updates the queue', async ({ page }) => {
  await page.goto('/admin/reports')
  const filter = page.getByRole('combobox', { name: 'Report status' })
  await expect(page.locator('.case')).toHaveCount(1)
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await page.evaluate(() => document.fonts.ready)
    const space = await filter.evaluate((node) => {
      const style = getComputedStyle(node)
      return node.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
        - parseFloat(style.fontSize)
    })
    expect(space, 'space for the selected label at ' + width).toBeGreaterThanOrEqual(0)
  }
  await filter.selectOption('IN_REVIEW')
  await expect(page.getByText('No reports in this view.')).toBeVisible()
  await filter.selectOption('pending')
  await expect(page.locator('.case')).toHaveCount(1)
})

test('admin pages fit desktop, tablet and phone screens', async ({ page }) => {
  test.setTimeout(90000)
  await page.goto('/admin')
  for (const [name, selector] of Object.entries({
    Overview: '.admin-volume',
    Users: 'tbody tr',
    Listings: 'tbody tr',
    Categories: '.records li',
    Orders: 'tbody tr',
    Payments: 'tbody tr',
    Reports: '.case',
    'Audit log': 'tbody tr',
  })) {
    await page.setViewportSize({ width: 1440, height: 960 })
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page.locator(selector).first()).toBeVisible()
    for (const width of [1440, 1280, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 960 })
      await page.evaluate(() => document.fonts.ready)
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth), {
          message: name + ' at ' + width,
        })
        .toBeLessThanOrEqual(width)
      if (process.env.ADMIN_SHOTS && [1440, 390, 320].includes(width))
        await page.screenshot({
          path: 'node_modules/.tmp/view-' + name + '-' + width + '.png',
          fullPage: true,
        })
    }
  }
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Reports' }).click()
  await expect(page).toHaveURL('/admin/reports')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
