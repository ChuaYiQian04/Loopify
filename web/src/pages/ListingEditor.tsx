import { useT } from '../i18n'
import { ImagePlus, MapPin, Truck, X } from 'lucide-react'
import { Button } from '../components/Button'
import { OwnerPhoto } from '../components/OwnerPhoto'
import { type Props, useListingEditor } from '../hooks/useListingEditor'
import { orderedCategories } from '../selling'

const conditions = {
  BRAND_NEW: 'Brand new',
  LIKE_NEW: 'Like new',
  GOOD: 'Good',
  FAIR: 'Fair',
  POOR: 'Poor',
}

export function ListingEditor({ item, done, cancel }: Props) {
  const t = useT()
  const {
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
  } = useListingEditor({ item, done })
  return (
    <div className="manage">
      <div className="manage-title">
        <h1>{item ? t('Edit listing') : t('Add listing')}</h1>
        <Button onClick={cancel}>{t("Cancel")}</Button>
      </div>
      <form onSubmit={submit} className="listing-form">
        <section className="sheet photos-panel">
          <h2>
            {t("Photos")} <small>{photos.length} / 6</small>
          </h2>
          <div className="photo-slots">
            {photos.map((photo, index) => (
              <div className="slot" key={typeof photo === 'string' ? photo : photo.name + index}>
                <OwnerPhoto source={photo} alt={t('Photo ') + (index + 1)} />
                {index === 0 && <span>{t("Cover")}</span>}
                <Button
                  variant="icon"
                  aria-label={t('Remove photo ') + (index + 1)}
                  onClick={() => setPhotos(photos.filter((_, i) => i !== index))}
                >
                  <X />
                </Button>
              </div>
            ))}
            {photos.length < 6 && (
              <label className="slot choose">
                <ImagePlus />
                {t("Add photos")}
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
          <small>{t("The first photo is the cover. JPEG or PNG, up to 5 MB each.")}</small>
        </section>
        <div className="editor-fields">
          <section className="sheet">
            <h2>{t("Item details")}</h2>
            <label>
              {t("Title")}
              <input required maxLength={160} name="title" defaultValue={item?.title} />
            </label>
            {loadError ? (
              <div role="alert">
                {t(loadError)} <Button onClick={reload}>{t("Retry")}</Button>
              </div>
            ) : (
              categories && (
                <label>
                  {t("Category")}
                  <select
                    name="categoryId"
                    required
                    disabled={!draft}
                    defaultValue={unavailable && draft ? '' : item?.categoryId ?? ''}
                  >
                    <option disabled value="">
                      {t("Choose a category")}
                    </option>
                    {unavailable && !draft && (
                      <option value={item?.categoryId}>{t("Unavailable category")}</option>
                    )}
                    {orderedCategories(categories).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.parentId
                          ? t(categories.find((p) => p.id === c.parentId)?.name || '') + ' / '
                          : ''}
                        {t(c.name)}
                      </option>
                    ))}
                  </select>
                </label>
              )
            )}
            <div className="pair">
              <label>
                {t("Condition")}
                <select name="condition" required defaultValue={item?.condition ?? ''}>
                  <option disabled value="">
                    {t("Select condition")}
                  </option>
                  {Object.entries(conditions).map(([key, name]) => (
                    <option key={key} value={key}>
                      {t(name)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("Price (RM)")}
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
              {t("Description")}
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
            <h2>{t("Location and delivery")}</h2>
            <div className="pair">
              <label>
                {t("City")}
                <input name="city" required maxLength={100} defaultValue={item?.city} />
              </label>
              <label>
                {t("State or region")}
                <input
                  required
                  name="stateRegion"
                  maxLength={100}
                  defaultValue={item?.stateRegion}
                />
              </label>
            </div>
            <div className="pair">
              <label className="choice">
                <MapPin />
                {t("Self-pickup")}
                <input
                  type="checkbox"
                  checked={pickup}
                  onChange={(e) => setPickup(e.target.checked)}
                />
              </label>
              <label className="choice">
                <Truck />
                {t("Courier")}
                <input
                  type="checkbox"
                  checked={courier}
                  onChange={(e) => setCourier(e.target.checked)}
                />
              </label>
            </div>
            {courier && (
              <label>
                {t("Courier fee (RM)")}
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
          {error && <p role="alert">{t(error)}</p>}
          {unavailable && !draft && (
            <p role="alert">{t("This category is unavailable. You can pause or remove this listing.")}</p>
          )}
          <div className="manage-actions">
            {draft && (
              <Button type="submit" value="DRAFT" disabled={busy || !categories}>
                {t("Save draft")}
              </Button>
            )}
            {!draft && item?.status === 'INACTIVE' && (
              <Button type="submit" value="INACTIVE" disabled={busy}>
                {t("Save changes")}
              </Button>
            )}
            <Button
              variant="primary"
              type="submit"
              value="ACTIVE"
              disabled={busy || !categories || (!draft && unavailable) || item?.hidden}
            >
              {busy ? t('Saving…') : item?.status === 'ACTIVE' ? t('Save changes') : t('Publish')}
            </Button>
            {item?.status === 'ACTIVE' && (
              <Button type="submit" value="INACTIVE" disabled={busy}>
                {t("Pause listing")}
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}
