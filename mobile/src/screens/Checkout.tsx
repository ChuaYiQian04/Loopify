import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { Routes } from '../navigation';
import { navigation } from '../navigation';
import { useSession, useResource } from '../session';
import { money, request } from '../api';
import { requestKey } from '../format';
import { accountError, stale } from '../account';
import { groupCart, type Choice, type Line, type Group, type Order } from '../purchase';
import type { Address } from './Addresses';
import { Button, Page, Gate, s, Field, State } from '../components/ui';
import { Option, Summary } from '../components/PurchaseSummary';

export default function Checkout() {
  const { user } = useSession();
  return user ? (
    <Basket key={user.id} />
  ) : (
    <Page back>
      <Gate title="Log in to check out." />
    </Page>
  );
}

function Basket() {
  const nav = useNavigation<NativeStackNavigationProp<Routes, 'Checkout'>>();
  const cart = useResource<Line[]>('/cart');
  const book = useResource<Address[]>('/users/me/addresses');
  const [excluded, exclude] = useState<number[]>([]);
  const [choices, choose] = useState<Record<number, Choice>>({});
  const [review, show] = useState(false);
  const [error, report] = useState('');
  const [busy, setBusy] = useState(false);
  const retry = useRef<{ payload: string; key: string } | null>(null);
  function reload() {
    cart.refresh();
    book.refresh();
    show(false);
  }
  if (!cart.data || !book.data)
    return (
      <Page back>
        <State error={cart.error || book.error} refresh={reload} />
      </Page>
    );
  const groups = groupCart(cart.data, excluded, choices, book.data);
  const selected = groups.filter((g) => g.selected.length);
  const lines = selected.flatMap((g) => g.selected);
  const ready =
    lines.length > 0 &&
    lines.length <= 50 &&
    selected.every((g) => g.ready) &&
    !cart.loading &&
    !book.loading;
  const subtotal = selected.reduce((sum, g) => sum + Math.round(g.subtotal * 100), 0) / 100;
  const shipping = selected.reduce((sum, g) => sum + Math.round(g.shipping * 100), 0) / 100;
  async function submit() {
    if (!ready || busy) return;
    const body = {
      items: lines.map(({ listingId, price, version, offerId }) => ({
        listingId,
        price,
        version,
        offerId,
      })),
      deliveries: selected.map((g) => g.delivery),
    };
    const payload = JSON.stringify(body);
    if (retry.current?.payload !== payload) retry.current = { payload, key: requestKey() };
    setBusy(true);
    report('');
    try {
      const orders = await request<Order[]>('/checkout', 'POST', {
        ...body,
        key: retry.current.key,
      });
      if (nav.isFocused()) nav.replace('Orders', { placed: orders.map((o) => o.id) });
    } catch (e) {
      if (stale(e)) {
        report('Your cart or delivery details changed. Check the updated items before ordering.');
        reload();
      } else report(accountError(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page
      key={review ? 'review' : 'edit'}
      back
      title={review ? 'Review order' : 'Checkout'}
      onBack={() => {
        if (!busy) {
          if (review) show(false);
          else nav.goBack();
        }
      }}
    >
      <View style={s.row}>
        <Text style={review ? s.muted : s.status}>1 Items and delivery</Text>
        <View style={[s.grow, s.line]} />
        <Text style={review ? s.status : s.muted}>2 Review</Text>
      </View>
      {review && (
        <Text style={s.body}>
          Each seller receives a separate order. Pay each order within 15 minutes to keep your
          reservation.
        </Text>
      )}
      {(review ? selected : groups).map((g) => (
        <View key={g.sellerId} style={s.group}>
          <Text style={s.sectionLabel}>Seller</Text>
          <Text style={s.heading}>{g.items[0].seller}</Text>
          {review ? (
            <>
              {g.selected.map((i) => (
                <View key={i.listingId} style={s.between}>
                  <Text style={[s.body, s.grow]}>{i.title}</Text>
                  <Text style={s.strong}>{money(i.price)}</Text>
                </View>
              ))}
              <Text style={s.muted}>
                {g.method === 'COURIER' && g.address
                  ? 'Courier · ' + formatAddress(g.address)
                  : 'Self-pickup · ' + g.delivery.pickupLocation}
              </Text>
              <Text style={s.link}>Order total · {money(g.subtotal + g.shipping)}</Text>
            </>
          ) : (
            <>
              {g.items.map((i) => (
                <Option
                  key={i.listingId}
                  label={i.title}
                  multiple
                  selected={g.selected.includes(i)}
                  disabled={!i.available}
                  detail={
                    i.available
                      ? (i.offerId ? 'Agreed price · ' : '') + money(i.price)
                      : 'Unavailable'
                  }
                  onPress={() =>
                    exclude((old) =>
                      old.includes(i.listingId)
                        ? old.filter((id) => id !== i.listingId)
                        : [...old, i.listingId],
                    )
                  }
                />
              ))}
              {!!g.selected.length && (
                <Delivery
                  group={g}
                  addresses={book.data ?? []}
                  change={(patch) =>
                    choose({ ...choices, [g.sellerId]: { ...g.choice, ...patch } })
                  }
                />
              )}
            </>
          )}
          <View style={s.line} />
        </View>
      ))}
      {!lines.length ? (
        <Text style={s.muted}>Select an available item to check out.</Text>
      ) : (
        <Summary subtotal={subtotal} shipping={shipping} />
      )}
      {lines.length > 50 && <Text style={s.error}>Select up to 50 items per checkout.</Text>}
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      {review ? (
        <Button
          label={
            busy
              ? 'Placing orders…'
              : selected.length === 1
              ? 'Place order'
              : 'Place ' + selected.length + ' orders'
          }
          disabled={!ready || busy}
          onPress={submit}
        />
      ) : (
        <Button
          label="Review order"
          disabled={!ready}
          onPress={() => {
            report('');
            show(true);
          }}
        />
      )}
    </Page>
  );
}

function formatAddress(a: Address) {
  return [
    a.recipientName,
    a.phone,
    a.line1,
    a.line2,
    a.postalCode + ' ' + a.city,
    a.stateRegion,
    a.countryCode,
  ]
    .filter(Boolean)
    .join(', ');
}
function Delivery({
  group: g,
  addresses,
  change,
}: {
  group: Group;
  addresses: Address[];
  change: (patch: Choice) => void;
}) {
  if (!g.method)
    return (
      <Text style={s.error}>
        These items have no delivery method in common. Check them out separately.
      </Text>
    );
  return (
    <>
      <Text style={s.sectionLabel}>Delivery method</Text>
      {g.courier && (
        <Option
          label="Courier"
          detail={money(g.fee) + ' per order'}
          selected={g.method === 'COURIER'}
          onPress={() => change({ method: 'COURIER' })}
        />
      )}
      {g.pickup && (
        <Option
          label="Self-pickup"
          detail="Free"
          selected={g.method === 'SELF_PICKUP'}
          onPress={() => change({ method: 'SELF_PICKUP' })}
        />
      )}
      {g.method === 'COURIER' ? (
        <>
          <Text style={s.strong}>Deliver to</Text>
          {addresses.map((a) => (
            <Option
              key={a.id}
              label={a.label}
              detail={formatAddress(a)}
              selected={g.address?.id === a.id}
              onPress={() => change({ addressId: a.id })}
            />
          ))}
          <Button
            kind="plain"
            label={addresses.length ? 'Manage addresses' : 'Add delivery address'}
            onPress={() => navigation.navigate('Addresses')}
          />
        </>
      ) : (
        <Field
          label="Agreed pickup location"
          maxLength={500}
          value={g.choice.location ?? ''}
          onChangeText={(location) => change({ location })}
        />
      )}
    </>
  );
}
