import { BookOpen, Camera, Headphones, Shirt, Sofa, Bike, Tag, type LucideIcon } from 'lucide-react'

const icons: Record<string, LucideIcon> = {
  electronics: Headphones,
  fashion: Shirt,
  'home-living': Sofa,
  books: BookOpen,
  'sports-outdoors': Bike,
  hobbies: Camera,
}

export function CategoryIcon({ slug }: { slug: string }) {
  const Icon = Object.hasOwn(icons, slug) ? icons[slug] : Tag
  return <Icon aria-hidden="true" />
}
