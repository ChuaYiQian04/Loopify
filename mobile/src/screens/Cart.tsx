import { useState } from 'react';
import { Pressable, Text, View, RefreshControl } from 'react-native';
import { Trash2 } from 'lucide-react-native';
import { type Listing, money, request, problem } from '../api';
import { useSession, useResource } from '../session';
import { Page, Photo, s, IconButton, State, Gate } from '../components/ui';
import { openListing } from '../components/Products';
type Line = Pick<Listing, 'title' | 'seller' | 'image' | 'price'> & {
  offerId: number | null;
  listingId: number;
  available: boolean;
};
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
    <Page refreshControl={<RefreshControl refreshing={!!data && loading} onRefresh={refresh} />}>
      <Text style={s.title}>Shopping cart</Text>
      {!user ? (
        <Gate title="Log in to view your cart." />
      ) : !data ? (
        <State error={error} refresh={refresh} />
      ) : !data.length ? (
        <Text style={s.body}>Your cart is empty.</Text>
      ) : (
        <>
          {data.map((line) => (
            <View key={line.listingId} style={s.row}>
              <Pressable
                accessibilityRole="button"
                disabled={!line.available}
                style={[s.row, s.grow]}
                onPress={() => openListing(line.listingId)}
              >
                <Photo title={line.title} image={line.image} style={s.cartPhoto} />
                <View style={s.grow}>
                  <Text style={s.strong}>{line.title}</Text>
                  <Text style={s.muted}>{line.seller}</Text>
                  {line.available && !!line.offerId && <Text style={s.link}>Agreed price</Text>}
                  <Text style={s.body}>{line.available ? money(line.price) : 'Unavailable'}</Text>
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
          <View style={s.line} />
          <View style={s.between}>
            <Text style={s.strong}>Subtotal</Text>
            <Text style={s.heading}>
              {money(data.reduce((sum, l) => sum + (l.available ? l.price : 0), 0))}
            </Text>
          </View>
          <Text style={s.muted}>
            Continue checkout on the Loopify website using the same account. Delivery is calculated
            there.
          </Text>
        </>
      )}
    </Page>
  );
}
