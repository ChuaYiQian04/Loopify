import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from '@react-navigation/native-stack';
import type { Routes } from '../navigation';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { MessageCircle, MapPin, Truck, ShoppingBag } from 'lucide-react-native';
import { money, problem, request, type Catalogue, type Listing } from '../api';
import { useSession, useResource } from '../session';
import { Page, State, s, Photo, color, Button } from '../components/ui';
import { Favourite } from '../components/Products';

export default function Detail({ route }: NativeStackScreenProps<Routes, 'Listing'>) {
  const { id } = route.params;
  const { data, error, refresh } = useResource<Catalogue>('/listings?listing=' + id);
  const item = data?.items.find((i) => i.id === id);
  return (
    <Page back>
      {!data ? (
        <State error={error} refresh={refresh} />
      ) : !item ? (
        <Text style={s.body}>This listing is no longer available.</Text>
      ) : (
        <DetailBody key={id} item={item} refresh={refresh} />
      )}
    </Page>
  );
}
function DetailBody({ item, refresh }: { item: Listing; refresh: () => void }) {
  const navigation = useNavigation<NativeStackNavigationProp<Routes, 'Listing'>>();
  const { user } = useSession();
  const photos = useResource<string[]>('/listings/' + item.id + '/photos');
  const [selected, select] = useState<string>();
  const [busy, set] = useState(false);
  const [error, report] = useState('');
  const own = user?.id === item.sellerId;
  const listingId = item.id;
  useEffect(() => {
    if (user && !own) request('/listings/' + listingId + '/views', 'POST').catch(() => {});
  }, [listingId, user, own]);
  async function chat() {
    if (!user) return navigation.navigate('Login');
    set(true);
    report('');
    try {
      const id = await request<number>('/listings/' + item.id + '/conversation', 'POST');
      if (navigation.isFocused()) navigation.navigate('Conversation', { id });
    } catch (e) {
      report(problem(e));
    } finally {
      set(false);
    }
  }
  async function add() {
    if (!user) return navigation.navigate('Login');
    set(true);
    report('');
    try {
      await request('/cart/' + item.id, 'PUT');
      navigation.popTo('Tabs', { screen: 'Cart' });
    } catch (e) {
      report(problem(e));
    } finally {
      set(false);
    }
  }
  return (
    <>
      <Photo image={selected ?? item.image} title={item.title} />
      {photos.error ? (
        <State error={photos.error} refresh={photos.refresh} />
      ) : (
        photos.data &&
        photos.data.length > 1 && (
          <ScrollView horizontal contentContainerStyle={s.compact}>
            {photos.data.map((image, index) => (
              <Pressable
                key={image}
                accessibilityRole="button"
                accessibilityLabel={'View photo ' + (index + 1)}
                onPress={() => select(image)}
              >
                <Photo
                  image={image}
                  title={item.title}
                  style={image === (selected ?? item.image) ? s.selectedPhoto : s.thumbnail}
                />
              </Pressable>
            ))}
          </ScrollView>
        )
      )}
      <View style={s.between}>
        <View style={s.grow}>
          <Text style={s.title}>{money(item.price)}</Text>
          <Text style={s.heading}>{item.title}</Text>
        </View>
        <Favourite item={item} refresh={refresh} />
      </View>
      <Text style={s.muted}>
        {item.condition} · {item.city}, {item.stateRegion}
      </Text>
      {!own && <Button label="Add to cart" icon={ShoppingBag} disabled={busy} onPress={add} />}
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      {!own && (
        <Button
          label="Message seller"
          icon={MessageCircle}
          kind="secondary"
          disabled={busy}
          onPress={chat}
        />
      )}
      <Text style={s.body}>{item.details}</Text>
      {!own && (
        <Button
          kind="plain"
          label="Report listing"
          onPress={() => navigation.navigate('Report', { listingId: item.id, title: item.title })}
        />
      )}
      <View style={s.line} />
      {item.courier && (
        <View style={s.row}>
          <Truck size={19} color={color.green} />
          <Text style={s.body}>Courier · {money(item.courierFee)}</Text>
        </View>
      )}
      {item.pickup && (
        <View style={s.row}>
          <MapPin size={19} color={color.green} />
          <Text style={s.body}>Free self-pickup</Text>
        </View>
      )}
      <View style={s.line} />
      <Text style={s.strong}>Listed by {item.seller}</Text>
      <Button
        kind="secondary"
        label="View seller profile"
        onPress={() => navigation.navigate('Seller', { id: item.sellerId })}
      />
    </>
  );
}
