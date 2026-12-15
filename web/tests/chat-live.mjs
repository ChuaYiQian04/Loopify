// Launched by ChatBrowserTests with a temporary MySQL schema and random API port.
import { createServer } from 'vite'
import { chromium, expect } from '@playwright/test'
if (!/^\d+$/.test(process.argv[2])) throw Error('Run through ChatBrowserTests')
process.env.VITE_API_BASE_URL = 'http://127.0.0.1:' + process.argv[2] + '/api'
const server = await createServer({ server: { host: '127.0.0.1', port: 4173, strictPort: true } })
await server.listen()
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL })
const click = (page, name) => page.getByRole('button', { name, exact: true }).click()
async function login(name, width) {
  const page = await browser.newPage({ viewport: { width, height: 820 } })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => console.error(e.message))
  await page.goto('http://127.0.0.1:4173/login')
  await page.locator('#email').fill(name + '@example.org')
  await page.locator('#password').fill('example passphrase')
  await click(page, 'Log in')
  await expect(page.locator('.profile-link')).toBeVisible()
  return page
}
async function quote(page, action, value) {
  await click(page, action)
  await page.getByLabel('Offer amount (RM)').fill(value)
  await click(page, 'Send offer')
}
try {
  const seller = await login('seller', 1200)
  const buyer = await login('buyer', 375)
  await seller.getByTitle('Messages', { exact: true }).click()
  await seller.getByText('No messages yet').waitFor()
  await click(buyer, 'View Oak writing desk')
  await click(buyer, 'Chat with seller')
  await buyer.getByLabel('Message', { exact: true }).fill('Can I pick it up on Saturday?')
  await click(buyer, 'Send message')
  await seller.getByText('Can I pick it up on Saturday?').click()
  await expect(buyer.locator('.chat-line time').first()).toContainText('Seen')
  await quote(buyer, 'Make offer', '200')
  await quote(seller, 'Counter', '225')
  await expect(buyer.locator('.offer-panel')).toContainText('225.00')
  await buyer.screenshot({ path: 'node_modules/.tmp/buyer-chat.png' })
  await seller.screenshot({ path: 'node_modules/.tmp/seller-chat.png' })
  await click(buyer, 'Accept')
  await click(buyer, 'Confirm accept')
  await expect(seller.locator('.offer-panel')).toContainText('Agreed price')
  await expect(seller.locator('.offer-panel')).toContainText('225.00')
  await expect(buyer.evaluate(() => document.documentElement.scrollWidth)).resolves.toBeLessThanOrEqual(
    375,
  )
  await click(seller, 'Block')
  await expect(buyer.locator('.chat-locked')).toBeVisible()
  await click(seller, 'Unblock')
  await expect(buyer.getByLabel('Send message')).toBeVisible()
  await buyer.reload()
  await expect(buyer.locator('.offer-panel')).toContainText('Item not reserved')
  await expect(buyer.locator('.price-event')).toHaveCount(3)
  await click(buyer, 'Back to inbox')
  await expect(buyer.locator('.chat-row')).toHaveCount(1)
} finally {
  await browser.close()
  await server.close()
}
