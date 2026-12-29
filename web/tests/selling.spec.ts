import { test, expect, type Page } from '@playwright/test'

const category = {
  id: 1,
  parentId: null,
  name: 'Books',
  slug: 'books',
  active: true,
  available: true,
  version: 0,
}
async function signIn(page: Page, admin = false) {
  await page.route(/^https?:\/\/[^/]+\/api\//, (route) => {
    const url = new URL(route.request().url())
    switch (url.pathname) {
      case '/api/auth/web/login':
        return route.fulfill({ json: { accessToken: 'test', expiresIn: 900 } })
      case '/api/users/me':
        return route.fulfill({
          json: { id: 7, displayName: 'Seller', roles: admin ? ['ADMIN'] : ['USER'] },
        })
      case '/api/categories':
      case '/api/admin/categories':
        return route.fulfill({ json: [category] })
      case '/api/users/me/listings':
        return route.fulfill({ json: [] })
      case '/api/listings':
        return route.fulfill({
          json: {
            categories: [],
            items: [],
            total: 0,
            pages: 0,
            page: 1,
            savedCount: 0,
            cities: [],
            conditions: [],
          },
        })
      default:
        return route.abort()
    }
  })
  await page.goto('/login')
  await page.locator('#email').fill('seller@example.org')
  await page.locator('#password').fill('sample password')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.locator('header')).toContainText(admin ? 'Log out' : 'Sell')
}

test('seller validates photos, delivery and multipart draft data on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await signIn(page)
  await expect(page.getByTitle('Administration')).toHaveCount(0)
  await page.getByRole('button', { name: 'Sell', exact: true }).click()
  await page.getByLabel('Title').fill('Book')
  await page.locator('[name=categoryId]').selectOption('1')
  await page.locator('[name=condition]').selectOption('GOOD')
  await page.getByLabel('Description').fill('New / unused')
  await page.getByLabel('Price (RM)').fill('19.90')
  await page.getByLabel('City').fill('Ipoh')
  await page.getByLabel('State or region').fill('Perak')
  await page.getByText('Publish', { exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('cover photo')
  await page.getByLabel('Self-pickup').uncheck()
  await page.getByText('Save draft').click()
  await expect(page.getByRole('alert')).toContainText('delivery method')
  await page.getByLabel('Courier', { exact: true }).check()
  await page.getByLabel('Courier fee (RM)').fill('6')
  await page.route('**/api/listings', (route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    expect(route.request().headers().authorization).toBe('Bearer test')
    const body = route.request().postDataBuffer()!.toString()
    expect(body).toContain('"status":"DRAFT"')
    expect(body).toContain('"courierFee":6')
    expect(body).toContain('"description":"New / unused"')
    return route.fulfill({ status: 201, json: 1 })
  })
  await expect(page.evaluate(() => document.documentElement.scrollWidth)).resolves.toBeLessThanOrEqual(
    375,
  )
  await page.getByText('Save draft').click()
  await expect(page.getByRole('heading', { name: 'My listings' })).toBeVisible()
})

test('admin changes visibility using the category version', async ({ page }) => {
  await signIn(page, true)
  await expect(page).toHaveURL('/admin')
  await expect(page.locator('.market-nav')).toHaveCount(0)
  await page.getByRole('button', { name: 'Categories', exact: true }).click()
  await page.getByLabel('Edit Books').click()
  await page.getByRole('checkbox', { name: 'Active' }).uncheck()
  await page.route('**/api/admin/categories/1', (route) => {
    expect(route.request().method()).toBe('PUT')
    expect(route.request().postDataJSON()).toEqual({
      name: 'Books',
      active: false,
      parentId: null,
      version: 0,
    })
    return route.fulfill({ status: 204 })
  })
  await page.getByText('Save changes').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('the admin URL sends guests to login and customers to the marketplace', async ({ page }) => {
  await page.goto('/admin')
  await expect(page).toHaveURL('/login')
  await signIn(page)
  await page.route('**/api/auth/web/refresh', route =>
    route.fulfill({ json: { accessToken: 'test', expiresIn: 900 } }))
  await page.goto('/admin')
  await expect(page).toHaveURL('/')
  await expect(page.locator('.admin-bar')).toHaveCount(0)
})
