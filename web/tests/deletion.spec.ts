import { expect, test, type Page } from '@playwright/test'

async function openSecurity(page: Page, hasPassword: boolean) {
  await page.addInitScript(() => localStorage.setItem('loopify.session', 'session'))
  await page.route(/^https?:\/\/[^/]+\/api\//, route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/web/refresh')
      return route.fulfill({ json: { accessToken: 'test', expiresIn: 900 } })
    if (path === '/api/users/me')
      return route.fulfill({ json: { id: 5, displayName: 'Mei', email: 'mei@example.org', roles: ['USER'] } })
    if (path === '/api/users/me/login-methods')
      return route.fulfill({ json: { hasPassword, googleLinked: !hasPassword } })
    if (path === '/api/auth/web/providers')
      return route.fulfill({ json: { googleClientId: hasPassword ? '' : 'test-client' } })
    return route.abort()
  })
  await page.goto('/account')
  await page.getByRole('button', { name: 'Security' }).click()
  await page.getByRole('button', { name: 'Delete account' }).click()
}

test('deletion requires explicit confirmation and respects outstanding orders', async ({ page }) => {
  await openSecurity(page, true)
  let calls = 0
  await page.route('**/api/users/me/delete', route => {
    expect(route.request().method()).toBe('POST')
    expect(route.request().postDataJSON()).toEqual({ confirmation: 'DELETE', password: 'example password' })
    if (++calls === 1)
      return route.fulfill({ status: 400, json: { errors: { orders: 'Finish open orders and refunds first.' } } })
    return route.fulfill({ status: 204 })
  })
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'Delete account' }).click()
  await page.locator('#currentPassword').fill('example password')
  await page.getByLabel('Type DELETE to confirm').fill('delete')
  const submit = page.getByRole('button', { name: 'Permanently delete' })
  await submit.click()
  await expect(page.getByRole('dialog')).toContainText('Type DELETE in capital letters')
  expect(calls).toBe(0)
  await page.getByLabel('Type DELETE to confirm').fill('DELETE')
  await submit.click()
  await expect(page.getByRole('dialog')).toContainText('Finish open orders')
  await submit.click()
  await expect(page).toHaveURL('/login')
  await expect(page.getByText('Your Loopify account has been deleted.')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('loopify.session'))).toBeNull()
})

test('Google-only deletion requires a fresh Google credential and a final click', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.route('https://accounts.google.com/gsi/client', route => route.fulfill({
    contentType: 'application/javascript',
    body: `window.google={accounts:{id:{
      initialize(options){this.options=options},
      renderButton(node,config){
        const button=document.createElement('button')
        button.type='button'
        button.textContent=config.text
        button.onclick=()=>this.options.callback({credential:'proof'})
        node.appendChild(button)
      }
    }}}`,
  }))
  await openSecurity(page, false)
  await page.route('**/api/users/me/delete', route => {
    expect(route.request().headers()['x-loopify-web']).toBe('1')
    expect(route.request().postDataJSON()).toEqual({ confirmation: 'DELETE', credential: 'proof' })
    return route.fulfill({ status: 204 })
  })
  await expect(page.locator('#currentPassword')).toHaveCount(0)
  await page.getByLabel('Type DELETE to confirm').fill('DELETE')
  const submit = page.getByRole('button', { name: 'Permanently delete' })
  await expect(submit).toBeDisabled()
  await page.getByText('continue_with').click()
  await submit.click()
  await expect(page).toHaveURL('/login')
})
