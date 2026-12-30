import { useT } from '../i18n';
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
  const t = useT();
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
    expired,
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
          {t(error)}
        </Text>
      )}
      {expired && (
        <Text style={s.muted}>
          {t('Your reservation expired. This order can no longer be paid.')}
        </Text>
      )}
      {paying && (
        <>
          <Text style={s.heading}>{t('Simulated payment')}</Text>
          <Text style={s.muted}>{t('No money moves. No payment details are needed.')}</Text>
          {latest?.status === 'FAILED' && (
            <Text accessibilityRole="alert" style={s.error}>
              {t('Payment declined. Try again before the reservation expires.')}
            </Text>
          )}
          {pending ? (
            <Text style={s.strong}>
              {t('Resume')} {t(methods[pending.method])} {t('payment')}
            </Text>
          ) : (
            (Object.keys(methods) as PaymentMethod[]).map((key) => (
              <Option
                key={key}
                label={t(methods[key])}
                selected={key === method}
                disabled={busy || history.loading}
                onPress={() => select(key)}
              />
            ))
          )}
          <Button
            label={busy ? t('Processing…') : t('Simulate payment · ') + money(order.total)}
            disabled={busy || history.loading}
            onPress={() => pay('SUCCEEDED')}
          />
          <Button
            label={t('Simulate decline')}
            kind="secondary"
            disabled={busy || history.loading}
            onPress={() => pay('FAILED')}
          />
          <Button
            label={t('Cancel order')}
            kind="plain"
            disabled={busy || history.loading}
            onPress={cancel}
          />
        </>
      )}
      {canRefund && !confirmRefund && (
        <Button
          label={t('Request full refund')}
          kind="secondary"
          disabled={busy || history.loading}
          onPress={() => askRefund(true)}
        />
      )}
      {(resumeRefund || (canRefund && confirmRefund)) && (
        <View style={s.group}>
          <Text style={s.strong}>
            {t('Full refund of')} {money(order.total)}
          </Text>
          <Text style={s.body}>
            {resumeRefund
              ? t('Delivery is cancelled. Finish the simulated refund.')
              : t(
                  'Starting a simulated refund cancels delivery immediately, even if the refund fails. You can retry a failed refund.',
                )}
          </Text>
          <Button
            label={resumeRefund ? t('Retry refund') : t('Confirm refund')}
            disabled={busy || history.loading}
            onPress={() => refund('SUCCEEDED')}
          />
          <Button
            label={t('Simulate refund failure')}
            kind="secondary"
            disabled={busy || history.loading}
            onPress={() => refund('FAILED')}
          />
          {canRefund && (
            <Button
              label={t('Keep order')}
              kind="plain"
              disabled={busy || history.loading}
              onPress={() => askRefund(false)}
            />
          )}
        </View>
      )}
      {!!history.data.length && <Text style={s.strong}>{t('Payment history')}</Text>}
      {history.data.map((a) => (
        <View key={a.reference} style={s.note}>
          <View style={s.between}>
            <Text style={s.body}>
              {t(methods[a.method])} · {money(a.amount)}
            </Text>
            <Text style={s.status}>{t(labels[a.status])}</Text>
          </View>
          <Text style={s.muted}>{stamp(a.processedAt ?? a.createdAt)}</Text>
          <Text selectable style={s.muted}>
            {a.reference}
          </Text>
          {!!a.refundedAt && <Text style={s.muted}>{stamp(a.refundedAt)}</Text>}
          {a.refund !== 'NONE' && (
            <Text style={s.link}>
              {a.refund === 'SUCCEEDED'
                ? t('Refunded')
                : a.refund === 'PENDING'
                ? t('Refund pending')
                : t('Refund failed')}
            </Text>
          )}
        </View>
      ))}
      {!paying && !history.data.length && <Text style={s.muted}>{t('No payments recorded.')}</Text>}
    </View>
  );
}
