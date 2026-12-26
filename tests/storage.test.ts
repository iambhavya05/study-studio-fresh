import { describe, expect, it } from 'vitest'
import {
  addAiNote, addLink, chooseFront, markSession, openSession, putOff, setNotes, setQuestion, setTheory, tickAll, toggleDone, updateSession,
} from '../src/rules/actions'
import { addFromText, pickExam, syncPacks } from '../src/rules/apply'
import { indexOf } from '../src/rules/index'
import { countsFor, theoryLine, tickable, viewOf } from '../src/rules/progress'
import { addQuestions, removeItems } from '../src/rules/practice/add'
import { choose, endSet, say, setFact, startSet } from '../src/rules/practice/act'
import { readQuestions } from '../src/rules/practice/read'
import { stockOf } from '../src/rules/practice/stock'
import { change } from '../src/rules/draft'
import { RECORD_TYPES, type Pack, type World } from '../src/rules/types'
import { backupName, parseBackup, summarise } from '../src/storage/backupfile'
import { DB_VERSION } from '../src/storage/db'
import { Store } from '../src/storage/store'
import { withBook } from './helpers/bookrecords'
import { ctxFor, cuet, kinds, MON, nlsat, objective, packs, sid } from './helpers/world'

let dbCount = 0
const fresh = (at = '2026-12-28T10:00:00Z') => Store.open(() => new Date(at), `test-db-${++dbCount}`)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** A world with every kind of record in it. */
function everything(store: Store): World {
  const id = store.newId
  let w = pickExam(store.world, id, cuet, kinds).world
  w = pickExam(w, id, nlsat, kinds).world
  const fr = sid(w, 'Fundamental Rights')
  w = setNotes(w, id, fr, 'Articles 12 to 35', MON)
  w = addAiNote(w, id, fr, 'An answer', MON)
  w = addLink(w, id, fr, 'https://example.org/', 'A page')
  w = setQuestion(w, id, fr, 'What do they protect?', false)
  w = setQuestion(w, id, fr, 'My own question', true)
  w = putOff(w, id, sid(w, 'Algebra'), MON)
  w = toggleDone(w, id, sid(w, 'Geometry'), MON)
  const s = openSession(w, id, ctxFor(MON), fr)
  w = updateSession(s.world, id, s.session, { written: 'Equality, freedom', step: 'look', seconds: 42 })
  w = markSession(w, id, ctxFor(MON), s.session, 'partly')
  w = chooseFront(w, indexOf(w).all('objective')[1].id, MON)
  return withBook(practised(w, id), id)
}

/** A set and a paper, answered, with every kind of record that Practice makes. */
function practised(world: World, id: () => string): World {
  const now = { iso: '2026-12-28T10:00:00.000Z', day: MON }
  let w = addQuestions(world, id, readQuestions('SOURCE: Mine\nPASSAGE: P\nText\nEND PASSAGE\nQ: One?\nA) x\nB) y\nANSWER: B\nSUBJECT: Algebra\nQ: Two?\nA) x\nB) y\nANSWER: B\nSUBJECT: Algebra'))
  const objective = indexOf(w).all('objective')[0].id
  const items = stockOf(w).items.map((i) => i.id)
  w = setFact(setFact(w, id, items[0], 'checked', MON), id, items[0], 'subject', sid(w, 'Geometry'))
  const s = startSet(w, id, { objective, way: 'slowly', items, now })
  w = endSet(choose(s.world, id, stockOf(s.world).answers(s.set)[0].id, 0, MON), id, s.set, now)
  w = say(w, id, s.set, 1, 'reason', 'misread')
  const p = startSet(w, id, { objective, way: 'timed', items: 2, now, paper: { name: 'Mock 1', options: 4, passages: 0, keyCame: true } })
  return change(p.world, id, (d) => { d.add({ t: 'key', set: p.set, no: 1, choice: 2 }) })
}

