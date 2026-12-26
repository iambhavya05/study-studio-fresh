import { follows, underOf } from '../graph'
import { indexOf } from '../index'
import type { ObjectiveRec, Pack, World } from '../types'
import { stockOf } from './stock'
import type { ChoicePart, ItemRec } from './types'

// Which questions a set takes, and in what order. Every number about an exam comes from its pack.

export const choiceParts = (pack: Pack | undefined): ChoicePart[] => (pack?.parts ?? []).filter((p): p is ChoicePart => p.kind === 'choice')

/** The subjects a part takes its questions from, by this exam's own connections. With only, that one and what's under it. */
export function subjectsFor(world: World, o: ObjectiveRec, part?: ChoicePart, only?: string): Set<string> {
  const ix = indexOf(world)
  const follow = follows(o)
  const all = new Set(underOf(ix, o.id, follow))
  let own = all
  if (part && part.subjects !== 'all') {
    own = new Set()
    for (const name of part.subjects) {
      const id = ix.find(name)
      if (id && all.has(id)) for (const s of [id, ...underOf(ix, id, follow)]) own.add(s)
    }
  }
  if (!only) return own
  const under = new Set([only, ...underOf(ix, only, follow)])
  return new Set([...own].filter((s) => under.has(s)))
}

/** The questions with options on these subjects, without any that are set aside. */
export function poolFor(world: World, subjects: Set<string>): ItemRec[] {
  const stock = stockOf(world)
  return stock.items.filter((i) => !i.write && !stock.isAside(i.id) && subjects.has(stock.subjectOf(i) ?? ''))
}

/** Never answered first, then last answered wrong, then the oldest. */
function rank(world: World, i: ItemRec): [number, number] {
  const stock = stockOf(world)
  const last = stock.history(i.id).filter((a) => a.choice !== undefined).pop()
  if (!last) return [0, 0]
  return [stock.outcome(last) === 'wrong' ? 1 : 2, last.seq ?? 0]
}
const before = (a: [number, number], b: [number, number]) => a[0] - b[0] || a[1] - b[1]

function ranked(world: World, items: ItemRec[]): ItemRec[] {
  const ranks = new Map(items.map((i) => [i.id, rank(world, i)]))
  return [...items].sort((a, b) => before(ranks.get(a.id) as [number, number], ranks.get(b.id) as [number, number]) || a.n - b.n)
}

/** Each passage with its questions. A passage comes as early as the first of its questions would. */
function passagesOf(world: World, items: ItemRec[]): ItemRec[][] {
  const groups = new Map<string, ItemRec[]>()
  for (const i of ranked(world, items)) if (i.passage) groups.set(i.passage, [...(groups.get(i.passage) ?? []), i])
  return [...groups.values()].map((g) => g.sort((a, b) => a.n - b.n))
}

/** Questions on one passage follow each other. */
function together(items: ItemRec[], passagesFirst: boolean): ItemRec[] {
  const out: ItemRec[] = []
  const done = new Set<string>()
  for (const i of passagesFirst ? [...items.filter((x) => x.passage), ...items.filter((x) => !x.passage)] : items) {
    if (!i.passage) out.push(i)
    else if (!done.has(i.passage)) {
      done.add(i.passage)
      out.push(...items.filter((x) => x.passage === i.passage).sort((a, b) => a.n - b.n))
    }
  }
  return out
}

export interface Choice { id: string; label: string; unit: 'passages' | 'questions'; wanted: number; have: number; items: string[] }
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

/** The sets on offer for one part, or for an objective with no pack. */
export function choicesFor(world: World, o: ObjectiveRec, part?: ChoicePart, only?: string): Choice[] {
  const pool = poolFor(world, subjectsFor(world, o, part, only))
  const questions = (id: string, label: string, wanted: number, from: ItemRec[], passagesFirst = false): Choice => {
    const items = together(from.slice(0, wanted), passagesFirst)
    return { id, label, unit: 'questions', wanted, have: items.length, items: items.map((i) => i.id) }
  }
  const all = ranked(world, pool)
  if (!part) return [questions('10', '10 questions', 10, all)]
  if (part.groupBy !== 'passage') {
    return [10, 25].filter((n) => n < part.questions).map((n) => questions(String(n), `${n} questions`, n, all))
      .concat(questions('full', 'The full part', part.questions, all, true))
  }
  const groups = passagesOf(world, pool)
  const single = all.filter((i) => !i.passage)
  const passages = [1, 3, 6].map((n): Choice => {
    const taken = groups.slice(0, n)
    return { id: `p${n}`, label: count(n, 'passage'), unit: 'passages', wanted: n, have: taken.length, items: taken.flat().map((i) => i.id) }
  })
  // The full part takes whole passages while they fit, then single questions, then what's left of the passages.
  const full: ItemRec[] = []
  const later: ItemRec[] = []
  for (const g of groups) (full.length + g.length <= part.questions ? full : later).push(...g)
  return [...passages, questions('single', '10 single questions', 10, single), questions('full', 'The full part', part.questions, [...full, ...single, ...later], true)]
}

/** Said when there are fewer than the person asked for. */
export function shortLine(c: Choice): string | undefined {
  if (c.have >= c.wanted) return undefined
  const what = c.unit === 'passages' ? 'passage' : c.id === 'single' ? 'single question' : 'question'
  if (c.have === 0) return `There are no ${what}s for this yet.`
  return c.have === 1 ? `There is only 1 ${what} for this, so the set uses that.` : `There are only ${c.have} ${what}s for this, so the set uses those.`
}

export const secondsFor = (part: ChoicePart, questions: number): number => Math.round((questions * part.minutes * 60) / part.questions)

/** The subjects that have questions, each with how many are in it and under it, in the order of the map. */
export function subjectsWithQuestions(world: World, o: ObjectiveRec, part?: ChoicePart): { id: string; count: number }[] {
  const ix = indexOf(world)
  const follow = follows(o)
  const own = subjectsFor(world, o, part)
  const stock = stockOf(world)
  const tally = new Map<string, number>()
  for (const i of poolFor(world, own)) {
    const s = stock.subjectOf(i) as string
    tally.set(s, (tally.get(s) ?? 0) + 1)
  }
  return underOf(ix, o.id, follow).filter((s) => own.has(s)).map((id) => ({
    id, count: [id, ...underOf(ix, id, follow)].filter((s) => own.has(s)).reduce((sum, s) => sum + (tally.get(s) ?? 0), 0),
  })).filter((s) => s.count > 0)
}

/** "Answer questions on this": up to 5 on a subject and what's under it, and the part it belongs to, if there is one. */
export function subjectSet(world: World, o: ObjectiveRec, pack: Pack | undefined, subject: string): { items: string[]; part?: ChoicePart } {
  const under = new Set([subject, ...underOf(indexOf(world), subject, follows(o))])
  const items = together(ranked(world, poolFor(world, under)).slice(0, 5), false)
  return { items: items.map((i) => i.id), part: partOf(world, o, pack, items) }
}

/** The first part that all these questions fit. */
export function partOf(world: World, o: ObjectiveRec, pack: Pack | undefined, items: ItemRec[]): ChoicePart | undefined {
  const stock = stockOf(world)
  return choiceParts(pack).find((p) => {
    const own = subjectsFor(world, o, p)
    return items.every((i) => own.has(stock.subjectOf(i) ?? ''))
  })
}
