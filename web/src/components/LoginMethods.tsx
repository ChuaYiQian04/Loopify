import { startTransition, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { Button } from './Button'
import { Field } from './Field'
import { GoogleButton } from './GoogleButton'
import { forget, request } from '../session'
import './LoginMethods.css'

type Methods = { googleLinked: boolean; hasPassword: boolean }
const actions = {
  password: 'Change password',
  'set-password': 'Set password',
  connect: 'Connect Google',
  disconnect: 'Disconnect Google',
}
type Action = keyof typeof actions
const path = '/users/me/login-methods'

export function LoginMethods({ email, signedOut }: { email: string; signedOut: () => void }) {
  const navigate = useNavigate()
  const [methods, setMethods] = useState<Methods>()
  const [action, select] = useState<Action>()
  const [credential, verify] = useState('')
  const [error, report] = useState('')
  const [busy, wait] = useState(false)
  const [revision, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    request<Methods>(path, 'GET', true, { signal: controller.signal })
      .then(setMethods)
      .catch(() => {
        if (!controller.signal.aborted) report('Could not load login methods.')
      })
    return () => controller.abort()
  }, [revision])

  function choose(next?: Action) {
    select(next)
    verify('')
    report('')
  }
  const needsGoogle = action === 'set-password' || action === 'connect'
  const needsNew = action === 'set-password' || action === 'password'
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!action || busy || (needsGoogle && !credential)) return
    const fields = new FormData(event.currentTarget)
    const password = String(fields.get('password') ?? '')
    if (needsNew) {
      if (!password.trim() || password.length < 12) return report('Use at least 12 characters.')
      if (new TextEncoder().encode(password).length > 72) return report('Use at most 72 UTF-8 bytes.')
      if (password !== fields.get('confirm')) return report('Passwords do not match.')
    }
    report('')
    wait(true)
    try {
      await request(action === 'password' ? '/users/me/password' : path + '/' + action, 'POST', true, {
        data: {
          currentPassword: fields.get('currentPassword') ?? undefined,
          password: needsNew ? password : undefined,
          credential: credential || undefined,
        },
      })
      forget()
      startTransition(() => {
        signedOut()
        navigate('/login', { replace: true, state: { securityUpdated: true } })
      })
    } catch (e) {
      const response = axios.isAxiosError(e) ? e.response : undefined
      const errors = response?.data?.errors
      if (needsGoogle) verify('')
      report(errors?.password || errors?.currentPassword || errors?.credential ||
        (response?.status === 401 ? 'Verify your account again.' : 'Could not save changes. Please try again.'))
    } finally {
      wait(false)
    }
  }
  if (!methods) return error ? (
    <p role="alert">{error} <Button onClick={() => retry(revision + 1)}>Retry</Button></p>
  ) : <p role="status">Loading login methods...</p>

  if (!action) return (
    <section className="login-methods" aria-label="Login methods">
      <div className="account-row">
        <div><h3>Password</h3><p>{methods.hasPassword ? 'Enabled' : 'Not set'}</p></div>
        <Button onClick={() => choose(methods.hasPassword ? 'password' : 'set-password')}>
          {methods.hasPassword ? 'Change password' : 'Set password'}
        </Button>
      </div>
      <div className="account-row">
        <div><h3>Google</h3><p>{methods.googleLinked ? 'Connected' : 'Not connected'}</p></div>
        {methods.hasPassword && (
          <Button onClick={() => choose(methods.googleLinked ? 'disconnect' : 'connect')}>
            {methods.googleLinked ? 'Disconnect Google' : 'Connect Google'}
          </Button>
        )}
      </div>
      {!methods.hasPassword && <p>Set a Loopify password before disconnecting Google.</p>}
    </section>
  )

  return (
    <form className="login-methods" onSubmit={save}>
      <h3>{actions[action]}</h3>
      <p>Saving signs you out on all devices.</p>
      {action !== 'set-password' && (
        <Field label="Current password" name="currentPassword" autoComplete="current-password" />
      )}
      {needsNew && (
        <>
          <Field label="New password" name="password" autoComplete="new-password" hint="Use at least 12 characters." />
          <Field label="Confirm password" name="confirm" autoComplete="new-password" />
        </>
      )}
      {needsGoogle && (
        credential ? <p role="status">Google account selected. Save to verify it.</p> : (
          <div>
            <p>Choose the Google account for {email}.</p>
            <GoogleButton verification creating={false} busy={busy} onCredential={async value => verify(value)} />
          </div>
        )
      )}
      {error && <p role="alert">{error}</p>}
      <div className="form-actions">
        <Button disabled={busy} onClick={() => choose()}>Cancel</Button>
        <Button variant="primary" type="submit" disabled={busy || (needsGoogle && !credential)}>
          {busy ? 'Saving...' : actions[action]}
        </Button>
      </div>
    </form>
  )
}
