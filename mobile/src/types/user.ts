export type Profile = {
  phone: string | null;
  version: number;
  id: number;
  displayName: string;
  email: string;
  bio: string | null;
  avatar: string | null;
};
export type Login = { email: string; password: string } | { credential: string };

export type AddressInput = {
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  stateRegion: string;
  postalCode: string;
  countryCode: string;
};
export type Address = Omit<AddressInput, 'line2'> & {
  id: number;
  updatedAt: string;
  line2: string | null;
};
export type LoginMethods = { googleLinked: boolean; hasPassword: boolean };
export type Providers = { webClientId: string; androidEnabled: boolean; iosClientId: string };
export type SecurityMode = 'password' | 'set-password' | 'delete' | 'connect' | 'disconnect';
export type SecurityInput = {
  mode: SecurityMode;
  current: string;
  password?: string;
  credential?: string;
  confirmation: string;
};
export type BlockedUser = { id: number; name: string };
export type Report = { id: number; target: string; status: string; createdAt: string };
