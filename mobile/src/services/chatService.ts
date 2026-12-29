import { request } from '../api/client';
import type { Summary, Thread } from '../chat';
export type OfferInput = {
  action: 'PROPOSE' | 'COUNTER' | 'ACCEPT' | 'REJECT' | 'WITHDRAW';
  amount?: number;
  note: string;
  offerId?: number;
  version?: number;
};
export const chatService = {
  inbox: () => request<Summary[]>('/conversations'),
  thread: (id: number, before?: string) =>
    request<Thread>(
      '/conversations/' + id + (before ? '?before=' + encodeURIComponent(before) : ''),
    ),
  start: (listingId: number) => request<number>('/listings/' + listingId + '/conversation', 'POST'),
  read: (id: number, through: string) =>
    request<void>('/conversations/' + id + '/read', 'PUT', { through }),
  send: (id: number, input: { key: string; body: string }) =>
    request<void>('/conversations/' + id + '/messages', 'POST', input),
  offer: (id: number, input: OfferInput) =>
    request<void>('/conversations/' + id + '/offers', 'POST', input),
};
