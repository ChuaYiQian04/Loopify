import { LockKeyhole, Mail } from 'lucide-react'
import { Link } from 'react-router-dom'
import { type Props, usePasswordRecovery } from '../hooks/usePasswordRecovery'
import { Button } from './Button'
import { Field } from './Field'
import { Logo } from './Logo'
import { Modal } from './Modal'

export function PasswordRecovery({ reset, close, onReset }: Props) {
  const { state, search, expired, sent, busy, error, setError, title, submit } =
    usePasswordRecovery({ reset, onReset })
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
                Enter the email address you use for Loopify. If you only use Google, sign in with
                Google instead.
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
