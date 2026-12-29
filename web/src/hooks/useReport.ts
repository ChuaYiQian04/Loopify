import axios from 'axios'
import { type FormEvent, useState } from 'react'
import { submitReport } from '../services/moderation'
import { describeError } from '../utils/errors'
import { useAction } from './useServer'
export type Props = { target: 'listing' | 'user'; id: number; name: string; compact?: boolean }

export function useReport({ target, id }: Pick<Props, 'target' | 'id'>) {
  const submitReportAction = useAction(submitReport, 'reports')
  const [open, show] = useState(false)
  const busy = submitReportAction.busy
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const title = target === 'user' ? 'Report user' : 'Report listing'
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const details = String(data.get('details')).trim()
    if (!details) {
      setError('Describe what happened.')
      return
    }
    setError('')
    try {
      await submitReportAction.run(target, id, String(data.get('reason')), details)
      setMessage('Report submitted. Track its status in My account under Reports and blocks.')
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.status === 409)
        setMessage(
          'You have an open report for this ' + target + '. Check Reports and blocks in My account.'
        )
      else setError(describeError(e))
    }
  }

  return { open, show, busy, message, setMessage, error, setError, title, submit }
}
