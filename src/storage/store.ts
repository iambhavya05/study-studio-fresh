import { indexOf } from '../rules/index'
import type { Rec, Settings, World } from '../rules/types'
import { APP, FORMAT, type Backup, type Removed, type SettingRow } from './backupfile'
import { DB_NAME, inTx, openDb, readAll, STORES } from './db'

export type Clock = () => Date

/**
 * Keeps the world in IndexedDB. Each save writes only what changed, and sets each
 * record's times: when it was made and when it last changed. The rules never see the clock.
 */
export class Store {
  private saved: World = { records: {}, settings: { nextN: 1 } }
  private queue: Promise<void> = Promise.resolve()
  /** When each record was made, so later changes keep it. */
  private made = new Map<string, string>()
  private constructor(private readonly db: IDBDatabase, world: World, private readonly clock: Clock, public undoReady: boolean) {
    this.remember(world)
  }

  private remember(world: World) {
    this.saved = world
    this.made.clear()
    for (const r of Object.values(world.records)) if (r.created) this.made.set(r.id, r.created)
  }

  static async open(clock: Clock = () => new Date(), name = DB_NAME): Promise<Store> {
    const db = await openDb(name)
    const { world, undo } = await readWorld(db)
    return new Store(db, world, clock, undo)
  }

  /** An id that no other device could make. */
  newId = (): string => crypto.randomUUID()

  get world(): World {
    return this.saved
  }

  /** Saves the next world. Saves run one after another, in order. */
  save(next: World): Promise<void> {
    const before = this.saved
    this.saved = next
    if (before === next) return this.queue
    this.queue = this.queue.catch(() => undefined).then(() => this.write(before, next))
    return this.queue
  }

  flush(): Promise<void> {
    return this.queue
  }

  private async write(before: World, next: World): Promise<void> {
    const now = this.clock().toISOString()
    const puts: Rec[] = []
    const gone: Removed[] = []
    for (const [id, rec] of Object.entries(next.records)) {
      const old = before.records[id]
      if (old === rec) continue
      const created = rec.created ?? this.made.get(id) ?? old?.created ?? now
      this.made.set(id, created)
      puts.push({ ...rec, created, changed: now })
    }
    for (const [id, old] of Object.entries(before.records)) {
      if (next.records[id]) continue
      const kept: Removed = { id, t: 'removed', was: old.t, created: old.created ?? this.made.get(id), changed: now, removedAt: now }
      if (old.t === 'subject') kept.names = [indexOf(before).name(id), ...indexOf(before).otherNames(id)]
      gone.push(kept)
    }
    const settings = settingRows(next.settings).filter((row) => before.settings[row.key as keyof Settings] !== row.value)
    if (!puts.length && !gone.length && !settings.length) return
    await inTx(this.db, ['records', 'removed', 'settings'], 'readwrite', (t) => {
      for (const r of puts) t.objectStore('records').put(r)
      for (const r of gone) {
        t.objectStore('records').delete(r.id)
        t.objectStore('removed').put(r)
      }
      for (const s of settings) t.objectStore('settings').put(s)
    })
  }

  /** Everything stored, with a format number. Files on the device stay out of it. */
  async backup(): Promise<Backup> {
    await this.flush()
    return {
      app: APP, format: FORMAT, made: this.clock().toISOString(),
      records: await readAll<Rec>(this.db, 'records'),
      removed: await readAll<Removed>(this.db, 'removed'),
      settings: (await readAll<SettingRow>(this.db, 'settings')),
    }
  }

  /** After a backup is made: remember it, and "Undo the restore" goes. */
  async backedUp(next: World): Promise<void> {
    await this.save(next)
    await inTx(this.db, ['undo'], 'readwrite', (t) => { t.objectStore('undo').clear() })
    this.undoReady = false
  }

  /** Replaces everything in one step, all or nothing, after keeping a copy of what was here. */
  async restore(b: Backup): Promise<World> {
    const copy = await this.backup()
    await replaceAll(this.db, b, copy)
    const { world } = await readWorld(this.db)
    this.remember(world)
    this.undoReady = true
    return world
  }

  /** Puts back the copy kept before the last restore. */
  async undoRestore(): Promise<World | undefined> {
    await this.flush()
    const rows = await readAll<{ key: string; value: Backup }>(this.db, 'undo')
    const copy = rows.find((r) => r.key === 'copy')?.value
    if (!copy) return undefined
    await replaceAll(this.db, copy, null)
    const { world } = await readWorld(this.db)
    this.remember(world)
    this.undoReady = false
    return world
  }

  close() {
    this.db.close()
  }
}

function settingRows(s: Settings): SettingRow[] {
  return Object.entries(s).filter(([, v]) => v !== undefined).map(([key, value]) => ({ key, value }))
}

async function replaceAll(db: IDBDatabase, b: Backup, copy: Backup | null): Promise<void> {
  await inTx(db, [...STORES], 'readwrite', (t) => {
    t.objectStore('undo').clear()
    if (copy) t.objectStore('undo').put({ key: 'copy', value: copy })
    for (const s of ['records', 'removed', 'settings'] as const) t.objectStore(s).clear()
    for (const r of b.records) t.objectStore('records').put(r)
    for (const r of b.removed) t.objectStore('removed').put(r)
    for (const r of b.settings) t.objectStore('settings').put(r)
  })
}

async function readWorld(db: IDBDatabase): Promise<{ world: World; undo: boolean }> {
  const records: Record<string, Rec> = {}
  for (const r of await readAll<Rec>(db, 'records')) records[r.id] = r
  const settings: Settings = { nextN: 1 }
  for (const row of await readAll<SettingRow>(db, 'settings')) (settings as unknown as Record<string, unknown>)[row.key] = row.value
  const highest = Math.max(0, ...Object.values(records).map((r) => r.n))
  if (settings.nextN <= highest) settings.nextN = highest + 1
  const undo = (await readAll<{ key: string }>(db, 'undo')).length > 0
  return { world: { records, settings }, undo }
}
