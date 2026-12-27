import { useEffect, useState } from 'react';
import { Text, View, RefreshControl, Pressable } from 'react-native';
import { RefreshCw, ReceiptText } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Routes } from '../navigation';
import { money, request, problem } from '../api';
import { useResource, useSession } from '../session';
import { stamp } from '../format';
import type { Order } from '../purchase';
import { Button, IconButton, Page, Gate, s, State, Empty } from '../components/ui';
import { Summary } from '../components/PurchaseSummary';
import { OrderReview } from '../components/Reviews';
import { DeliveryPanel } from '../components/DeliveryPanel';
import { PaymentPanel } from '../components/PaymentPanel';

export default function Orders({ route }: NativeStackScreenProps<Routes, 'Orders'>) {
  const { user } = useSession();
  return user ? (
    <History
      initialSales={!!route.params?.sales}
      key={user.id}
      placed={route.params?.placed ?? []}
    />
  ) : (
    <Page back>
      <Gate title="Log in to view your orders." />
    </Page>
  );
}

function History({ placed, initialSales }: { placed: number[]; initialSales: boolean }) {
  const [sales, change] = useState(initialSales);
  const [opened, open] = useState<number | undefined>(placed.length === 1 ? placed[0] : undefined);
  const { data, error, refresh, loading } = useResource<Order[]>(
    sales ? '/orders/sales' : '/orders',
  );
  const pending = data?.filter((o) => o.status === 'PENDING_PAYMENT') ?? [];
  const due = Math.min(...pending.map((o) => Date.parse(o.due)));
  useEffect(() => {
    if (!Number.isFinite(due)) return;
    const timer = setTimeout(refresh, Math.max(2000, due - Date.now() + 500));
    return () => clearTimeout(timer);
  }, [due, refresh]);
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
      title="My orders"
      action={<IconButton icon={RefreshCw} label="Refresh orders" onPress={refresh} />}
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
              {isSale ? 'Sales' : 'Purchases'}
            </Text>
          </Pressable>
        ))}
      </View>
      {!orders ? (
        <State error={error} refresh={refresh} />
      ) : !orders.length ? (
        <Empty icon={ReceiptText} title={sales ? 'No paid sales yet.' : 'No purchases yet.'} />
      ) : (
        <>
          {!sales && pending.length > 1 && (
            <Text style={s.muted}>Pay each seller separately before the reservation expires.</Text>
          )}
          {orders.map((o) => (
            <View key={o.id} style={s.section}>
              <View style={s.between}>
                <Text style={[s.heading, s.grow]}>Order #{o.id}</Text>
                <Text style={s.status}>
                  {o.status === 'PENDING_PAYMENT'
                    ? 'Awaiting payment'
                    : o.status[0] + o.status.slice(1).toLowerCase().replace(/_/g, ' ')}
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
                  o.method === 'COURIER' ? 'Courier' : 'Self-pickup',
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
                  refresh={refresh}
                />
              )}
              {o.status === 'COMPLETED' && <OrderReview order={o} refresh={refresh} />}
              {!sales && (
                <>
                  {o.status === 'PENDING_PAYMENT' && (
                    <Text style={s.link}>Pay by {stamp(o.due)}</Text>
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
                        ? 'Hide payment'
                        : o.status === 'PENDING_PAYMENT'
                        ? 'Pay now'
                        : o.status === 'REFUND_PENDING'
                        ? 'Resume refund'
                        : 'Payment details'
                    }
                    onPress={() => open(opened === o.id ? undefined : o.id)}
                  />
                  {opened === o.id && <OrderActions order={o} refresh={refresh} />}
                </>
              )}
            </View>
          ))}
        </>
      )}
    </Page>
  );
}

function OrderActions({ order, refresh }: { order: Order; refresh: () => void }) {
  const [confirm, ask] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, report] = useState('');
  async function cancel() {
    setBusy(true);
    report('');
    try {
      await request('/orders/' + order.id + '/cancel', 'POST');
      ask(false);
    } catch (e) {
      report(problem(e));
    } finally {
      setBusy(false);
      refresh();
    }
  }
  if (order.status === 'PENDING_PAYMENT' && confirm)
    return (
      <View style={s.group}>
        <Text style={s.body}>Cancel this order and release its reserved items?</Text>
        {!!error && <Text style={s.error}>{error}</Text>}
        <Button label="Confirm cancellation" kind="danger" disabled={busy} onPress={cancel} />
        <Button label="Keep order" kind="plain" disabled={busy} onPress={() => ask(false)} />
      </View>
    );
  return <PaymentPanel order={order} refresh={refresh} cancel={() => ask(true)} />;
}
