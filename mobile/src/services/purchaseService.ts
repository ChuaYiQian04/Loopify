import { request } from '../api/client';
import type { Line, Order, Attempt, PaymentMethod, Group } from '../purchase';

export type CheckoutInput = {
  items: Pick<Line, 'listingId' | 'price' | 'version' | 'offerId'>[];
  deliveries: Group['delivery'][];
};
export type Outcome = 'SUCCEEDED' | 'FAILED';
const payments = (id: number) => '/orders/' + id + '/payments';
const attempt = (id: number, reference: string) =>
  payments(id) + '/' + encodeURIComponent(reference);

export const purchaseService = {
  cart: () => request<Line[]>('/cart'),
  add: (id: number) => request<void>('/cart/' + id, 'PUT'),
  remove: (id: number) => request<void>('/cart/' + id, 'DELETE'),
  checkout: (body: CheckoutInput & { key: string }) => request<Order[]>('/checkout', 'POST', body),
  orders: (sales: boolean) => request<Order[]>(sales ? '/orders/sales' : '/orders'),
  cancel: (id: number) => request<void>('/orders/' + id + '/cancel', 'POST'),
  delivery: (
    id: number,
    action: 'ship' | 'ready' | 'confirm',
    body?: { courier: string; tracking: string },
  ) => request<void>('/orders/' + id + '/' + action, 'POST', body),
  review: (id: number, body: { rating: number; comment: string | null }) =>
    request<void>('/orders/' + id + '/reviews', 'POST', body),
  history: (id: number) => request<Attempt[]>(payments(id)),
  begin: (id: number, key: string, method: PaymentMethod) =>
    request<Attempt>(payments(id), 'POST', { key, method }),
  pay: (id: number, reference: string, outcome: Outcome) =>
    request<Attempt>(attempt(id, reference) + '/result', 'POST', { outcome }),
  refund: (id: number, reference: string) =>
    request<void>(attempt(id, reference) + '/refund', 'POST'),
  refundResult: (id: number, reference: string, outcome: Outcome) =>
    request<void>(attempt(id, reference) + '/refund/result', 'POST', { outcome }),
};
