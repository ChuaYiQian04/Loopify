import { useT } from '../i18n'
import { CircleCheck, LoaderCircle, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { forget } from '../api/client'
import { AccountSwitch } from '../components/AccountSwitch'
import { Button } from '../components/Button'
import { Field } from '../components/Field'
import { GoogleButton } from '../components/GoogleButton'
import { Logo } from '../components/Logo'
import { Modal } from '../components/Modal'
import { PasswordRecovery } from '../components/PasswordRecovery'
import { type Props, useLogin } from '../hooks/useLogin'
import './Account.css'
import { MyAccount } from './MyAccount'

export function Account({ user, onChange, close }: Props) {
  const t = useT()
  const {
    pathname,
    search,
    state,
    navigate,
    creating,
    emailDraft,
    setEmailDraft,
    busy,
    errors,
    setErrors,
    submit,
    google,
  } = useLogin({ onChange, close })
  if (pathname === '/reset-password' || pathname === '/forgot-password')
    return (
      <PasswordRecovery
        close={close}
        reset={pathname === '/reset-password'}
        onReset={() => {
          forget()
          onChange(null)
        }}
      />
    )
  if (user) return <MyAccount key={user.id} user={user} onChange={onChange} close={close} />
  const title = t(creating ? 'Create account' : 'Log in')
  return (
    <Modal
      title={title}
      heading={<Logo />}
      kind="account-dialog"
      close={close}
      initialFocus={
        creating ? '#displayName' : state?.registered || state?.email ? '#password' : '#email'
      }
    >
      <p className="account-intro">{creating ? t('Join Loopify') : t('Welcome back')}</p>
      <AccountSwitch creating={creating} busy={busy} email={emailDraft} />
      {state?.accountDeleted && <p role="status">{t("Your Loopify account has been deleted.")}</p>}
      {state?.securityUpdated && <p role="status">{t("Login methods updated. Log in again.")}</p>}
      {state?.reset && (
        <p role="status">
          <CircleCheck />
          {t("Password updated. Log in with your new password.")}
        </p>
      )}
      <GoogleButton creating={creating} busy={busy} onCredential={google} />
      {state?.registered && !creating && (
        <p role="status">
          <CircleCheck />
          {t("Account created. Log in to continue.")}
        </p>
      )}
      <form
        noValidate
        onSubmit={submit}
        onInput={(e) => {
          const { name, value } = e.target as HTMLInputElement
          if (name === 'email') setEmailDraft(value)
          setErrors({ ...errors, [name]: '', form: '' })
        }}
      >
        {creating && (
          <Field
            label={t("Display name")}
            icon={UserRound}
            placeholder={t("Your public name")}
            name="displayName"
            autoComplete="nickname"
            error={errors.displayName}
          />
        )}
        <Field
          label={t("Email")}
          icon={Mail}
          placeholder="you@example.com"
          name="email"
          initial={emailDraft}
          autoComplete="email"
          error={errors.email}
        />
        <Field
          label={t("Password")}
          icon={LockKeyhole}
          placeholder={creating ? t('New password') : t('Password')}
          name="password"
          error={errors.password}
          autoComplete={creating ? 'new-password' : 'current-password'}
          hint={creating ? t('Use at least 12 characters.') : ''}
        />
        {creating && (
          <Field
            label={t("Confirm password")}
            icon={LockKeyhole}
            placeholder={t("Re-enter your password")}
            name="confirm"
            error={errors.confirm}
            autoComplete="new-password"
          />
        )}
        {!creating && (
          <Button
            className="forgot-link"
            variant="plain"
            disabled={busy}
            onClick={() =>
              navigate('/forgot-password' + search, { state: { email: emailDraft }, replace: true })
            }
          >
            {t("Forgot password?")}
          </Button>
        )}
        {errors.form && <p role="alert">{t(errors.form)}</p>}
        <Button type="submit" variant="primary" disabled={busy}>
          {busy && <LoaderCircle className="spin" />}
          {title}
        </Button>
      </form>
    </Modal>
  )
}
