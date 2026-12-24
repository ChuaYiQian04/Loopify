// Uses the website's Playwright installation against the React Native Web preview.
import { chromium, expect } from '@playwright/test'

const port = process.argv[2]
if (!/^\d+$/.test(port)) throw Error('Run through MobileBrowserTests')
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  page.setDefaultTimeout(10000)
  const errors = []
  let expired = false
  let renewals = 0
  page.on('pageerror', (error) => errors.push(error.message))
  // Keep preview API requests inside the temporary Spring Boot test instance.
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    // Expire the first authenticated save. The app must rotate and retry once.
    if (!expired && url.pathname.endsWith('/favourite') && route.request().method() === 'PUT') {
      expired = true
      return route.fulfill({ status: 401, headers: { 'Access-Control-Allow-Origin': 'http://localhost:4173' } })
    }
    if (url.pathname === '/api/auth/refresh' && route.request().method() === 'POST') renewals++
    url.host = '127.0.0.1:' + port
    const response = await route.fetch({ url: url.href })
    await route.fulfill({ response })
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const tab = (name) => page.getByRole('tab', { name, exact: true }).click()
  const visible = (text) =>
    expect(page.getByText(text, { exact: true }).filter({ visible: true }).first()).toBeVisible()
  await page.goto('http://localhost:4173', { timeout: 60000 })
  await expect(page.getByText('Oak writing desk').first()).toBeVisible({ timeout: 30000 })
  await page.screenshot({ path: 'node_modules/.tmp/mobile-home.png' })
  await click('Save Oak writing desk')
  await click('Create account')
  await page.getByLabel('Display name', { exact: true }).fill('Alex')
  await page.getByLabel('Email', { exact: true }).fill('buyer@example.org')
  const password = page.getByLabel('Password', { exact: true })
  await password.fill('example passphrase')
  await click('Create account')
  await visible('Account created. Log in with your new password.')
  await password.fill('example passphrase')
  await click('Log in')
  await click('Search listings')
  await page.getByLabel('Search listings', { exact: true }).fill('Oak')
  await click('Search')
  await visible('1 listing')
  await click('Save Oak writing desk')
  await expect(page.getByRole('button', { name: 'Unsave Oak writing desk' })).toBeVisible()
  expect(renewals).toBe(1)
  await tab('Favourites')
  await click('Oak writing desk, RM 250.00')
  await visible('Solid wood')
  await click('Add to cart')
  await visible('Subtotal')
  await click('Remove Oak writing desk')
  await visible('Your cart is empty.')
  await tab('Account')
  await click('Log out')
  await visible('Log in or create an account to save listings and use your cart.')
  expect(errors).toEqual([])
} finally {
  await browser.close()
}
