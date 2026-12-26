import { distancesFrom, follows } from './graph'
import { indexOf } from './index'
import { kindOf, objectiveLabel, openOrder } from './objectives'
import type { Ctx, ObjectiveRec, Uses, World } from './types'

export function serves(world: World, subject: string, o: ObjectiveRec): boolean {
  return subject !== o.id && distancesFrom(indexOf(world), o.id, follows(o)).has(subject)
}

/** One line on how a subject serves an objective, by the shortest way up. */
export function serveLine(world: World, subject: string, o: ObjectiveRec): string {
  const ix = indexOf(world)
  const follow = follows(o)
  const dist = distancesFrom(ix, o.id, follow)
  const label = objectiveLabel(o)
  const d = dist.get(subject)
  if (d === undefined || subject === o.id) {
    const related = [...ix.from(subject).map((c) => ({ c, other: c.to })), ...ix.to(subject).map((c) => ({ c, other: c.from }))]
      .filter((r) => r.c.type === 'related' && r.other !== subject)
      .sort((a, b) => a.c.n - b.c.n)
    const way = related.find((r) => dist.has(r.other) && r.other !== o.id)
    return way ? `Side trip from ${ix.name(way.other)}.` : 'Side trip.'
  }
  const up = ix.from(subject)
    .filter((c) => (c.type === 'part' || c.type === 'before') && follow(c) && dist.get(c.to) === d - 1)
    .sort((a, b) => a.n - b.n)[0]
  if (up.to === o.id) return `Part of ${label}.`
  return `${up.type === 'part' ? 'Part of' : 'Needed before'} ${ix.name(up.to)}, for ${label}.`
}

/** The objective whose kind a subject uses: the one in front if the subject serves it, otherwise the first open one it serves. */
export function questionObjective(world: World, ctx: Ctx, subject: string): ObjectiveRec | undefined {
  const order = openOrder(world, ctx.today)
  const front = order[0]
  if (front && serves(world, subject, front)) return front
  return order.find((o) => serves(world, subject, o)) ?? front
}

function detail(world: World, subject: string, key: 'why' | 'ask' | 'try'): string | undefined {
  return indexOf(world).details(subject).find((d) => d.key === key)?.text
}

export const whyOf = (world: World, subject: string) => detail(world, subject, 'why')

/** The ASK of the nearest subject above that contains {subject}. */
function askAbove(world: World, subject: string, o: ObjectiveRec | undefined): string | undefined {
  const ix = indexOf(world)
  const follow = follows(o)
  const seen = new Set([subject])
  let layer = [subject]
  while (layer.length) {
    const next: string[] = []
    for (const id of layer) {
      for (const c of ix.from(id).filter((x) => x.type === 'part' && follow(x)).sort((a, b) => a.n - b.n)) {
        if (seen.has(c.to) || !ix.isSubject(c.to)) continue
        seen.add(c.to)
        const ask = detail(world, c.to, 'ask')
        if (ask?.includes('{subject}')) return ask
        next.push(c.to)
      }
    }
    layer = next
  }
  return undefined
}

export interface Question { text: string; uses: Uses; objective?: ObjectiveRec }

/** Where the question comes from, by the kind's "uses". */
export function questionFor(world: World, ctx: Ctx, subject: string): Question {
  const ix = indexOf(world)
  const o = questionObjective(world, ctx, subject)
  const kind = kindOf(ctx.kinds, o?.kind)
  const name = ix.name(subject)
  let text: string | undefined
  if (kind.uses === 'OWN QUESTION') {
    const own = ix.ownQuestion(subject)?.text.trim()
    if (own && ix.marks(subject).length > 0) text = `Last time you asked: ${own} What can you say about it now?`
  } else {
    const key = kind.uses === 'ASK' ? 'ask' : 'try'
    text = ix.question(subject)?.text || detail(world, subject, key)
    if (!text && key === 'ask') text = askAbove(world, subject, o)
  }
  return { text: (text || kind.try).split('{subject}').join(name), uses: kind.uses, objective: o }
}

/** The text to paste into any AI chat, for the objective that gives the session its question. It never holds notes, answers or marks. */
export function aiText(world: World, ctx: Ctx, subject: string, session?: ObjectiveRec): string {
  const ix = indexOf(world)
  const o = session ?? questionObjective(world, ctx, subject)
  const serve = o ? serveLine(world, subject, o) : 'Side trip.'
  const why = o ? objectiveLabel(o) : ix.name(subject)
  return `I'm learning ${ix.name(subject)}. ${serve} Why I'm learning: ${why}. Explain it in plain words, in under 300 words. Start with what it is and why it matters, give one everyday example, and end with the three things to remember. Name the book, law or official page where I can check it. If you aren't sure of something, say so. Don't quiz me.`
}
