import { useLive } from '../live';
import { useState } from 'react';
import { Text, View, Image, Pressable, StyleSheet } from 'react-native';
import { navigation } from '../navigation';
import {
  ChevronRight,
  type LucideIcon,
  Settings,
  Bell,
  ReceiptText,
  MessagesSquare,
  Tag,
  Heart,
  ShoppingBag,
  LogOut,
  MapPin,
  UserRoundPen,
} from 'lucide-react-native';
import { media } from '../api';
import { useSession } from '../session';
import { Page, s, Button, Gate, color } from '../components/ui';
const styles = StyleSheet.create({
  group: {
    backgroundColor: 'white',
    borderRadius: 20,
    paddingHorizontal: 14,
    borderColor: color.line,
    borderWidth: 1,
  },
  row: { minHeight: 54, paddingVertical: 8 },
  badge: {
    borderRadius: 16,
    paddingHorizontal: 9,
    paddingVertical: 4,
    backgroundColor: color.wash,
  },
});
function Row({
  icon: Icon,
  label,
  onPress,
  count = 0,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  count?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count ? label + ' (' + count + ')' : label}
      onPress={onPress}
      style={({ pressed }) => [s.row, styles.row, pressed && s.pressed]}
    >
      <Icon color={color.green} size={20} />
      <Text style={[s.body, s.grow]}>{label}</Text>
      {count > 0 && <Text style={[s.link, styles.badge]}>{count}</Text>}
      <ChevronRight size={17} color={color.muted} />
    </Pressable>
  );
}
export default function Account() {
  const { unread } = useLive();
  const { user, signOut } = useSession();
  const [busy, set] = useState(false);
  const [error, report] = useState('');
  async function leave() {
    set(true);
    report('');
    try {
      await signOut();
    } catch {
      report('Could not confirm sign-out with the server.');
    } finally {
      set(false);
    }
  }
  return (
    <Page>
      <Text style={s.title}>Account</Text>
      {user ? (
        <>
          <View style={s.row}>
            {user.avatar && (
              <Image source={{ uri: media(user.avatar, 'avatars') }} style={s.avatar} />
            )}
            <View style={s.grow}>
              <Text style={s.heading}>{user.displayName}</Text>
              <Text style={s.muted}>{user.email}</Text>
            </View>
          </View>
          {!!user.bio && <Text style={s.body}>{user.bio}</Text>}
          <Button
            kind="primary"
            icon={UserRoundPen}
            label="Edit profile"
            onPress={() => navigation.navigate('EditProfile')}
          />
          <View style={s.group}>
            <Text style={s.strong} accessibilityRole="header">
              Activity
            </Text>
            <View style={styles.group}>
              <Row
                icon={Bell}
                label="Notifications"
                count={unread}
                onPress={() => navigation.navigate('Notifications')}
              />
              <View style={s.line} />
              <Row
                icon={MessagesSquare}
                label="Messages"
                onPress={() => navigation.navigate('Inbox')}
              />
              <View style={s.line} />
              <Row
                icon={ReceiptText}
                label="My orders"
                onPress={() => navigation.navigate('Orders')}
              />
            </View>
          </View>
          <View style={s.group}>
            <Text style={s.strong} accessibilityRole="header">
              Marketplace
            </Text>
            <View style={styles.group}>
              <Row
                icon={Tag}
                label="My listings"
                onPress={() => navigation.navigate('MyListings')}
              />
              <View style={s.line} />
              <Row
                icon={Heart}
                label="Favourites"
                onPress={() => navigation.navigate('Tabs', { screen: 'Favourites' })}
              />
              <View style={s.line} />
              <Row
                icon={ShoppingBag}
                label="Shopping cart"
                onPress={() => navigation.navigate('Tabs', { screen: 'Cart' })}
              />
            </View>
          </View>
          <View style={styles.group}>
            <Row
              icon={MapPin}
              label="Delivery addresses"
              onPress={() => navigation.navigate('Addresses')}
            />
            <View style={s.line} />
            <Row
              icon={Settings}
              label="Account settings"
              onPress={() => navigation.navigate('Settings')}
            />
          </View>
          <Button kind="plain" disabled={busy} icon={LogOut} label="Log out" onPress={leave} />
        </>
      ) : (
        <Gate title="Log in or create an account to save listings and use your cart." />
      )}
      <Button
        label="Terms and privacy"
        kind="plain"
        onPress={() => navigation.navigate('Policies')}
      />
      {!!error && !user && <Text style={s.error}>{error}</Text>}
    </Page>
  );
}
