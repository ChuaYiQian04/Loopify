import { useState } from 'react';
import { Pressable, Text, View, RefreshControl } from 'react-native';
import { Trash2, ShoppingBag } from 'lucide-react-native';
import { money, request, problem } from '../api';
import { useSession, useResource } from '../session';
import { Button, Page, Photo, s, IconButton, State, Gate, Empty } from '../components/ui';
import { openListing } from '../components/Products';
import { navigation } from '../navigation';
import type { Line } from '../purchase';
export default function Cart() {
  const { user } = useSession();
  const { data, error, loading, refresh } = useResource<Line[]>(user ? '/cart' : null);
  const [busy, set] = useState(false);
  const [issue, report] = useState('');
  async function remove(id: number) {
    set(true);
    report('');
    try {
      await request('/cart/' + id, 'DELETE');
      refresh();
    } catch (e) {
      report(problem(e));
    } finally {
      set(false);
    }
  }
  return (
    <Page
      footer={
        !!user &&
        !!data?.length && (
          <>
            <View style={s.between}>
              <Text style={s.strong}>Subtotal</Text>
              <Text style={s.amount}>
                {money(data.reduce((sum, l) => sum + (l.available ? l.price : 0), 0))}
              </Text>
            </View>
            <Button
              label="Checkout"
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
          Shopping cart
        </Text>
        {!!data?.length && (
          <Text style={s.sectionLabel}>
            {data.length} {data.length === 1 ? 'item' : 'items'}
          </Text>
        )}
      </View>
      {!user ? (
        <Gate icon={ShoppingBag} title="Log in to view your cart." />
      ) : !data ? (
        <State error={error} refresh={refresh} />
      ) : !data.length ? (
        <Empty title="Your cart is empty." icon={ShoppingBag}>
          <Button
            label="Explore listings"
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
                  {line.available && !!line.offerId && <Text style={s.link}>Agreed price</Text>}
                  <Text style={s.amount}>{line.available ? money(line.price) : 'Unavailable'}</Text>
                </View>
              </Pressable>
              <IconButton
                label={'Remove ' + line.title}
                onPress={() => remove(line.listingId)}
                icon={Trash2}
                disabled={busy || loading}
              />
            </View>
          ))}
          {!!issue && <Text style={s.error}>{issue}</Text>}
        </>
      )}
    </Page>
  );
}
