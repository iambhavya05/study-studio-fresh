import type { Rec, Settings, World } from '../rules/types'
import type { Backup, SettingRow } from './backupfile'
import { inTx, readFile, STORES } from './db'

// The whole world, to and from the database, and what's different between two of them.

/** The same record, whatever its times say. */
export function same(a: Rec, b: Rec): boolean {
  const [x, y] = [a, b] as unknown as Record<string, unknown>[]
  return Object.keys({ ...x, ...y }).every((k) => k === 'created' || k === 'changed' || x[k] === y[k])
}

export function differs(a: World, b: World): boolean {
  const ids = Object.keys(a.records)
  return ids.length !== Object.keys(b.records).length ||
    ids.some((id) => !b.records[id] || a.records[id].changed !== b.records[id].changed || !same(a.records[id], b.records[id])) ||
    JSON.stringify(settingRows(a.settings)) !== JSON.stringify(settingRows(b.settings))
}

export function settingRows(s: Settings): SettingRow[] {
  return Object.entries(s).filter(([, v]) => v !== undefined).map(([key, value]) => ({ key, value })).sort((a, b) => (a.key < b.key ? -1 : 1))
}

export async function replaceAll(db: IDBDatabase, b: Backup, copy: Backup | null): Promise<void> {
  await inTx(db, [...STORES], 'readwrite', (t) => {
    t.objectStore('undo').clear()
    if (copy) t.objectStore('undo').put({ key: 'copy', value: copy })
    for (const s of ['records', 'removed', 'settings'] as const) t.objectStore(s).clear()
    for (const r of b.records) t.objectStore('records').put(r)
    for (const r of b.removed) t.objectStore('removed').put(r)
    for (const r of b.settings) t.objectStore('settings').put(r)
  })
}

export async function readWorld(db: IDBDatabase): Promise<{ world: World; undo: boolean }> {
  const file = await readFile(db)
  const records: Record<string, Rec> = {}
  for (const r of file.records) records[r.id] = r
  const settings: Settings = { nextN: 1 }
  for (const row of file.settings) (settings as unknown as Record<string, unknown>)[row.key] = row.value
  const highest = file.records.reduce((most, r) => Math.max(most, r.n), 0)
  if (settings.nextN <= highest) settings.nextN = highest + 1
  return { world: { records, settings }, undo: file.undo }
}
