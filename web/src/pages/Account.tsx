import { PasswordRecovery } from '../components/PasswordRecovery'
import { GoogleButton } from '../components/GoogleButton'
import { MyAccount } from './MyAccount'
import { Button } from '../components/Button'
import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Field } from '../components/Field'
import { LoaderCircle, UserRound, Mail, LockKeyhole, CircleCheck } from 'lucide-react'
import axios from 'axios'
import { Modal } from '../components/Modal'
import { AccountSwitch } from '../components/AccountSwitch'
import { Logo } from '../components/Logo'
import './Account.css'
import * as session from '../session'

type Errors = Record<string, string>
type Props = {
  user: session.Profile | null
  onChange: (user: session.Profile | null) => void
  close: () => void
}
export function Account({ user, onChange, close }: Props) {
  const { pathname, search, state } = useLocation()
  const navigate = useNavigate()
  const creating = pathname === '/register'
  const [emailDraft, setEmailDraft] = useState<string>(state?.registered ?? state?.email ?? '')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Errors>({})

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const email = String(data.get('email')).trim()
    const password = String(data.get('password'))
    const name = String(data.get('displayName')).trim()
    const invalid: Errors = {}
    if (creating && (!name || name.length > 80))
      invalid.displayName = 'Enter a name of up to 80 characters.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) invalid.email = 'Enter a valid email address.'
    if (!password.trim() || (creating && password.length < 12))
      invalid.password = creating ? 'Use at least 12 characters.' : 'Enter your password.'
    if (new TextEncoder().encode(password).length > 72) invalid.password = 'Use at most 72 UTF-8 bytes.'
    if (creating && password !== data.get('confirm')) invalid.confirm = 'Passwords do not match.'
    if (Object.keys(invalid).length) {
      setErrors(invalid)
      form.querySelector<HTMLInputElement>('#' + Object.keys(invalid)[0])?.focus()
      return
    }
    setBusy(true)
    setErrors({})
    try {
      if (creating) {
        await session.register(email, password, name)
        navigate('/login' + search, { replace: true, state: { registered: email } })
      } else {
        onChange(await session.login(email, password))
        close()
      }
    } catch (e) {
      const response = axios.isAxiosError(e) ? e.response : undefined
      if (response?.status === 409) setErrors({ email: 'This email is already registered.' })
      else if (response?.status === 401)
        setErrors({ form: 'Check your email and password, then try again.' })
      else if (response?.data?.errors && Object.keys(response.data.errors).length)
        setErrors(response.data.errors)
      else setErrors({ form: 'Unable to reach Loopify. Check the connection and try again.' })
    } finally {
      setBusy(false)
    }
  }

  if (pathname === '/reset-password' || pathname === '/forgot-password')
    return (
      <PasswordRecovery
        close={close}
        reset={pathname === '/reset-password'}
        onReset={() => {
          session.forget()
          onChange(null)
        }}
      />
    )
  if (user) return <MyAccount key={user.id} user={user} onChange={onChange} close={close} />
  const title = creating ? 'Create account' : 'Log in'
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
      <p className="account-intro">{creating ? 'Join Loopify' : 'Welcome back'}</p>
      <AccountSwitch creating={creating} busy={busy} email={emailDraft} />
      {state?.accountDeleted && <p role="status">Your Loopify account has been deleted.</p>}
      {state?.securityUpdated && (
        <p role="status">Login methods updated. Log in again.</p>
      )}
      {state?.reset && (
        <p role="status">
          <CircleCheck />
          Password updated. Log in with your new password.
        </p>
      )}
      <GoogleButton
        creating={creating}
        busy={busy}
        onCredential={async (credential) => {
          setBusy(true)
          setErrors({})
          try {
            onChange(await session.googleLogin(credential))
            close()
          } catch (e) {
            const status = axios.isAxiosError(e) ? e.response?.status : undefined
            setErrors({
              form:
                status === 409
                  ? 'This email already has an account. Log in with your password.'
                  : status === 401
                    ? 'Google sign-in requires an active account and a verified Gmail or Google Workspace address.'
                    : 'Google sign-in is unavailable. Please try again.',
            })
          } finally {
            setBusy(false)
          }
        }}
      />
      {state?.registered && !creating && (
        <p role="status">
          <CircleCheck />
          Account created. Log in to continue.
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
            label="Display name"
            icon={UserRound}
            placeholder="Your public name"
            name="displayName"
            autoComplete="nickname"
            error={errors.displayName}
          />
        )}
        <Field
          label="Email"
          icon={Mail}
          placeholder="you@example.com"
          name="email"
          initial={emailDraft}
          autoComplete="email"
          error={errors.email}
        />
        <Field
          label="Password"
          icon={LockKeyhole}
          placeholder={creating ? 'New password' : 'Password'}
          name="password"
          error={errors.password}
          autoComplete={creating ? 'new-password' : 'current-password'}
          hint={creating ? 'Use at least 12 characters.' : ''}
        />
        {creating && (
          <Field
            label="Confirm password"
            icon={LockKeyhole}
            placeholder="Re-enter your password"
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
            Forgot password?
          </Button>
        )}
        {errors.form && <p role="alert">{errors.form}</p>}
        <Button type="submit" variant="primary" disabled={busy}>
          {busy && <LoaderCircle className="spin" />}
          {title}
        </Button>
      </form>
    </Modal>
  )
}
