import { usePayment } from '../hooks/usePayment';
import { Text, View } from 'react-native';
import { money } from '../format';

import { stamp } from '../format';
import { methods, type Order, type PaymentMethod } from '../purchase';
import { Button, State, s } from './ui';
import { Option } from './PurchaseSummary';

const labels = {
  SUCCEEDED: 'Paid',
  FAILED: 'Declined',
  INITIATED: 'In progress',
  CANCELLED: 'Cancelled',
};
export function PaymentPanel({ order, cancel }: { order: Order; cancel: () => void }) {
  const {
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
  } = usePayment(order);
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
        <View key={a.reference} style={s.note}>
          <View style={s.between}>
            <Text style={s.body}>
              {methods[a.method]} · {money(a.amount)}
            </Text>
            <Text style={s.status}>{labels[a.status]}</Text>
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
