import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { request, money } from '../api';
import { useResource } from '../session';
import { stamp, requestKey } from '../format';
import { methods, type Order, type Attempt, type PaymentMethod } from '../purchase';
import { Button, State, s } from './ui';
import { Option } from './PurchaseSummary';

const labels = {
  SUCCEEDED: 'Paid',
  FAILED: 'Declined',
  INITIATED: 'In progress',
  CANCELLED: 'Cancelled',
};
export function PaymentPanel({
  order,
  refresh,
  cancel,
}: {
  order: Order;
  refresh: () => void;
  cancel: () => void;
}) {
  const path = '/orders/' + order.id + '/payments';
  const history = useResource<Attempt[]>(path);
  const [method, select] = useState<PaymentMethod>('SIMULATED_CARD');
  const [confirmRefund, askRefund] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, report] = useState('');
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
  async function refund(outcome: 'SUCCEEDED' | 'FAILED') {
    if (busy || history.loading || !latest || !(resumeRefund || (confirmRefund && canRefund)))
      return;
    setBusy(true);
    report('');
    const url = path + '/' + encodeURIComponent(latest.reference) + '/refund';
    try {
      if (canRefund) await request(url, 'POST');
      await request(url + '/result', 'POST', { outcome });
      askRefund(false);
    } catch {
      report('Could not verify the refund. Check the order status and payment history.');
    } finally {
      history.refresh();
      refresh();
      setBusy(false);
    }
  }
  async function pay(outcome: 'SUCCEEDED' | 'FAILED') {
    if (busy || !paying || history.loading) return;
    setBusy(true);
    report('');
    try {
      // A newly recorded decline ends the previous attempt even if its response was lost.
      if (retry.current?.method !== method || retry.current.previous !== latest?.reference)
        retry.current = { key: requestKey(), method, previous: latest?.reference };
      const attempt =
        pending ?? (await request<Attempt>(path, 'POST', { key: retry.current.key, method }));
      if (attempt.status === 'INITIATED')
        await request<Attempt>(
          path + '/' + encodeURIComponent(attempt.reference) + '/result',
          'POST',
          { outcome },
        );
      retry.current = null;
    } catch {
      report(
        'Could not confirm the payment. Check the latest payment history before trying again.',
      );
    } finally {
      history.refresh();
      refresh();
      setBusy(false);
    }
  }
  if (!history.data) return <State error={history.error} refresh={history.refresh} />;
  return (
    <View style={s.group}>
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      {order.status === 'EXPIRED' && (
        <Text style={s.muted}>Your reservation expired. This order can no longer be paid.</Text>
      )}
      {paying && (
        <>
          <Text style={s.heading}>Simulated payment</Text>
          <Text style={s.muted}>No money moves. No payment details are needed.</Text>
          {latest?.status === 'FAILED' && (
            <Text accessibilityRole="alert" style={s.error}>
              Payment declined. Try again before the reservation expires.
            </Text>
          )}
          {pending ? (
            <Text style={s.strong}>Resume {methods[pending.method]} payment</Text>
          ) : (
            (Object.keys(methods) as PaymentMethod[]).map((key) => (
              <Option
                key={key}
                label={methods[key]}
                selected={key === method}
                disabled={busy || history.loading}
                onPress={() => select(key)}
              />
            ))
          )}
          <Button
            label={busy ? 'Processing…' : 'Simulate payment · ' + money(order.total)}
            disabled={busy || history.loading}
            onPress={() => pay('SUCCEEDED')}
          />
          <Button
            label="Simulate decline"
            kind="secondary"
            disabled={busy || history.loading}
            onPress={() => pay('FAILED')}
          />
          <Button
            label="Cancel order"
            kind="plain"
            disabled={busy || history.loading}
            onPress={cancel}
          />
        </>
      )}
      {canRefund && !confirmRefund && (
        <Button
          label="Request full refund"
          kind="secondary"
          disabled={busy || history.loading}
          onPress={() => askRefund(true)}
        />
      )}
      {(resumeRefund || (canRefund && confirmRefund)) && (
        <View style={s.group}>
          <Text style={s.strong}>Full refund of {money(order.total)}</Text>
          <Text style={s.body}>
            {resumeRefund
              ? 'Delivery is cancelled. Finish the simulated refund.'
              : 'Starting a simulated refund cancels delivery immediately, even if the refund fails. You can retry a failed refund.'}
          </Text>
          <Button
            label={resumeRefund ? 'Retry refund' : 'Confirm refund'}
            disabled={busy || history.loading}
            onPress={() => refund('SUCCEEDED')}
          />
          <Button
            label="Simulate refund failure"
            kind="secondary"
            disabled={busy || history.loading}
            onPress={() => refund('FAILED')}
          />
          {canRefund && (
            <Button
              label="Keep order"
              kind="plain"
              disabled={busy || history.loading}
              onPress={() => askRefund(false)}
            />
          )}
        </View>
      )}
      {!!history.data.length && <Text style={s.strong}>Payment history</Text>}
      {history.data.map((a) => (
        <View key={a.reference} style={s.fieldGroup}>
          <View style={s.between}>
            <Text style={s.body}>
              {methods[a.method]} · {money(a.amount)}
            </Text>
            <Text style={s.link}>{labels[a.status]}</Text>
          </View>
          <Text style={s.muted}>{stamp(a.processedAt ?? a.createdAt)}</Text>
          <Text selectable style={s.muted}>
            {a.reference}
          </Text>
          {!!a.refundedAt && <Text style={s.muted}>{stamp(a.refundedAt)}</Text>}
          {a.refund !== 'NONE' && (
            <Text style={s.link}>
              {a.refund === 'SUCCEEDED'
                ? 'Refunded'
                : a.refund === 'PENDING'
                ? 'Refund pending'
                : 'Refund failed'}
            </Text>
          )}
        </View>
      ))}
      {!paying && !history.data.length && <Text style={s.muted}>No payments recorded.</Text>}
    </View>
  );
}
