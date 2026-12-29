import axios from 'axios'
import { useEffect, useState } from 'react'
import * as session from '../api/client'
import type { Profile } from '../types/user'
export function useSession(pathname: string) {
  const [user, setUser] = useState<Profile | null>(null)
  const [restoring, setRestoring] = useState(session.hasSession)
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    window.addEventListener('storage', session.listenForSessionChanges)
    return () => {
      window.removeEventListener('storage', session.listenForSessionChanges)
    }
  }, [])
  useEffect(() => {
    if (!session.hasSession()) return
    let live = true
    async function check() {
      try {
        const profile = await session.profile()
        if (live) {
          setUser((current) =>
            current?.id === profile.id && current.version > profile.version ? current : profile
          )
          setOffline(false)
        }
      } catch (e) {
        if (!live) return
        if (axios.isAxiosError(e) && e.response?.status === 401) {
          session.forget()
          setUser(null)
          setOffline(false)
        } else setOffline(true)
      } finally {
        if (live) setRestoring(false)
      }
    }
    if (restoring || pathname === '/account') void check()
    const timer = window.setInterval(() => {
      if (!document.hidden) void check()
    }, 60000)
    const resume = () => {
      if (!document.hidden) void check()
    }
    document.addEventListener('visibilitychange', resume)
    return () => {
      live = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [restoring, pathname, user?.id])

  return { user, setUser, restoring, setRestoring, offline }
}
