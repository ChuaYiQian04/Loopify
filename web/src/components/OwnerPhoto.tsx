import { ImageOff } from 'lucide-react'
import { useOwnerPhoto } from '../hooks/useOwnerPhoto'

export function OwnerPhoto({ source, alt = '' }: { source: string | File; alt?: string }) {
  const { url } = useOwnerPhoto({ source })
  return url ? <img src={url} alt={alt} /> : <ImageOff aria-label="Photo unavailable" />
}
