import { useEffect, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { useServerQuery, useAction } from './useServer';
import { chatService as api, type OfferInput } from '../services/chatService';
import { purchaseService } from '../services/purchaseService';
import { mergeThread, type Thread } from '../chat';
import { requestKey } from '../format';
import { problem } from '../utils/errors';

export function useInbox() {
  return useServerQuery(['chat', 'inbox'], api.inbox, { interval: 5000 });
}
export function useConversation(id: number, userId: number) {
  const client = useQueryClient();
  const focused = useIsFocused();
  const key = [userId, 'chat', 'thread', id] as const;
  const thread = useServerQuery(
    ['chat', 'thread', id],
    async () => {
      const latest = await api.thread(id);
      return mergeThread(client.getQueryData<Thread>(key), latest);
    },
    { interval: 5000 },
  );
  const c = thread.data?.conversation;
  const through = c?.unread ? c.updatedAt : undefined;
  useEffect(() => {
    if (focused && through) api.read(id, through).catch(() => {});
  }, [focused, id, through, thread.dataUpdatedAt]);

  const [older, loading] = useState(false);
  const [earlierError, report] = useState('');
  async function earlier() {
    const before = thread.data?.events[0]?.at;
    if (!before || older) return;
    loading(true);
    report('');
    try {
      const page = await client.fetchQuery({
        queryKey: [...key, 'before', before],
        queryFn: () => api.thread(id, before),
        gcTime: 0,
      });
      client.setQueryData<Thread>(key, (prev) =>
        prev && prev.events[0]?.at === before
          ? { ...prev, more: page.more, events: [...page.events, ...prev.events] }
          : prev,
      );
    } catch (e) {
      report(problem(e));
    } finally {
      loading(false);
    }
  }
  const retry = useRef<{ key: string; body: string } | null>(null);
  const message = useAction(
    async (body: string) => {
      if (retry.current?.body !== body) retry.current = { body, key: requestKey() };
      await api.send(id, retry.current);
      retry.current = null;
    },
    ['chat'],
    true,
  );
  function send(text: string, onSuccess: () => void) {
    if (message.busy || !text.trim()) return;
    report('');
    message.submit(text.trim(), { onSuccess });
  }
  return {
    ...thread,
    older,
    earlier,
    busy: message.busy,
    send,
    failure: earlierError || message.error,
  };
}
export function useOffer(id: number) {
  const offer = useAction((input: OfferInput) => api.offer(id, input), ['chat', 'cart'], true);
  const cart = useAction(purchaseService.add, ['cart', 'chat'], true);
  return { busy: offer.busy || cart.busy, send: offer.run, addItem: cart.run };
}
