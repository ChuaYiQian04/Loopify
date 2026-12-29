import { useT } from '../i18n'
import { ImageOff } from 'lucide-react'
import { useState } from 'react'
import { mediaUrl } from '../utils/media'

export function ListingImage({ image, alt }: { image: string | null; alt: string }) {
  const t = useT()
  const url = mediaUrl(image)
  const [failed, setFailed] = useState<string>()
  return url && failed !== url ? (
    <img loading="lazy" src={url} alt={alt} onError={() => setFailed(url)} />
  ) : (
    <ImageOff aria-label={t("Photo unavailable")} role="img" />
  )
}
