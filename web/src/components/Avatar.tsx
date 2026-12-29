import { useState } from 'react'
import { apiBase } from '../api/client'
import { OwnerPhoto } from './OwnerPhoto'

export function Avatar({
  source,
  name,
  size,
}: {
  source?: string | File | null
  name: string
  size: number
}) {
  const [broken, failed] = useState<string>()
  const url =
    typeof source === 'string' && source
      ? /^https:\/\//i.test(source)
        ? source
        : apiBase + '/avatars/' + encodeURIComponent(source)
      : undefined
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
    >
      {source instanceof File ? (
        <OwnerPhoto source={source} />
      ) : url && url !== broken ? (
        <img src={url} referrerPolicy="no-referrer" alt="" onError={() => failed(url)} />
      ) : (
        Array.from(name.trim())[0]?.toUpperCase()
      )}
    </span>
  )
}
