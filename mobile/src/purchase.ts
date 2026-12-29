import type { Listing } from './types/listing';
import type { Address } from './types/user';

export type Line = Pick<
  Listing,
  'title' | 'sellerId' | 'seller' | 'image' | 'price' | 'courier' | 'pickup' | 'courierFee'
> & {
  listingId: number;
  offerId: number | null;
  version: number;
  available: boolean;
};
type Method = 'COURIER' | 'SELF_PICKUP';
export type Choice = { method?: Method; addressId?: number; location?: string };
export type Delivery = {
  status: 'PREPARING' | 'SHIPPED' | 'READY_FOR_PICKUP' | 'DELIVERED' | 'COLLECTED' | 'CANCELLED';
  courier: string | null;
  tracking: string | null;
  shippedAt: string | null;
  readyAt: string | null;
  confirmedAt: string | null;
};
export type Review = { rating: number; comment: string | null; createdAt: string };
export type Order = {
  reviewed: boolean;
  myReview: Review | null;
  receivedReview: Review | null;
  delivery: Delivery | null;
  paidAt: string | null;
  id: number;
  seller: string;
  buyer: string;
  status: string;
  method: Method;
  destination: string | null;
  recipient: string | null;
  phone: string | null;
  subtotal: number;
  shipping: number;
  total: number;
  due: string;
  placedAt: string;
  items: { title: string; price: number }[];
};
export const methods = {
  SIMULATED_CARD: 'Card',
  SIMULATED_BANK: 'Online banking',
  SIMULATED_WALLET: 'Wallet',
};
export type PaymentMethod = keyof typeof methods;
export type Attempt = {
  reference: string;
  method: PaymentMethod;
  amount: number;
  status: 'INITIATED' | 'FAILED' | 'SUCCEEDED' | 'CANCELLED';
  refund: 'NONE' | 'PENDING' | 'SUCCEEDED' | 'FAILED';
  createdAt: string;
  processedAt: string | null;
  refundedAt: string | null;
};

export function groupCart(
  lines: Line[],
  excluded: number[],
  choices: Record<number, Choice>,
  addresses: Address[],
) {
  const sellers = new Map<number, Line[]>();
  for (const line of lines) {
    if (!sellers.has(line.sellerId)) sellers.set(line.sellerId, []);
    sellers.get(line.sellerId)!.push(line);
  }
  return Array.from(sellers, ([sellerId, items]) => {
    const choice = choices[sellerId] ?? {};
    const selected = items.filter((i) => i.available && !excluded.includes(i.listingId));
    const courier = selected.every((i) => i.courier);
    const pickup = selected.every((i) => i.pickup);
    const fee = Math.max(0, ...selected.map((i) => i.courierFee));
    const method =
      courier && pickup
        ? choice.method ?? 'COURIER'
        : courier
        ? 'COURIER'
        : pickup
        ? 'SELF_PICKUP'
        : undefined;
    const address =
      choice.addressId === undefined
        ? addresses[0]
        : addresses.find((a) => a.id === choice.addressId);
    const location = choice.location?.trim();
    const delivery =
      method === 'COURIER'
        ? { sellerId, method, addressId: address?.id, addressUpdatedAt: address?.updatedAt }
        : { sellerId, method, pickupLocation: location };
    const shipping = method === 'COURIER' ? fee : 0;
    const subtotal = selected.reduce((sum, i) => sum + Math.round(i.price * 100), 0) / 100;
    const ready = method === 'COURIER' ? !!address : !!method && !!location;
    return {
      sellerId,
      items,
      selected,
      choice,
      method,
      delivery,
      courier,
      pickup,
      fee,
      address,
      subtotal,
      shipping,
      ready,
    };
  });
}
export type Group = ReturnType<typeof groupCart>[number];
