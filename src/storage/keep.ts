import { dayOf } from '../rules/days'
import { indexOf } from '../rules/index'
import type { World } from '../rules/types'
import { backupName } from './backupfile'
import type { Store } from './store'

/** After the first mark or theory day, ask the browser to keep the data. Asks once. */
export function keepData(world: World): World {
  if (world.settings.persistAsked) return world
  const ix = indexOf(world)
  if (!ix.all('mark').length && !ix.all('theory').length) return world
  const storage = typeof navigator === 'undefined' ? undefined : navigator.storage
  if (storage?.persist) storage.persist().catch(() => undefined)
  return { ...world, settings: { ...world.settings, persistAsked: true } }
}

/** After a restore, this device's browser has not been asked yet, whatever the backup says. */
export function afterRestore(world: World): World {
  return keepData({ ...world, settings: { ...world.settings, persistAsked: false } })
}

/** "Back up": one tap downloads a JSON file with everything. Returns the world with the backup remembered. */
export async function downloadBackup(store: Store, world: World, now: Date): Promise<World> {
  const next: World = { ...world, settings: { ...world.settings, lastBackup: { at: now.toISOString(), day: dayOf(now), n: world.settings.nextN - 1 } } }
  await store.save(next)
  const backup = await store.backup()
  const blob = new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = backupName(now)
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  await store.backedUp(next)
  return next
}
