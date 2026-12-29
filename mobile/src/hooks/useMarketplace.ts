import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useBrowsingHistory } from './useBrowsingHistory';
import { marketplaceService as api, type Filters } from '../services/marketplaceService';
import { useServerQuery, useAction } from './useServer';
import { useSession } from '../session';
import type { Listing } from '../types/listing';
import { chatService } from '../services/chatService';
import { purchaseService } from '../services/purchaseService';

export function useCatalogue(filters: Filters = {}, section?: 'Favourites' | 'Recently viewed') {
  const { user } = useSession();
  const { guestViews } = useBrowsingHistory();
  const options = { ...filters };
  if (section) options.section = section;
  if (section === 'Recently viewed' && !user && guestViews.length)
    options.recent = guestViews.join(',');
  return useServerQuery(['catalogue', options], () => api.catalogue(options), {
    enabled: section !== 'Favourites' || !!user,
  });
}
export function useSeller(id: number, page: number) {
  const catalogue = useCatalogue({ seller: id, page });
  const ratings = useServerQuery(['reviews', id], () => api.ratings(id));
  return { ...catalogue, ratings };
}
export function useListingActions(item: Listing) {
  const { user } = useSession();
  const { rememberGuestView } = useBrowsingHistory();
  const client = useQueryClient();
  const photos = useServerQuery(['photos', item.id], () => api.photos(item.id));
  const own = user?.id === item.sellerId;
  const { submit: view, error: viewError } = useAction(async (id: number) => {
    await api.view(id);
    await client.invalidateQueries({
      queryKey: [user?.id, 'catalogue', { section: 'Recently viewed' }],
    });
  });
  const chat = useAction(chatService.start, ['chat']);
  const add = useAction(purchaseService.add, ['cart']);
  useEffect(() => {
    if (!user?.id) rememberGuestView(item.id);
    else if (!own) view(item.id);
  }, [user?.id, own, item.id, view, rememberGuestView]);
  return {
    own,
    photos,
    viewError,
    busy: chat.busy || add.busy,
    error: chat.error || add.error,
    start: (onSuccess: (id: number) => void) => {
      add.reset();
      chat.submit(item.id, { onSuccess });
    },
    add: (onSuccess: () => void) => {
      chat.reset();
      add.submit(item.id, { onSuccess });
    },
  };
}
export function useFavourite() {
  return useAction(api.favourite, ['catalogue']);
}
export function useInventory(enabled: boolean) {
  return useServerQuery(['inventory'], api.inventory, { enabled });
}
export function useRemoveListing() {
  return useAction(api.remove, ['inventory', 'catalogue', 'cart'], true);
}
export function useSaveListing() {
  return useAction(api.save, ['inventory', 'catalogue', 'photos', 'cart']);
}
export function useCategories() {
  return useServerQuery(['categories'], api.categories);
}
export function useOwnerPhoto(photo?: string) {
  return useServerQuery(['photos', 'private', photo], () => api.ownerPhoto(photo!), {
    enabled: !!photo,
    staleTime: 60000,
    gcTime: 0,
  });
}
