import { LanguagePicker } from '../components/LanguagePicker';
import { useT } from '../i18n';
import { useAccountSession } from '../hooks/useAccountSession';
import { MenuRow } from '../components/MenuRow';
import { useLive } from '../live';
import { Text, View, Image, StyleSheet } from 'react-native';
import { navigation } from '../navigation';
import {
  Settings,
  Bell,
  BookOpen,
  CircleHelp,
  Clock3,
  ReceiptText,
  MessagesSquare,
  Tag,
  Heart,
  ShoppingBag,
  LogOut,
  MapPin,
  UserRoundPen,
} from 'lucide-react-native';
import { media } from '../api/client';
import { Page, s, Initial, IconButton, Button, Gate, color } from '../components/ui';
const styles = StyleSheet.create({
  group: { borderTopColor: color.line, borderTopWidth: 1 },
});
export default function Account() {
  const t = useT();
  const { unread } = useLive();
  const { user, busy, error, leave } = useAccountSession();
  const recent = (
    <MenuRow
      icon={Clock3}
      label={t('Recently viewed')}
      onPress={() =>
        navigation.navigate('Tabs', {
          screen: 'Explore',
          params: { recent: true, start: Date.now() },
        })
      }
    />
  );
  const resources = (
    <>
      <LanguagePicker />
      <View style={s.line} />
      <MenuRow
        icon={CircleHelp}
        label={t('Help Centre')}
        onPress={() => navigation.navigate('Help')}
      />
      <View style={s.line} />
      <MenuRow
        icon={BookOpen}
        label={t('Terms and privacy')}
        onPress={() => navigation.navigate('Policies')}
      />
    </>
  );
  return (
    <Page>
      <View style={s.tabHeading}>
        <Text accessibilityRole="header" style={s.title}>
          {t('Account')}
        </Text>
        {user && (
          <IconButton
            icon={Settings}
            label={t('Open settings')}
            onPress={() => navigation.navigate('Settings')}
          />
        )}
      </View>
      {user ? (
        <>
          <View style={[s.row, s.ruleRow]}>
            {user.avatar ? (
              <Image source={{ uri: media(user.avatar, 'avatars') }} style={s.avatar} />
            ) : (
              <Initial name={user.displayName} />
            )}
            <View style={[s.grow, s.fieldGroup]}>
              <Text style={s.heading}>{user.displayName}</Text>
              <Text style={s.muted}>{user.email}</Text>
            </View>
            <IconButton
              icon={UserRoundPen}
              label={t('Edit profile')}
              onPress={() => navigation.navigate('EditProfile')}
            />
          </View>
          {!!user.bio && <Text style={s.body}>{user.bio}</Text>}

          <View style={s.compact}>
            <Text style={s.sectionLabel} accessibilityRole="header">
              {t('Activity')}
            </Text>
            <View style={styles.group}>
              <MenuRow
                icon={Bell}
                label={t('Notifications')}
                count={unread}
                onPress={() => navigation.navigate('Notifications')}
              />
              <View style={s.line} />
              <MenuRow
                icon={MessagesSquare}
                label={t('Messages')}
                onPress={() => navigation.navigate('Inbox')}
              />
              <View style={s.line} />
              <MenuRow
                icon={ReceiptText}
                label={t('My orders')}
                onPress={() => navigation.navigate('Orders')}
              />
            </View>
          </View>
          <View style={s.group}>
            <Text style={s.sectionLabel} accessibilityRole="header">
              {t('Marketplace')}
            </Text>
            <View style={styles.group}>
              <MenuRow
                icon={Tag}
                label={t('My listings')}
                onPress={() => navigation.navigate('MyListings')}
              />
              <View style={s.line} />
              <MenuRow
                icon={Heart}
                label={t('Favourites')}
                onPress={() => navigation.navigate('Tabs', { screen: 'Favourites' })}
              />
              <View style={s.line} />
              {recent}
              <View style={s.line} />
              <MenuRow
                icon={ShoppingBag}
                label={t('Shopping cart')}
                onPress={() => navigation.navigate('Tabs', { screen: 'Cart' })}
              />
            </View>
          </View>
          <View style={s.group}>
            <Text style={s.sectionLabel} accessibilityRole="header">
              {t('Preferences')}
            </Text>
            <View style={styles.group}>
              <MenuRow
                icon={MapPin}
                label={t('Delivery addresses')}
                onPress={() => navigation.navigate('Addresses')}
              />
              <View style={s.line} />
              <MenuRow
                icon={Settings}
                label={t('Account settings')}
                onPress={() => navigation.navigate('Settings')}
              />
              <View style={s.line} />
              {resources}
            </View>
          </View>
          <View style={s.section}>
            <Button
              kind="plain"
              disabled={busy}
              icon={LogOut}
              label={t('Log out')}
              onPress={leave}
            />
          </View>
        </>
      ) : (
        <>
          <Gate title={t('Log in or create an account to save listings and use your cart.')} />
          {recent}
          <View style={s.line} />
          {resources}
        </>
      )}
      {!!error && !user && <Text style={s.error}>{t(error)}</Text>}
    </Page>
  );
}
