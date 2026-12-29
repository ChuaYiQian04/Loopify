import { request } from '../api/client';
import type { Listing, Catalogue, Seller, Ratings } from '../types/listing';
import type { Category, OwnedListing } from '../selling';
export type Filters = Record<string, string | number>;
async function catalogue(filters: Filters) {
  const args = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (value !== '') args.set(key, String(value));
  return request<Catalogue & { sellerProfile: Seller | null }>(
    '/listings' + (args.toString() ? '?' + args.toString() : ''),
  );
}
async function ownerPhoto(photo: string) {
  const data = await request<Blob & { close?: () => void }>(
    '/media/' + encodeURIComponent(photo),
    'GET',
    undefined,
    'blob',
  );
  try {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        typeof reader.result === 'string'
          ? resolve(reader.result)
          : reject(new Error('Could not read photo'));
      reader.readAsDataURL(data);
    });
  } finally {
    data.close?.();
  }
}
export const marketplaceService = {
  catalogue,
  ownerPhoto,
  ratings: (id: number) => request<Ratings>('/reviews/' + id),
  photos: (id: number) => request<string[]>('/listings/' + id + '/photos'),
  view: (id: number) => request<void>('/listings/' + id + '/views', 'POST'),
  favourite: ({ id, saved }: Pick<Listing, 'id' | 'saved'>) =>
    request<void>('/listings/' + id + '/favourite', saved ? 'DELETE' : 'PUT'),
  categories: () => request<Category[]>('/categories'),
  inventory: () => request<OwnedListing[]>('/users/me/listings'),
  remove: ({ id, version }: OwnedListing) =>
    request<void>('/listings/' + id + '?version=' + version, 'DELETE'),
  save: ({ id, form }: { id?: number; form: FormData }) =>
    request<void>(id ? '/listings/' + id : '/listings', id ? 'PUT' : 'POST', form),
};
