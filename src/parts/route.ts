// The screen comes from the part of the address after #. No router package.
export type Route =
  | { screen: 'today' }
  | { screen: 'map'; objective?: string }
  | { screen: 'subject'; subject: string }

export function readRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
  if (parts[0] === 'map') return parts[1] ? { screen: 'map', objective: parts[1] } : { screen: 'map' }
  if (parts[0] === 'subject' && parts[1]) return { screen: 'subject', subject: parts[1] }
  return { screen: 'today' }
}

export function routeHash(route: Route): string {
  if (route.screen === 'map') return route.objective ? `#/map/${encodeURIComponent(route.objective)}` : '#/map'
  if (route.screen === 'subject') return `#/subject/${encodeURIComponent(route.subject)}`
  return '#/today'
}
