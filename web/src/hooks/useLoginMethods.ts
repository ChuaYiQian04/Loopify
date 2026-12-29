import axios from 'axios'
import { type FormEvent, startTransition, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { forget } from '../api/client'
import { methods as loadMethods, security } from '../services/account'
import { useAction, useData } from './useServer'
export type Props = { email: string; signedOut: () => void; allowDeletion?: boolean }
export const actions = {
  password: 'Change password',
  'set-password': 'Set password',
  connect: 'Connect Google',
  disconnect: 'Disconnect Google',
  delete: 'Permanently delete',
}

type Action = keyof typeof actions

export function useLoginMethods({ signedOut }: Pick<Props, 'signedOut'>) {
  const navigate = useNavigate()
  const { data: methods, error: loadError, reload } = useData(['methods'], loadMethods)
  const update = useAction(security)
  const [action, select] = useState<Action>()
  const [credential, verify] = useState('')
  const [error, report] = useState('')
  const busy = update.busy
  function choose(next?: Action) {
    select(next)
    verify('')
    report('')
  }
  const deleting = action === 'delete'
  const needsGoogle =
    action === 'set-password' || action === 'connect' || (deleting && !methods?.hasPassword)
  const needsNew = action === 'set-password' || action === 'password'
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!action || busy || (needsGoogle && !credential)) return
    const fields = new FormData(event.currentTarget)
    const confirmation = fields.get('confirmation')
    if (deleting && confirmation !== 'DELETE')
      return report('Type DELETE in capital letters to confirm.')
    const password = String(fields.get('password') ?? '')
    if (needsNew) {
      if (!password.trim() || password.length < 12) return report('Use at least 12 characters.')
      if (new TextEncoder().encode(password).length > 72)
        return report('Use at most 72 UTF-8 bytes.')
      if (password !== fields.get('confirm')) return report('Passwords do not match.')
    }
    report('')
    try {
      await update.run(
        action,
        deleting
          ? {
              confirmation,
              password: fields.get('currentPassword') ?? undefined,
              credential: credential || undefined,
            }
          : {
              currentPassword: fields.get('currentPassword') ?? undefined,
              password: needsNew ? password : undefined,
              credential: credential || undefined,
            }
      )
      forget()
      startTransition(() => {
        signedOut()
        navigate('/login', {
          replace: true,
          state: deleting ? { accountDeleted: true } : { securityUpdated: true },
        })
      })
    } catch (e) {
      const response = axios.isAxiosError(e) ? e.response : undefined
      const errors = response?.data?.errors
      if (needsGoogle) verify('')
      report(
        errors?.orders ||
          errors?.confirmation ||
          errors?.password ||
          errors?.currentPassword ||
          errors?.credential ||
          (response?.status === 401
            ? 'Verify your account again.'
            : deleting
            ? 'Could not delete your account. Please try again.'
            : 'Could not save changes. Please try again.')
      )
    }
  }

  return {
    methods,
    loadError,
    reload,
    action,
    credential,
    verify,
    error,
    busy,
    choose,
    deleting,
    needsGoogle,
    needsNew,
    save,
  }
}
