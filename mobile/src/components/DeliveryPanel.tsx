import { useT } from '../i18n';
import { useDelivery } from '../hooks/usePurchase';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { CircleCheck, MapPin, Truck } from 'lucide-react-native';

import { accountError } from '../utils/errors';
import { stale } from '../utils/errors';
import { stamp } from '../format';
import type { Delivery, Order } from '../purchase';
import { Button, Field, color, s } from './ui';

const labels = {
  PREPARING: 'Preparing',
  SHIPPED: 'Shipped',
  READY_FOR_PICKUP: 'Ready for pickup',
  DELIVERED: 'Delivered',
  COLLECTED: 'Collected',
  CANCELLED: 'Delivery cancelled',
};
type Props = { order: Order; delivery: Delivery; sales: boolean };

export function DeliveryPanel({ order, delivery, sales }: Props) {
  const t = useT();
  const [open, show] = useState(false);
  const [courier, setCourier] = useState('');
  const [tracking, setTracking] = useState('');

  const [error, report] = useState('');
  const shipping = order.method === 'COURIER';
  const canDispatch = sales && order.status === 'PAID' && delivery.status === 'PREPARING';
  const canConfirm =
    !sales &&
    order.status === 'FULFILLING' &&
    delivery.status === (shipping ? 'SHIPPED' : 'READY_FOR_PICKUP');
  const action = sales ? (shipping ? 'ship' : 'ready') : 'confirm';
  const { busy, run } = useDelivery(order.id, action);
  const label = sales
    ? shipping
      ? 'Ship order'
      : 'Mark ready for pickup'
    : shipping
    ? 'Confirm receipt'
    : 'Confirm collection';
  const Icon = order.status === 'COMPLETED' ? CircleCheck : shipping ? Truck : MapPin;
  const latest = delivery.confirmedAt || delivery.shippedAt || delivery.readyAt;
  const timeline = [
    ['Paid', order.paidAt],
    ['Shipped', delivery.shippedAt],
    ['Ready for pickup', delivery.readyAt],
    [shipping ? 'Delivered' : 'Collected', delivery.confirmedAt],
  ] as const;
  async function submit() {
    if (busy || (!canDispatch && !canConfirm)) return;
    const body =
      action === 'ship' ? { courier: courier.trim(), tracking: tracking.trim() } : undefined;
    if (body && (!body.courier || !body.tracking))
      return report('Enter the courier name and tracking number.');

    report('');
    try {
      await run(body);
      show(false);
    } catch (e) {
      report(stale(e) ? 'The order changed. Check its latest delivery status.' : accountError(e));
    }
  }
  return (
    <View style={s.group}>
      <View style={s.row}>
        <Icon size={18} color={color.green} />
        <Text style={[s.status, s.grow]}>{t(labels[delivery.status])}</Text>
        {!!latest && <Text style={s.muted}>{stamp(latest)}</Text>}
      </View>
      {!!delivery.tracking && (
        <View style={s.note}>
          <Text style={s.muted}>
            {delivery.courier} {t('tracking number')}
          </Text>
          <Text selectable style={s.strong}>
            {delivery.tracking}
          </Text>
        </View>
      )}
      {timeline.map(
        ([title, at]) =>
          at &&
          title !== labels[delivery.status] && (
            <View key={title} style={s.between}>
              <Text style={s.muted}>{t(title || '')}</Text>
              <Text style={s.muted}>{stamp(at)}</Text>
            </View>
          ),
      )}
      {(canDispatch || canConfirm) &&
        (open ? (
          <View style={s.group}>
            {action === 'ship' ? (
              <>
                <Field
                  label={t('Courier name')}
                  maxLength={100}
                  value={courier}
                  onChangeText={setCourier}
                  editable={!busy}
                />
                <Field
                  label={t('Tracking number')}
                  maxLength={100}
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={tracking}
                  onChangeText={setTracking}
                  editable={!busy}
                />
                <Text style={s.muted}>
                  {t('Check the tracking details. You cannot change them after shipment.')}
                </Text>
              </>
            ) : (
              <Text style={s.body}>
                {action === 'ready'
                  ? t('Confirm that all items are ready for collection at ') +
                    order.destination +
                    '.'
                  : t('Confirm you have ') +
                    (shipping ? t('received') : t('collected')) +
                    t(' every item. This completes your order.')}
              </Text>
            )}
            {!!error && (
              <Text accessibilityRole="alert" style={s.error}>
                {t(error)}
              </Text>
            )}
            <Button
              label={
                action === 'ship'
                  ? t('Confirm shipment')
                  : action === 'ready'
                  ? t('Confirm ready')
                  : t('Complete order')
              }
              disabled={busy}
              onPress={submit}
            />
            <Button label={t('Go back')} kind="plain" disabled={busy} onPress={() => show(false)} />
          </View>
        ) : (
          <Button
            label={t(label)}
            disabled={busy}
            onPress={() => {
              report('');
              show(true);
            }}
          />
        ))}
    </View>
  );
}
