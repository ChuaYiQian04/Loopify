import { useState } from 'react';
import { useServerQuery, useAction } from './useServer';
import { notificationService } from '../services/notificationService';
import type { Notice } from '../types/notification';

export function useNotifications() {
  const [pages, set] = useState<number[]>([]);
  const before = pages[pages.length - 1];
  const query = useServerQuery(
    ['notifications', 'page', before],
    () => notificationService.list(before),
    { interval: 30000 },
  );
  const mark = useAction(notificationService.read, ['notifications']);
  function read(item?: Notice, onSuccess?: () => void) {
    if (item?.readAt) {
      onSuccess?.();
      return;
    }
    mark.submit(item?.id, { onSuccess });
  }
  function older() {
    const items = query.data?.items;
    if (items?.length) set([...pages, items[items.length - 1].id]);
  }
  return {
    ...query,
    error: mark.error || query.error,
    busy: mark.busy,
    read,
    older,
    hasNewer: !!pages.length,
    newer: () => set(pages.slice(0, -1)),
  };
}
