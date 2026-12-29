export type Profile = {
  id: number
  displayName: string
  email: string
  roles: string[]
  phone: string | null
  bio: string | null
  avatar: string | null
  version: number
}
export type Address = {
  id: number
  label: string
  recipientName: string
  phone: string
  line1: string
  line2: string | null
  city: string
  stateRegion: string
  postalCode: string
  countryCode: string
  updatedAt: string
}
