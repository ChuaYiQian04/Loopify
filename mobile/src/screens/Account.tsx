import { useLive } from '../live';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Image } from 'react-native';
import { navigation } from '../navigation';
import {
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
import { Page, s, Button, Gate } from '../components/ui';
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
          <View style={s.line} />
          <Button
            kind="secondary"
            icon={Bell}
            label={unread ? 'Notifications (' + unread + ')' : 'Notifications'}
            onPress={() => navigation.navigate('Notifications')}
          />
          <Button
            kind="secondary"
            icon={ReceiptText}
            label="My orders"
            onPress={() => navigation.navigate('Orders')}
          />
          <Button
            kind="secondary"
            icon={MessagesSquare}
            label="Messages"
            onPress={() => navigation.navigate('Inbox')}
          />
          <Button
            kind="secondary"
            icon={Tag}
            label="My listings"
            onPress={() => navigation.navigate('MyListings')}
          />
          <Button
            kind="secondary"
            icon={MapPin}
            label="Delivery addresses"
            onPress={() => navigation.navigate('Addresses')}
          />
          <Button
            kind="secondary"
            icon={Heart}
            label="Favourites"
            onPress={() => navigation.navigate('Tabs', { screen: 'Favourites' })}
          />
          <Button
            kind="secondary"
            icon={ShoppingBag}
            label="Shopping cart"
            onPress={() => navigation.navigate('Tabs', { screen: 'Cart' })}
          />
          <Button
            kind="secondary"
            label="Account settings"
            icon={Settings}
            onPress={() => navigation.navigate('Settings')}
          />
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
