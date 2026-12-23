import { routes } from '@/data/explore-lookups.json'

export function getGameActivityRouteForId(id: string) {
  if (!Object.hasOwn(routes, id)) return null
  return routes[id as keyof typeof routes]
}
