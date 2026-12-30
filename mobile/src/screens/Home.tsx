import { useT } from '../i18n';
import { useCatalogue } from '../hooks/useMarketplace';
import { hero } from '../images';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Image, StyleSheet, useWindowDimensions } from 'react-native';
import { navigation } from '../navigation';
import { Plus, MessagesSquare, Bell, Search, ArrowRight } from 'lucide-react-native';
import { useLive } from '../live';
import { useSession } from '../session';
import { Page, s, color, Button, State, Brand, font, IconButton } from '../components/ui';
import { Products } from '../components/Products';

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center' },
  dot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 9,
    height: 9,
    borderWidth: 1,
    borderColor: color.white,
    borderRadius: 6,
    backgroundColor: color.error,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    rowGap: 4,
  },
  cover: {
    marginHorizontal: -18,
    backgroundColor: '#D9B690',
    // Match the original secondhand.webp so the whole scene fits at any width.
    aspectRatio: 1672 / 941,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photo: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  narrow: { fontSize: 25, lineHeight: 27 },
  headline: {
    marginLeft: 18,
    marginBottom: 14,
    fontFamily: font.display,
    fontSize: 31,
    letterSpacing: -1,
    lineHeight: 32,
    color: '#241D12',
  },
  search: {
    marginHorizontal: 0,
    marginTop: -38,
    minHeight: 48,
    backgroundColor: color.white,
    paddingHorizontal: 16,
    borderRadius: 25,
    borderWidth: 1,
    borderColor: color.line,
  },
  categories: { borderBottomWidth: 1, borderColor: color.line },
  categoryList: { gap: 24 },
  chip: { justifyContent: 'center', minHeight: 46 },
  shelf: { gap: 10 },
  all: { minHeight: 44, gap: 6 },
});
function explore(category = '', popular = false) {
  navigation.navigate('Tabs', {
    screen: 'Explore',
    params: { category, popular, start: Date.now() },
  });
}
export default function Home() {
  const t = useT();
  const { width } = useWindowDimensions();
  const { user } = useSession();
  const { unread } = useLive();
  const { data, error, loading, refresh } = useCatalogue();
  return (
    <Page refreshControl={<RefreshControl refreshing={!!data && loading} onRefresh={refresh} />}>
      <View style={styles.header}>
        <Brand />
        <View style={styles.actions}>
          {user && (
            <>
              <IconButton
                label={t('Inbox')}
                icon={MessagesSquare}
                onPress={() => navigation.navigate('Inbox')}
              />
              <View>
                <IconButton
                  label={unread ? t('Alerts, ') + unread + t(' unread') : t('Alerts')}
                  icon={Bell}
                  onPress={() => navigation.navigate('Notifications')}
                />
                {unread > 0 && <View pointerEvents="none" style={styles.dot} />}
              </View>
            </>
          )}
          <Button
            compact
            icon={Plus}
            label={t('Sell')}
            onPress={() => navigation.navigate('MyListings', { create: true })}
          />
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Explore')}
        onPress={() => explore()}
        style={({ pressed }) => [styles.cover, pressed && s.pressed]}
      >
        <Image source={hero} style={styles.photo} resizeMode="cover" />
        <Text maxFontSizeMultiplier={1.12} style={[styles.headline, width < 375 && styles.narrow]}>
          {t('Preloved\nfinds in\nMalaysia.')}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => explore()}
        style={({ pressed }) => [s.row, styles.search, pressed && s.pressed]}
      >
        <Search size={19} color={color.green} />
        <Text style={s.muted}>{t('Search listings')}</Text>
      </Pressable>
      {!data ? (
        <State error={error} refresh={refresh} />
      ) : (
        <>
          <View style={styles.categories}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryList}
            >
              {[
                { name: 'All items', slug: '' },
                { name: 'Most viewed', slug: '', popular: true },
                ...data.categories,
              ].map((category) => (
                <Pressable
                  key={category.slug || category.name}
                  accessibilityRole="button"
                  onPress={() =>
                    explore(category.slug, 'popular' in category && category.popular === true)
                  }
                  style={({ pressed }) => [styles.chip, pressed && s.pressed]}
                >
                  <Text style={s.strong}>{t(category.name)}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
          <View style={styles.shelf}>
            <View style={s.between}>
              <Text style={s.heading}>{t('Recently listed')}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => explore()}
                style={({ pressed }) => [styles.all, s.row, pressed && s.pressed]}
              >
                <Text style={s.link}>{t('View all')}</Text>
                <ArrowRight size={16} color={color.green} />
              </Pressable>
            </View>
            {data.items.length ? (
              <Products editorial items={data.items} />
            ) : (
              <Text style={s.body}>{t('No listings yet. Pull down to refresh.')}</Text>
            )}
          </View>
        </>
      )}
    </Page>
  );
}
