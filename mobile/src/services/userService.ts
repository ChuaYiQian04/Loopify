import { request } from '../api/client';
import type {
  Address,
  AddressInput,
  Profile,
  BlockedUser,
  LoginMethods,
  Report,
} from '../types/user';
const addresses = '/users/me/addresses';
const blocks = '/users/me/blocks';
export type BlockTarget = { userId: number } | { conversationId: number };
export const userService = {
  profile: () => request<Profile>('/users/me'),
  updateProfile: (form: FormData) => request<Profile>('/users/me', 'PUT', form),
  methods: () => request<LoginMethods>('/users/me/login-methods'),
  addresses: () => request<Address[]>(addresses),
  saveAddress: ({ address, input }: { address?: Address; input: AddressInput }) =>
    address
      ? request<void>(addresses + '/' + address.id, 'PUT', {
          ...input,
          updatedAt: address.updatedAt,
        })
      : request<void>(addresses, 'POST', input),
  deleteAddress: (address: Address) =>
    request<void>(
      addresses + '/' + address.id + '?updatedAt=' + encodeURIComponent(address.updatedAt),
      'DELETE',
    ),
  blocks: () => request<BlockedUser[]>(blocks),
  blocked: (id: number) => request<boolean>(blocks + '/' + id),
  setBlock: ({ target, block }: { target: BlockTarget; block: boolean }) =>
    request<void>(
      'userId' in target
        ? blocks + '/' + target.userId
        : '/conversations/' + target.conversationId + '/block',
      block ? 'PUT' : 'DELETE',
    ),
  reports: () => request<Report[]>('/reports'),
  report: (
    body: ({ userId: number } | { listingId: number }) & { reason: string; details: string },
  ) => request<void>('/reports', 'POST', body),
};
