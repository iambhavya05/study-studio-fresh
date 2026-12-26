import { describe, expect, it } from 'vitest'
import { toggleDone } from '../src/rules/actions'
import { pickExam } from '../src/rules/apply'
import { Store } from '../src/storage/store'
import { cuet, kinds, MON, sid } from './helpers/world'

let count = 0
const fresh = () => Store.open(() => new Date('2026-12-28T10:00:00Z'), `keepdata-${++count}`)

describe('keeping the data', () => {
  it('asks the browser to keep the data after the first mark or theory day, once', async () => {
    const { keepData } = await import('../src/storage/keep')
    let calls = 0
    const nav = navigator as unknown as { storage?: unknown }
    const before = nav.storage
    Object.defineProperty(navigator, 'storage', { value: { persist: async () => { calls++; return true } }, configurable: true })
    const s = await fresh()
    let w = pickExam(s.world, s.newId, cuet, kinds).world
    w = keepData(w)
    expect(calls).toBe(0)
    w = toggleDone(w, s.newId, sid(w, 'Algebra'), MON)
    w = keepData(w)
    w = keepData(w)
    expect(calls).toBe(1)
    expect(w.settings.persistAsked).toBe(true)
    Object.defineProperty(navigator, 'storage', { value: before, configurable: true })
  })
})

describe('after a restore', () => {
  it('asks the browser on this device to keep the data again, if there are marks or theory days', async () => {
    const keep = await import('../src/storage/keep')
    let calls = 0
    const nav = navigator as unknown as { storage?: unknown }
    const before = nav.storage
    Object.defineProperty(navigator, 'storage', { value: { persist: async () => { calls++; return true } }, configurable: true })
    const phone = await fresh()
    let w = pickExam(phone.world, phone.newId, cuet, kinds).world
    w = keep.keepData(toggleDone(w, phone.newId, sid(w, 'Algebra'), MON))
    await phone.save(w)
    expect(calls).toBe(1)
    const computer = await fresh()
    const restored = keep.afterRestore(await computer.restore(await phone.backup()))
    expect(calls).toBe(2)
    expect(restored.settings.persistAsked).toBe(true)
    const empty = await fresh()
    const none = keep.afterRestore(await computer.restore(await empty.backup()))
    expect(calls).toBe(2)
    expect(none.settings.persistAsked).toBe(false)
    Object.defineProperty(navigator, 'storage', { value: before, configurable: true })
  })
})
