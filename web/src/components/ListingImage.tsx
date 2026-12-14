import { useState } from 'react'
import { ImageOff } from 'lucide-react'
import { mediaUrl } from '../catalogue'

export function ListingImage({ image, alt }: { image: string | null; alt: string }) {
  const url = mediaUrl(image)
  const [failed, setFailed] = useState<string>()
  return url && failed !== url ? (
    <img loading="lazy" src={url} alt={alt} onError={() => setFailed(url)} />
  ) : (
    <ImageOff aria-label="Photo unavailable" role="img" />
  )
}
