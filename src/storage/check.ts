import { isDay } from '../rules/days'
import type { Rec, RecType } from '../rules/types'
import type { Backup } from './backupfile'

// A file with something missing would leave the app unable to open, so every record is looked at before anything is replaced.

type Check = (value: unknown) => boolean
const text: Check = (v) => typeof v === 'string'
const words: Check = (v) => typeof v === 'string' && v.trim() !== ''
const yesNo: Check = (v) => typeof v === 'boolean'
const number: Check = (v) => typeof v === 'number' && Number.isFinite(v)
const time: Check = (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const one = (...list: string[]): Check => (v) => list.includes(v as string)
const maybe = (check: Check): Check => (v) => v === undefined || check(v)
const uses = one('ASK', 'TRY', 'OWN QUESTION')

/** What each kind of record must have, besides its id, its number and its times. */
const FIELDS: Record<RecType, Record<string, Check>> = {
  objective: { words, kind: words, day: maybe(isDay), dayOwn: maybe(yesNo), line: maybe(text), pack: maybe(words), paper: maybe(words), closed: maybe(yesNo) },
  subject: {},
  name: { subject: text, text: words, main: yesNo },
  detail: { subject: text, key: one('why', 'ask', 'try'), text, by: words },
  connection: { type: one('part', 'before', 'related'), from: text, to: text, by: words, source: maybe(text) },
  mark: { subject: text, day: isDay, mark: one('yes', 'partly', 'notyet'), uses, question: text, written: text },
  theory: { subject: text, what: one('start', 'done'), day: isDay },
  note: { subject: text, text },
  ainote: { subject: text, text, checked: yesNo },
  link: { subject: text, url: text, title: text },
  session: {
    subject: text, step: one('read', 'try', 'look', 'after'), open: yesNo, written: text, line: text,
    nextQuestion: text, question: text, uses, seconds: number,
  },
  ownquestion: { subject: text, text },
  question: { subject: text, text },
  putoff: { subject: text, day: isDay },
}

const isThing = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The few settings, as each must be if it's there. */
const SETTINGS: Record<string, Check> = {
  nextN: number,
  front: (v) => isThing(v) && text(v.objective) && isDay(v.day),
  lastBackup: (v) => isThing(v) && time(v.at) && isDay(v.day) && number(v.n),
  persistAsked: yesNo,
  typed: (v) => isThing(v) && Object.values(v).every(text),
}

/** Does a record have all it needs, and is whatever it points to among these too? */
function fits(records: Rec[]): (r: Rec) => boolean {
  const kinds = new Map(records.map((r) => [r.id, r.t]))
  const named = new Set(records.filter((r) => r.t === 'name' && r.main).map((r) => (r as { subject: string }).subject))
  const is = (id: unknown, ...list: RecType[]) => list.includes(kinds.get(id as string) as RecType)
  const joined = (r: Rec): boolean => {
    if (r.t === 'subject') return named.has(r.id)
    if (r.t === 'objective') return Boolean(r.pack) === Boolean(r.paper)
    if (r.t === 'connection') return is(r.from, 'subject') && is(r.to, 'subject', 'objective')
    if (!is(r.subject, 'subject')) return false
    if (r.t === 'session' && r.mark !== undefined && !is(r.mark, 'mark')) return false
    return !(r.t === 'session' || r.t === 'mark') || r.objective === undefined || is(r.objective, 'objective')
  }
  return (r) => time(r.created) && time(r.changed) && joined(r) &&
    Object.entries(FIELDS[r.t]).every(([key, check]) => check((r as unknown as Record<string, unknown>)[key]))
}

/** Is everything there that the app needs? */
export function isWhole(b: Backup): boolean {
  return new Set(b.records.map((r) => r.id)).size === b.records.length && b.records.every(fits(b.records)) &&
    b.removed.every((r) => time(r.removedAt)) && b.settings.every((s) => !SETTINGS[s.key] || SETTINGS[s.key](s.value))
}

/** Leaves out what isn't whole, so that one leftover that points to nothing can't spoil a whole backup. */
export function sound(records: Rec[]): Rec[] {
  const kept = records.filter(fits(records))
  return kept.length === records.length ? records : sound(kept)
}
