import { useLayoutEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { LockKeyhole, Mail } from 'lucide-react'
import { forgotPassword, resetPassword } from '../session'
import { Button } from './Button'
import { Field } from './Field'
import { Logo } from './Logo'
import { Modal } from './Modal'

type Props = { reset: boolean; close: () => void; onReset: () => void }
export function PasswordRecovery({ reset, close, onReset }: Props) {
  const { hash, state, search } = useLocation()
  const navigate = useNavigate()
  const [token] = useState(() => new URLSearchParams(hash.slice(1)).get('token') ?? '')
  const [expired, setExpired] = useState(reset && !/^[a-zA-Z0-9_-]{43}$/.test(token))
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const title = reset ? 'Reset password' : 'Forgot password?'
  useLayoutEffect(() => {
    // Keep the token in this dialog only, away from API queries and browser history.
    if (reset && hash)
      window.history.replaceState(window.history.state, '', location.pathname + location.search)
  }, [reset, hash])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    setError('')
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    if (reset) {
      if (!password.trim() || password.length < 12) return setError('Use at least 12 characters.')
      if (new TextEncoder().encode(password).length > 72) return setError('Use at most 72 UTF-8 bytes.')
      if (password !== form.get('confirm')) return setError('Passwords do not match.')
    }
    setBusy(true)
    try {
      if (reset) {
        await resetPassword(token, password)
        onReset()
        navigate('/login', { replace: true, state: { reset: true } })
      } else {
        await forgotPassword(email)
        setSent(true)
      }
    } catch (e) {
      const response = axios.isAxiosError(e) ? e.response : undefined
      if (reset && response?.data?.errors?.token) setExpired(true)
      else if (response?.status === 503)
        setError('Password recovery is currently unavailable. Please try again later.')
      else if (response?.status === 429) setError('Please wait before trying again.')
      else
        setError(
          response?.data?.errors?.email ||
            response?.data?.errors?.password ||
            'Could not complete the request. Please try again.',
        )
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title={title}
      heading={<Logo />}
      kind="account-dialog"
      close={close}
      initialFocus={reset ? '#password' : '#email'}
    >
      <h2 className="account-intro">
        {expired ? 'Link unavailable' : sent ? 'Check your email' : title}
      </h2>
      {expired ? (
        <>
          <p role="alert">
            This link is invalid or has expired. Request another email to reset your password.
          </p>
          <Link className="button primary recovery-action" to="/forgot-password" replace>
            Request a new link
          </Link>
        </>
      ) : sent ? (
        <p role="status">
          If that address has a password account, a reset link will arrive shortly. It expires in 15
          minutes.
        </p>
      ) : (
        <form onSubmit={submit} onInput={() => setError('')}>
          {reset ? (
            <>
              <Field
                name="password"
                label="New password"
                icon={LockKeyhole}
                autoComplete="new-password"
                hint="Use at least 12 characters."
              />
              <Field
                name="confirm"
                label="Confirm password"
                icon={LockKeyhole}
                autoComplete="new-password"
              />
            </>
          ) : (
            <>
              <p>
                Enter the email address you use for Loopify. If you joined with Google, use Google to
                sign in.
              </p>
              <Field
                name="email"
                label="Email"
                initial={state?.email ?? ''}
                icon={Mail}
                autoComplete="email"
                placeholder="you@example.com"
              />
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : reset ? 'Reset password' : 'Send reset link'}
          </Button>
        </form>
      )}
      <Link className="return-login" to={'/login' + search} replace state={{ email: state?.email }}>
        Back to log in
      </Link>
    </Modal>
  )
}
