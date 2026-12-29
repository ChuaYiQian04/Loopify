import type { Listing } from './types/listing';
export type Category = { id: number; parentId: number | null; name: string };
export const conditions = {
  BRAND_NEW: 'Brand new',
  LIKE_NEW: 'Like new',
  GOOD: 'Good',
  FAIR: 'Fair',
  POOR: 'Poor',
};
export const statuses = {
  ACTIVE: 'Published',
  DRAFT: 'Draft',
  INACTIVE: 'Paused',
  SOLD: 'Sold',
  RESERVED: 'Reserved',
};
export type OwnedListing = Pick<
  Listing,
  | 'id'
  | 'title'
  | 'condition'
  | 'price'
  | 'city'
  | 'stateRegion'
  | 'courier'
  | 'pickup'
  | 'courierFee'
> & {
  description: string;
  categoryId: number;
  images: string[];
  version: number;
  status: keyof typeof statuses;
  hidden: boolean;
};
export function validAmount(value: string) {
  return /^\d{1,10}(\.\d{1,2})?$/.test(value.trim());
}
