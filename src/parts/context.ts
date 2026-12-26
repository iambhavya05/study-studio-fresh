import { createContext, useContext } from 'react'
import { isTyped, setTyped } from '../rules/actions'
import type { Ctx, World } from '../rules/types'
import type { NewId } from '../rules/apply'
import type { FileInfo } from '../rules/books/types'
import type { Store } from '../storage/store'
import type { Shelf } from './pdf/shelf'
import type { Route } from './route'

export interface AppState {
  world: World
  ctx: Ctx
  store: Store
  /** The files that are kept on this device, by fingerprint. */
  kept: ReadonlyMap<string, FileInfo>
  /** The PDFs that are open. */
  shelf: Shelf
  /** Makes a change and saves it at once. */
  update(fn: (world: World, newId: NewId) => World): World
  /** instead: this takes the place of the screen before, so Back doesn't return to it. */
  go(route: Route, instead?: boolean): void
  now(): Date
  updateReady: boolean
  applyUpdate(): void
}

export const AppContext = createContext<AppState | null>(null)

export function useApp(): AppState {
  const app = useContext(AppContext)
  if (!app) throw new Error('No app')
  return app
}

/** What's in a box, kept as it's typed. Until something is typed it shows start. */
export function useTyped(box: string, start = ''): [string, (text: string) => void] {
  const app = useApp()
  return [app.world.settings.typed?.[box] ?? start, (text) => { app.update((w) => setTyped(w, box, text)) }]
}

/** Is something half typed in one of these boxes? */
export function useIsTyped(boxes: string): boolean {
  return isTyped(useApp().world, boxes)
}
