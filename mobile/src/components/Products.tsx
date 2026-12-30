import { useT } from '../i18n';
import { useFavourite } from '../hooks/useMarketplace';
import { StackActions } from '@react-navigation/native';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { navigation } from '../navigation';
import { Heart, MapPin } from 'lucide-react-native';
import { money } from '../format';
import { type Listing } from '../types/listing';
import { useSession } from '../session';
import { Button, IconButton, Photo, s, color } from './ui';

export function Favourite({ item, floating = false }: { floating?: boolean; item: Listing }) {
  const t = useT();
  const { user } = useSession();
  const { busy, error, submit } = useFavourite();
  function toggle() {
    if (!user) return navigation.navigate('Login');
    submit({ id: item.id, saved: item.saved });
  }
  return (
    <View>
      {user?.id !== item.sellerId && (
        <IconButton
          icon={Heart}
          floating={floating}
          label={(item.saved ? t('Unsave ') : t('Save ')) + item.title}
          disabled={busy}
          filled={item.saved}
          onPress={toggle}
        />
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {t(error)}
        </Text>
      )}
    </View>
  );
}
export function openListing(id: number) {
  navigation.dispatch(StackActions.push('Listing', { id }));
}
const styles = StyleSheet.create({
  lead: { width: '100%', gap: 10 },
  leadPhoto: { aspectRatio: 1.32, borderRadius: 12 },
  caption: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: 7 },
  location: { gap: 4, flexDirection: 'row', alignItems: 'center' },
});
export function Products({
  items,
  list = false,
  editorial = false,
}: {
  items: Listing[];
  list?: boolean;
  editorial?: boolean;
}) {
  const t = useT();
  return (
    <View style={list ? s.group : s.grid}>
      {items.map((item, index) => {
        const lead = editorial && index === 0;
        return (
          <View key={item.id} style={lead ? styles.lead : list ? [s.listItem, s.ruleRow] : s.card}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.title + ', ' + money(item.price)}
              onPress={() => openListing(item.id)}
              style={({ pressed }) => [
                list ? [s.listItem, s.grow] : s.cardBody,
                pressed && s.pressed,
              ]}
            >
              <Photo
                image={item.image}
                title={item.title}
                style={lead ? styles.leadPhoto : list ? s.listPhoto : s.gridPhoto}
              />
              <View style={[s.cardBody, list && s.grow]}>
                <View style={lead ? styles.caption : s.cardBody}>
                  <Text
                    style={lead ? [s.heading, s.grow] : [s.strong, s.productTitle]}
                    numberOfLines={2}
                  >
                    {item.title}
                  </Text>
                  <Text style={lead ? s.amount : [s.link, s.price]}>{money(item.price)}</Text>
                </View>
                <Text style={s.muted} numberOfLines={1}>
                  {t(item.condition)} · {item.seller}
                </Text>
                <View style={styles.location}>
                  <MapPin size={13} color={color.muted} />
                  <Text style={[s.muted, s.grow]} numberOfLines={1}>
                    {item.city}
                  </Text>
                </View>
              </View>
            </Pressable>
            <View style={!list && s.heart}>
              <Favourite floating={!list} item={item} />
            </View>
          </View>
        );
      })}
    </View>
  );
}
export function Pagination({
  page,
  pages,
  change,
}: {
  page: number;
  pages: number;
  change: (n: number) => void;
}) {
  const t = useT();
  if (pages <= 1 && page <= 1) return null;
  return (
    <View style={s.between}>
      <Button
        label={t('Previous')}
        kind="plain"
        disabled={page <= 1}
        onPress={() => change(page - 1)}
      />
      <Text style={s.muted}>
        {page} / {Math.max(page, pages)}
      </Text>
      <Button
        label={t('Next')}
        kind="plain"
        disabled={page >= pages}
        onPress={() => change(page + 1)}
      />
    </View>
  );
}
