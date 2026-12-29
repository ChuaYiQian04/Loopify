import { useEffect, useRef } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { useAction, useServerQuery } from './useServer';
import { purchaseService as api, type CheckoutInput } from '../services/purchaseService';
import { requestKey } from '../format';
import { useSession } from '../session';

export function useCart() {
  const { user } = useSession();
  return useServerQuery(['cart'], api.cart, { enabled: !!user });
}
export function useRemoveCartItem() {
  return useAction(api.remove, ['cart']);
}
export function useCheckout() {
  const retry = useRef<{ payload: string; key: string } | null>(null);
  return useAction(
    (input: CheckoutInput) => {
      // Reuse the key after an ambiguous failure. A changed basket is a new purchase.
      const payload = JSON.stringify(input);
      if (retry.current?.payload !== payload) retry.current = { payload, key: requestKey() };
      return api.checkout({ ...input, key: retry.current.key });
    },
    ['orders', 'cart', 'catalogue', 'inventory', 'chat'],
  );
}
export function useOrders(sales: boolean) {
  const orders = useServerQuery(['orders', sales], () => api.orders(sales));
  const focused = useIsFocused();
  const { refresh, data } = orders;
  const due = Math.min(
    ...(data ?? []).filter((o) => o.status === 'PENDING_PAYMENT').map((o) => Date.parse(o.due)),
  );
  useEffect(() => {
    if (!focused || !Number.isFinite(due)) return;
    const timer = setTimeout(refresh, Math.max(2000, due - Date.now() + 500));
    return () => clearTimeout(timer);
  }, [focused, due, refresh, orders.dataUpdatedAt]);
  return orders;
}
export function useCancelOrder() {
  return useAction(api.cancel, ['orders', 'payments', 'catalogue', 'inventory', 'cart'], true);
}
export function useDelivery(id: number, action: Parameters<typeof api.delivery>[1]) {
  return useAction(
    (body?: { courier: string; tracking: string }) => api.delivery(id, action, body),
    ['orders'],
    true,
  );
}
export function useReview(id: number) {
  return useAction(
    (input: { rating: number; comment: string | null }) => api.review(id, input),
    ['orders', 'reviews'],
    true,
  );
}
