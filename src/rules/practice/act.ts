import type { NewId } from '../apply'
import { change } from '../draft'
import type { Day, World } from '../types'
import { stockOf } from './stock'
import type { AboutRec, AnswerRec, ChoicePart, ItemFactRec, PaperInfo, SetRec } from './types'

// What a person does in a set. The moment and the day are given, because the rules never read the clock.

export interface Moment { iso: string; day: Day }

interface NewSet {
  objective: string; part?: ChoicePart; way: 'timed' | 'slowly'; now: Moment; seconds?: number; until?: string; session?: string
  /** The questions, or how many numbers a paper has. */
  items: string[] | number; paper?: PaperInfo
}

export function startSet(world: World, newId: NewId, s: NewSet): { world: World; set: string } {
  let id = ''
  const next = change(world, newId, (d) => {
    const items = typeof s.items === 'number' ? Array.from({ length: s.items }, () => undefined) : s.items
    id = d.add<SetRec>({
      t: 'set', objective: s.objective, part: s.part?.id, way: s.way, stage: 'open', at: 1, started: s.now.iso, until: s.until, limit: s.seconds,
      marking: s.part ? { ...s.part.marking } : undefined, session: s.session, paper: s.paper,
    }).id
    items.forEach((item, i) => { d.add<AnswerRec>({ t: 'answer', set: id, no: i + 1, item, out: [], open: s.way === 'timed', seconds: 0 }) })
  })
  return { world: next, set: id }
}

export function changeSet(world: World, newId: NewId, set: string, patch: Partial<SetRec>): World {
  const s = stockOf(world).set(set)
  return s ? change(world, newId, (d) => { d.set({ ...s, ...patch }) }) : world
}

export function changeAnswer(world: World, newId: NewId, id: string, fn: (a: AnswerRec) => Partial<AnswerRec>): World {
  const a = world.records[id]
  return a?.t === 'answer' ? change(world, newId, (d) => { d.set({ ...a, ...fn(a) }) }) : world
}

/** Slowly, an answer stands and is marked at once. Otherwise it can change until the set ends. */
export function choose(world: World, newId: NewId, id: string, choice: number, day: Day): World {
  const a = world.records[id]
  if (a?.t !== 'answer') return world
  const set = stockOf(world).set(a.set)
  if (!set || set.stage !== 'open' || a.day) return world
  return change(world, newId, (d) => {
    d.set({ ...a, choice, ...(set.way === 'slowly' ? { day, seq: d.settings.nextN++ } : {}) })
  })
}

/** Struck through, and back again. */
export const ruleOut = (world: World, newId: NewId, id: string, choice: number): World =>
  changeAnswer(world, newId, id, (a) => ({ out: a.out.includes(choice) ? a.out.filter((c) => c !== choice) : [...a.out, choice] }))

/** Ends the answering. A paper then waits for its key. In any other set, what has no answer is blank from here on. */
export function endSet(world: World, newId: NewId, set: string, now: Moment): World {
  const stock = stockOf(world)
  const s = stock.set(set)
  if (!s || s.stage !== 'open') return world
  return change(world, newId, (d) => {
    d.set<SetRec>({ ...s, stage: s.paper ? 'key' : 'done', ended: now.iso })
    if (!s.paper) for (const a of stock.answers(set)) if (!a.day) d.set({ ...a, day: now.day, seq: d.settings.nextN++ })
  })
}

/** Ends every set whose clock has reached zero, at the moment it did, and keeps the answers. */
export function endTimed(world: World, newId: NewId, now: number, dayOf: (at: Date) => Day): World {
  let next = world
  for (const s of stockOf(world).sets) {
    if (s.stage === 'open' && s.until && Date.parse(s.until) <= now) next = endSet(next, newId, s.id, { iso: s.until, day: dayOf(new Date(s.until)) })
  }
  return next
}

/** Keeps, changes or takes back one thing the person says of an answer. */
export function say(world: World, newId: NewId, set: string, no: number, what: AboutRec['what'], value: string | undefined): World {
  const have = Object.values(world.records).find((r) => r.t === 'about' && r.set === set && r.no === no && r.what === what) as AboutRec | undefined
  return change(world, newId, (d) => {
    if (!value) { if (have) d.remove(have.id) } else if (have) d.set({ ...have, value })
    else d.add<AboutRec>({ t: 'about', set, no, what, value })
  })
}

/** Keeps, changes or takes back a fact about a question: its subject, that it's checked, or that it's set aside. */
export function setFact(world: World, newId: NewId, item: string, what: ItemFactRec['what'], value: string | undefined): World {
  const have = Object.values(world.records).find((r) => r.t === 'itemfact' && r.item === item && r.what === what) as ItemFactRec | undefined
  return change(world, newId, (d) => {
    if (!value) { if (have) d.remove(have.id) } else if (have) d.set({ ...have, value })
    else d.add<ItemFactRec>({ t: 'itemfact', item, what, value })
  })
}
