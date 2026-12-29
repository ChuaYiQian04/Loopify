import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  destination,
  markRead,
  type Notice,
  notificationPage,
  unreadCount,
} from '../services/notifications'
import { useAction, useData } from './useServer'
export type Props = { browse: (values: Record<string, string>) => void }

export function useNotifications({ browse }: Props) {
  const go = useNavigate()
  const { search } = useLocation()
  const [open, setOpen] = useState(false)
  const [history, setHistory] = useState<number[]>([])
  const before = history.at(-1)
  const unread = useData(['notifications', 'count'], unreadCount, !open)
  const {
    data: page,
    error: failed,
    reload,
  } = useData(['notifications', 'page', before], (signal) => notificationPage(before, signal), open)
  const count =
    (open ? page?.unread : undefined) ?? (Number.isInteger(unread.data) ? unread.data : 0) ?? 0
  const mark = useAction(markRead, 'notifications')
  const saving = mark.busy
  const [error, setError] = useState('')
  const session = useRef(0)
  useEffect(
    () => () => {
      session.current++
    },
    []
  )

  function close() {
    session.current++
    setOpen(false)
    setHistory([])
    setError('')
  }
  async function read(item?: Notice, navigate = false) {
    if (saving) return
    const active = session.current
    const target = item && navigate ? destination(item) : undefined
    setError('')
    try {
      if (!item?.readAt) await mark.run(item?.id)
      if (active !== session.current) return
      if (navigate && item?.destination === 'REPORTS') {
        close()
        go('/account' + search, { state: { reports: true } })
      } else if (target) {
        close()
        browse(target)
      }
    } catch {
      if (active === session.current) setError('Could not update notifications. Please try again.')
    }
  }
  function turn(cursors: number[]) {
    setHistory(cursors)
    setError('')
  }

  return {
    open,
    setOpen,
    history,
    before,
    page,
    failed,
    reload,
    count,
    saving,
    error,
    close,
    read,
    turn,
  }
}
