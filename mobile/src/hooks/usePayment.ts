import { useRef, useState } from 'react';
import { purchaseService as api, type Outcome } from '../services/purchaseService';
import { useAction, useServerQuery } from './useServer';
import { requestKey } from '../format';
import type { Order, PaymentMethod } from '../purchase';

export function usePayment(order: Order) {
  const history = useServerQuery(['payments', order.id], () => api.history(order.id));
  const [method, select] = useState<PaymentMethod>('SIMULATED_CARD');
  const [confirmRefund, askRefund] = useState(false);
  const retry = useRef<{ key: string; method: PaymentMethod; previous?: string } | null>(null);
  const latest = history.data?.[0];
  const pending = latest?.status === 'INITIATED' ? latest : undefined;
  const paying =
    order.status === 'PENDING_PAYMENT' &&
    latest?.status !== 'SUCCEEDED' &&
    latest?.status !== 'CANCELLED' &&
    Date.parse(order.due) > Date.now();
  const canRefund =
    order.status === 'PAID' &&
    order.delivery?.status === 'PREPARING' &&
    latest?.status === 'SUCCEEDED' &&
    latest.refund === 'NONE';
  const resumeRefund =
    order.status === 'REFUND_PENDING' &&
    latest?.status === 'SUCCEEDED' &&
    (latest.refund === 'PENDING' || latest.refund === 'FAILED');
  const transaction = useAction(
    async ({ refund: isRefund, outcome }: { refund: boolean; outcome: Outcome }) => {
      if (isRefund && latest) {
        if (canRefund) await api.refund(order.id, latest.reference);
        await api.refundResult(order.id, latest.reference, outcome);
        askRefund(false);
        return;
      }
      // A newly recorded decline ends the previous attempt even if its response was lost.
      if (retry.current?.method !== method || retry.current.previous !== latest?.reference)
        retry.current = { key: requestKey(), method, previous: latest?.reference };
      const attempt = pending ?? (await api.begin(order.id, retry.current.key, method));
      if (attempt.status === 'INITIATED') await api.pay(order.id, attempt.reference, outcome);
      retry.current = null;
    },
    ['orders', 'payments', 'inventory', 'catalogue'],
    true,
  );
  const { busy, submit } = transaction;
  function refund(outcome: Outcome) {
    if (!busy && !history.loading && latest && (resumeRefund || (confirmRefund && canRefund)))
      submit({ refund: true, outcome });
  }
  function pay(outcome: Outcome) {
    if (!busy && !history.loading && paying) submit({ refund: false, outcome });
  }
  const error = transaction.error
    ? paying
      ? 'Could not confirm the payment. Check the latest payment history before trying again.'
      : 'Could not verify the refund. Check the order status and payment history.'
    : '';
  return {
    history,
    method,
    select,
    confirmRefund,
    askRefund,
    busy,
    error,
    latest,
    pending,
    paying,
    canRefund,
    resumeRefund,
    refund,
    pay,
  };
}
