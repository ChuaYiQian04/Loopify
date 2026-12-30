import { useT } from '../i18n';
import { useBasket } from '../hooks/useBasket';
import { Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { Routes } from '../navigation';
import { navigation } from '../navigation';
import { useSession } from '../session';
import { money } from '../format';
import { type Choice, type Group } from '../purchase';
import type { Address } from '../types/user';
import { Button, Page, Gate, s, Field, State } from '../components/ui';
import { Option, Summary } from '../components/PurchaseSummary';

export default function Checkout() {
  const t = useT();
  const { user } = useSession();
  return user ? (
    <Basket key={user.id} />
  ) : (
    <Page back>
      <Gate title={t('Log in to check out.')} />
    </Page>
  );
}

function Basket() {
  const t = useT();
  const nav = useNavigation<NativeStackNavigationProp<Routes, 'Checkout'>>();
  const {
    cart,
    book,
    busy,
    exclude,
    choices,
    choose,
    review,
    show,
    error,
    report,
    reload,
    groups,
    selected,
    lines,
    ready,
    subtotal,
    shipping,
    submit,
  } = useBasket((ids) => {
    if (nav.isFocused()) nav.replace('Orders', { placed: ids });
  });
  if (!cart.data || !book.data)
    return (
      <Page back>
        <State error={cart.error || book.error} refresh={reload} />
      </Page>
    );
  return (
    <Page
      key={review ? 'review' : 'edit'}
      back
      title={review ? t('Review order') : t('Checkout')}
      onBack={() => {
        if (!busy) {
          if (review) show(false);
          else nav.goBack();
        }
      }}
    >
      <View style={s.row}>
        <Text style={review ? s.muted : s.status}>{t('1 Items and delivery')}</Text>
        <View style={[s.grow, s.line]} />
        <Text style={review ? s.status : s.muted}>{t('2 Review')}</Text>
      </View>
      {review && (
        <Text style={s.body}>
          {t(
            'Each seller receives a separate order. Pay each order within 15 minutes to keep your reservation.',
          )}
        </Text>
      )}
      {(review ? selected : groups).map((g) => (
        <View key={g.sellerId} style={s.group}>
          <Text style={s.sectionLabel}>{t('Seller')}</Text>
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
                  ? t('Courier · ') + formatAddress(g.address)
                  : t('Self-pickup · ') + g.delivery.pickupLocation}
              </Text>
              <Text style={s.link}>
                {t('Order total ·')} {money(g.subtotal + g.shipping)}
              </Text>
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
                      ? (i.offerId ? t('Agreed price · ') : '') + money(i.price)
                      : t('Unavailable')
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
        <Text style={s.muted}>{t('Select an available item to check out.')}</Text>
      ) : (
        <Summary subtotal={subtotal} shipping={shipping} />
      )}
      {lines.length > 50 && <Text style={s.error}>{t('Select up to 50 items per checkout.')}</Text>}
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {t(error)}
        </Text>
      )}
      {review ? (
        <Button
          label={
            busy
              ? t('Placing orders…')
              : selected.length === 1
              ? t('Place order')
              : t('Place ') + selected.length + t(' orders')
          }
          disabled={!ready || busy}
          onPress={submit}
        />
      ) : (
        <Button
          label={t('Review order')}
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
  const t = useT();
  if (!g.method)
    return (
      <Text style={s.error}>
        {t('These items have no delivery method in common. Check them out separately.')}
      </Text>
    );
  return (
    <>
      <Text style={s.sectionLabel}>{t('Delivery method')}</Text>
      {g.courier && (
        <Option
          label={t('Courier')}
          detail={money(g.fee) + t(' per order')}
          selected={g.method === 'COURIER'}
          onPress={() => change({ method: 'COURIER' })}
        />
      )}
      {g.pickup && (
        <Option
          label={t('Self-pickup')}
          detail={t('Free')}
          selected={g.method === 'SELF_PICKUP'}
          onPress={() => change({ method: 'SELF_PICKUP' })}
        />
      )}
      {g.method === 'COURIER' ? (
        <>
          <Text style={s.strong}>{t('Deliver to')}</Text>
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
            label={addresses.length ? t('Manage addresses') : t('Add delivery address')}
            onPress={() => navigation.navigate('Addresses')}
          />
        </>
      ) : (
        <Field
          label={t('Agreed pickup location')}
          maxLength={500}
          value={g.choice.location ?? ''}
          onChangeText={(location) => change({ location })}
        />
      )}
    </>
  );
}
