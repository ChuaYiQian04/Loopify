export type CategoryEntry = {
  id: number
  parentId: number | null
  name: string
  slug: string
  active: boolean
  available: boolean
  version: number
}
export type OwnedListing = {
  id: number
  title: string
  description: string
  categoryId: number
  condition: string
  price: number
  city: string
  stateRegion: string
  courier: boolean
  pickup: boolean
  courierFee: number
  images: string[]
  version: number
  status: 'ACTIVE' | 'INACTIVE' | 'DRAFT' | 'RESERVED' | 'SOLD'
  hidden: boolean
}

export function orderedCategories(rows: CategoryEntry[]) {
  return rows
    .filter((c) => !c.parentId)
    .flatMap((parent) => [parent, ...rows.filter((c) => c.parentId === parent.id)])
}
