import { useEffect, useState } from 'react'
import { ownerPhoto } from '../services/marketplace'

export function useOwnerPhoto({ source }: { source: string | File }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let local: string | undefined
    const controller = new AbortController()
    async function load() {
      try {
        const blob =
          typeof source === 'string' ? await ownerPhoto(source, controller.signal) : source
        if (!controller.signal.aborted) {
          local = URL.createObjectURL(blob)
          setUrl(local)
        }
      } catch {
        if (!controller.signal.aborted) setUrl(undefined)
      }
    }
    void load()
    return () => {
      controller.abort()
      if (local) URL.revokeObjectURL(local)
    }
  }, [source])

  return { url }
}
