import { indexOf } from '../rules/index'
import type { FileInfo } from '../rules/books/types'
import type { Rec, Settings, World } from '../rules/types'
import { APP, FORMAT, type Backup, type Removed, type SettingRow } from './backupfile'
import { sound } from './check'
import { DB_NAME, inTx, keptFile, keptFiles, openDb, readAll, readFile } from './db'
import type { KeptFile } from './files'
import { differs, readWorld, replaceAll, same, settingRows } from './world'

export type Clock = () => Date
/** unsaved: a change couldn't be written yet. newer: a newer version of the app has taken over the database. */
export type Trouble = 'unsaved' | 'newer' | null

/**
 * Keeps the world in IndexedDB. Each save writes only what changed, and sets each
 * record's times: when it was made and when it last changed. The rules never see the clock.
 * A change that can't be written stays in waiting, and goes with the next save.
 */
export class Store {
  private saved: World = { records: {}, settings: { nextN: 1 } }
  private queue: Promise<unknown> = Promise.resolve()
  private readonly waiting = { puts: new Map<string, Rec>(), gone: new Map<string, Removed>(), settings: new Map<string, SettingRow>(), files: new Set<string>() }
  private replacing: Promise<unknown> | null = null
  private refreshing = false
  private trouble: Trouble = null
  private readonly channel?: BroadcastChannel
  /** Told when saving stops working, and when it works again. */
  onTrouble?: (trouble: Trouble) => void
  /** Told when the world has changed because of another window. */
  onOutside?: () => void
  /** Told when a file is kept or goes. */
  onKept?: () => void
  /** Told when another window has saved something. */
  heard?: () => void

  /** The files that are kept on this device, by fingerprint. */
  kept: ReadonlyMap<string, FileInfo> = new Map()

