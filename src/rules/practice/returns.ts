import { indexOf } from '../index'
import type { Returned } from '../returns'
import type { World } from '../types'
import { stockOf } from './stock'

const cache = new WeakMap<object, Map<string, { day: string; seq: number }[]>>()

/** The days of each subject's wrong answers. */
function slips(world: World) {
  const hit = cache.get(world.records)
  if (hit) return hit
  const stock = stockOf(world)
  const out = new Map<string, { day: string; seq: number }[]>()
  for (const set of stock.sets) {
    for (const a of stock.answers(set.id)) {
      const subject = stock.outcome(a) === 'wrong' ? stock.subject(a) : undefined
      if (subject && a.day) out.set(subject, [...(out.get(subject) ?? []), { day: a.day, seq: a.seq ?? a.n }])
    }
  }
  cache.set(world.records, out)
  return out
}

/** A subject's list, from which its return is worked out: its marks and its wrong answers, in order. */
export function returnsOf(world: World, subject: string): Returned[] {
  const marks = indexOf(world).marks(subject)
  const wrong = slips(world).get(subject)
  if (!wrong) return marks
  return [...marks.map((m) => ({ day: m.day, seq: m.n, mark: m.mark })), ...wrong.map((w) => ({ ...w, slip: true as const }))]
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.seq - b.seq))
}
