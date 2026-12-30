import { useT } from '../i18n';
import { useOrders, useCancelOrder } from '../hooks/usePurchase';
import { useState } from 'react';
import { Text, View, RefreshControl, Pressable } from 'react-native';
import { RefreshCw, ReceiptText } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Routes } from '../navigation';
import { money } from '../format';
import { useSession } from '../session';
import { stamp } from '../format';
import type { Order } from '../purchase';
import { Button, IconButton, Page, Gate, s, State, Empty } from '../components/ui';
import { Summary } from '../components/PurchaseSummary';
import { OrderReview } from '../components/Reviews';
import { DeliveryPanel } from '../components/DeliveryPanel';
import { PaymentPanel } from '../components/PaymentPanel';

export default function Orders({ route }: NativeStackScreenProps<Routes, 'Orders'>) {
  const t = useT();
  const { user } = useSession();
  return user ? (
    <History
      initialSales={!!route.params?.sales}
      key={user.id}
      placed={route.params?.placed ?? []}
    />
  ) : (
    <Page back>
      <Gate title={t('Log in to view your orders.')} />
    </Page>
  );
}

function History({ placed, initialSales }: { placed: number[]; initialSales: boolean }) {
  const t = useT();
  const [sales, change] = useState(initialSales);
  const [opened, open] = useState<number | undefined>(placed.length === 1 ? placed[0] : undefined);
  const { data, error, refresh, loading } = useOrders(sales);
  const pending = data?.filter((o) => o.status === 'PENDING_PAYMENT') ?? [];
  function switchView(value: boolean) {
    change(value);
    open(undefined);
  }
  const orders = data
    ?.slice()
    .sort((a, b) => Number(placed.includes(b.id)) - Number(placed.includes(a.id)));
  return (
    <Page
      back
      title={t('My orders')}
      action={<IconButton icon={RefreshCw} label={t('Refresh orders')} onPress={refresh} />}
      refreshControl={<RefreshControl refreshing={!!data && loading} onRefresh={refresh} />}
    >
      <View style={s.segments}>
        {[false, true].map((isSale) => (
          <Pressable
            key={String(isSale)}
            accessibilityRole="button"
            accessibilityState={{ selected: sales === isSale }}
            onPress={() => switchView(isSale)}
            style={({ pressed }) => [
              s.segment,
              sales === isSale && s.activeSegment,
              pressed && s.pressed,
            ]}
          >
            <Text style={sales === isSale ? s.link : s.muted}>
              {isSale ? t('Sales') : t('Purchases')}
            </Text>
          </Pressable>
        ))}
      </View>
      {!orders ? (
        <State error={error} refresh={refresh} />
      ) : !orders.length ? (
        <Empty
          icon={ReceiptText}
          title={sales ? t('No paid sales yet.') : t('No purchases yet.')}
        />
      ) : (
        <>
          {!sales && pending.length > 1 && (
            <Text style={s.muted}>
              {t('Pay each seller separately before the reservation expires.')}
            </Text>
          )}
          {orders.map((o) => (
            <View key={o.id} style={s.section}>
              <View style={s.between}>
                <Text style={[s.heading, s.grow]}>
                  {t('Order #')}
                  {o.id}
                </Text>
                <Text style={s.status}>
                  {o.status === 'PENDING_PAYMENT'
                    ? t('Awaiting payment')
                    : t(o.status[0] + o.status.slice(1).toLowerCase().replace(/_/g, ' '))}
                </Text>
              </View>
              <View style={s.fieldGroup}>
                <Text style={s.strong}>{sales ? o.buyer : o.seller}</Text>
                <Text style={s.muted}>{stamp(o.placedAt)}</Text>
              </View>
              {o.items.map((item, index) => (
                <View key={index} style={s.between}>
                  <Text style={[s.grow, s.body]}>{item.title}</Text>
                  <Text style={s.strong}>{money(item.price)}</Text>
                </View>
              ))}
              <Text style={s.muted}>
                {[
                  t(o.method === 'COURIER' ? 'Courier' : 'Self-pickup'),
                  o.recipient,
                  o.phone,
                  o.destination,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              <Summary subtotal={o.subtotal} shipping={o.shipping} />
              {o.delivery && (
                <DeliveryPanel
                  key={o.delivery.status}
                  order={o}
                  delivery={o.delivery}
                  sales={sales}
                />
              )}
              {o.status === 'COMPLETED' && <OrderReview order={o} />}
              {!sales && (
                <>
                  {o.status === 'PENDING_PAYMENT' && (
                    <Text style={s.link}>
                      {t('Pay by')} {stamp(o.due)}
                    </Text>
                  )}
                  <Button
                    kind={
                      (o.status === 'PENDING_PAYMENT' || o.status === 'REFUND_PENDING') &&
                      opened !== o.id
                        ? 'primary'
                        : 'secondary'
                    }
                    label={
                      opened === o.id
                        ? t('Hide payment')
                        : o.status === 'PENDING_PAYMENT'
                        ? t('Pay now')
                        : o.status === 'REFUND_PENDING'
                        ? t('Resume refund')
                        : t('Payment details')
                    }
                    onPress={() => open(opened === o.id ? undefined : o.id)}
                  />
                  {opened === o.id && <OrderActions order={o} />}
                </>
              )}
            </View>
          ))}
        </>
      )}
    </Page>
  );
}

function OrderActions({ order }: { order: Order }) {
  const t = useT();
  const [confirm, ask] = useState(false);
  const { busy, error, submit } = useCancelOrder();
  function cancel() {
    submit(order.id, { onSuccess: () => ask(false) });
  }
  if (order.status === 'PENDING_PAYMENT' && confirm)
    return (
      <View style={s.group}>
        <Text style={s.body}>{t('Cancel this order and release its reserved items?')}</Text>
        {!!error && <Text style={s.error}>{t(error)}</Text>}
        <Button label={t('Confirm cancellation')} kind="danger" disabled={busy} onPress={cancel} />
        <Button label={t('Keep order')} kind="plain" disabled={busy} onPress={() => ask(false)} />
      </View>
    );
  return <PaymentPanel order={order} cancel={() => ask(true)} />;
}
