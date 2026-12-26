import { indexOf } from '../index'
import type { World } from '../types'
import type { Tallied } from './score'
import { stockOf, type Outcome } from './stock'
import type { AnswerRec, SetRec } from './types'

export interface Result {
  counts: Tallied
  /** Every answer that could be marked, in order. */
  rows: { a: AnswerRec; outcome: Outcome }[]
  subjects: { name: string; right: number; all: number }[]
  needReason: number
  unchecked: number
  /** Numbers of a paper whose right letter isn't there. */
  noKey: number
}

export const NO_SUBJECT = 'No subject yet'

/** Whether an answer counts in accuracy: its question is checked and no sample, or its paper's own key was used. */
function isChecked(world: World, set: SetRec, a: AnswerRec): boolean {
  const stock = stockOf(world)
  const item = stock.item(a.item)
  return item ? stock.isChecked(item) : Boolean(set.paper?.keyCame)
}

export function resultOf(world: World, id: string): Result {
  const stock = stockOf(world)
  const ix = indexOf(world)
  const set = stock.set(id) as SetRec
  const all = stock.answers(id)
  const rows = all.flatMap((a) => { const outcome = stock.outcome(a); return outcome ? [{ a, outcome }] : [] })
  const subjects = new Map<string, { name: string; right: number; all: number }>()
  for (const r of rows) {
    const s = stock.subject(r.a)
    const name = s ? ix.name(s) : NO_SUBJECT
    const line = subjects.get(name) ?? { name, right: 0, all: 0 }
    subjects.set(name, { name, right: line.right + (r.outcome === 'right' ? 1 : 0), all: line.all + 1 })
  }
  const count = (o: Outcome) => rows.filter((r) => r.outcome === o).length
  return {
    counts: { right: count('right'), wrong: count('wrong'), blank: count('blank') },
    rows, subjects: [...subjects.values()],
    needReason: rows.filter((r) => r.outcome === 'wrong' && !stock.said(id, r.a.no).reason).length,
    unchecked: rows.filter((r) => !isChecked(world, set, r.a)).length,
    noKey: set.paper && set.stage === 'done' ? all.length - rows.length : 0,
  }
}

/** A set isn't finished until every wrong answer has a reason. */
export function unfinished(world: World, objective: string): { set: SetRec; needReason: number }[] {
  return stockOf(world).sets.filter((s) => s.objective === objective)
    .map((set) => ({ set, needReason: set.stage === 'done' ? resultOf(world, set.id).needReason : 0 }))
    .filter((x) => x.set.stage !== 'done' || x.needReason > 0).reverse()
}

/** "3 still need a reason". */
export const reasonLine = (n: number): string => (n === 1 ? '1 still needs a reason' : `${n} still need a reason`)

export function uncheckedLine(n: number): string | undefined {
  if (!n) return undefined
  return n === 1 ? "1 question here isn't checked, so it doesn't count in your accuracy." : `${n} questions here aren't checked, so they don't count in your accuracy.`
}

export interface Accuracy { right: number; all: number }

/** Of the checked questions answered for an objective, how many were right. A blank is no answer. */
export function accuracyOf(world: World, objective: string): Accuracy {
  const stock = stockOf(world)
  const out = { right: 0, all: 0 }
  for (const set of stock.sets) {
    if (set.objective !== objective) continue
    for (const a of stock.answers(set.id)) {
      const o = stock.outcome(a)
      if ((o !== 'right' && o !== 'wrong') || !isChecked(world, set, a)) continue
      out.all++
      if (o === 'right') out.right++
    }
  }
  return out
}

/** "72% right, from 54 checked questions". */
export function accuracyLine({ right, all }: Accuracy): string {
  if (!all) return 'No checked questions yet.'
  return `${Math.round((100 * right) / all)}% right, from ${all} checked ${all === 1 ? 'question' : 'questions'}`
}

/** How long a set took: the clock's own time, or the time its questions were on the screen. */
export function secondsUsed(world: World, set: SetRec): number {
  if (set.until && set.ended) return Math.min(set.limit ?? Infinity, Math.round((Date.parse(set.ended) - Date.parse(set.started)) / 1000))
  return stockOf(world).answers(set.id).reduce((sum, a) => sum + a.seconds, 0)
}
