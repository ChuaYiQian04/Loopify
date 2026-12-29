export type Listing = {
  id: number
  title: string
  details: string
  price: number
  city: string
  stateRegion: string
  courier: boolean
  courierFee: number
  pickup: boolean
  condition: string
  sellerId: number
  sellerBio: string | null
  seller: string
  avatar: string | null
  createdAt: string
  image: string | null
  categorySlug: string
  views: number
  saved: boolean
}
export type Category = { slug: string; name: string; count: number; cover: string | null }
export type SellerSummary = {
  id: number
  name: string
  bio: string | null
  avatar: string | null
  joined: string
  active: number
  sold: number
}
export type Catalogue = {
  sellerProfile?: SellerSummary
  items: Listing[]
  total: number
  pages: number
  page: number
  savedCount: number
  categories: Category[]
  cities: string[]
  conditions: string[]
}
