// A small wrapper around IndexedDB. The rest of the app goes through src/storage only.
import type { FileInfo } from '../rules/books/types'
import type { Rec } from '../rules/types'
import type { Removed, SettingRow } from './backupfile'
import type { KeptFile } from './files'

export const DB_NAME = 'study-studio-fresh'

/** Each change to the stored shape is a numbered upgrade that keeps old data. */
const UPGRADES: ((db: IDBDatabase) => void)[] = [
  // 1: records (everything the person makes), removed (what's left of a removed record),
  // settings, and undo (the copy kept before a restore).
  (db) => {
    db.createObjectStore('records', { keyPath: 'id' })
    db.createObjectStore('removed', { keyPath: 'id' })
    db.createObjectStore('settings', { keyPath: 'key' })
    db.createObjectStore('undo', { keyPath: 'key' })
  },
  // 2: practice. Its questions, sets and answers are new kinds of record on the same shelves, so nothing moves.
  // The number makes a window with the app from before let go, because it doesn't know these kinds.
  () => undefined,
  // 3: books, with words for later and suggested subjects. files keeps each PDF and picture whole, under its fingerprint. A backup and a restore leave them alone.
  (db) => { db.createObjectStore('files', { keyPath: 'print' }) },
]
export const DB_VERSION = UPGRADES.length
export const STORES = ['records', 'removed', 'settings', 'undo'] as const
export type StoreName = (typeof STORES)[number] | 'files'

export function openDb(name = DB_NAME): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(name, DB_VERSION)
    r.onupgradeneeded = (e) => {
      const db = r.result
      for (let v = e.oldVersion; v < DB_VERSION; v++) UPGRADES[v](db)
    }
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}

export function ask<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}

/** One transaction. It resolves when everything in it is written, all or nothing. */
export function inTx(db: IDBDatabase, stores: StoreName[], mode: IDBTransactionMode, fn: (t: IDBTransaction) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = db.transaction(stores, mode)
    t.oncomplete = () => resolve()
    t.onerror = () => reject(t.error)
    t.onabort = () => reject(t.error ?? new Error('The change was stopped.'))
    try {
      fn(t)
      // Nothing more is coming, so it can be finished even if the app is closed right now.
      if (mode === 'readwrite') t.commit?.()
    } catch (e) {
      t.abort()
      reject(e)
    }
  })
}

export async function readAll<T>(db: IDBDatabase, store: StoreName): Promise<T[]> {
  let out: T[] = []
  await inTx(db, [store], 'readonly', (t) => {
    const r = t.objectStore(store).getAll()
    r.onsuccess = () => { out = r.result as T[] }
  })
  return out
}

/** What's known of every file that's kept here. The files themselves stay where they are. */
export async function keptFiles(db: IDBDatabase): Promise<Map<string, FileInfo>> {
  const rows = await readAll<KeptFile>(db, 'files')
  return new Map(rows.map(({ print, name, kind, type, blob }) => [print, { print, name, kind, type, size: blob.size }]))
}

/** One kept file, if it's here. */
export async function keptFile(db: IDBDatabase, print: string): Promise<Blob | undefined> {
  let row: KeptFile | undefined
  await inTx(db, ['files'], 'readonly', (t) => {
    const r = t.objectStore('files').get(print)
    r.onsuccess = () => { row = r.result as KeptFile | undefined }
  })
  return row?.blob
}

export interface Stored { records: Rec[]; removed: Removed[]; settings: SettingRow[]; undo: boolean }

/** Everything stored, as it stood at one moment, and whether there's a copy to undo a restore with. */
export async function readFile(db: IDBDatabase): Promise<Stored> {
  const out: Stored = { records: [], removed: [], settings: [], undo: false }
  await inTx(db, [...STORES], 'readonly', (t) => {
    for (const s of ['records', 'removed', 'settings'] as const) {
      const r = t.objectStore(s).getAll()
      r.onsuccess = () => { Object.assign(out, { [s]: r.result }) }
    }
    const copies = t.objectStore('undo').count()
    copies.onsuccess = () => { out.undo = copies.result > 0 }
  })
  return out
}
