// A small wrapper around IndexedDB. The rest of the app goes through src/storage only.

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
]
export const DB_VERSION = UPGRADES.length
export const STORES = ['records', 'removed', 'settings', 'undo'] as const
export type StoreName = (typeof STORES)[number]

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
