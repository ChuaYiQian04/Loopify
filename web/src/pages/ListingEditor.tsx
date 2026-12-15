import { useState, type FormEvent } from 'react'
import { ImagePlus, X, Truck, MapPin } from 'lucide-react'
import { Button } from '../components/Button'
import { OwnerPhoto } from '../components/OwnerPhoto'
import { request } from '../session'
import { describeError, useRecords } from '../records'
import { orderedCategories, type CategoryEntry, type OwnedListing } from '../selling'

type Props = { item?: OwnedListing; done: () => void; cancel: () => void }
const conditions = {
  BRAND_NEW: 'Brand new',
  LIKE_NEW: 'Like new',
  GOOD: 'Good',
  FAIR: 'Fair',
  POOR: 'Poor',
}

export function ListingEditor({ item, done, cancel }: Props) {
  const { data: categories, error: loadError, reload } = useRecords<CategoryEntry>('/categories', false)
  const [photos, setPhotos] = useState<(File | string)[]>(item?.images ?? [])
  const [courier, setCourier] = useState(item?.courier ?? false)
  const [pickup, setPickup] = useState(item?.pickup ?? true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const draft = !item || item.status === 'DRAFT'
  const unavailable = item && categories && !categories.some((c) => c.id === item.categoryId)
  function add(files: File[]) {
    if (photos.length + files.length > 6) return setError('A listing can have up to six photos.')
    if (files.some((f) => !['image/jpeg', 'image/png'].includes(f.type) || f.size > 5 * 1024 * 1024))
      return setError('Use JPEG or PNG files up to 5 MB each.')
    setError('')
    setPhotos([...photos, ...files])
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    const status = button?.value || item?.status || 'DRAFT'
    if (!pickup && !courier) return setError('Select at least one delivery method.')
    if (status === 'ACTIVE' && !photos.length) return setError('Add a cover photo before publishing.')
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
    setBusy(true)
    try {
      await request(item ? '/listings/' + item.id : '/listings', item ? 'PUT' : 'POST', true, { data })
      done()
    } catch (e) {
      setBusy(false)
      setError(describeError(e))
    }
  }
  return (
    <div className="manage">
      <div className="manage-title">
        <h1>{item ? 'Edit listing' : 'Add listing'}</h1>
        <Button onClick={cancel}>Cancel</Button>
      </div>
      <form onSubmit={submit} className="listing-form">
        <section className="sheet photos-panel">
          <h2>
            Photos <small>{photos.length} / 6</small>
          </h2>
          <div className="photo-slots">
            {photos.map((photo, index) => (
              <div className="slot" key={typeof photo === 'string' ? photo : photo.name + index}>
                <OwnerPhoto source={photo} alt={'Photo ' + (index + 1)} />
                {index === 0 && <span>Cover</span>}
                <Button
                  variant="icon"
                  aria-label={'Remove photo ' + (index + 1)}
                  onClick={() => setPhotos(photos.filter((_, i) => i !== index))}
                >
                  <X />
                </Button>
              </div>
            ))}
            {photos.length < 6 && (
              <label className="slot choose">
                <ImagePlus />
                Add photos
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png"
                  onChange={(e) => {
                    add(Array.from(e.target.files ?? []))
                    e.target.value = ''
                  }}
                />
              </label>
            )}
          </div>
          <small>The first photo is the cover. JPEG or PNG, up to 5 MB each.</small>
        </section>
        <div className="editor-fields">
          <section className="sheet">
            <h2>Item details</h2>
            <label>
              Title
              <input required maxLength={160} name="title" defaultValue={item?.title} />
            </label>
            {loadError ? (
              <div role="alert">
                {loadError} <Button onClick={reload}>Retry</Button>
              </div>
            ) : (
              categories && (
                <label>
                  Category
                  <select
                    name="categoryId"
                    required
                    disabled={!draft}
                    defaultValue={unavailable && draft ? '' : (item?.categoryId ?? '')}
                  >
                    <option disabled value="">
                      Choose a category
                    </option>
                    {unavailable && !draft && (
                      <option value={item.categoryId}>Unavailable category</option>
                    )}
                    {orderedCategories(categories).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.parentId ? categories.find((p) => p.id === c.parentId)?.name + ' / ' : ''}
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              )
            )}
            <div className="pair">
              <label>
                Condition
                <select name="condition" required defaultValue={item?.condition ?? ''}>
                  <option disabled value="">
                    Select condition
                  </option>
                  {Object.entries(conditions).map(([key, name]) => (
                    <option key={key} value={key}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Price (RM)
                <input
                  name="price"
                  required
                  type="number"
                  min="0.01"
                  max="9999999999.99"
                  step="0.01"
                  defaultValue={item?.price}
                />
              </label>
            </div>
            <label>
              Description
              <textarea
                name="description"
                rows={4}
                required
                maxLength={5000}
                defaultValue={item?.description}
              />
            </label>
          </section>
          <section className="sheet">
            <h2>Location and delivery</h2>
            <div className="pair">
              <label>
                City
                <input name="city" required maxLength={100} defaultValue={item?.city} />
              </label>
              <label>
                State or region
                <input required name="stateRegion" maxLength={100} defaultValue={item?.stateRegion} />
              </label>
            </div>
            <div className="pair">
              <label className="choice">
                <MapPin />
                Self-pickup
                <input type="checkbox" checked={pickup} onChange={(e) => setPickup(e.target.checked)} />
              </label>
              <label className="choice">
                <Truck />
                Courier
                <input
                  type="checkbox"
                  checked={courier}
                  onChange={(e) => setCourier(e.target.checked)}
                />
              </label>
            </div>
            {courier && (
              <label>
                Courier fee (RM)
                <input
                  name="fee"
                  type="number"
                  required
                  min="0"
                  max="9999999999.99"
                  step="0.01"
                  defaultValue={item?.courierFee ?? 0}
                />
              </label>
            )}
          </section>
          {error && <p role="alert">{error}</p>}
          {unavailable && !draft && (
            <p role="alert">This category is unavailable. You can pause or remove this listing.</p>
          )}
          <div className="manage-actions">
            {draft && (
              <Button type="submit" value="DRAFT" disabled={busy || !categories}>
                Save draft
              </Button>
            )}
            {!draft && item.status === 'INACTIVE' && (
              <Button type="submit" value="INACTIVE" disabled={busy}>
                Save changes
              </Button>
            )}
            <Button
              variant="primary"
              type="submit"
              value="ACTIVE"
              disabled={busy || !categories || (!draft && unavailable) || item?.hidden}
            >
              {busy ? 'Saving…' : item?.status === 'ACTIVE' ? 'Save changes' : 'Publish'}
            </Button>
            {item?.status === 'ACTIVE' && (
              <Button type="submit" value="INACTIVE" disabled={busy}>
                Pause listing
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}
