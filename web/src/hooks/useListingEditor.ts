import { type FormEvent, useState } from 'react'
import { type OwnedListing } from '../selling'
import { saveListing } from '../services/marketplace'
import { describeError } from '../utils/errors'
import { useCategories } from './useMarketplace'
import { useAction } from './useServer'
export type Props = { item?: OwnedListing; done: () => void; cancel: () => void }

export function useListingEditor({ item, done }: Pick<Props, 'item' | 'done'>) {
  const mutation = useAction(saveListing, 'inventory', 'photos', 'related')
  const { data: categories, error: loadError, reload } = useCategories()
  const [photos, setPhotos] = useState<(File | string)[]>(item?.images ?? [])
  const [courier, setCourier] = useState(item?.courier ?? false)
  const [pickup, setPickup] = useState(item?.pickup ?? true)
  const [error, setError] = useState('')
  const busy = mutation.busy
  const draft = !item || item.status === 'DRAFT'
  const unavailable = item && categories && !categories.some((c) => c.id === item.categoryId)
  function add(files: File[]) {
    if (photos.length + files.length > 6) return setError('A listing can have up to six photos.')
    if (
      files.some((f) => !['image/jpeg', 'image/png'].includes(f.type) || f.size > 5 * 1024 * 1024)
    )
      return setError('Use JPEG or PNG files up to 5 MB each.')
    setError('')
    setPhotos([...photos, ...files])
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    const status = button?.value || item?.status || 'DRAFT'
    if (!pickup && !courier) return setError('Select at least one delivery method.')
    if (status === 'ACTIVE' && !photos.length)
      return setError('Add a cover photo before publishing.')
    const form = new FormData(event.currentTarget)
    const fields = {
      title: form.get('title'),
      description: form.get('description'),
      categoryId: draft ? Number(form.get('categoryId')) : item.categoryId,
      condition: form.get('condition'),
      price: Number(form.get('price')),
      city: form.get('city'),
      stateRegion: form.get('stateRegion'),
      pickup,
      courier,
      courierFee: courier ? Number(form.get('fee')) : 0,
      status,
      version: item?.version ?? 0,
      retained: photos.filter((photo) => typeof photo === 'string'),
    }
    const data = new FormData()
    data.append('listing', new Blob([JSON.stringify(fields)], { type: 'application/json' }))
    for (const photo of photos) if (photo instanceof File) data.append('photos', photo)
    setError('')
    try {
      await mutation.run(item?.id, data)
      done()
    } catch (e) {
      setError(describeError(e))
    }
  }

  return {
    categories,
    loadError,
    reload,
    photos,
    setPhotos,
    courier,
    setCourier,
    pickup,
    setPickup,
    error,
    busy,
    draft,
    unavailable,
    add,
    submit,
  }
}
