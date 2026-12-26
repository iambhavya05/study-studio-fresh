import { indexOf } from '../index'
import type { Day, MarkWord, World } from '../types'
import { NO_SUBJECT } from './result'
import { stockOf } from './stock'
import { REASONS, type AnswerRec, type SetRec } from './types'

/** One answer on the list. outcome is wrong or blank. */
export interface Miss { set: SetRec; a: AnswerRec; outcome: 'wrong' | 'blank'; day: Day; item?: string }

/**
 * What's on Mistakes, the newest first. A question is there once. It leaves when it's answered right on a later
 * day. A number of a paper leaves when the person says they can do it now.
 */
export function missesOf(world: World): Miss[] {
  const stock = stockOf(world)
  const out: Miss[] = []
  const add = (a: AnswerRec, outcome: 'wrong' | 'blank') => {
    const set = stock.set(a.set)
    if (set && a.day) out.push({ set, a, outcome, day: a.day, item: a.item })
  }
  for (const item of stock.items) {
    const past = stock.history(item.id)
    const since = (a: AnswerRec) => past.some((x) => stock.outcome(x) === 'right' && (x.day as Day) > (a.day as Day))
    const last = (outcome: 'wrong' | 'blank') => past.filter((a) => stock.outcome(a) === outcome).pop()
    const wrong = last('wrong')
    const blank = last('blank')
    if (wrong && !since(wrong)) add(wrong, 'wrong')
    else if (blank && !since(blank)) add(blank, 'blank')
  }
  for (const set of stock.sets) {
    if (!set.paper) continue
    for (const a of stock.answers(set.id)) {
      const outcome = stock.outcome(a)
      if ((outcome === 'wrong' || outcome === 'blank') && !stock.said(set.id, a.no).done) add(a, outcome)
    }
  }
  return out.sort((x, y) => (y.a.seq ?? 0) - (x.a.seq ?? 0))
}

export interface Group { name: string; list: Miss[] }

/** The same list by subject or by reason. Blanks have their own group, at the end. */
export function groupsOf(world: World, by: 'subject' | 'reason'): Group[] {
  const stock = stockOf(world)
  const ix = indexOf(world)
  const groups = new Map<string, Miss[]>()
  const blanks: Miss[] = []
  for (const m of missesOf(world)) {
    if (m.outcome === 'blank') {
      blanks.push(m)
      continue
    }
    const subject = stock.subject(m.a)
    const reason = REASONS.find((r) => r.id === stock.said(m.set.id, m.a.no).reason)
    const name = by === 'subject' ? (subject ? ix.name(subject) : NO_SUBJECT) : reason?.label ?? 'No reason yet'
    groups.set(name, [...(groups.get(name) ?? []), m])
  }
  const out = [...groups].map(([name, list]) => ({ name, list })).sort((a, b) => b.list.length - a.list.length)
  return blanks.length ? [...out, { name: 'Blanks', list: blanks }] : out
}

export interface WentWrong { subject: string; day: Day; mark: MarkWord; line?: string }

/** Every subject whose last mark wasn't Yes, with the line kept that time. It leaves with a Yes on a later day. */
export function wentWrong(world: World): WentWrong[] {
  const ix = indexOf(world)
  const lines = new Map(ix.all('session').filter((s) => s.mark && s.line.trim()).map((s) => [s.mark as string, s.line.trim()]))
  return ix.all('subject').flatMap((s): WentWrong[] => {
    const marks = ix.marks(s.id)
    const bad = marks.filter((m) => m.mark !== 'yes').pop()
    if (!bad || marks.some((m) => m.mark === 'yes' && m.day > bad.day)) return []
    return [{ subject: s.id, day: bad.day, mark: bad.mark, line: lines.get(bad.id) }]
  }).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0))
}
