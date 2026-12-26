import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppContext, type AppState } from './parts/context'
import { readRoute, routeHash, type Route } from './parts/route'
import { syncPacks } from './rules/apply'
import { dayOf } from './rules/days'
import type { Kinds, Pack, World } from './rules/types'
import { MapScreen } from './screens/MapScreen'
import { SubjectScreen } from './screens/SubjectScreen'
import { Today } from './screens/Today'
import { keepData } from './storage/keep'
import { Store } from './storage/store'

export interface AppProps {
  packs: Pack[]
  kinds: Kinds
  clock?: () => Date
  dbName?: string
  updateReady?: boolean
  onUpdate?: () => void
}

const realClock = () => new Date()

export function App({ packs, kinds, clock = realClock, dbName, updateReady = false, onUpdate }: AppProps) {
  const [store, setStore] = useState<Store | null>(null)
  const [world, setWorld] = useState<World | null>(null)
  const worldRef = useRef<World | null>(null)
  const [route, setRoute] = useState<Route>(() => readRoute(window.location.hash))

  useEffect(() => {
    let live = true
    Store.open(clock, dbName).then((s) => {
      const synced = syncPacks(s.world, s.newId, packs)
      s.save(synced)
      worldRef.current = synced
      if (live) {
        setStore(s)
        setWorld(synced)
      }
    })
    return () => { live = false }
  }, [clock, dbName, packs])

  useEffect(() => {
    const onHash = () => setRoute(readRoute(window.location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = useCallback((r: Route) => {
    const hash = routeHash(r)
    if (window.location.hash !== hash) window.location.hash = hash
    setRoute(r)
    window.scrollTo?.(0, 0)
  }, [])

  const today = world ? dayOf(clock()) : ''
  const app = useMemo<AppState | null>(() => {
    if (!store || !world) return null
    return {
      world, store, go, now: clock, updateReady,
      ctx: { packs, kinds, today },
      applyUpdate: () => onUpdate?.(),
      update: (fn) => {
        const next = keepData(fn(worldRef.current as World, store.newId))
        worldRef.current = next
        store.save(next)
        setWorld(next)
        return next
      },
      replace: (w) => {
        worldRef.current = w
        setWorld(w)
      },
    }
  }, [store, world, go, clock, updateReady, packs, kinds, today, onUpdate])

  if (!app) return <main className="app"><p>Opening your study map.</p></main>
  const subjectOk = route.screen === 'subject' && Boolean(world?.records[route.subject])
  return (
    <AppContext.Provider value={app}>
      <div className="app">
        <main>
          {route.screen === 'map' ? <MapScreen objective={route.objective} /> : null}
          {route.screen === 'subject' && subjectOk ? <SubjectScreen key={route.subject} id={route.subject} /> : null}
          {route.screen === 'today' || (route.screen === 'subject' && !subjectOk) ? <Today /> : null}
        </main>
        <nav className="bar" aria-label="Screens">
          <button type="button" aria-current={route.screen === 'today' ? 'page' : undefined} onClick={() => go({ screen: 'today' })}>Today</button>
          <button type="button" aria-current={route.screen === 'map' ? 'page' : undefined} onClick={() => go({ screen: 'map' })}>Map</button>
        </nav>
      </div>
    </AppContext.Provider>
  )
}
