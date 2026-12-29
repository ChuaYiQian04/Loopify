import { ShareLink } from '../components/ShareLink';
import { SimilarItems } from '../components/SimilarItems';
import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from '@react-navigation/native-stack';
import type { Routes } from '../navigation';
import { useEffect, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ChevronRight, MessageCircle, MapPin, Truck, ShoppingBag } from 'lucide-react-native';
import { money, problem, request, type Catalogue, type Listing } from '../api';
import { useSession, useResource } from '../session';
import { Initial, Page, State, s, color, Button } from '../components/ui';
import { Gallery } from '../components/Gallery';
import { Favourite } from '../components/Products';

export default function Detail({ route }: NativeStackScreenProps<Routes, 'Listing'>) {
  const { id } = route.params;
  const { data, error, refresh } = useResource<Catalogue>('/listings?listing=' + id);
  const item = data?.items.find((i) => i.id === id);
  return !data || !item ? (
    <Page back title="Listing">
      {!data ? (
        <State error={error} refresh={refresh} />
      ) : (
        <Text style={s.body}>This listing is no longer available.</Text>
      )}
    </Page>
  ) : (
    <DetailBody key={id} item={item} refresh={refresh} />
  );
}
function DetailBody({ item, refresh }: { item: Listing; refresh: () => void }) {
  const navigation = useNavigation<NativeStackNavigationProp<Routes, 'Listing'>>();
  const { user } = useSession();
  const photos = useResource<string[]>('/listings/' + item.id + '/photos');

  const [busy, set] = useState(false);
  const [error, report] = useState('');
  const { width, fontScale } = useWindowDimensions();
  const showIcons = width / fontScale >= 390;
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
    <Page
      back
      title="Listing"
      action={<Favourite item={item} refresh={refresh} />}
      footer={
        !own && (
          <>
            {!!error && (
              <Text accessibilityRole="alert" style={s.error}>
                {error}
              </Text>
            )}
            <View style={s.row}>
              <View style={s.grow}>
                <Button
                  label="Message seller"
                  icon={showIcons ? MessageCircle : undefined}
                  kind="secondary"
                  disabled={busy}
                  onPress={chat}
                />
              </View>
              <View style={s.grow}>
                <Button
                  label="Add to cart"
                  icon={showIcons ? ShoppingBag : undefined}
                  disabled={busy}
                  onPress={add}
                />
              </View>
            </View>
          </>
        )
      }
    >
      <Gallery images={photos.data} cover={item.image} title={item.title} />
      {!!photos.error && <State error={photos.error} refresh={photos.refresh} />}
      <View style={s.fieldGroup}>
        <Text style={s.title}>{item.title}</Text>
        <ShareLink kind="listing" id={item.id} title={item.title}>
          <Text style={[s.amount, s.grow]}>{money(item.price)}</Text>
        </ShareLink>
      </View>
      <View style={s.row}>
        <Text style={s.status}>{item.condition}</Text>
        <MapPin size={16} color={color.muted} />
        <Text style={[s.muted, s.grow]}>
          {item.city}, {item.stateRegion}
        </Text>
      </View>
      <View style={s.section}>
        <Text style={s.sectionLabel}>About this item</Text>
        <Text style={s.body}>{item.details}</Text>
      </View>
      <View style={s.section}>
        <Text style={s.sectionLabel}>Delivery options</Text>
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
      </View>
      <View style={s.line} />
      <Pressable
        style={({ pressed }) => [s.row, pressed && s.pressed]}
        accessibilityRole="button"
        accessibilityLabel="View seller profile"
        onPress={() => navigation.navigate('Seller', { id: item.sellerId })}
      >
        <Initial name={item.seller} />
        <View style={[s.grow, s.fieldGroup]}>
          <Text style={s.strong}>Listed by {item.seller}</Text>
          <Text style={s.link}>View seller profile</Text>
        </View>
        <ChevronRight color={color.muted} size={18} />
      </Pressable>
      {!own && (
        <Button
          kind="plain"
          label="Report listing"
          onPress={() => navigation.navigate('Report', { listingId: item.id, title: item.title })}
        />
      )}
      {item.categorySlug ? <SimilarItems id={item.id} category={item.categorySlug} /> : null}
    </Page>
  );
}
