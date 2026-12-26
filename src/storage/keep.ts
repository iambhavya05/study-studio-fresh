import { dayOf } from '../rules/days'
import { indexOf } from '../rules/index'
import type { Settings, World } from '../rules/types'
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

/**
 * When the app starts: if the browser said no the first time, ask again. On Android it says no to a page
 * it hardly knows and yes to an app on the home screen, so the first answer is often not the last.
 */
export async function askAgain(world: World): Promise<void> {
  const storage = typeof navigator === 'undefined' ? undefined : navigator.storage
  if (!world.settings.persistAsked || !storage?.persist || !storage.persisted) return
  if (!(await storage.persisted())) await storage.persist()
}

/** After a restore, this device's browser has not been asked yet, whatever the backup says. */
export function afterRestore(world: World): World {
  return keepData({ ...world, settings: { ...world.settings, persistAsked: false } })
}

/**
 * "Back up": one tap downloads a JSON file with everything. Returns what to remember about it, which is in
 * the file too. If the file can't be made this fails, and there's nothing to remember.
 */
export async function downloadBackup(store: Store, now: Date): Promise<NonNullable<Settings['lastBackup']>> {
  const backup = await store.backup()
  const last = { at: now.toISOString(), day: dayOf(now), n: backup.records.reduce((most, r) => Math.max(most, r.n), 0) }
  backup.settings = [...backup.settings.filter((s) => s.key !== 'lastBackup'), { key: 'lastBackup', value: last }]
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = backupName(now)
  document.body.appendChild(a)
  a.click()
  a.remove()
  // A phone may ask where to put the file first, so its address stays good for a while.
  setTimeout(() => URL.revokeObjectURL(url), 60000)
  return last
}
