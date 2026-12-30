import { useT } from '../i18n';
import { useCart, useRemoveCartItem } from '../hooks/usePurchase';
import { Pressable, Text, View, RefreshControl } from 'react-native';
import { Trash2, ShoppingBag } from 'lucide-react-native';
import { money } from '../format';
import { useSession } from '../session';
import { Button, Page, Photo, s, IconButton, State, Gate, Empty } from '../components/ui';
import { openListing } from '../components/Products';
import { navigation } from '../navigation';
export default function Cart() {
  const t = useT();
  const { user } = useSession();
  const { data, error, loading, refresh } = useCart();
  const { busy, error: issue, submit: remove } = useRemoveCartItem();
  return (
    <Page
      footer={
        !!user &&
        !!data?.length && (
          <>
            <View style={s.between}>
              <Text style={s.strong}>{t('Subtotal')}</Text>
              <Text style={s.amount}>
                {money(data.reduce((sum, l) => sum + (l.available ? l.price : 0), 0))}
              </Text>
            </View>
            <Button
              label={t('Checkout')}
              disabled={busy || loading || !data.some((line) => line.available)}
              onPress={() => navigation.navigate('Checkout')}
            />
          </>
        )
      }
      refreshControl={<RefreshControl refreshing={!!data && loading} onRefresh={refresh} />}
    >
      <View style={s.tabHeading}>
        <Text accessibilityRole="header" style={s.title}>
          {t('Shopping cart')}
        </Text>
        {!!data?.length && (
          <Text style={s.sectionLabel}>
            {data.length} {data.length === 1 ? t('item') : t('items')}
          </Text>
        )}
      </View>
      {!user ? (
        <Gate icon={ShoppingBag} title={t('Log in to view your cart.')} />
      ) : !data ? (
        <State error={error} refresh={refresh} />
      ) : !data.length ? (
        <Empty title={t('Your cart is empty.')} icon={ShoppingBag}>
          <Button
            label={t('Explore listings')}
            onPress={() => navigation.navigate('Tabs', { screen: 'Explore' })}
          />
        </Empty>
      ) : (
        <>
          {data.map((line) => (
            <View key={line.listingId} style={[s.row, s.ruleRow]}>
              <Pressable
                accessibilityRole="button"
                disabled={!line.available}
                style={[s.row, s.grow]}
                onPress={() => openListing(line.listingId)}
              >
                <Photo title={line.title} image={line.image} style={s.cartPhoto} />
                <View style={[s.grow, s.fieldGroup]}>
                  <Text style={s.strong}>{line.title}</Text>
                  <Text style={s.muted}>{line.seller}</Text>
                  {line.available && !!line.offerId && (
                    <Text style={s.link}>{t('Agreed price')}</Text>
                  )}
                  <Text style={s.amount}>
                    {line.available ? money(line.price) : t('Unavailable')}
                  </Text>
                </View>
              </Pressable>
              <IconButton
                label={t('Remove ') + line.title}
                onPress={() => remove(line.listingId)}
                icon={Trash2}
                disabled={busy || loading}
              />
            </View>
          ))}
          {!!issue && <Text style={s.error}>{t(issue)}</Text>}
        </>
      )}
    </Page>
  );
}
