import { follows, keepReturning, leavesOf, paperOnly, partsOf, underOf, type Follow } from './graph'
import { indexOf, type Index } from './index'
import type { ObjectiveRec, Pack, World } from './types'

export type Theory = 'none' | 'reading' | 'done'
export const THEORY_WORDS: Record<Theory, string> = { none: 'Theory not started', reading: 'Reading theory', done: 'Theory done' }

/** Tried and theory for one objective's view of the map (by the connections it follows). */
export interface View {
  ix: Index
  follow: Follow
  parts(id: string): string[]
  tried(id: string): boolean
  theory(id: string): Theory
  canBeDone(id: string): boolean
  /** The smallest subjects inside a subject or objective. */
  leaves(id: string): string[]
}

const cache = new WeakMap<object, Map<string, View>>()

export function viewOf(world: World, packs: Pack[], o: ObjectiveRec | undefined): View {
  const key = o ? `${o.id}|${o.pack ?? ''}|${o.paper ?? ''}` : '-'
  const byKey = cache.get(world.records) ?? new Map<string, View>()
  const hit = byKey.get(key)
  if (hit) return hit
  const ix = indexOf(world)
  const follow = follows(o)
  const kr = keepReturning(world, packs)
  const partMemo = new Map<string, string[]>()
  const parts = (id: string) => {
    let p = partMemo.get(id)
    if (!p) partMemo.set(id, (p = partsOf(ix, id, follow)))
    return p
  }
  const triedMemo = new Map<string, boolean>()
  const tried = (id: string, path = new Set<string>()): boolean => {
    const m = triedMemo.get(id)
    if (m !== undefined) return m
    if (path.has(id)) return false
    path.add(id)
    const ps = parts(id)
    const v = ix.marks(id).length > 0 || (ps.length > 0 && ps.every((p) => tried(p, path)))
    path.delete(id)
    triedMemo.set(id, v)
    return v
  }
  const canBeDone = (id: string) => !kr.has(id)
  const theoryMemo = new Map<string, Theory>()
  const theory = (id: string, path = new Set<string>()): Theory => {
    const m = theoryMemo.get(id)
    if (m) return m
    if (path.has(id)) return 'none'
    path.add(id)
    const t = ix.theory(id)
    const ps = parts(id)
    const inner = ps.map((p) => theory(p, path))
    let v: Theory = 'none'
    if (canBeDone(id) && (t.done || (ps.length > 0 && inner.every((x) => x === 'done')))) v = 'done'
    else if (t.start || t.done || inner.some((x) => x !== 'none')) v = 'reading'
    path.delete(id)
    theoryMemo.set(id, v)
    return v
  }
  const view: View = {
    ix, follow, parts, canBeDone,
    tried: (id) => tried(id),
    theory: (id) => theory(id),
    leaves: (id) => leavesOf(ix, id, follow),
  }
  byKey.set(key, view)
  cache.set(world.records, byKey)
  return view
}

export interface Tally { all: number; tried: number; done: number; reading: number }
export interface Counts extends Tally { exam: boolean; added?: Tally }

function tally(v: View, ids: string[]): Tally {
  return {
    all: ids.length,
    tried: ids.filter((id) => v.tried(id)).length,
    done: ids.filter((id) => v.theory(id) === 'done').length,
    reading: ids.filter((id) => v.theory(id) === 'reading').length,
  }
}

/** An exam counts the smallest subjects in its paper, and what the person added apart. Others count everything under them. */
export function countsFor(world: World, packs: Pack[], o: ObjectiveRec): Counts {
  const v = viewOf(world, packs, o)
  if (!o.pack) return { exam: false, ...tally(v, underOf(v.ix, o.id, v.follow)) }
  const paper = new Set(underOf(v.ix, o.id, paperOnly(o)))
  const leaves = leavesOf(v.ix, o.id, paperOnly(o))
  const added = underOf(v.ix, o.id, v.follow).filter((id) => !paper.has(id))
  return { exam: true, ...tally(v, leaves), added: added.length ? tally(v, added) : undefined }
}

export function recallLine(c: Counts): string {
  if (!c.exam) return `${c.tried} of ${c.all} tried so far`
  return `${c.tried} of ${c.all} tried${c.added ? `, and ${c.added.tried} of ${c.added.all} you added` : ''}`
}

export function theoryLine(c: Counts): string {
  const reading = c.reading ? `, ${c.reading} being read` : ''
  if (!c.exam) return `Theory: ${c.done} of ${c.all} done so far${reading}`
  return `Theory: ${c.done} of ${c.all} done${reading}${c.added ? `, and ${c.added.done} of ${c.added.all} you added` : ''}`
}

/** For a row with parts: "Theory 3 of 10 done, 2 being read. Recall 2 of 10 tried." */
export function rowCounts(v: View, id: string): string {
  const t = tally(v, v.leaves(id))
  const reading = t.reading ? `, ${t.reading} being read` : ''
  return `Theory ${t.done} of ${t.all} done${reading}. Recall ${t.tried} of ${t.all} tried.`
}

/** The smallest subjects inside that can be Done and aren't yet: what "Tick all" ticks. */
export function tickable(v: View, id: string): string[] {
  return v.leaves(id).filter((s) => v.canBeDone(s) && v.theory(s) !== 'done')
}