describe('storage', () => {
  it('saves as it goes: closing loses nothing, and every record has its own id and times', async () => {
    const a = await fresh()
    const w = everything(a)
    await a.save(w)
    a.close()
    const b = await Store.open(() => new Date('2026-12-29T10:00:00Z'), `test-db-${dbCount}`)
    expect(Object.keys(b.world.records).length).toBe(Object.keys(w.records).length)
    for (const r of Object.values(b.world.records)) {
      expect(r.id).toMatch(UUID)
      expect(r.created).toBe('2026-12-28T10:00:00.000Z')
      expect(r.changed).toBe('2026-12-28T10:00:00.000Z')
    }
    const fr = sid(b.world, 'Fundamental Rights')
    const next = setNotes(b.world, b.newId, fr, 'Articles 12 to 35, and 32', '2026-12-29')
    await b.save(next)
    const note = (await b.backup()).records.find((r) => r.t === 'note')
    expect(note?.created).toBe('2026-12-28T10:00:00.000Z')
    expect(note?.changed).toBe('2026-12-29T10:00:00.000Z')
  })

  // The shelves as version 1 made them. Version 2 had the same ones, and version 3 has one more, for files.
  for (const version of [1, 2]) it(`opens data saved by version ${version}, with nothing lost, and takes new kinds of record`, async () => {
    expect(DB_VERSION).toBe(3)
    const name = `test-db-${++dbCount}`
    const at = '2026-12-01T00:00:00.000Z'
    const old = [
      { id: 'a1', t: 'subject', n: 1, created: at, changed: at },
      { id: 'a2', t: 'name', n: 2, subject: 'a1', text: 'Tides', main: true, created: at, changed: at },
      { id: 'a3', t: 'mark', n: 3, subject: 'a1', day: '2026-12-01', mark: 'yes', uses: 'ASK', question: 'What are they?', written: 'The sea', created: at, changed: at },
    ]
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open(name, version)
      r.onupgradeneeded = () => {
        for (const store of ['records', 'removed']) r.result.createObjectStore(store, { keyPath: 'id' })
        for (const store of ['settings', 'undo']) r.result.createObjectStore(store, { keyPath: 'key' })
      }
      r.onsuccess = () => resolve(r.result)
      r.onerror = () => reject(r.error)
    })
    await new Promise<void>((resolve, reject) => {
      const t = db.transaction(['records', 'removed', 'settings'], 'readwrite')
      for (const r of old) t.objectStore('records').put(r)
      t.objectStore('removed').put({ id: 'a0', t: 'removed', was: 'note', created: at, changed: at, removedAt: at })
      t.objectStore('settings').put({ key: 'nextN', value: 4 })
      t.oncomplete = () => resolve()
      t.onerror = () => reject(t.error)
    })
    db.close()
    const s = await Store.open(() => new Date(), name)
    const b = await s.backup()
    expect(b.records).toEqual(old)
    expect(b.removed.map((r) => r.id)).toEqual(['a0'])
    expect([indexOf(s.world).name('a1'), s.world.settings.nextN]).toEqual(['Tides', 4])
    await s.save(withBook(practised(pickExam(s.world, s.newId, cuet, kinds).world, s.newId), s.newId))
    await s.keep({ print: 'ab', name: 'A book', kind: 'pdf', type: 'application/pdf', size: 3, blob: new Blob(['abc']) })
    s.close()
    const again = await Store.open(() => new Date(), name)
    expect(stockOf(again.world).sets.length).toBe(2)
    expect(again.world.records.a3).toEqual(old[2])
    expect([...again.kept.keys()]).toEqual(['ab'])
    // A backup made before this version still opens.
    const parsed = parseBackup(JSON.stringify({ app: 'study-studio-fresh', format: version, made: at, records: old, removed: [], settings: [] }))
    expect(parsed.ok).toBe(true)
  })

  it('the backup holds every kind of record, removed ones and settings', async () => {
    const s = await fresh()
    let w = everything(s)
    await s.save(w)
    w = setTheory(w, s.newId, sid(w, 'Geometry'), 'none', MON)
    await s.save(w)
    const b = await s.backup()
    expect([...new Set(b.records.map((r) => r.t))].sort()).toEqual([...RECORD_TYPES].sort())
    expect(b.removed.map((r) => r.was)).toContain('theory')
    expect(b.removed.every((r) => r.created && r.changed && r.removedAt)).toBe(true)
    expect(b.settings.map((r) => r.key).sort()).toEqual(['front', 'nextN'])
    const m = b.records.find((r) => r.t === 'mark')
    expect(m).toMatchObject({ written: 'Equality, freedom', uses: 'ASK' })
    expect(m?.t === 'mark' && m.question).toBe('What do they protect?')
    expect(b.records.find((r) => r.t === 'session')).toMatchObject({ seconds: 42 })
    expect(backupName(new Date(2026, 11, 28, 19, 30))).toBe('study-studio-backup-2026-12-28-1930.json')
  })

  it('backup from a phone to a computer and back again, with everything equal both times', async () => {
    const phone = await fresh()
    await phone.save(everything(phone))
    const first = await phone.backup()
    const computer = await fresh('2026-12-30T08:00:00Z')
    await computer.restore(JSON.parse(JSON.stringify(first)))
    const second = await computer.backup()
    expect(second.records).toEqual(first.records)
    expect(second.removed).toEqual(first.removed)
    expect(second.settings).toEqual(first.settings)
    await phone.restore(second)
    const third = await phone.backup()
    expect(third.records).toEqual(first.records)
    expect(summarise(third)).toEqual(summarise(first))
    const ai = third.records.find((r) => r.t === 'ainote')
    expect(ai).toMatchObject({ checked: false })
  })

  it('a damaged file, another kind of file or a newer one changes nothing and says why', async () => {
    expect(parseBackup('{"app": "study-studio-fresh", "form')).toEqual({ ok: false, why: 'This file is damaged, so nothing was changed.' })
    expect(parseBackup('{"name": "something else"}')).toEqual({ ok: false, why: "This isn't a Study Studio backup, so nothing was changed." })
    expect(parseBackup('{"app": "study-studio-fresh", "format": 99, "records": [], "removed": [], "settings": []}'))
      .toEqual({ ok: false, why: 'This backup is from a newer version of the app. Update the app first. Nothing was changed.' })
    expect(parseBackup('{"app": "study-studio-fresh", "format": 1, "records": [{"id": 3}], "removed": [], "settings": []}').ok).toBe(false)
  })

  it('a removed question keeps only its id, its kind and its times', async () => {
    const s = await fresh()
    await s.save(everything(s))
    const item = stockOf(s.world).items[1]
    await s.save(removeItems(s.world, s.newId, [item.id]))
    const b = await s.backup()
    expect(Object.keys(b.removed.find((r) => r.id === item.id) ?? {}).sort()).toEqual(['changed', 'created', 'id', 'removedAt', 't', 'was'])
    expect(parseBackup(JSON.stringify(b)).ok).toBe(true)
  })

  it('"Undo the restore" puts back what was here', async () => {
    const s = await fresh()
    await s.save(everything(s))
    const before = await s.backup()
    const other = await fresh()
    await s.restore(await other.backup())
    expect(Object.keys(s.world.records).length).toBe(0)
    expect(s.undoReady).toBe(true)
    await s.undoRestore()
    expect((await s.backup()).records).toEqual(before.records)
    expect(s.undoReady).toBe(false)
  })

  it('theory counts are the same after a backup and restore', async () => {
    const s = await fresh()
    let w = pickExam(pickExam(s.world, s.newId, cuet, kinds).world, s.newId, nlsat, kinds).world
    const c = indexOf(w).all('objective')[0]
    w = tickAll(w, s.newId, tickable(viewOf(w, packs, c), sid(w, 'Constitution of India')), MON)
    w = setNotes(w, s.newId, sid(w, 'News: legal'), 'A note', MON)
    w = addFromText(w, s.newId, 'Right to equality\nRight to freedom\nRight to constitutional remedies', sid(w, 'Fundamental Rights'))
    const line = (x: World) => theoryLine(countsFor(x, packs, objective(x, c.id)))
    expect(line(w)).toBe('Theory: 3 of 41 done, 1 being read, and 0 of 3 you added')
    await s.save(w)
    const other = await fresh()
    const restored = await other.restore(await s.backup())
    expect(line(restored)).toBe('Theory: 3 of 41 done, 1 being read, and 0 of 3 you added')
  })

  it('brings a picked exam up to date with its pack file, keeping marks, notes and the person\'s own day', async () => {
    const s = await fresh()
    let w = pickExam(s.world, s.newId, cuet, kinds).world
    const legal = sid(w, 'Latin legal terms')
    w = setNotes(w, s.newId, legal, 'Res judicata', MON)
    const s2 = openSession(w, s.newId, ctxFor(MON), legal)
    w = markSession(s2.world, s.newId, ctxFor(MON), s2.session, 'yes')
    const paper = cuet.papers[0]
    const changed: Pack = {
      ...cuet, examDay: '2026-03-09',
      papers: [{ ...paper, syllabus: paper.syllabus.filter((l) => !l.includes('Latin legal terms') && !l.includes('Write ten Latin')).map((l) => l.replace('Draw one food chain.', 'Draw two food chains.')) }, cuet.papers[1]],
    }
    w = syncPacks(w, s.newId, [changed, nlsat])
    const o = indexOf(w).all('objective')[0]
    expect(o.day).toBe('2026-03-09')
    expect(indexOf(w).find('Latin legal terms')).toBe(legal)
    expect(indexOf(w).marks(legal).length).toBe(1)
    expect(indexOf(w).note(legal)?.text).toBe('Res judicata')
    expect(countsFor(w, [changed], o).all).toBe(40)
    expect(indexOf(w).details(sid(w, 'Environment')).find((d) => d.key === 'ask')?.text).toContain('Draw two food chains.')
    const own = { ...o, day: '2026-03-20', dayOwn: true }
    w = { ...w, records: { ...w.records, [o.id]: own } }
    w = syncPacks(w, s.newId, [cuet])
    expect(indexOf(w).all('objective')[0].day).toBe('2026-03-20')
  })
})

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