  private constructor(private readonly db: IDBDatabase, world: World, private readonly clock: Clock, public undoReady: boolean, name: string) {
    this.saved = world
    // A newer version of the app can only bring the database up to date once older windows let go of it.
    db.onversionchange = () => { db.close(); this.tell('newer') }
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(name)
      this.channel.onmessage = () => this.heard?.()
    }
  }

  static async open(clock: Clock = () => new Date(), name = DB_NAME): Promise<Store> {
    const db = await openDb(name)
    const { world, undo } = await readWorld(db)
    const store = new Store(db, world, clock, undo, name)
    store.kept = await keptFiles(db)
    return store
  }

  /** An id that no other device could make. */
  newId = (): string => crypto.randomUUID()

  /** The world as it stands, with every record's times. */
  get world(): World {
    return this.saved
  }

  private tell(trouble: Trouble) {
    if (trouble === this.trouble || this.trouble === 'newer') return
    this.trouble = trouble
    this.onTrouble?.(trouble)
  }

  /** One piece of work at a time, in order. */
  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const turn = this.queue.catch(() => undefined).then(work)
    this.queue = turn.catch(() => undefined)
    return turn
  }

  private isWaiting(): boolean {
    return Object.values(this.waiting).some((list) => list.size > 0)
  }

  /** Saves the next world. What's being replaced by a restore isn't changed any more. */
  save(next: World): Promise<void> {
    if (this.replacing) return Promise.resolve()
    this.saved = this.take(next)
    return this.flush()
  }

  /** Finds what changed, gives it its times and puts it in waiting. */
  private take(next: World): World {
    const before = this.saved
    if (next === before) return before
    const now = this.clock().toISOString()
    const { puts, gone, settings } = this.waiting
    const records = { ...next.records }
    for (const [id, rec] of Object.entries(next.records)) {
      const old = before.records[id]
      if (old === rec) continue
      if (old && same(old, rec)) records[id] = old
      else {
        records[id] = { ...rec, created: rec.created ?? old?.created ?? now, changed: now }
        puts.set(id, records[id])
      }
    }
    for (const [id, old] of Object.entries(before.records)) {
      if (next.records[id]) continue
      const kept: Removed = { id, t: 'removed', was: old.t, created: old.created, changed: old.changed, removedAt: now }
      if (old.t === 'subject') kept.names = [indexOf(before).name(id), ...indexOf(before).otherNames(id)]
      if (next.joined?.[id]) kept.joinedTo = next.joined[id]
      puts.delete(id)
      gone.set(id, kept)
    }
    // A kept file goes together with the last record that names it.
    const named = (print: string) => Object.values(next.records).some((r) => r.t === 'file' && r.print === print)
    for (const old of Object.values(before.records)) {
      if (old.t === 'file' && next.records[old.id] !== old && !named(old.print)) this.waiting.files.add(old.print)
    }
    for (const row of settingRows(next.settings)) if (before.settings[row.key as keyof Settings] !== row.value) settings.set(row.key, row)
    return { records, settings: next.settings }
  }

  /** Writes everything that's waiting. Also what "Try again" does. */
  flush(): Promise<void> {
    return this.inTurn(() => this.write())
  }

  private async write(): Promise<void> {
    if (!this.isWaiting()) return
    const { puts, gone, settings, files } = this.waiting
    const batch = { puts: [...puts.values()], gone: [...gone.values()], settings: [...settings.values()], files: [...files] }
    try {
      await inTx(this.db, batch.files.length ? ['records', 'removed', 'settings', 'files'] : ['records', 'removed', 'settings'], 'readwrite', (t) => {
        for (const r of batch.puts) t.objectStore('records').put(r)
        for (const r of batch.gone) {
          t.objectStore('records').delete(r.id)
          t.objectStore('removed').put(r)
        }
        for (const s of batch.settings) t.objectStore('settings').put(s)
        for (const f of batch.files) t.objectStore('files').delete(f)
      })
    } catch (e) {
      this.tell('unsaved')
      throw e
    }
    for (const r of batch.puts) if (puts.get(r.id) === r) puts.delete(r.id)
    for (const r of batch.gone) gone.delete(r.id)
    for (const s of batch.settings) if (settings.get(s.key) === s) settings.delete(s.key)
    if (batch.files.length) {
      for (const f of batch.files) files.delete(f)
      this.kept = new Map([...this.kept].filter(([print]) => !batch.files.includes(print)))
      this.onKept?.()
    }
    this.tell(null)
    this.channel?.postMessage('saved')
  }

  /** Keeps a file on this device. If it can't, this fails and nothing is kept. */
  async keep(file: KeptFile): Promise<void> {
    await this.flush().catch(() => undefined)
    await this.inTurn(() => inTx(this.db, ['files'], 'readwrite', (t) => { t.objectStore('files').put(file) }))
    const { blob, ...info } = file
    this.waiting.files.delete(file.print)
    this.kept = new Map(this.kept).set(file.print, { ...info, size: blob.size })
    this.onKept?.()
    this.channel?.postMessage('saved')
  }

  /** A file as it was kept. It's only read where it's asked for. */
  file = (print: string): Promise<Blob | undefined> => keptFile(this.db, print)

  /** Reads everything again, because another window may have saved something. What's typed here goes first. */
  refresh(): Promise<void> {
    if (this.refreshing) return this.queue.then(() => undefined)
    this.refreshing = true
    return this.inTurn(async () => {
      this.refreshing = false
      if (this.replacing) return
      await this.write()
      const { world, undo } = await readWorld(this.db)
      const kept = await keptFiles(this.db)
      if (this.isWaiting()) return void this.refresh().catch(() => undefined)
      if (this.replacing || (!differs(world, this.saved) && [...kept.keys()].join() === [...this.kept.keys()].join())) return
      this.kept = kept
      this.onKept?.()
      this.saved = world
      this.undoReady = undo
      this.onOutside?.()
    })
  }

  /** Everything stored, with a format number. Files on the device stay out of it. What can't be written yet is in it all the same. */
  async backup(): Promise<Backup> {
    await this.flush().catch(() => undefined)
    const file = await this.inTurn(() => readFile(this.db))
    const { puts, gone, settings } = this.waiting
    const records = new Map(file.records.map((r) => [r.id, r]))
    for (const r of puts.values()) records.set(r.id, r)
    for (const r of gone.values()) records.delete(r.id)
    return {
      app: APP, format: FORMAT, made: this.clock().toISOString(),
      records: sound([...records.values()]),
      removed: [...file.removed, ...gone.values()],
      settings: [...file.settings.filter((s) => !settings.has(s.key)), ...settings.values()],
    }
  }

  /** After a backup is made, "Undo the restore" goes. */
  async forgetUndo(): Promise<void> {
    await this.inTurn(() => inTx(this.db, ['undo'], 'readwrite', (t) => { t.objectStore('undo').clear() }))
    this.undoReady = false
  }

  /** Replaces everything in one step, all or nothing, after keeping a copy of what was here. */
  restore(b: Backup): Promise<World> {
    return this.once(async () => {
      await this.flush()
      const copy = await this.backup()
      await this.inTurn(() => replaceAll(this.db, b, copy))
    })
  }

  /** Puts back the copy kept before the last restore. */
  undoRestore(): Promise<World> {
    return this.once(async () => {
      const rows = await this.inTurn(() => readAll<{ key: string; value: Backup }>(this.db, 'undo'))
      const copy = rows.find((r) => r.key === 'copy')?.value
      if (copy) await this.inTurn(() => replaceAll(this.db, copy, null))
    })
  }

  /** While everything is being replaced, nothing else is saved, and a second tap joins the first. */
  private async once(work: () => Promise<void>): Promise<World> {
    this.replacing ??= work().then(() => readWorld(this.db)).then(({ world, undo }) => {
      for (const list of Object.values(this.waiting)) list.clear()
      this.saved = world
      this.undoReady = undo
      this.channel?.postMessage('saved')
    }).finally(() => { this.replacing = null })
    await this.replacing
    return this.saved
  }

  close() {
    this.channel?.close()
    this.db.close()
  }
}
