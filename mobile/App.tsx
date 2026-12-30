import { useT } from './src/i18n';
import { QueryProvider } from './src/api/QueryProvider';
import { StyleSheet, StatusBar, View, Pressable, useWindowDimensions } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  createBottomTabNavigator,
  type BottomTabBarButtonProps,
} from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { House, Search, Heart, ShoppingBag, UserRound } from 'lucide-react-native';
import { navigation, type Routes, type TabRoutes } from './src/navigation';
import { SessionProvider } from './src/session';
import { Button, State, s, color, font } from './src/components/ui';
import Home from './src/screens/Home';
import Explore from './src/screens/Explore';
import Favourites from './src/screens/Favourites';
import Cart from './src/screens/Cart';
import Account from './src/screens/Account';
import Listing from './src/screens/Listing';
import Login from './src/screens/Login';
import EditProfile from './src/screens/EditProfile';
import MyListings from './src/screens/MyListings';
import Settings from './src/screens/Settings';
import Report from './src/screens/Report';
import Reset from './src/screens/Reset';
import Help from './src/screens/Help';
import Policies from './src/screens/Policies';
import Notifications from './src/screens/Notifications';
import Seller from './src/screens/Seller';
import Checkout from './src/screens/Checkout';
import Orders from './src/screens/Orders';
import Inbox from './src/screens/Inbox';
import Conversation from './src/screens/Conversation';
import Addresses from './src/screens/Addresses';

const Stack = createNativeStackNavigator<Routes>();
const Tab = createBottomTabNavigator<TabRoutes>();
const icons = {
  Home: House,
  Explore: Search,
  Favourites: Heart,
  Cart: ShoppingBag,
  Account: UserRound,
};

const navStyles = StyleSheet.create({
  marker: {
    position: 'absolute',
    height: 3,
    top: -5,
    width: 26,
    borderRadius: 2,
    backgroundColor: color.green,
  },
});
// React Navigation injects a borderless Android ripple into its default tab button.
function TabButton({
  style,
  children,
  onPress,
  onLongPress,
  testID,
  role,
  'aria-label': label,
  'aria-selected': selected,
  accessibilityLargeContentTitle,
  accessibilityShowsLargeContentViewer,
}: BottomTabBarButtonProps) {
  return (
    <Pressable
      style={style}
      role={role}
      aria-label={label}
      aria-selected={selected}
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityLargeContentTitle={accessibilityLargeContentTitle}
      accessibilityShowsLargeContentViewer={accessibilityShowsLargeContentViewer}
    >
      {selected && <View pointerEvents="none" style={navStyles.marker} />}
      {children}
    </Pressable>
  );
}
function tabIcon(Icon: typeof House) {
  return function IconRenderer({ color: tint, focused }: { color: string; focused: boolean }) {
    return (
      <Icon
        color={tint}
        size={23}
        strokeWidth={focused ? 2.45 : 1.7}
        fill={focused ? color.wash : 'transparent'}
      />
    );
  };
}
function renderFailure(message: string, retry: () => void, clear: () => void) {
  return (
    <View style={[s.screen, s.center]}>
      <State error={message} refresh={retry} />
      <Button kind="plain" label="Sign out on this device" onPress={clear} />
    </View>
  );
}
function MainTabs() {
  const t = useT();
  const { width } = useWindowDimensions();
  const paddingBottom = Math.max(8, useSafeAreaInsets().bottom);
  return (
    <Tab.Navigator
      screenOptions={({ route }) => {
        const Icon = icons[route.name];
        return {
          headerShown: false,
          tabBarButton: TabButton,
          tabBarActiveTintColor: color.green,
          tabBarInactiveTintColor: color.muted,
          tabBarHideOnKeyboard: true,
          tabBarStyle: {
            elevation: 0,
            backgroundColor: color.white,
            paddingTop: 4,
            borderTopColor: color.line,
            height: 62 + paddingBottom,
            paddingBottom,
          },
          tabBarLabel: t(width < 360 && route.name === 'Favourites' ? 'Saved' : route.name),
          tabBarAccessibilityLabel: t(route.name),
          tabBarLabelPosition: 'below-icon',
          tabBarLabelStyle: { fontFamily: font.medium, fontSize: 11, marginTop: 2 },
          tabBarIcon: tabIcon(Icon),
        };
      }}
    >
      <Tab.Screen name="Home" component={Home} />
      <Tab.Screen name="Explore" component={Explore} />
      <Tab.Screen name="Favourites" component={Favourites} />
      <Tab.Screen name="Cart" component={Cart} />
      <Tab.Screen name="Account" component={Account} />
    </Tab.Navigator>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <QueryProvider>
        <SessionProvider
          loading={
            <View style={[s.screen, s.center]}>
              <State refresh={() => {}} />
            </View>
          }
          failure={renderFailure}
        >
          <NavigationContainer ref={navigation}>
            <Stack.Navigator
              screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.paper } }}
            >
              <Stack.Screen name="Tabs" component={MainTabs} />
              <Stack.Screen name="Listing" component={Listing} />
              <Stack.Screen name="Login" component={Login} />
              <Stack.Screen name="EditProfile" component={EditProfile} />
              <Stack.Screen name="MyListings" component={MyListings} />
              <Stack.Screen name="Settings" component={Settings} />
              <Stack.Screen name="Report" component={Report} />
              <Stack.Screen name="Reset" component={Reset} />
              <Stack.Screen name="Help" component={Help} />
              <Stack.Screen name="Policies" component={Policies} />
              <Stack.Screen name="Notifications" component={Notifications} />
              <Stack.Screen name="Seller" component={Seller} />
              <Stack.Screen name="Checkout" component={Checkout} />
              <Stack.Screen name="Orders" component={Orders} />
              <Stack.Screen name="Inbox" component={Inbox} />
              <Stack.Screen name="Conversation" component={Conversation} />
              <Stack.Screen name="Addresses" component={Addresses} />
            </Stack.Navigator>
          </NavigationContainer>
        </SessionProvider>
      </QueryProvider>
    </SafeAreaProvider>
  );
}
