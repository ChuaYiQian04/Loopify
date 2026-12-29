import axios from 'axios'
import { type FormEvent, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import * as session from '../services/auth'
import type { Profile } from '../types/user'
import { useAction } from './useServer'
export type Props = {
  user: Profile | null
  onChange: (user: Profile | null) => void
  close: () => void
}
type Errors = Record<string, string>

export function useLogin({ onChange, close }: Pick<Props, 'onChange' | 'close'>) {
  const { pathname, search, state } = useLocation()
  const navigate = useNavigate()
  const creating = pathname === '/register'
  const loginAction = useAction(session.login)
  const googleLoginAction = useAction(session.googleLogin)
  const registerAction = useAction(session.register)
  const [emailDraft, setEmailDraft] = useState<string>(state?.registered ?? state?.email ?? '')
  const busy = loginAction.busy || googleLoginAction.busy || registerAction.busy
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
    if (new TextEncoder().encode(password).length > 72)
      invalid.password = 'Use at most 72 UTF-8 bytes.'
    if (creating && password !== data.get('confirm')) invalid.confirm = 'Passwords do not match.'
    if (Object.keys(invalid).length) {
      setErrors(invalid)
      form.querySelector<HTMLInputElement>('#' + Object.keys(invalid)[0])?.focus()
      return
    }
    setErrors({})
    try {
      if (creating) {
        await registerAction.run(email, password, name)
        navigate('/login' + search, { replace: true, state: { registered: email } })
      } else {
        onChange(await loginAction.run(email, password))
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
    }
  }

  async function google(credential: string) {
    setErrors({})
    try {
      onChange(await googleLoginAction.run(credential))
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
    }
  }

  return {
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
  }
}
