import { useT } from '../i18n'
import { LockKeyhole, Mail } from 'lucide-react'
import { Link } from 'react-router-dom'
import { type Props, usePasswordRecovery } from '../hooks/usePasswordRecovery'
import { Button } from './Button'
import { Field } from './Field'
import { Logo } from './Logo'
import { Modal } from './Modal'

export function PasswordRecovery({ reset, close, onReset }: Props) {
  const t = useT()
  const { state, search, expired, sent, busy, error, setError, title, submit } =
    usePasswordRecovery({ reset, onReset })
  return (
    <Modal
      title={t(title)}
      heading={<Logo />}
      kind="account-dialog"
      close={close}
      initialFocus={reset ? '#password' : '#email'}
    >
      <h2 className="account-intro">
        {expired ? t('Link unavailable') : sent ? t('Check your email') : t(title)}
      </h2>
      {expired ? (
        <>
          <p role="alert">
            {t("This link is invalid or has expired. Request another email to reset your password.")}
          </p>
          <Link className="button primary recovery-action" to="/forgot-password" replace>
            {t("Request a new link")}
          </Link>
        </>
      ) : sent ? (
        <p role="status">
          {t("If that address has a password account, a reset link will arrive shortly. It expires in 15 minutes.")}
        </p>
      ) : (
        <form onSubmit={submit} onInput={() => setError('')}>
          {reset ? (
            <>
              <Field
                name="password"
                label={t("New password")}
                icon={LockKeyhole}
                autoComplete="new-password"
                hint={t("Use at least 12 characters.")}
              />
              <Field
                name="confirm"
                label={t("Confirm password")}
                icon={LockKeyhole}
                autoComplete="new-password"
              />
            </>
          ) : (
            <>
              <p>
                {t("Enter the email address you use for Loopify. If you only use Google, sign in with Google instead.")}
              </p>
              <Field
                name="email"
                label={t("Email")}
                initial={state?.email ?? ''}
                icon={Mail}
                autoComplete="email"
                placeholder="you@example.com"
              />
            </>
          )}
          {error && <p role="alert">{t(error)}</p>}
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? t('Please wait…') : reset ? t('Reset password') : t('Send reset link')}
          </Button>
        </form>
      )}
      <Link className="return-login" to={'/login' + search} replace state={{ email: state?.email }}>
        {t("Back to log in")}
      </Link>
    </Modal>
  )
}
