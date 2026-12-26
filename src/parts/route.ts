// The screen comes from the part of the address after #. No router package.
// setup is a step of a new objective, on Today. It's in the address so that a phone's Back button goes one step back.
export type SetupStep = 1 | 2 | 3
export type Route =
  | { screen: 'today'; setup?: SetupStep }
  | { screen: 'map'; objective?: string }
  | { screen: 'subject'; subject: string }

export function readRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
  if (parts[0] === 'map') return parts[1] ? { screen: 'map', objective: parts[1] } : { screen: 'map' }
  if (parts[0] === 'subject' && parts[1]) return { screen: 'subject', subject: parts[1] }
  if (parts[0] === 'today' && parts[1] === 'new') return { screen: 'today', setup: parts[2] === '2' ? 2 : parts[2] === '3' ? 3 : 1 }
  return { screen: 'today' }
}

export function routeHash(route: Route): string {
  if (route.screen === 'map') return route.objective ? `#/map/${encodeURIComponent(route.objective)}` : '#/map'
  if (route.screen === 'subject') return `#/subject/${encodeURIComponent(route.subject)}`
  if (route.setup) return route.setup === 1 ? '#/today/new' : `#/today/new/${route.setup}`
  return '#/today'
}
