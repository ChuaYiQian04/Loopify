import axios from 'axios'
import { type FormEvent, useLayoutEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { forgotPassword, resetPassword } from '../services/auth'
import { useAction } from './useServer'
export type Props = { reset: boolean; close: () => void; onReset: () => void }

export function usePasswordRecovery({ reset, onReset }: Pick<Props, 'reset' | 'onReset'>) {
  const { hash, state, search } = useLocation()
  const navigate = useNavigate()
  const forgotPasswordAction = useAction(forgotPassword)
  const resetPasswordAction = useAction(resetPassword)
  const [token] = useState(() => new URLSearchParams(hash.slice(1)).get('token') ?? '')
  const [expired, setExpired] = useState(reset && !/^[a-zA-Z0-9_-]{43}$/.test(token))
  const [sent, setSent] = useState(false)
  const busy = forgotPasswordAction.busy || resetPasswordAction.busy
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
      if (new TextEncoder().encode(password).length > 72)
        return setError('Use at most 72 UTF-8 bytes.')
      if (password !== form.get('confirm')) return setError('Passwords do not match.')
    }
    try {
      if (reset) {
        await resetPasswordAction.run(token, password)
        onReset()
        navigate('/login', { replace: true, state: { reset: true } })
      } else {
        await forgotPasswordAction.run(email)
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
            'Could not complete the request. Please try again.'
        )
    }
  }

  return { state, search, expired, sent, busy, error, setError, title, submit }
}
