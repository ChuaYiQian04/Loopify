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
  delete: 'Permanently delete',
}
type Action = keyof typeof actions
const path = '/users/me/login-methods'

type Props = { email: string; signedOut: () => void; allowDeletion?: boolean }

export function LoginMethods({ email, signedOut, allowDeletion = false }: Props) {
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
  const deleting = action === 'delete'
  const needsGoogle = action === 'set-password' || action === 'connect' || (deleting && !methods?.hasPassword)
  const needsNew = action === 'set-password' || action === 'password'
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!action || busy || (needsGoogle && !credential)) return
    const fields = new FormData(event.currentTarget)
    const confirmation = fields.get('confirmation')
    if (deleting && confirmation !== 'DELETE') return report('Type DELETE in capital letters to confirm.')
    const password = String(fields.get('password') ?? '')
    if (needsNew) {
      if (!password.trim() || password.length < 12) return report('Use at least 12 characters.')
      if (new TextEncoder().encode(password).length > 72) return report('Use at most 72 UTF-8 bytes.')
      if (password !== fields.get('confirm')) return report('Passwords do not match.')
    }
    report('')
    wait(true)
    try {
      const endpoint = deleting || action === 'password' ? '/users/me/' + action : path + '/' + action
      await request(endpoint, 'POST', true, {
        data: deleting ? {
          confirmation,
          password: fields.get('currentPassword') ?? undefined,
          credential: credential || undefined,
        } : {
          currentPassword: fields.get('currentPassword') ?? undefined,
          password: needsNew ? password : undefined,
          credential: credential || undefined,
        },
      })
      forget()
      startTransition(() => {
        signedOut()
        navigate('/login', { replace: true, state: deleting ? { accountDeleted: true } : { securityUpdated: true } })
      })
    } catch (e) {
      const response = axios.isAxiosError(e) ? e.response : undefined
      const errors = response?.data?.errors
      if (needsGoogle) verify('')
      report(errors?.orders || errors?.confirmation || errors?.password || errors?.currentPassword || errors?.credential ||
        (response?.status === 401 ? 'Verify your account again.' :
          deleting ? 'Could not delete your account. Please try again.' : 'Could not save changes. Please try again.'))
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
      {allowDeletion && (
        <div className="account-row danger-zone">
          <div><h3>Danger zone</h3><p>Account deletion is permanent.</p></div>
          <Button className="delete-account" onClick={() => choose('delete')}>Delete account</Button>
        </div>
      )}
    </section>
  )

  return (
    <form className="login-methods" onSubmit={save}>
      {deleting ? (
        <>
          <h3>Delete your Loopify account?</h3>
          <p>You’ll permanently lose access to <strong>{email}</strong> on Loopify. We’ll remove your profile details, addresses, favourites, cart and unsold listings.</p>
          <p>Orders, messages, reviews and moderation records will remain. Finish any open orders and refunds first.</p>
          <Field label="Type DELETE to confirm" name="confirmation" autoComplete="off" />
        </>
      ) : (
        <>
          <h3>{actions[action]}</h3>
          <p>Saving signs you out on all devices.</p>
        </>
      )}
      {action !== 'set-password' && !(deleting && needsGoogle) && (
        <Field label="Current password" name="currentPassword" autoComplete="current-password" />
      )}
      {needsNew && (
        <>
          <Field label="New password" name="password" autoComplete="new-password" hint="Use at least 12 characters." />
          <Field label="Confirm password" name="confirm" autoComplete="new-password" />
        </>
      )}
      {needsGoogle && (
        credential ? <p role="status">Google account selected. {deleting ? 'Confirm deletion below.' : 'Save to verify it.'}</p> : (
          <div>
            <p>Choose the Google account for {email}.</p>
            <GoogleButton verification creating={false} busy={busy} onCredential={async value => verify(value)} />
          </div>
        )
      )}
      {error && <p role="alert">{error}</p>}
      <div className="form-actions">
        <Button disabled={busy} onClick={() => choose()}>Cancel</Button>
        <Button variant="primary" className={deleting ? 'delete-account' : ''} type="submit" disabled={busy || (needsGoogle && !credential)}>
          {busy ? (deleting ? 'Deleting…' : 'Saving...') : actions[action]}
        </Button>
      </div>
    </form>
  )
}
