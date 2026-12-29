import type { Review } from '../purchase';
export type Listing = {
  id: number;
  title: string;
  price: number;
  condition: string;
  categorySlug?: string;
  city: string;
  stateRegion: string;
  seller: string;
  sellerId: number;
  avatar: string | null;
  image: string | null;
  saved: boolean;
  details: string;
  courier: boolean;
  courierFee: number;
  pickup: boolean;
  views: number;
};
export type Catalogue = {
  items: Listing[];
  pages: number;
  page: number;
  total: number;
  categories: { name: string; slug: string; cover: string | null }[];
  cities: string[];
  conditions: string[];
};
export type Seller = {
  name: string;
  avatar: string | null;
  bio: string | null;
  joined: string;
  active: number;
  sold: number;
};
export type Ratings = {
  count: number;
  average: number | null;
  recent: (Review & { reviewer: string })[];
};
