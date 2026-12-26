import { afterEach, describe, expect, it } from 'vitest'
import { markSession, openSession, setNotes, toggleDone, updateSession } from '../src/rules/actions'
import { pickExam } from '../src/rules/apply'
import { indexOf } from '../src/rules/index'
import type { SessionRec, World } from '../src/rules/types'
import type { Backup } from '../src/storage/backupfile'
import { parseBackup } from '../src/storage/backupfile'
import { DB_VERSION, inTx, openDb } from '../src/storage/db'
import { Store } from '../src/storage/store'
import { fullPhone } from './helpers/phone'
import { ctxFor, cuet, kinds, MON, nlsat, sid } from './helpers/world'

// What the person typed must not be lost: when a save fails, when a restore is under way, and when the app is open twice.

let count = 0
const newName = () => `keeping-${++count}`
const open = (name: string, at = '2026-12-28T10:00:00Z') => Store.open(() => new Date(at), name)
const wait = (ms = 20) => new Promise((r) => setTimeout(r, ms))
const noted = (s: Store, w: World, text: string, subject = 'Algebra') => setNotes(w, s.newId, sid(w, subject), text, MON)
const note = (w: World, subject = 'Algebra') => indexOf(w).note(sid(w, subject))?.text
const reopened = async (name: string): Promise<World> => {
  const s = await open(name)
  const w = s.world
  s.close()
  return w
}
/** A device with an exam picked, and a backup file from another device. */
async function device(): Promise<{ name: string; s: Store; w: World; file: Backup }> {
  const other = await open(newName())
  await other.save(noted(other, pickExam(other.world, other.newId, nlsat, kinds).world, 'From the other device', 'Main point'))
  const name = newName()
  const s = await open(name)
  await s.save(pickExam(s.world, s.newId, cuet, kinds).world)
  return { name, s, w: s.world, file: JSON.parse(JSON.stringify(await other.backup())) as Backup }
}

let phone: ReturnType<typeof fullPhone> | undefined
afterEach(() => { phone?.end(); phone = undefined })

describe('a save that fails', () => {
  it('is told, kept, and written with the next one', async () => {
    const { name, s, w } = await device()
    const told: unknown[] = []
    s.onTrouble = (t) => told.push(t)
    phone = fullPhone()
    await s.save(noted(s, w, 'Written on a full phone')).catch(() => undefined)
    expect(told).toEqual(['unsaved'])
    phone.room()
    await s.save(toggleDone(s.world, s.newId, sid(w, 'Geometry'), MON))
    expect(told).toEqual(['unsaved', null])
    const kept = await reopened(name)
    expect(note(kept)).toBe('Written on a full phone')
    expect(indexOf(kept).all('theory').length).toBe(2)
  })

  it('is in a backup made meanwhile', async () => {
    const { s, w } = await device()
    phone = fullPhone()
    await s.save(noted(s, w, 'Only in memory so far')).catch(() => undefined)
    const b = await s.backup()
    expect(b.records.some((r) => r.t === 'note' && r.text === 'Only in memory so far')).toBe(true)
  })
})

describe('a restore', () => {
  it('waits for what is still being saved, and keeps it in the copy', async () => {
    const { s, w, file } = await device()
    s.save(noted(s, w, 'Still being saved'))
    await s.restore(file)
    expect((await s.backup()).records).toEqual(file.records)
    await s.undoRestore()
    expect(note(s.world)).toBe('Still being saved')
  })

  it('is not mixed with a change made while it runs', async () => {
    for (let step = 0; step < 24; step++) {
      const { s, w, file } = await device()
      const done = s.restore(file)
      for (let i = 0; i < step; i++) await new Promise((r) => setImmediate(r))
      s.save(noted(s, s.world === w ? w : s.world, 'Too late', s.world === w ? 'Algebra' : 'Main point')).catch(() => undefined)
      await done
      await wait(5)
      const now = await s.backup()
      const strays = now.records.filter((r) => 'subject' in r && !now.records.some((x) => x.id === r.subject))
      expect([step, strays.length]).toEqual([step, 0])
      s.close()
    }
  })

  it('tapped twice still leaves the first copy to undo to', async () => {
    for (let step = 0; step < 40; step++) {
      const { s, file } = await device()
      const before = (await s.backup()).records
      const first = s.restore(file)
      for (let i = 0; i < step; i++) await new Promise((r) => setImmediate(r))
      await Promise.all([first, s.restore(file)].map((p) => p.catch(() => undefined)))
      await s.undoRestore()
      expect([step, (await s.backup()).records.length]).toEqual([step, before.length])
      s.close()
    }
  })

  it('undone on a phone that was full leaves nothing of the restored data behind', async () => {
    const { name, s, file } = await device()
    const before = (await s.backup()).records
    await s.restore(file)
    phone = fullPhone()
    await s.save(noted(s, s.world, 'Written after the restore', 'Main point')).catch(() => undefined)
    phone.room()
    await s.undoRestore()
    await s.save({ ...s.world, settings: { ...s.world.settings, front: { objective: 'x', day: MON } } })
    expect(Object.keys((await reopened(name)).records).sort()).toEqual(before.map((r) => r.id).sort())
  })

  it('changes nothing when there is no room for it', async () => {
    const { name, s, file } = await device()
    const before = (await s.backup()).records
    phone = fullPhone()
    let failed = false
    await s.restore(file).catch(() => { failed = true })
    phone.room()
    expect(failed).toBe(true)
    expect((await s.backup()).records).toEqual(before)
    expect(Object.keys((await reopened(name)).records).length).toBe(before.length)
  })
})

