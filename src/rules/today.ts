import { showDay } from './days'
import { distancesFrom, follows, underKeepReturning } from './graph'
import { indexOf } from './index'
import { objectiveLabel, openOrder } from './objectives'
import { returnsOf } from './practice/returns'
import { viewOf } from './progress'
import { dueMarksOn, MARK_WORDS, returnState } from './returns'
import type { Ctx, Day, ObjectiveRec, SessionRec, World } from './types'

export type Offer =
  | { rule: 1 | 2 | 3 | 4 | 5; subject: string; reason: string; extra: boolean; session?: string }
  | { rule: 6 }

export const STARTED = "You started this and didn't finish."
export const EXTRA = "Today's work is done. This one is extra."
export const NOTHING = 'Nothing new on your map.'

const and = (list: string[]) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`)

/** One subject and one reason. The first rule that applies. */
export function offer(world: World, ctx: Ctx): Offer {
  const { today, packs } = ctx
  const ix = indexOf(world)
  const order = openOrder(world, today)
  const kr = underKeepReturning(world, packs)
  const dist = new Map<string, Map<string, number>>()
  const distOf = (o: ObjectiveRec) => {
    let d = dist.get(o.id)
    if (!d) dist.set(o.id, (d = distancesFrom(ix, o.id, follows(o))))
    return d
  }
  const all = ix.all('objective')
  const openServed = (s: string) => order.filter((o) => distOf(o).has(s))
  const eligible = (s: string) => ix.putOff(s)?.day !== today && !ix.isSuggested(s) && (openServed(s).length > 0 || !all.some((o) => distOf(o).has(s)))

  // The one last on the screen comes first. A session's time of change moves on each time it's left.
  const left = (s: SessionRec) => s.changed ?? ''
  const sessions = ix.all('session').filter((s) => s.open && eligible(s.subject)).sort((a, b) => (left(a) < left(b) ? 1 : left(a) > left(b) ? -1 : b.n - a.n))
  if (sessions[0]) return { rule: 1, subject: sessions[0].subject, reason: STARTED, extra: false, session: sessions[0].id }

  const subjects = ix.all('subject')
  const due: { id: string; day: Day; reason: string }[] = []
  let dueMarkedToday = 0
  let firstMarkToday = false
  for (const s of subjects) {
    const marks = ix.marks(s.id)
    if (!marks.length) continue
    dueMarkedToday += dueMarksOn(returnsOf(world, s.id), kr.has(s.id), today)
    if (marks[0].day === today) firstMarkToday = true
    const st = returnState(returnsOf(world, s.id), kr.has(s.id))
    if (st.finished || !st.due || st.due > today || !eligible(s.id)) continue
    const said = `Last time you said ${MARK_WORDS[st.last ?? 'yes']}.`
    due.push({ id: s.id, day: st.due, reason: st.due === today ? `Back today. ${said}` : `Due on ${showDay(st.due)}. ${said}` })
  }
  due.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
  if (due[0] && dueMarkedToday < 3) return { rule: 2, subject: due[0].id, reason: due[0].reason, extra: false }

  const pick = (o: ObjectiveRec, tieTest: boolean) => pickNew(world, ctx, o, order, tieTest, eligible, openServed)
  if (!firstMarkToday) {
    for (const o of order) {
      const p = pick(o, true)
      if (p) return { rule: 3, ...p, extra: false }
    }
  }
  if (due[0]) return { rule: 4, subject: due[0].id, reason: due[0].reason, extra: false }
  for (const o of order.slice(1)) {
    const p = pick(o, false)
    if (p) return { rule: 5, ...p, extra: true }
  }
  const p = order[0] && pick(order[0], true)
  if (p) return { rule: 5, ...p, extra: true }
  return { rule: 6 }
}

/** A new subject from one objective: go down by the smallest share tried until a subject with no parts. */
function pickNew(
  world: World, ctx: Ctx, o: ObjectiveRec, order: ObjectiveRec[], tieTest: boolean,
  eligible: (s: string) => boolean, openServed: (s: string) => ObjectiveRec[],
): { subject: string; reason: string } | undefined {
  const v = viewOf(world, ctx.packs, o)
  const ix = v.ix
  const memo = new Map<string, boolean>()
  const hasNew = (s: string, path = new Set<string>()): boolean => {
    const m = memo.get(s)
    if (m !== undefined) return m
    if (path.has(s)) return false
    path.add(s)
    const ps = v.parts(s)
    const r = ps.length === 0 ? ix.marks(s).length === 0 && eligible(s) : ps.some((p) => hasNew(p, path))
    path.delete(s)
    memo.set(s, r)
    return r
  }
  const share = (s: string): [number, number] => {
    const leaves = v.parts(s).length ? v.leaves(s) : [s]
    return [leaves.filter((l) => v.tried(l)).length, leaves.length]
  }
  const descend = (from: string): { at: string; parent: string } | undefined => {
    let at = from
    let parent = from
    for (;;) {
      const ps = v.parts(at).filter((p) => hasNew(p))
      if (!ps.length) break
      let best = ps[0]
      for (const p of ps.slice(1)) {
        const [t1, a1] = share(best)
        const [t2, a2] = share(p)
        const cmp = t2 * a1 - t1 * a2
        if (cmp < 0 || (cmp === 0 && tieTest && openServed(p).length > openServed(best).length)) best = p
      }
      parent = at
      at = best
      if (!v.parts(at).length) break
    }
    return at === from ? undefined : { at, parent }
  }
  const found = descend(o.id)
  if (!found) return undefined
  let { at } = found
  let neededBy: string | undefined
  const seen = new Set([at])
  for (;;) {
    const before = ix.to(at).filter((c) => c.type === 'before' && v.follow(c) && !seen.has(c.from) && !v.tried(c.from) && eligible(c.from))
      .sort((a, b) => a.n - b.n)[0]
    if (!before) break
    neededBy = at
    at = before.from
    seen.add(at)
    if (v.parts(at).length) {
      const inner = descend(at)
      if (inner) at = inner.at
      break
    }
  }
  // Going into a parent that is needed before its own part can lead back to where it started.
  if (at === found.at) neededBy = undefined
  if (neededBy) return { subject: at, reason: `New. Needed before ${ix.name(neededBy)}.` }
  const served = openServed(at)
  if (served.length > 1) {
    const front = order[0]
    const rest = served.filter((x) => x !== front).sort((a, b) => (a.day ?? '9999') < (b.day ?? '9999') ? -1 : (a.day ?? '9999') > (b.day ?? '9999') ? 1 : a.n - b.n)
    const names = [...(served.includes(front) ? [front] : []), ...rest].map(objectiveLabel)
    return { subject: at, reason: `New. It counts for ${and(names)}.` }
  }
  const parent = found.parent
  const leaves = v.leaves(parent)
  const tried = leaves.filter((l) => v.tried(l)).length
  const where = parent === o.id ? objectiveLabel(o) : ix.name(parent)
  return { subject: at, reason: `New. Part of ${where}: ${tried} of ${leaves.length} tried.` }
}
