import type { ItemRec, PracticeRec } from '../rules/practice/types'
import { isDay } from '../rules/days'
import type { RecType } from '../rules/types'

// What each kind of practice record must have, and what it may point to.

export type Check = (value: unknown) => boolean
export const text: Check = (v) => typeof v === 'string'
export const words: Check = (v) => typeof v === 'string' && v.trim() !== ''
export const yesNo: Check = (v) => typeof v === 'boolean'
export const number: Check = (v) => typeof v === 'number' && Number.isFinite(v)
export const time: Check = (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v))
export const one = (...list: string[]): Check => (v) => list.includes(v as string)
export const maybe = (check: Check): Check => (v) => v === undefined || check(v)
export const isThing = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const count: Check = (v) => Number.isInteger(v) && (v as number) >= 0
const choice: Check = (v) => count(v) && (v as number) < 6
export const listOf = (check: Check): Check => (v) => Array.isArray(v) && v.every(check)

export const PRACTICE_FIELDS: Record<PracticeRec['t'], Record<string, Check>> = {
  passage: { title: text, text },
  item: {
    text: words, options: listOf(text), answer: maybe(choice), why: maybe(text), source: words, checked: yesNo, sample: yesNo,
    subject: maybe(text), subjectName: maybe(text), passage: maybe(text), write: maybe(one('short', 'essay')), points: maybe(text),
  },
  itemfact: { item: text, what: one('subject', 'checked', 'aside'), value: words },
  set: {
    objective: text, part: maybe(words), way: one('timed', 'slowly'), stage: one('open', 'key', 'done'), at: number,
    started: time, ended: maybe(time), until: maybe(time), limit: maybe(number), session: maybe(text),
    marking: maybe((v) => isThing(v) && number(v.right) && number(v.wrong) && number(v.blank)),
    paper: maybe((v) => isThing(v) && words(v.name) && number(v.options) && number(v.passages) && yesNo(v.keyCame)),
  },
  answer: { set: text, no: number, item: maybe(text), choice: maybe(choice), out: listOf(choice), open: yesNo, seconds: number, day: maybe(isDay), seq: maybe(number) },
  key: { set: text, no: number, choice },
  about: { set: text, no: number, what: one('reason', 'subject', 'line', 'done'), value: text },
}

/** Is what a practice record points to there as well? */
export function practiceJoined(r: PracticeRec, is: (id: unknown, ...kinds: RecType[]) => boolean): boolean {
  const or = (id: string | undefined, kind: RecType) => id === undefined || is(id, kind)
  switch (r.t) {
    case 'passage': return true
    case 'item': return or(r.passage, 'passage') && or(r.subject, 'subject') && canBeAsked(r)
    case 'itemfact': return is(r.item, 'item') && (r.what === 'subject' ? is(r.value, 'subject') : isDay(r.value))
    case 'set': return is(r.objective, 'objective') && or(r.session, 'session')
    case 'answer': return is(r.set, 'set') && or(r.item, 'item')
    case 'key': return is(r.set, 'set')
    case 'about': return is(r.set, 'set') && (r.what !== 'subject' || is(r.value, 'subject'))
  }
}

const canBeAsked = (r: ItemRec): boolean =>
  r.write !== undefined || (Array.isArray(r.options) && r.options.length >= 2 && r.options.length <= 6 && r.answer !== undefined && r.answer < r.options.length)
