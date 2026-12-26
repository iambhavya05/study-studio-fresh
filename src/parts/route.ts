// The screen comes from the part of the address after #. No router package.
// setup is a step of a new objective, on Today. It's in the address so that a phone's Back button goes one step back.
export type SetupStep = 1 | 2 | 3
/** What's open on Practice. It's in the address too, so Back closes it. */
export type PracticeView = 'add' | 'paper'
const VIEWS: string[] = ['add', 'paper']
export type Route =
  | { screen: 'today'; setup?: SetupStep }
  /** split: the file whose pieces are being set. read: the piece that's open. */
  | { screen: 'map'; objective?: string; split?: string; read?: string }
  | { screen: 'subject'; subject: string; read?: string }
  | { screen: 'practice'; objective?: string; view?: PracticeView }
  | { screen: 'set'; set: string }
  | { screen: 'mistakes' }

export function readRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
  if (parts[0] === 'map' && parts[1] === 'split' && parts[2]) return { screen: 'map', split: parts[2] }
  if (parts[0] === 'map' && parts[1] === 'read' && parts[2]) return { screen: 'map', read: parts[2] }
  if (parts[0] === 'map') return parts[1] ? { screen: 'map', objective: parts[1] } : { screen: 'map' }
  if (parts[0] === 'subject' && parts[1]) return { screen: 'subject', subject: parts[1], ...(parts[2] === 'read' && parts[3] ? { read: parts[3] } : {}) }
  if (parts[0] === 'mistakes') return { screen: 'mistakes' }
  if (parts[0] === 'practice' && parts[1] === 'set' && parts[2]) return { screen: 'set', set: parts[2] }
  if (parts[0] === 'practice') {
    const view = VIEWS.includes(parts[2]) ? parts[2] as PracticeView : undefined
    return { screen: 'practice', objective: parts[1], view }
  }
  if (parts[0] === 'today' && parts[1] === 'new') return { screen: 'today', setup: parts[2] === '2' ? 2 : parts[2] === '3' ? 3 : 1 }
  return { screen: 'today' }
}

export function routeHash(route: Route): string {
  if (route.screen === 'map' && route.split) return `#/map/split/${encodeURIComponent(route.split)}`
  if (route.screen === 'map' && route.read) return `#/map/read/${encodeURIComponent(route.read)}`
  if (route.screen === 'map') return route.objective ? `#/map/${encodeURIComponent(route.objective)}` : '#/map'
  if (route.screen === 'subject') return `#/subject/${encodeURIComponent(route.subject)}${route.read ? `/read/${encodeURIComponent(route.read)}` : ''}`
  if (route.screen === 'mistakes') return '#/mistakes'
  if (route.screen === 'set') return `#/practice/set/${encodeURIComponent(route.set)}`
  if (route.screen === 'practice') return ['#/practice', route.objective && encodeURIComponent(route.objective), route.objective && route.view].filter(Boolean).join('/')
  if (route.setup) return route.setup === 1 ? '#/today/new' : `#/today/new/${route.setup}`
  return '#/today'
}
