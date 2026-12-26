import { useCallback, useEffect, useMemo, useState } from 'react'
import { AppContext, type AppState } from './parts/context'
import type { OpenBook } from './parts/pdf/book'
import { openBook } from './parts/pdf/open'
import { Shelf } from './parts/pdf/shelf'
import { readRoute, routeHash, type Route } from './parts/route'
import { useSetClock } from './parts/useSetClock'
import { Reader } from './parts/books/Reader'
import { Split } from './parts/books/split/Split'
import { Trouble, type AppTrouble } from './parts/Trouble'
import { syncPacks } from './rules/apply'
import { listKept } from './rules/books/files'
import { dayOf } from './rules/days'
import type { Kinds, Pack, World } from './rules/types'
import { MapScreen } from './screens/MapScreen'
import { Mistakes } from './screens/Mistakes'
import { Practice } from './screens/practice/Practice'
import { SetScreen } from './screens/practice/SetScreen'
import { SubjectScreen } from './screens/SubjectScreen'
import { Today } from './screens/Today'
import { askAgain, keepData } from './storage/keep'
import { Store } from './storage/store'

export interface AppProps {
  packs: Pack[]
  kinds: Kinds
  clock?: () => Date
  dbName?: string
  updateReady?: boolean
  onUpdate?: () => void
  /** What opens a PDF. */
  openPdf?: OpenBook
}

const realClock = () => new Date()

export function App({ packs, kinds, clock = realClock, dbName, updateReady = false, onUpdate, openPdf = openBook }: AppProps) {
  const [store, setStore] = useState<Store | null>(null)
  const [world, setWorld] = useState<World | null>(null)
  const [trouble, setTrouble] = useState<AppTrouble>(null)
  const [tries, setTries] = useState(0)
  const [kept, setKept] = useState<AppState['kept']>(new Map())
  const [route, setRoute] = useState<Route>(() => readRoute(window.location.hash))

  useEffect(() => {
    let live = true
    Store.open(clock, dbName).then((s) => {
      if (!live) return s.close()
      s.onTrouble = setTrouble
      s.onOutside = () => setWorld(s.world)
      s.onKept = () => setKept(s.kept)
      setKept(s.kept)
      s.save(listKept(syncPacks(s.world, s.newId, packs), s.newId, [...s.kept.values()])).catch(() => undefined)
      askAgain(s.world).catch(() => undefined)
      setTrouble(null)
      setStore(s)
      setWorld(s.world)
    }).catch(() => { if (live) setTrouble('closed') })
    return () => { live = false }
  }, [clock, dbName, packs, tries])

  // The app may be open twice. This window reads again what the other one saved: when it hears of it, and when it's back on the screen.
  useEffect(() => {
    if (!store) return
    const again = () => { if (document.visibilityState !== 'hidden') store.refresh().catch(() => undefined) }
    store.heard = again
    document.addEventListener('visibilitychange', again)
    window.addEventListener('focus', again)
    return () => {
      store.heard = undefined
      document.removeEventListener('visibilitychange', again)
      window.removeEventListener('focus', again)
    }
  }, [store])

  // The day is worked out again when the app comes back on the screen, and at midnight while it's open.
  const [today, setToday] = useState(() => dayOf(clock()))
  useEffect(() => {
    const refresh = () => setToday(dayOf(clock()))
    let timer: ReturnType<typeof setTimeout> | undefined
    const atMidnight = () => {
      const now = clock()
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1)
      timer = setTimeout(() => { refresh(); atMidnight() }, Math.max(1000, next.getTime() - now.getTime()))
    }
    const onVisible = () => { if (document.visibilityState !== 'hidden') refresh() }
    refresh()
    atMidnight()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pageshow', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pageshow', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [clock])

  useEffect(() => {
    const onHash = () => setRoute(readRoute(window.location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = useCallback((r: Route, instead = false) => {
    const hash = routeHash(r)
    if (instead) window.history.replaceState(null, '', hash)
    else if (routeHash(readRoute(window.location.hash)) !== hash) window.location.hash = hash
    setRoute(r)
    window.scrollTo?.(0, 0)
  }, [])

  const shelf = useMemo(() => (store ? new Shelf(store.file, openPdf) : null), [store, openPdf])
  const app = useMemo<AppState | null>(() => {
    if (!store || !world || !shelf) return null
    return {
      world, store, kept, shelf, go, now: clock, updateReady,
      ctx: { packs, kinds, today },
      // The new version starts with a reload, so it waits until everything is saved.
      applyUpdate: () => { store.flush().then(() => onUpdate?.(), () => undefined) },
      update: (fn) => {
        store.save(keepData(fn(store.world, store.newId))).catch(() => undefined)
        setWorld(store.world)
        return store.world
      },
    }
  }, [store, world, kept, shelf, go, clock, updateReady, packs, kinds, today, onUpdate])

  useSetClock(world, clock, app?.update)

  const tryAgain = () => { if (store) store.flush().catch(() => undefined); else setTries(tries + 1) }
  if (!app || trouble === 'newer') {
    return <main className="app">{trouble ? <Trouble trouble={trouble} onTry={tryAgain} /> : <p>Opening your study map.</p>}</main>
  }
  const subjectOk = route.screen === 'subject' && Boolean(world?.records[route.subject])
  return (
    <AppContext.Provider value={app}>
      <div className="app">
        <main>
          <Trouble trouble={trouble} onTry={tryAgain} />
          {route.screen === 'map' && route.split ? <Split key={route.split} file={route.split} />
            : route.screen === 'map' && route.read ? <Reader key={route.read} piece={route.read} back="Back to books and files" onBack={() => go({ screen: 'map' })} />
            : route.screen === 'map' ? <MapScreen objective={route.objective} /> : null}
          {route.screen === 'subject' && subjectOk ? <SubjectScreen key={route.subject} id={route.subject} read={route.read} /> : null}
          {route.screen === 'practice' ? <Practice key={route.objective ?? ''} objective={route.objective} view={route.view} /> : null}
          {route.screen === 'set' ? <SetScreen key={route.set} id={route.set} /> : null}
          {route.screen === 'mistakes' ? <Mistakes /> : null}
          {route.screen === 'today' || (route.screen === 'subject' && !subjectOk) ? <Today setup={route.screen === 'today' ? route.setup : undefined} /> : null}
        </main>
        <nav className="bar" aria-label="Screens">
          <button type="button" aria-current={route.screen === 'today' ? 'page' : undefined} onClick={() => go({ screen: 'today' })}>Today</button>
          <button type="button" aria-current={route.screen === 'map' ? 'page' : undefined} onClick={() => go({ screen: 'map' })}>Map</button>
          <button type="button" aria-current={route.screen === 'practice' || route.screen === 'set' ? 'page' : undefined} onClick={() => go({ screen: 'practice' })}>Practice</button>
          <button type="button" aria-current={route.screen === 'mistakes' ? 'page' : undefined} onClick={() => go({ screen: 'mistakes' })}>Mistakes</button>
        </nav>
      </div>
    </AppContext.Provider>
  )
}