it('a leftover that points to nothing stays out of the backup, so the file can always be restored', async () => {
  const { name, s, w } = await device()
  await s.save(noted(s, w, 'Mine'))
  const db = await openDb(name)
  const times = { created: '2026-12-28T10:00:00.000Z', changed: '2026-12-28T10:00:00.000Z' }
  await inTx(db, ['records'], 'readwrite', (t) => {
    t.objectStore('records').put({ id: 'stray-1', t: 'note', n: 9001, subject: 'nobody', text: 'Of a subject that is gone', ...times })
    t.objectStore('records').put({ id: 'stray-2', t: 'subject', n: 9002, ...times })
    t.objectStore('records').put({ id: 'stray-3', t: 'theory', n: 9003, subject: 'stray-2', what: 'done', day: MON, ...times })
  })
  db.close()
  const b = await s.backup()
  expect(parseBackup(JSON.stringify(b)).ok).toBe(true)
  expect(b.records.length).toBe(Object.keys(s.world.records).length)
})

describe('the app open twice', () => {
  it('each window has what the other one saved, so neither writes over it', async () => {
    const { name, s: one } = await device()
    const two = await open(name)
    const news = sid(one.world, 'News: national')
    const opened = openSession(one.world, one.newId, ctxFor(MON), news)
    await one.save(opened.world)
    await one.save(updateSession(one.world, one.newId, opened.session, { written: 'Everything I remember' }))
    await two.refresh()
    expect((two.world.records[opened.session] as SessionRec | undefined)?.written).toBe('Everything I remember')
    await two.save(updateSession(two.world, two.newId, opened.session, { seconds: 30 }))
    await one.refresh()
    const kept = (await reopened(name)).records[opened.session] as SessionRec
    expect([kept.written, kept.seconds]).toEqual(['Everything I remember', 30])
    expect((one.world.records[opened.session] as SessionRec).seconds).toBe(30)
  })

  it('a window is told when the other one saves', async () => {
    const { name, s: one, w } = await device()
    const two = await open(name)
    let heard = 0
    two.heard = () => { heard++ }
    await one.save(noted(one, w, 'Hello from the first window'))
    await wait(60)
    expect(heard).toBeGreaterThan(0)
  })

  it('what is typed while the other window is being read is not lost', async () => {
    const { name, s: one, w } = await device()
    const two = await open(name)
    await one.save(noted(one, w, 'First window'))
    const reading = two.refresh()
    const typed = two.save(noted(two, two.world, 'Second window', 'Geometry'))
    await Promise.all([reading, typed])
    await wait(40)
    const kept = await reopened(name)
    expect([note(kept), note(kept, 'Geometry')]).toEqual(['First window', 'Second window'])
    expect([note(two.world), note(two.world, 'Geometry')]).toEqual(['First window', 'Second window'])
  })

  it('an old window lets go when a newer version of the app needs the database', async () => {
    const { name, s } = await device()
    const told: unknown[] = []
    s.onTrouble = (t) => told.push(t)
    const got = await Promise.race([wait(500).then(() => 'stuck'), new Promise((r) => {
      const q = indexedDB.open(name, DB_VERSION + 1)
      q.onsuccess = () => { q.result.close(); r('open') }
      q.onerror = () => r('error')
    })])
    expect(got).toBe('open')
    expect(told).toEqual(['newer'])
  })
})

describe('times', () => {
  it('a removed record keeps the time it was made and the time it last changed, and the time it went', async () => {
    const name = newName()
    const at = { now: '2026-12-28T10:00:00.000Z' }
    const s = await Store.open(() => new Date(at.now), name)
    let w = pickExam(s.world, s.newId, cuet, kinds).world
    w = toggleDone(w, s.newId, sid(w, 'Geometry'), MON)
    await s.save(w)
    at.now = '2026-12-30T10:00:00.000Z'
    await s.save(toggleDone(s.world, s.newId, sid(w, 'Geometry'), '2026-12-30'))
    const gone = (await s.backup()).removed
    expect(gone.map((r) => [r.was, r.created, r.changed, r.removedAt])).toEqual([['theory', '2026-12-28T10:00:00.000Z', '2026-12-28T10:00:00.000Z', '2026-12-30T10:00:00.000Z']])
  })

  it('only what changed gets a new time, and the world in use has it too', async () => {
    const at = { now: '2026-12-28T10:00:00.000Z' }
    const s = await Store.open(() => new Date(at.now), newName())
    await s.save(pickExam(s.world, s.newId, cuet, kinds).world)
    const o = openSession(s.world, s.newId, ctxFor(MON), sid(s.world, 'Algebra'))
    await s.save(o.world)
    at.now = '2026-12-28T11:00:00.000Z'
    await s.save(markSession(s.world, s.newId, ctxFor(MON), o.session, 'yes'))
    const changed = Object.values(s.world.records).filter((r) => r.changed === '2026-12-28T11:00:00.000Z').map((r) => r.t).sort()
    expect(changed).toEqual(['mark', 'session'])
    expect(s.world.records[o.session].created).toBe('2026-12-28T10:00:00.000Z')
  })
})
