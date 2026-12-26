import { createContext, useContext } from 'react'
import type { Ctx, World } from '../rules/types'
import type { NewId } from '../rules/apply'
import type { Store } from '../storage/store'
import type { Route } from './route'

export interface AppState {
  world: World
  ctx: Ctx
  store: Store
  /** Makes a change and saves it at once. */
  update(fn: (world: World, newId: NewId) => World): World
  /** Replaces the whole world (after a restore). */
  replace(world: World): void
  go(route: Route): void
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
