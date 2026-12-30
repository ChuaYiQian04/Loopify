import { useT } from '../i18n';
import { useCatalogue, useListingActions } from '../hooks/useMarketplace';
import { ShareLink } from '../components/ShareLink';
import { SimilarItems } from '../components/SimilarItems';
import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from '@react-navigation/native-stack';
import type { Routes } from '../navigation';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ChevronRight, MessageCircle, MapPin, Truck, ShoppingBag } from 'lucide-react-native';
import { money } from '../format';
import { type Listing } from '../types/listing';
import { useSession } from '../session';
import { Initial, Page, State, s, color, Button } from '../components/ui';
import { Gallery } from '../components/Gallery';
import { Favourite } from '../components/Products';

export default function Detail({ route }: NativeStackScreenProps<Routes, 'Listing'>) {
  const t = useT();
  const { id } = route.params;
  const { data, error, refresh } = useCatalogue({ listing: id });
  const item = data?.items.find((i) => i.id === id);
  return !data || !item ? (
    <Page back title={t('Listing')}>
      {!data ? (
        <State error={error} refresh={refresh} />
      ) : (
        <Text style={s.body}>{t('This listing is no longer available.')}</Text>
      )}
    </Page>
  ) : (
    <DetailBody key={id} item={item} />
  );
}
function DetailBody({ item }: { item: Listing }) {
  const t = useT();
  const navigation = useNavigation<NativeStackNavigationProp<Routes, 'Listing'>>();
  const { user } = useSession();
  const { photos, own, busy, error, start, add: addToCart, viewError } = useListingActions(item);
  const { width, fontScale } = useWindowDimensions();
  const showIcons = width / fontScale >= 390;
  function chat() {
    if (!user) return navigation.navigate('Login');
    start((id) => {
      if (navigation.isFocused()) navigation.navigate('Conversation', { id });
    });
  }
  function add() {
    if (!user) return navigation.navigate('Login');
    addToCart(() => navigation.popTo('Tabs', { screen: 'Cart' }));
  }
  return (
    <Page
      back
      title={t('Listing')}
      action={<Favourite item={item} />}
      footer={
        !own && (
          <>
            {!!error && (
              <Text accessibilityRole="alert" style={s.error}>
                {t(error)}
              </Text>
            )}
            <View style={s.row}>
              <View style={s.grow}>
                <Button
                  label={t('Message seller')}
                  icon={showIcons ? MessageCircle : undefined}
                  kind="secondary"
                  disabled={busy}
                  onPress={chat}
                />
              </View>
              <View style={s.grow}>
                <Button
                  label={t('Add to cart')}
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
        {item.views > 0 && (
          <Text style={s.muted}>
            {item.views} {item.views === 1 ? t('view') : t('views')} {t('by signed-in shoppers')}
          </Text>
        )}
        {!!viewError && <Text style={s.error}>{t('Could not save your viewing history.')}</Text>}
        <ShareLink kind="listing" id={item.id} title={item.title}>
          <Text style={[s.amount, s.grow]}>{money(item.price)}</Text>
        </ShareLink>
      </View>
      <View style={s.row}>
        <Text style={s.status}>{t(item.condition)}</Text>
        <MapPin size={16} color={color.muted} />
        <Text style={[s.muted, s.grow]}>
          {item.city}, {item.stateRegion}
        </Text>
      </View>
      <View style={s.section}>
        <Text style={s.sectionLabel}>{t('About this item')}</Text>
        <Text style={s.body}>{item.details}</Text>
      </View>
      <View style={s.section}>
        <Text style={s.sectionLabel}>{t('Delivery options')}</Text>
        {item.courier && (
          <View style={s.row}>
            <Truck size={19} color={color.green} />
            <Text style={s.body}>
              {t('Courier ·')} {money(item.courierFee)}
            </Text>
          </View>
        )}
        {item.pickup && (
          <View style={s.row}>
            <MapPin size={19} color={color.green} />
            <Text style={s.body}>{t('Free self-pickup')}</Text>
          </View>
        )}
      </View>
      <View style={s.line} />
      <Pressable
        style={({ pressed }) => [s.row, pressed && s.pressed]}
        accessibilityRole="button"
        accessibilityLabel={t('View seller profile')}
        onPress={() => navigation.navigate('Seller', { id: item.sellerId })}
      >
        <Initial name={item.seller} />
        <View style={[s.grow, s.fieldGroup]}>
          <Text style={s.strong}>
            {t('Listed by')} {item.seller}
          </Text>
          <Text style={s.link}>{t('View seller profile')}</Text>
        </View>
        <ChevronRight color={color.muted} size={18} />
      </Pressable>
      {!own && (
        <Button
          kind="plain"
          label={t('Report listing')}
          onPress={() => navigation.navigate('Report', { listingId: item.id, title: item.title })}
        />
      )}
      {item.categorySlug ? <SimilarItems id={item.id} category={item.categorySlug} /> : null}
    </Page>
  );
}
