import { useSaveListing, useCategories } from './useMarketplace';
import { useState } from 'react';
import { accountError } from '../utils/errors';
import { stale } from '../utils/errors';
import { photoForm, pickPhotos, type Upload } from '../photos';
import { validAmount, type OwnedListing } from '../selling';

export function useListingForm(item: OwnedListing | undefined, done: (message?: string) => void) {
  const draft = !item || item.status === 'DRAFT';
  const { data: categories, error: loadError, refresh } = useCategories();
  const save = useSaveListing();
  const [categoryId, select] = useState(item?.categoryId);
  const [expanded, expand] = useState(false);
  const [condition, setCondition] = useState(item?.condition ?? '');
  const [title, setTitle] = useState(item?.title ?? '');
  const [description, describe] = useState(item?.description ?? '');
  const [price, setPrice] = useState(item?.price.toFixed(2) ?? '');
  const [city, setCity] = useState(item?.city ?? '');
  const [region, setRegion] = useState(item?.stateRegion ?? '');
  const [pickup, setPickup] = useState(item?.pickup ?? true);
  const [courier, setCourier] = useState(item?.courier ?? false);
  const [fee, setFee] = useState(item?.courierFee.toFixed(2) ?? '0');
  const [photos, setPhotos] = useState<(Upload | string)[]>(item?.images ?? []);
  const [error, report] = useState('');
  const [photoError, reportPhoto] = useState('');
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const category = categories?.find((c) => c.id === categoryId);
  const unavailable = !draft && !category;
  async function addPhotos() {
    reportPhoto('');
    try {
      const added = await pickPhotos(6 - photos.length, 1920);
      if (added.length) setPhotos((current) => [...current, ...added].slice(0, 6));
    } catch (e) {
      reportPhoto(e instanceof Error ? e.message : 'Could not open your photos.');
    }
  }
  async function submit(status: 'DRAFT' | 'ACTIVE' | 'INACTIVE') {
    if (busy || conflict) return;
    if (!title.trim() || !description.trim()) return report('Enter a title and description.');
    if (!category && status !== 'INACTIVE') return report('Choose an available category.');
    if (!condition) return report('Choose the item condition.');
    if (!validAmount(price) || Number(price) <= 0)
      return report('Enter a positive price with up to two decimal places.');
    if (!city.trim() || !region.trim()) return report('Enter your city and state or region.');
    if (!pickup && !courier) return report('Choose self-pickup, courier or both.');
    if (courier && !validAmount(fee))
      return report('Enter a courier fee of zero or more with up to two decimal places.');
    if (status === 'ACTIVE' && !photos.length)
      return report('Add a cover photo before publishing.');
    setBusy(true);
    report('');
    try {
      const form = await photoForm(
        'listing',
        {
          title: title.trim(),
          description: description.trim(),
          categoryId,
          condition,
          price: Number(price),
          city: city.trim(),
          stateRegion: region.trim(),
          pickup,
          courier,
          courierFee: courier ? Number(fee) : 0,
          status,
          version: item?.version ?? 0,
          retained: photos.filter((p) => typeof p === 'string'),
        },
        photos.filter((p) => typeof p !== 'string'),
      );
      await save.run({ id: item?.id, form });
      done(
        status === 'DRAFT'
          ? 'Draft saved.'
          : status === 'ACTIVE' && item?.status !== 'ACTIVE'
          ? 'Listing published.'
          : status === 'INACTIVE' && item?.status === 'ACTIVE'
          ? 'Listing paused.'
          : 'Changes saved.',
      );
    } catch (e) {
      report(accountError(e));
      setConflict(stale(e));
    } finally {
      setBusy(false);
    }
  }

  return {
    draft,
    categories,
    loadError,
    refresh,
    categoryId,
    select,
    expanded,
    expand,
    condition,
    setCondition,
    title,
    setTitle,
    description,
    describe,
    price,
    setPrice,
    city,
    setCity,
    region,
    setRegion,
    pickup,
    setPickup,
    courier,
    setCourier,
    fee,
    setFee,
    photos,
    setPhotos,
    error,
    photoError,
    busy,
    conflict,
    category,
    unavailable,
    addPhotos,
    submit,
  };
}
