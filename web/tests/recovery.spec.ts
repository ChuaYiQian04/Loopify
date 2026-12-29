import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/categories', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/listings*', (route) => route.fulfill({ json: { items: [], total: 0 } }))
  await page.route('**/api/auth/web/providers', (route) =>
    route.fulfill({ json: { googleClientId: '' } }),
  )
})

test('request a reset and change the password on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 340, height: 720 })
  const email = 'buyer@example.org'
  const token = 'A'.repeat(43)
  await page.route('**/api/auth/forgot-password', (route) => {
    expect(route.request().postDataJSON()).toEqual({ email })
    return route.fulfill({ status: 202 })
  })
  await page.goto('/login')
  await page.locator('#email').fill(email)
  await page.getByRole('button', { name: 'Forgot password?' }).click()
  await expect(page.locator('#email')).toHaveValue(email)
  await page.getByText('Send reset link').click()
  await expect(page.getByRole('dialog')).toContainText('Check your email')
  await page.getByText('Back to log in').click()
  await expect(page.getByRole('dialog', { name: 'Log in' })).toBeVisible()
  const password = 'A new example passphrase'
  await page.route('**/api/auth/reset-password', (route) => {
    expect(route.request().postDataJSON()).toEqual({ token, password })
    return route.fulfill({ status: 204 })
  })
  await page.goto('/reset-password#token=' + token)
  await expect(page).toHaveURL(/reset-password$/)
  await page.locator('#password').fill(password)
  await page.locator('#confirm').fill(password + 'x')
  await page.getByRole('button', { name: 'Reset password' }).click()
  await expect(page.getByRole('alert')).toContainText('Passwords do not match')
  await page.locator('#confirm').fill(password)
  await page.getByRole('button', { name: 'Reset password' }).click()
  await expect(page.getByRole('dialog', { name: 'Log in' })).toContainText('Password updated')
})
test('a used reset link can be replaced', async ({ page }) => {
  await page.route('**/api/auth/reset-password', (route) =>
    route.fulfill({ status: 400, json: { errors: { token: 'expired' } } }),
  )
  await page.goto('/reset-password#token=' + 'a'.repeat(43))
  await page.locator('#password').fill('Example password')
  await page.locator('#confirm').fill('Example password')
  await page.getByRole('button', { name: 'Reset password' }).click()
  await page.getByText('Request a new link').click()
  await expect(page.getByText('Send reset link')).toBeVisible()
})
test('Google sign-up and subsequent login use Loopify web sessions', async ({ page }) => {
  await page.route('**/api/auth/web/providers', (route) =>
    route.fulfill({ json: { googleClientId: 'test-client' } }),
  )
  await page.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `
 window.google={accounts:{id:{
 initialize(options){this.options=options},
 renderButton(node,config){
 const button=document.createElement('button')
 button.textContent=config.text
 button.onclick=()=>this.options.callback({credential:'test-google-id'})
 node.appendChild(button)
 }
 }}}
 `,
    }),
  )
  let conflict = true
  await page.route('**/api/auth/web/google', (route) => {
    expect(route.request().postDataJSON()).toEqual({ credential: 'test-google-id' })
    expect(route.request().headers()['x-loopify-web']).toBe('1')
    return conflict
      ? route.fulfill({ status: 409 })
      : route.fulfill({ json: { accessToken: 'test', expiresIn: 900 } })
  })
  await page.route('**/api/users/me', (route) =>
    route.fulfill({ json: { id: 2, displayName: 'Mei', roles: ['USER'] } }),
  )
  await page.goto('/register')
  await page.getByText('signup_with').click()
  await expect(page.getByRole('alert')).toContainText('already has an account')
  await page.getByRole('dialog').getByText('Log in', { exact: true }).click()
  conflict = false
  await page.getByText('signin_with').click()
  await expect(page.locator('header')).toContainText('Mei')
})

test('Google administrator sets a password after verifying Google again', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.route(/^https?:\/\/[^/]+\/api\//, async route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/web/providers') return route.fulfill({ json: { googleClientId: 'test-client' } })
    if (path === '/api/auth/web/google') return route.fulfill({ json: { accessToken: 'admin', expiresIn: 900 } })
    if (path === '/api/users/me') return route.fulfill({
      json: { id: 7, displayName: 'Admin', email: 'admin@gmail.com', roles: ['ADMIN'] },
    })
    if (path === '/api/users/me/login-methods')
      return route.fulfill({ json: { hasPassword: false, googleLinked: true } })
    if (path === '/api/users/me/login-methods/set-password') {
      expect(route.request().postDataJSON()).toEqual({ password: 'my long password', credential: 'proof' })
      return route.fulfill({ status: 204 })
    }
    return route.abort()
  })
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
  await page.goto('/login')
  await page.getByText('signin_with').click()
  await expect(page).toHaveURL('/admin')
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('button', { name: 'Open administrator profile' }).click()
  await expect(page.getByRole('dialog')).toContainText('admin@gmail.com')
  await page.getByRole('button', { name: 'Security' }).click()
  await expect(page.getByText('Disconnect Google', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Delete account' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Set password' }).click()
  await page.locator('#password').fill('my long password')
  await page.locator('#confirm').fill('my long password')
  const save = page.getByRole('button', { name: 'Set password' })
  await expect(save).toBeDisabled()
  await page.getByText('continue_with').click()
  await save.click()
  await expect(page).toHaveURL('/login')
  await expect(page.getByText('Login methods updated. Log in again.')).toBeVisible()
})
