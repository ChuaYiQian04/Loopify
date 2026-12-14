import { useState, useEffect } from 'react'
import { ImageOff } from 'lucide-react'
import { request } from '../session'

export function OwnerPhoto({ source, alt = '' }: { source: string | File; alt?: string }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let local: string | undefined
    const controller = new AbortController()
    async function load() {
      try {
        const blob =
          typeof source === 'string'
            ? await request<Blob>('/media/' + encodeURIComponent(source), 'GET', true, {
                responseType: 'blob',
                signal: controller.signal,
              })
            : source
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
  return url ? <img src={url} alt={alt} /> : <ImageOff aria-label="Photo unavailable" />
}
