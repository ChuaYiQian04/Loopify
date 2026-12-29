import { createNavigationContainerRef, type NavigatorScreenParams } from '@react-navigation/native';
export type TabRoutes = {
  Home: undefined;
  Explore: { category?: string; popular?: boolean; recent?: boolean; start: number } | undefined;
  Favourites: undefined;
  Cart: undefined;
  Account: undefined;
};
export type Routes = {
  Tabs: NavigatorScreenParams<TabRoutes> | undefined;
  Settings: undefined;
  Report: { listingId: number; title: string } | { userId: number; title: string };
  Reset: undefined;
  Help: undefined;
  Policies: undefined;
  Notifications: undefined;
  Seller: { id: number };
  Checkout: undefined;
  Orders: { placed: number[]; sales?: boolean } | undefined;
  Inbox: undefined;
  Conversation: { id: number };
  Login: undefined;
  EditProfile: undefined;
  MyListings: { create?: boolean } | undefined;
  Addresses: undefined;
  Listing: { id: number };
};
export const navigation = createNavigationContainerRef<Routes>();
