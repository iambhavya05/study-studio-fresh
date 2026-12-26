import { act } from 'react'
import { settle, type Screen } from './screen'

// Things that go wrong on a real phone, made to happen on purpose.

type Transaction = IDBDatabase['transaction']

/** A full phone: nothing can be written until there's room again. Reading still works. */
export function fullPhone(): { room(): void; end(): void } {
  const real = IDBDatabase.prototype.transaction
  let full = true
  IDBDatabase.prototype.transaction = function transaction(this: IDBDatabase, ...args: Parameters<Transaction>) {
    if (full && args[1] === 'readwrite') throw new DOMException('No room', 'QuotaExceededError')
    return real.apply(this, args)
  } as Transaction
  return { room: () => { full = false }, end: () => { IDBDatabase.prototype.transaction = real } }
}

/** A browser that lets a site keep nothing, until it's allowed again. */
export function blockedStorage(): { allow(): void } {
  const real = indexedDB.open
  indexedDB.open = () => { throw new DOMException('Access denied', 'SecurityError') }
  return { allow: () => { indexedDB.open = real } }
}

/** Gives the page a file, as the phone's file picker does. */
export async function chooseFile(s: Screen, text: string): Promise<void> {
  const input = s.el.querySelector('input[type="file"]') as HTMLInputElement
  await act(async () => {
    Object.defineProperty(input, 'files', { value: [new File([text], 'backup.json', { type: 'application/json' })], configurable: true })
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await settle(10)
}

/** The phone's Back button: the address goes back to what it was. */
export async function backTo(hash: string): Promise<void> {
  await act(async () => {
    window.location.hash = hash
    window.dispatchEvent(new Event('hashchange'))
  })
  await settle()
}

/** Stands in for the browser's own store of kept data, and says how often it was asked. */
export function askedToKeep(says: boolean): { count(): number; end(): void } {
  const before = Object.getOwnPropertyDescriptor(navigator, 'storage')
  let count = 0
  Object.defineProperty(navigator, 'storage', {
    value: { persist: async () => { count++; return says }, persisted: async () => says }, configurable: true,
  })
  return {
    count: () => count,
    end: () => {
      if (before) Object.defineProperty(navigator, 'storage', before)
      else delete (navigator as unknown as { storage?: unknown }).storage
    },
  }
}
